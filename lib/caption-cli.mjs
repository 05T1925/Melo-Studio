import {parseArgs} from 'node:util';
import {join} from 'node:path';
import {writeFileSync,lstatSync} from 'node:fs';
import {json,sha} from './registry.mjs';
import {setup,compile,signature,store} from './adapt.mjs';
import {aspects} from './aspects.mjs';
import {createCaptions} from './captions.mjs';
import {types} from './timeline.mjs';

export const captions=createCaptions(types.glyph);
export async function buildTrack(ctx,file){
  const stat=lstatSync(file);if(!stat.isFile()||stat.size>524288)throw Error('字幕轨须为不超过 512 KiB 的普通 JSON');
  const track=json(file),clock=sha(signature(ctx.timeline));captions.validate(track,ctx.timeline,clock);track.clock=clock;
  const obstacles={},plan=await compile(ctx,obstacles);
  const folder=plan.out,trackFile=store(join(folder,'captions.json'),track),versions=[];
  for(const base of plan.versions){
    const key=base.key,raw=json(base.file),zone=aspects.zones(ctx.plan,key).title;
    const {report,overlay,clear}=captions.layout(track,key,{...ctx.timeline,width:raw.width,height:raw.height},clock,zone,obstacles[key]);
    const status=store(join(folder,key+'-reading.json'),{key,clock,zone,clear,report});
    const entry={...base,file:null,sourceHash:null,clear:base.clear&&clear,reading:status,alerts:[...base.alerts,...report.filter(r=>r.issues.length).map(r=>({cue:r.id,issues:r.issues,first:r.hits[0]??r.from}))]};
    if(overlay){
      captions.prepare(overlay,{...ctx.timeline,width:raw.width,height:raw.height});
      const doc={...raw,subtitles:overlay};entry.sourceHash=sha(JSON.stringify(doc));entry.file=store(join(folder,key+'-captioned.json'),doc);
      for(const fmt of ['srt','vtt']){
        const path=join(folder,key+'.'+fmt);writeFileSync(path,captions.sidecar(overlay.cues,track.fps,fmt),{flag:'wx'});entry[fmt]=path;
      }
    }
    versions.push(entry);
  }
  const result={...plan,track:trackFile,versions,clear:versions.every(v=>v.clear)};
  return {result,track,obstacles};
}
export async function captionCLI([op,...args]){
  if(!['plan','edit','render'].includes(op))throw Error('请选择 caption plan、edit 或 render');
  const options={track:{type:'string'},layout:{type:'string'},short:{type:'string'}};
  if(op==='plan')options.strict={type:'boolean'};
  if(op==='render')options.pack={type:'boolean'};
  const {values,positionals}=parseArgs({args,options,allowPositionals:true});
  if(positionals.length!==1||!values.track)throw Error('需要原剪辑和 --track 字幕轨.json');
  const ctx=await setup(positionals[0],values),bundle=await buildTrack(ctx,values.track),{result}=bundle;
  if(op==='edit')return (await import('./caption-panel.mjs')).captionEditor(ctx,bundle);
  if((values.strict||op==='render')&&!result.clear){process.exitCode=2;return {...result,passed:false,blocked:'请先处理字幕阅读、遮挡或原画幅告警'};}
  if(op==='render')return (await import('./aspect-render.mjs')).render(result,values);
  return result;
}
