import {join,resolve} from 'node:path';
import {parseArgs} from 'node:util';
import {readFileSync,writeFileSync,lstatSync} from 'node:fs';
import {resultDir,sha} from './registry.mjs';
import {verify} from './delivery.mjs';
import {view} from './evidence-view.mjs';
import {readRounds,rounds} from './round-cli.mjs';
import {load} from './scene.mjs';
import {cut} from './cut.mjs';
import {createTakes} from './takes.mjs';

const check=(ok,why)=>{if(!ok)throw Error(why);};
export const encode=o=>JSON.stringify(o,null,2)+'\n';
export async function context(input,options={}){
  const dir=resolve(input),checked=await verify(dir);check(checked.passed,'请先提供完整、技术通过的原版验收目录');
  const v=view(dir,checked.digest,false),job=await load(join(dir,'recipe.json'),{dataOnly:true});
  check(job.s._edit&&job.sourceHash===v.manifest.sourceHash,'需要 @reel 内嵌剪辑交件');
  const {doc,timeline}=job.s._edit;
  check(!doc.subtitles,'请从未烧录的母版创建候选，再按新画面重排字幕');
  for(const r of v.rows){
    const refs=cut.at(timeline,r.frame).sources.map(q=>[q.id,q.frame]);
    check(JSON.stringify(refs)===JSON.stringify(r.source),'源帧表和剪辑不一致');
  }
  const journal=options.ledger?await readRounds(options.ledger):null;
  const issues=journal?rounds.summary(journal,v).groups.map(g=>{
    const rows=g.rows.filter(m=>g.retained.includes(m.ref)),frames=new Set(rows.map(m=>m.frame));
    const frame=frames.size===1?rows[0].frame:null;
    const opinions=rows.map(m=>({text:m.item.text,reviewer:m.reviewer,status:m.status,origin:m.item.events[0].anchor.frame,frame:m.frame}));
    return {id:g.id,verified:g.verified,blocked:g.blocked,members:g.members,frame,opinions};
  }):[];
  const spec={doc,shots:timeline.rows,range:v.report.range,base:v.digest,ledger:journal?sha(rounds.canonical(journal)):null,issues};
  const api=createTakes(spec);let record=api.empty();
  if(options.history){
    const st=lstatSync(options.history);check(st.isFile()&&st.size<=4*1024*1024,'需要本地候选 JSON，限 4 MiB');
    const bytes=readFileSync(options.history);check(options.digest===undefined||options.digest===sha(bytes),'历史外部摘要不符');record=JSON.parse(bytes);
  }else check(options.digest===undefined,'外部摘要需要历史文件');
  const state=api.replay(record);
  return {spec,api,record,state,job,dir,journal};
}
export function saveTake(api,record,id){
  const state=api.replay(record);id??=state.selected;
  check(state.versions.has(id),'候选不存在');
  const recipe=api.patch(state.versions.get(id)),text=encode(record);check(Buffer.byteLength(text)<=4*1024*1024,'候选历史超过 4 MiB');
  const out=resultDir('takes'),file=join(out,'takes.json'),scene=join(out,'recipe.json');
  writeFileSync(file,text,{flag:'wx'});writeFileSync(scene,encode(recipe),{flag:'wx'});
  return {file,digest:sha(text),scene,id,selected:state.selected,back:state.back,sourceHash:sha(JSON.stringify(recipe))};
}
export async function takeCLI([op,...args]){
  const fields={list:[],add:['id','parent','set','link','reason'],use:['id','reason'],undo:['reason'],check:[],edit:[],render:['id'],send:['id','delivery','prior','pack']};
  check(Object.hasOwn(fields,op),'请选择 takes list、add、use、undo 或 check');
  const options=Object.fromEntries(['ledger','digest','history',...fields[op]].map(k=>[k,{type:k==='pack'?'boolean':'string',multiple:['set','link','prior'].includes(k)||(op==='render'&&k==='id')}]));
  const {positionals:p,values:o}=parseArgs({args,options,allowPositionals:true});
  check(p.length===1&&(['list','add','edit'].includes(op)||o.history),'需要一个原版验收目录，后续操作请附 --history');
  const ctx=await context(p[0],o),{api,spec,record,state}=ctx;
  if(op==='edit')return (await import('./take-panel.mjs')).workbench(ctx);
  if(op==='render'||op==='send')return (await import('./resubmit.mjs'))[op](ctx,o);
  const overview={base:spec.base,ledger:spec.ledger,selected:state.selected,back:state.back,versions:[...state.versions.keys()]};
  if(op==='list')return {...overview,shots:api.visible,fields:api.fields,issues:spec.issues.map(g=>({...g,sources:g.frame===null?[]:api.points(g.frame)}))};
  if(op==='check')return {...overview,events:record.events.length,recipes:Object.fromEntries([...state.versions].map(([id,v])=>[id,sha(JSON.stringify(api.patch(v)))]))};
  const edits=(o.set??[]).map(s=>{
    const match=/^([a-z0-9.-]+)=(#[a-f\d]{6}|-?(?:\d+\.?\d*|\.\d+))$/i.exec(s);check(match,'格式应为 镜头.参数=数值 或 镜头.palette.序号=#RRGGBB');
    const [,key,v]=match;return {key,to:v.startsWith('#')?v:Number(v)};
  });
  const links=(o.link??[]).map(l=>{const m=/^(g[1-9]\d*)(?::(\d+))?$/.exec(l);check(m,'关联格式为 g2 或 g6:148');return {group:m[1],frame:m[2]===undefined?null:Number(m[2])};});
  const next=api.append(record,{op,id:o.id,parent:o.parent,edits,links,reason:o.reason});
  return saveTake(api,next,op==='add'?o.id:undefined);
}
