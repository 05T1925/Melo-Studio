import {spawn,execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,statSync,readdirSync,existsSync} from 'node:fs';
import {join,resolve,extname} from 'node:path';
import {pipeline} from 'node:stream/promises';
import {PNG} from 'pngjs';
import {binary,resultDir,sha} from './registry.mjs';

function rate(fps) { if(!Number.isInteger(fps)||fps<1||fps>60) throw Error('帧率须为 1–60 之间的整数'); }
export function sequence(dir){
  const rows=readdirSync(dir).filter(f=>/\.png$/i.test(f)).map(f=>{
    const m=f.match(/^(.*?)(\d+)\.png$/i);if(!m)throw Error('帧目录只能有同系列连号 PNG');
    return {file:join(dir,f),prefix:m[1],i:Number(m[2])};
  }).sort((a,b)=>a.i-b.i);
  if(!rows.length||rows.length>36000||rows.some((r,i)=>!Number.isSafeInteger(r.i)||r.prefix!==rows[0].prefix||r.i!==rows[0].i+i))throw Error('空帧序列、混合系列、重号、缺帧或超长');
  return rows;
}
export function probe(path){
  const file=resolve(path);
  const data=JSON.parse(execFileSync(binary('ffprobe'),['-v','error','-protocol_whitelist','file','-count_frames','-show_streams','-show_format','-of','json',file],{encoding:'utf8',maxBuffer:2000000}));
  const v=data.streams.find(s=>s.codec_type==='video'); if(!v)throw Error('没有可解码视频轨');
  const [a,b]=v.avg_frame_rate.split('/').map(Number);
  const f=Number(v.nb_read_frames),seconds=Number(v.duration??data.format.duration);
  if(!Number.isFinite(a/b)||!(a/b>0)||!Number.isInteger(f)||f<1||!Number.isFinite(seconds)||seconds<=0)throw Error('无法确认解码帧数、时长或帧率');
  const rows=data.streams.filter(s=>s.codec_type==='audio');
  const audioInfo=rows.map(s=>({rate:Number(s.sample_rate),channels:s.channels,start:Number(s.start_time??0),seconds:Number(s.duration??data.format.duration)}));
  return {codec:v.codec_name,pixels:v.pix_fmt,width:v.width,height:v.height,frames:f,fps:a/b,seconds,start:Number(v.start_time??0),audio:rows.map(s=>s.codec_name),...(rows.length?{audioInfo}:{}),bytes:statSync(file).size};
}
export async function encode({fps,count,source,label='movie',audio,credit,mix,details={}}){
  rate(fps);
  if(!Number.isSafeInteger(count)||count<1||count>36000)throw Error('无效帧数');
  if(audio!==undefined&&(!audio||extname(audio).toLowerCase()!=='.wav'||!statSync(audio).isFile()))throw Error('仅接受已授权本地 WAV 音轨');
  if(audio&&mix)throw Error('只能选择一个音源');
  if(credit!==undefined&&(!audio||typeof credit!=='string'||!credit.trim()||credit.length>240))throw Error('署名只用于外部音轨，请给出 1–240 字来源和许可说明');
  const out=resultDir(label),file=join(out,label+'.mp4');
  let soundtrack=audio?{source:'external-wav',credit:credit??null,authorization:'由使用者核实，未自动判定许可'}:{source:'none'};
  if(mix){
    const {sound}=await import('./sound.mjs');
    if(mix.report.rate!==sound.rate||mix.report.count!==count||Math.abs(mix.report.seconds-count/fps)>1.01/sound.rate)throw Error('声音与视频区间不一致');
    audio=join(out,'mix.wav');const bytes=sound.wav(mix.pcm);
    writeFileSync(audio,bytes,{flag:'wx'});
    writeFileSync(join(out,'mix.json'),JSON.stringify(mix.report,null,2)+'\n',{flag:'wx'});
    soundtrack={source:'synth',rate:sound.rate,samples:mix.report.samples,peak:mix.report.peak,rms:mix.report.rms,wavSha256:sha(bytes)};
  }
  const args=['-nostdin','-v','error','-n','-f','image2pipe','-framerate',String(fps),'-vcodec','png','-i','pipe:0'];
  if(audio) args.push('-protocol_whitelist','file','-f','wav','-i',resolve(audio),'-map','0:v:0','-map','1:a:0','-af','apad','-c:a','aac','-b:a','160k');
  else args.push('-an');
  args.push('-t',String(count/fps),'-c:v','libx264','-preset','fast','-crf','16','-vf','scale=out_color_matrix=bt709,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','iec61966-2-1','-movflags','+faststart',file);
  let width,height,first,last,unique=0,index=0,stderr='';
  async function* frames(){
    for await(const bytes of source) {
      if(index>=count)throw Error('帧数多于声明');
      if(bytes.length<24 || bytes.readUInt32BE(0)!==0x89504e47 || bytes.readUInt32BE(16)*bytes.readUInt32BE(20)>9000000)throw Error('仅支持不超过 900 万像素的 PNG 帧');
      const png=PNG.sync.read(bytes);
      if(!index){width=png.width;height=png.height;}
      if(width!==png.width || height!==png.height || width%2 || height%2)throw Error('视频帧必须同尺寸、宽高为偶数，不静默拉伸或裁切');
      for(let p=3;p<png.data.length;p+=4) if(png.data[p]!==255)throw Error('H.264 不保留透明像素，请使用 PNG 序列或先添加背景层');
      const hash=sha(png.data); if(hash!==last)unique++; first??=hash;last=hash;index++;yield bytes;
    }
    if(index!==count)throw Error(`实际输入 ${index} 帧，期望 ${count} 帧`);
  }
  const child=spawn(binary('ffmpeg'),args,{stdio:['pipe','ignore','pipe']});
  child.stderr.setEncoding('utf8');child.stderr.on('data',s=>{stderr=(stderr+s).slice(-3000);});
  const exit=new Promise(resolve=>{child.once('error',err=>resolve(err.message));child.once('close',code=>resolve(code??-1));});
  try { await pipeline(frames(),child.stdin); }
  catch(err){child.kill();await exit;throw Error(`${err.message} ${stderr}`);}
  const code=await exit;if(code!==0)throw Error(`视频编码失败：${code} ${stderr}`);
  const meta=probe(file);
  if(meta.width!==width||meta.height!==height||meta.codec!=='h264'||meta.pixels!=='yuv420p'||meta.frames!==count||Math.abs(meta.fps-fps)>.001||Math.abs(meta.seconds-count/fps)>.5/fps||Boolean(meta.audio.length)!==Boolean(audio))throw Error('视频复检失败：'+JSON.stringify(meta));
  if(mix&&(meta.audio[0]!=='aac'||meta.audioInfo[0].channels!==2||meta.audioInfo[0].rate!==48000||Math.abs(meta.audioInfo[0].start-meta.start)>.5/fps))throw Error('合成音轨参数或起点不符');
  const report={...details,...meta,soundtrack,sourceFrameChanges:unique-1,firstRGBA:first,lastRGBA:last,sha256:sha(readFileSync(file))};
  writeFileSync(join(out,'render.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
  return {file,...report};
}
export function sheet(path){
  const meta=probe(path);const ids=Array.from({length:9},(_,i)=>Math.round((meta.frames-1)*i/8));
  const out=join(resultDir('proof'),'proof.png');
  const w=360,h=Math.round(360*meta.height/meta.width);
  if(h>1080||h<30)throw Error('画幅过于狭长，请另选缩略图布局');
  const board=new PNG({width:w*3+32,height:h*3+32});board.data.fill(248);
  // Extract by decoded frame index, not a fast seek to the nearest keyframe.
  const distinct=[...new Set(ids)];
  const filter=distinct.map(i=>`eq(n\\,${i})`).join('+');
  const raw=execFileSync(binary('ffmpeg'),['-nostdin','-v','error','-protocol_whitelist','file','-i',resolve(path),'-an','-vf',`select=${filter},scale=${w}:${h}`,'-vsync','0','-f','rawvideo','-pix_fmt','rgba','pipe:1'],{maxBuffer:20000000});
  const stride=w*h*4;if(raw.length!==stride*distinct.length)throw Error('实际解码取样数不符');
  ids.forEach((i,k)=>{const off=distinct.indexOf(i)*stride;const tile={width:w,height:h,data:raw.subarray(off,off+stride)};
    PNG.bitblt(tile,board,0,0,w,h,8+(k%3)*(w+8),8+Math.floor(k/3)*(h+8));});
  writeFileSync(out,PNG.sync.write(board),{flag:'wx'});return {file:out,frames:ids};
}
