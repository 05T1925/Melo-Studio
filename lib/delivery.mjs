import {join,resolve} from 'node:path';
import {readFileSync,writeFileSync,lstatSync,readdirSync,realpathSync,copyFileSync,constants,createReadStream} from 'node:fs';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual,parseArgs} from 'node:util';
import {json,sha,pkg,resultDir} from './registry.mjs';
import {load,frameRange,picture,raster} from './scene.mjs';
import {optics} from './lens.mjs';
import {sound} from './sound.mjs';
import {cut} from './cut.mjs';
import {probe} from './media.mjs';
import {compareAudio} from './audio-check.mjs';
import {inspectVideo} from './inspector.mjs';

const bytes=q=>Buffer.from(JSON.stringify(q,null,2)+'\n');
const validHash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const dataTypes=['@ink','@letter','@particles','@chimes','@reel'];
const name='manifest.json',format='melo-delivery/1';
const put=(dir,n,b)=>writeFileSync(join(dir,n),b,{flag:'wx'});
const assert=(cond,msg)=>{if(!cond)throw Error(msg);};
const fileLimit=f=>f==='film.mp4'?512:f==='recipe.json'?32:f==='manifest.json'||f==='receipt.json'?1:64;
function regular(path,role){
  const stat=lstatSync(path);assert(stat.isFile()&&stat.size>0&&stat.size<=fileLimit(role)*1048576,`${role} 不是有效本地文件或超过体积限制`);return stat.size;
}
async function fileHash(path){
  const hash=createHash('sha256');for await(const b of createReadStream(path))hash.update(b);return hash.digest('hex');
}
// Never accept a free-form path list from the package. Edges describe provenance,
// not the quality of the media. Optional files cannot downgrade an expected check.
function graph(mode,receipt){
  const wav=mode==='synth'?['mix.wav']:[];
  return {'recipe.json':[],'poster.svg':['recipe.json'],'poster.png':['poster.svg'],
    ...(wav.length?{'mix.wav':['recipe.json']}:{}),'film.mp4':['recipe.json',...wav],
    ...(receipt?{'receipt.json':['recipe.json','film.mp4',...wav]}:{}),
    'frames.json':['recipe.json','film.mp4',...wav],'proof.png':['recipe.json','film.mp4','frames.json'],
    'report.json':['frames.json','proof.png','poster.png',...(receipt?['receipt.json']:[])]};
}
function stripReceipt(r){
  const {sourceHash,sha256,from,frames,width,height,fps,firstRGBA,lastRGBA,soundtrack}=r;
  return {sourceHash,sha256,from,frames,width,height,fps,firstRGBA,lastRGBA,
    soundtrack:{source:soundtrack?.source,wavSha256:soundtrack?.wavSha256??null}};
}
function snapshot(path){
  regular(path,'recipe.json');const raw=json(path);
  assert(dataTypes.includes(raw?.art),'仅支持数据母版或剪辑，不加载绘图脚本');
  if(raw.art==='@reel')assert(Object.values(raw.sources??{}).every(v=>v&&dataTypes.slice(0,4).includes(v.art)&&!Object.hasOwn(v,'file')),'交付清单必须内嵌素材');
}
function setup(s,options){
  const from=options.from??0,count=options.count??s.frames-from;
  frameRange(s,from,count);assert(count<=120*s.fps,'单次最多复核 120 秒');
  const frame=options.frame??(s.poster>=from&&s.poster<from+count?s.poster:from+Math.floor(count/2));
  assert(Number.isSafeInteger(frame)&&frame>=from&&frame<from+count,'海报帧必须在本次输出区间内');
  const voiced=s._edit?s._edit.timeline.voiced:Boolean(s.sound);
  const mode=options.mute?'mute':voiced?'synth':'none';
  return {from,count,frame,mode};
}
async function evaluate(dir,job,range,binding){
  const {s,draw,sourceHash}=job,{from,count,frame,mode}=range;
  const film=join(dir,'film.mp4'),meta=probe(film),{width,height}=optics.canvas(s);
  assert(!s.transparent&&meta.codec==='h264'&&meta.pixels==='yuv420p'&&meta.width===width&&meta.height===height&&meta.frames===count&&meta.fps===s.fps&&Math.abs(meta.start)<.5/s.fps&&Math.abs(meta.seconds-count/s.fps)<.5/s.fps,'成片规格、帧段、起点或时长不符，请检查 --from 和 --count');
  const svg=picture(s,draw,frame),png=raster(svg),filmHash=await fileHash(film);
  const levels=[];let wav;
  let audio={match:meta.audio.length===0,expected:'no-audio'};
  if(mode==='synth'){
    const mix=s._edit?cut.mix(s._edit.timeline,s._edit.bank,from,count):sound.render(s,from,count);
    wav=Buffer.from(sound.wav(mix.pcm));
    if(meta.audio.length===1&&meta.audio[0]==='aac')audio=compareAudio(film,meta,s,from,q=>levels.push(q),mix);
    else audio={match:false,expected:'stereo-aac'};
  }
  const {firstRGBA,lastRGBA,rows,atlas,summary}=await inspectVideo(film,meta,job,from,frame,levels);
  const gates={
    picture:rows.every(r=>!r.faults.some(k=>['rgb','tile','pts'].includes(k))),
    audio:audio.match&&rows.every(r=>!r.faults.some(k=>k==='level'||k==='wave'))
  };
  const expected={sourceHash,sha256:filmHash,from,frames:count,width,height,fps:s.fps,firstRGBA,lastRGBA,
    soundtrack:{source:wav?'synth':'none',wavSha256:wav?sha(wav):null}};
  if(binding.receipt)gates.receipt=isDeepStrictEqual(json(join(dir,'receipt.json')),expected);
  if(binding.png)gates.poster=sha(readFileSync(join(dir,'poster.png')))===sha(png);
  if(binding.wav)gates.wav=Boolean(wav)&&sha(readFileSync(join(dir,'mix.wav')))===sha(wav);
  const sources=s._edit?Object.entries(s._edit.doc.sources).map(([id,asset])=>({id,sha256:sha(JSON.stringify(asset))})):[];
  const result={format:'melo-inspection/1',range,binding,sourceHash,sources,meta,expected,summary,audio,gates,passed:Object.values(gates).every(Boolean),
    scope:'对照实际解码的全部帧、采样时钟和合成声轨。暗场、亮场、停留与亮度回返是复查提示，不等于故障；摘要不是数字签名或版权证明。'};
  return {result,products:{'poster.svg':Buffer.from(svg),'poster.png':png,...(wav?{'mix.wav':wav}:{}),'frames.json':bytes(rows),'proof.png':atlas,'report.json':bytes(result)}};
}
export async function deliver(input,opt){
  assert(opt.film,'需要 --film 成片.mp4');regular(input,'recipe.json');regular(opt.film,'film.mp4');
  const initial=await load(input,{dataOnly:true});
  const range=setup(initial.s,opt),binding={png:opt.png!==undefined,wav:opt.wav!==undefined,receipt:opt.receipt!==undefined};
  assert(!binding.wav||range.mode==='synth','静音或无声作品不接收 --wav');
  const dir=resultDir('delivery');
  const copy=(src,n)=>{regular(src,n);copyFileSync(src,join(dir,n),constants.COPYFILE_EXCL);};
  if(initial.s._edit)put(dir,'recipe.json',bytes(initial.s._edit.doc));else copy(input,'recipe.json');
  const source=join(dir,'recipe.json');snapshot(source);
  const job=await load(source,{dataOnly:true});assert(job.sourceHash===initial.sourceHash,'素材在交付过程中发生变化');
  copy(opt.film,'film.mp4');
  if(binding.png)copy(opt.png,'poster.png');if(binding.wav)copy(opt.wav,'mix.wav');
  if(binding.receipt){regular(opt.receipt,'receipt.json');put(dir,'receipt.json',bytes(stripReceipt(json(opt.receipt))));}
  const {products,result}=await evaluate(dir,job,range,binding);
  for(const [file,b] of Object.entries(products)){
    if((file==='poster.png'&&binding.png)||(file==='mix.wav'&&binding.wav))continue;
    put(dir,file,b);
  }
  const files=[];
  for(const [file,parents] of Object.entries(graph(range.mode,binding.receipt))){
    const path=join(dir,file);files.push({file,parents,size:regular(path,file),sha256:await fileHash(path)});
  }
  const manifest={format,version:pkg.version,range,binding,sourceHash:job.sourceHash,passed:result.passed,files};
  const raw=bytes(manifest);put(dir,name,raw);
  return {dir,digest:sha(raw),passed:result.passed,sourceHash:job.sourceHash,range,gates:result.gates,checked:result.summary.frames,errors:result.summary.errors,notes:result.summary.notes,peakMae:result.summary.peakMae,correlation:result.audio.correlation};
}
export async function verify(dir,{digest,deep=false}={}){
  dir=resolve(dir);assert(realpathSync(dir)===dir&&lstatSync(dir).isDirectory(),'需要独立交付目录');
  const path=join(dir,name);regular(path,name);const raw=readFileSync(path),id=sha(raw),m=JSON.parse(raw);
  const report={digest:id,pinned:digest!==undefined,deep,integrity:false,passed:false,issues:[]};
  if(digest!==undefined){assert(validHash(digest),'需要完整的清单 SHA-256');if(id!==digest){report.issues.push('manifest:digest');return report;}}
  assert(m.format===format&&validHash(m.sourceHash)&&typeof m.passed==='boolean'&&Array.isArray(m.files)&&['mute','none','synth'].includes(m.range?.mode)&&['wav','png','receipt'].every(k=>typeof m.binding?.[k]==='boolean'),'交付版本或结构无效');
  const expected=graph(m.range.mode,m.binding.receipt),names=Object.keys(expected);
  assert(m.files.length===names.length&&m.files.every((r,i)=>r.file===names[i]&&validHash(r.sha256)&&isDeepStrictEqual(r.parents,expected[r.file])),'清单文件角色或依赖关系不合法');
  const seen=new Set(readdirSync(dir));
  for(const n of seen)if(n!==name&&!names.includes(n))report.issues.push(`extra:${n}`);
  for(const f of m.files){
    const p=join(dir,f.file);
    if(!seen.has(f.file)){report.issues.push('missing:'+f.file);continue;}
    try{if(regular(p,f.file)!==f.size||await fileHash(p)!==f.sha256)report.issues.push('changed:'+f.file);}
    catch{report.issues.push('invalid:'+f.file);}
  }
  if(report.issues.length)return report;
  const r=json(join(dir,'report.json')),lookup=Object.fromEntries(m.files.map(f=>[f.file,f.sha256]));
  assert(r.format==='melo-inspection/1'&&isDeepStrictEqual(r.binding,m.binding)&&isDeepStrictEqual(r.range,m.range)&&r.sourceHash===m.sourceHash&&r.passed===m.passed&&r.expected.sha256===lookup['film.mp4']&&r.summary.frames===m.range.count,'验收记录与清单不一致');
  const source=join(dir,'recipe.json');snapshot(source);const job=await load(source,{dataOnly:true});
  assert(job.sourceHash===m.sourceHash&&isDeepStrictEqual(setup(job.s,{...m.range,mute:m.range.mode==='mute'}),m.range),'清单与配方不一致');
  report.integrity=true;report.recordedPass=m.passed;
  if(!m.passed)report.issues.push('inspection:failed');
  if(deep){
    const {result,products}=await evaluate(dir,job,m.range,m.binding);
    for(const [n,b] of Object.entries(products))if(sha(b)!==lookup[n])report.issues.push('replay:'+n);
    report.replay=result.passed;report.checked=result.summary.frames;
    if(!result.passed)report.issues.push('replay:failed');
  }
  report.passed=report.issues.length===0;return report;
}
export async function deliveryCLI(op,argv){
  const keys=op==='deliver'?['film','frame','from','count','png','wav','receipt','mute']:['deep','digest'];
  const {positionals,values}=parseArgs({args:argv,allowPositionals:true,options:Object.fromEntries(keys.map(k=>[k,{type:['mute','deep'].includes(k)?'boolean':'string'}]))});
  assert(positionals.length===1,'需要一个配方或交付目录');
  for(const key of ['frame','from','count'])if(values[key]!==undefined){assert(/^\d+$/.test(values[key])&&Number.isSafeInteger(+values[key]),'帧号无效');values[key]=+values[key];}
  const result=op==='deliver'?await deliver(positionals[0],values):await verify(positionals[0],values);
  if(!result.passed)process.exitCode=2;return result;
}
