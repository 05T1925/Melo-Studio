import {join,resolve} from 'node:path';
import {parseArgs} from 'node:util';
import {lstatSync,writeFileSync} from 'node:fs';
import {json,resultDir,sha} from './registry.mjs';
import {readNotes} from './notes.mjs';
import {notes} from './annotations.mjs';
import {verify} from './delivery.mjs';
import {view} from './evidence-view.mjs';
import {createRounds} from './rounds.mjs';

export const rounds=createRounds(notes,sha);
export async function readRounds(path){
  const st=lstatSync(path);if(!st.isFile()||st.size>8*1024*1024)throw Error('需要 8 MiB 以内的本地会审 JSON');
  return rounds.validate(json(path));
}
function save(j){
  const file=join(resultDir('rounds'),'rounds.json'),raw=rounds.canonical(j)+'\n';
  writeFileSync(file,raw,{flag:'wx'});
  return {file,digest:sha(raw),sheets:j.sheets.length,people:new Set(j.sheets.map(s=>s.reviewer)).size,active:rounds.heads(j).length,decisions:j.decisions.length};
}
export async function roundCLI([op,...args]){
  const keys={submit:['reviewer','name','round'],merge:[],check:['ledger','strict','through'],decide:['ledger','group','by','round','reason','action','pick']};
  if(!Object.hasOwn(keys,op))throw Error('请选择 rounds submit、merge、check 或 decide');
  const {positionals:p,values:v}=parseArgs({args,allowPositionals:true,options:Object.fromEntries(keys[op].map(k=>[k,{type:k==='strict'?'boolean':'string'}]))});
  if(!p.length||p.length>(op==='merge'?48:op==='check'?4:1))throw Error('请检查输入数量');
  for(const k of ['pick','round','through'])if(v[k]!==undefined){if(!/^[1-9]\d*$/.test(v[k]))throw Error('轮次或序号须为正整数');v[k]=+v[k];}
  if(op==='submit')return save(await rounds.submit(readNotes(p[0]),v.reviewer,v.name??v.reviewer,v.round));
  if(op==='merge'){
    const pieces=[];let count=0;
    for(const path of p){const j=await readRounds(path);pieces.push(j);count+=j.sheets.length;}
    const merged=await rounds.merge(pieces);return {...save(merged),repeatedSheets:count-merged.sheets.length};
  }
  if(!v.ledger)throw Error('需要 --ledger 会审文件');
  const j=await readRounds(v.ledger),views=[];
  for(const path of p){
    const q=await verify(path);if(!q.integrity)throw Error('验收目录内容不完整');
    if(views.some(s=>s.digest===q.digest))throw Error('版本重复');views.push(view(resolve(path),q.digest,false));
  }
  await rounds.validate(j,views);
  if(op==='check'){
    const snap=v.through===undefined?j:rounds.through(j,v.through);
    const summary=views.map(s=>({...rounds.summary(snap,s),timeline:rounds.timeline(snap,s)})),clear=summary.every(q=>q.clear);
    if(v.strict&&!clear)process.exitCode=2;
    return {clear,through:v.through??null,summary};
  }
  const next=await rounds.decide(j,views[0],{...v,op:v.action});return {...save(next),remaining:rounds.summary(next,views[0]).conflicts};
}
