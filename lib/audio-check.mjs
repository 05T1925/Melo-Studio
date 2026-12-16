import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {binary} from './registry.mjs';
import {sound} from './sound.mjs';
import {cut} from './cut.mjs';

// Check decoded AAC, not just container metadata. Compare at zero lag: shifting
// the reference to maximize similarity would hide a misplaced event.
export function compareAudio(path,meta,scene,from=0,observe=null,reference=null){
  const track=meta.audioInfo?.[0];
  if(meta.audio.length!==1||track?.rate!==sound.rate||track.channels!==2)throw Error('需要单条 48 kHz 双声道音轨');
  if(Math.abs(meta.fps-scene.fps)>.001||meta.frames<1||meta.frames+from>scene.frames)throw Error('画面帧率或区间与配方不符');
  const {pcm,report}=reference??(scene._edit?cut.mix(scene._edit.timeline,scene._edit.bank,from,meta.frames):sound.render(scene,from,meta.frames));
  const decoded=execFileSync(binary('ffmpeg'),['-nostdin','-v','error','-protocol_whitelist','file','-i',resolve(path),'-map','0:a:0','-vn','-t',String(meta.seconds+.06),'-f','s16le','-acodec','pcm_s16le','pipe:1'],{maxBuffer:pcm.byteLength+64000});
  const actual=decoded.length/4,delta=actual-report.samples,skew=track.start-meta.start;
  // One AAC packet may contain tail padding. No compensation for leading delay.
  if(!Number.isInteger(actual)||delta < -2||delta>1025||Math.abs(skew)>.5/meta.fps||!Number.isFinite(track.seconds)||Math.abs(track.seconds-meta.seconds)>.5/meta.fps+.022)throw Error('解码采样长度、音轨起点或时长与画面不一致');
  let xx=0,yy=0,xy=0,peak=0,first=null,worstFrame=0,worstRms=0;
  for(let f=0;f<meta.frames;f++){
    const a=2*(sound.boundary(f+from,scene.fps)-report.first),b=2*(sound.boundary(f+1+from,scene.fps)-report.first);
    let energy=0,residual=0;
    for(let i=a;i<b;i++){
      const x=pcm[i],y=i<actual*2?decoded.readInt16LE(2*i):0;
      xx+=x*x;yy+=y*y;xy+=x*y;energy+=y*y;peak=Math.max(peak,Math.abs(y));
      if(observe)residual+=(x-y)**2;
    }
    const rms=Math.sqrt(energy/(b-a))/32768;
    if(first===null&&rms>.001)first=f+from;
    if(observe)observe({rms,expected:report.bins[f],residual:Math.sqrt(residual/(b-a))/32768});
    const diff=Math.abs(report.bins[f]-rms);
    if(diff>worstRms){worstRms=diff;worstFrame=f+from;}
  }
  const correlation=xx&&yy?xy/Math.sqrt(xx*yy):null;
  const match=xx===0?peak<=2:correlation!==null&&correlation>=.95&&worstRms<.04;
  return {match,from,expectedSamples:report.samples,decodedSamples:actual,tailSamples:delta,startSkew:skew,
    correlation,peak:peak/32768,firstAudibleFrame:first,worstRms,worstFrame,referenceSilent:xx===0,
    scope:'按时间零偏移比较合成配方与解码双声道；容许 AAC 尾部补齐。不是画面内容识别或听感判定。'};
}
