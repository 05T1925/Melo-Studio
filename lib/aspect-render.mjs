import {dirname,join} from 'node:path';
import {readFileSync} from 'node:fs';
import {sha} from './registry.mjs';
import {load,picture,raster} from './scene.mjs';
import {signature,store} from './adapt.mjs';
import {cut} from './cut.mjs';
import {encode,sheet} from './media.mjs';
import {deliver} from './delivery.mjs';
import {screen} from './suite.mjs';

export async function render(report,{pack=false}={}){
  if(!report.clear){process.exitCode=2;return {...report,passed:false,blocked:'画幅存在越界或未测量的主体，请修订后再输出'};}
  const renders=[];
  for(const entry of report.versions){
    const {s,draw,sourceHash}=await load(entry.file,{dataOnly:true}),{timeline,bank}=s._edit;
    if(sourceHash!==entry.sourceHash||sha(signature(timeline))!==report.clock)throw Error('编排后画面或时钟发生变化');
    const mix=timeline.voiced?cut.mix(timeline,bank):undefined;
    const source=(function*(){for(let f=0;f<s.frames;f++)yield raster(picture(s,draw,f));})();
    const film=await encode({count:s.frames,fps:s.fps,source,mix,details:{title:s.title,sourceHash,from:0}});
    if((film.soundtrack.wavSha256??null)!==report.audio)throw Error('编码所用的混音不一致');
    const out=dirname(film.file),proof=sheet(film.file);
    const check=await deliver(entry.file,{film:film.file,frame:s.poster,receipt:join(out,'render.json'),...(mix?{wav:join(out,'mix.wav')}:{})});
    renders.push({key:entry.key,file:film.file,proof:proof.file,sha256:film.sha256,check});
  }
  const passed=renders.every(v=>v.check.passed);
  if(!passed)process.exitCode=2;
  const suite=passed&&pack?await screen(renders.map(r=>r.check.dir),true):null;
  const digest=p=>sha(readFileSync(p));
  const trace={format:'melo-aspect-render/1',base:report.base,layout:digest(report.layout),clock:report.clock,audio:report.audio,
    fps:report.fps,frames:report.frames,passed,set:suite?.digest??null,versions:renders.map((r,i)=>{
      const {width,height,sourceHash,bounds}=report.versions[i];
      return {key:r.key,width,height,sourceHash,bounds:digest(bounds),film:r.sha256,delivery:r.check.digest,passed:r.check.passed};
    })};
  if(report.track){
    trace.format='melo-caption-render/1';trace.track=digest(report.track);
    trace.versions.forEach((entry,i)=>{
      for(const k of ['srt','vtt','reading'])entry[k]=digest(report.versions[i][k]);
    });
  }
  const index=store(join(report.out,'renders.json'),trace);
  return {...report,passed,renders,index,digest:digest(index),suite};
}
