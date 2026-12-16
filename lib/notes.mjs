import {lstatSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {parseArgs} from 'node:util';
import {json,resultDir,sha} from './registry.mjs';
import {verify} from './delivery.mjs';
import {view} from './evidence-view.mjs';
import {notes} from './annotations.mjs';

export function readNotes(path){
  const s=lstatSync(path);if(!s.isFile()||s.size>4*1024*1024)throw Error('需要 4 MiB 以内的本地批注文件');
  return notes.validate(json(path));
}
export async function notesCLI([op,...args]){
  const keys={add:['id','frame','category','text','rect'],mark:['id','state','reason'],bind:['id','frame','reason'],check:['strict']};
  if(!Object.hasOwn(keys,op))throw Error('请选择 notes add、mark、bind 或 check');
  const options=Object.fromEntries(['notes',...keys[op]].map(n=>[n,{type:n==='strict'?'boolean':'string'}]));
  const {positionals,values:v}=parseArgs({args,options,allowPositionals:true});
  if(!positionals.length||positionals.length>(op==='check'?4:1))throw Error('需要验收目录；check 最多对照四个版本');
  if(op!=='add'&&!v.notes)throw Error('需要 --notes 批注文件');
  if(op==='add'||op==='bind'){
    if(!/^\d+$/.test(v.frame??''))throw Error('请输入非负整数 --frame');v.frame=Number(v.frame);
  }
  if(v.rect!==undefined){
    const parts=v.rect.split(',');if(parts.some(s=>!/^([0-9]+\.?[0-9]*|\.[0-9]+)$/.test(s)))throw Error('请用逗号分隔四个区域坐标');
    v.rect=parts.map(Number);
  }
  const views=[];
  for(const dir of positionals){
    const q=await verify(dir);if(!q.integrity)throw Error('验收文件不完整：'+q.issues.join('、'));
    if(views.some(o=>o.digest===q.digest))throw Error('版本重复');views.push(view(resolve(dir),q.digest,false));
  }
  const original=v.notes===undefined?notes.empty():readNotes(v.notes);notes.validate(original,views);
  if(op==='check'){
    const summary=notes.summarize(original,views),clear=summary.every(q=>q.total>0&&!q.unresolved);
    if(v.strict&&!clear)process.exitCode=2;
    return {clear,summary};
  }
  const next=op==='add'?notes.add(original,views[0],v):notes.update(original,views[0],v.id,op==='bind'?'bind':v.state,v.reason,v.frame);
  const id=v.id??next.items.at(-1).id,raw=JSON.stringify(next,null,2)+'\n',file=join(resultDir('annotations'),'notes.json');
  writeFileSync(file,raw,{flag:'wx'});
  return {file,digest:sha(raw),id,total:next.items.length,...notes.locate(next.items.find(q=>q.id===id),views[0])};
}
