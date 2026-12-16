import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync,spawnSync} from 'node:child_process';
import {root,resultDir,json,sha} from '../lib/registry.mjs';
import {deliver} from '../lib/delivery.mjs';
import {notes} from '../lib/annotations.mjs';
import {view} from '../lib/evidence-view.mjs';
import {rounds} from '../lib/round-cli.mjs';
import {screen,verifySet} from '../lib/suite.mjs';

const run=(...args)=>JSON.parse(execFileSync(process.execPath,[join(root,'studio.mjs'),...args],{encoding:'utf8'}));
const exit=(...a)=>spawnSync(process.execPath,[join(root,'studio.mjs'),...a],{encoding:'utf8'}).status;
function extract(path){
  const out=resultDir('roundtrip');
  execFileSync('python3',['-B','-c',`from zipfile import ZipFile
from pathlib import Path
import sys
with ZipFile(sys.argv[1]) as z:
    assert not z.testzip() and len(set(z.namelist()))==len(z.namelist())
    assert all(n.startswith('Melo-Delivery/') and '..' not in Path(n).parts for n in z.namelist())
    z.extractall(sys.argv[2])`,path,out]);return join(out,'Melo-Delivery');
}
let shared;
async function fixture(){
  if(shared)return shared;
  const source=join(resultDir('panel-film'),'test.json');writeFileSync(source,JSON.stringify({...json(join(root,'examples/chimes.json')),width:192,height:108}),{flag:'wx'});
  const dirs=[],versions=[];
  for(const from of [35,37]){
    const m=run('movie',source,'--from',String(from),'--count','9');const q=await deliver(source,{film:m.file,from,count:9});assert(q.passed);
    dirs.push(q.dir);versions.push(view(q.dir,q.digest,false));
  }
  const [a,b]=versions,idea=text=>notes.add(notes.empty(),a,{id:'one',text,frame:39,category:'sound'});
  const old=idea('保留 </script> 说明'),other=idea('尾音要不要更轻？');
  const fixed=notes.update(old,b,'one','fixed','仅测试已改'),verified=notes.update(fixed,b,'one','verified','仅测试已复核');
  const j=await rounds.merge([await rounds.submit(old,'a','甲',1),await rounds.submit(other,'b','乙',1),await rounds.submit(verified,'a','甲',2)],versions);
  const decision=(op,pick)=>rounds.decide(j,b,{group:'g1',op,pick,by:'edit',round:3,reason:'仅用于测试分歧保留'});
  shared={dirs,versions,j,adopted:await decision('choose',1),separate:await decision('keep')};return shared;
}

test('空白会审可生成离线页，不能签收或归档，不能混用个人模式',async()=>{
  const {dirs,j}=await fixture();const page=run('screen',dirs[1],'--meeting');
  assert(readFileSync(page.file,'utf8').includes('round-room'));assert.equal(page.review.groups[0],0);
  assert.notEqual(exit('screen',dirs[1],'--meeting','--pack'),0);
  await assert.rejects(screen(dirs,false,notes.empty(),false,j),/不能同时/);
  await assert.rejects(screen(dirs,false,null,true,rounds.empty()),/未复核/);
});
test('带分歧的会审只能做技术交付；原稿、处置、投影和进度可独立复算',async()=>{
  const {dirs,j}=await fixture();const q=await screen(dirs,true,null,false,j);
  assert(q.passed&&!q.review.lastVersionClear);assert.equal(q.review.conflicts[1],1);
  assert(!readFileSync(q.file,'utf8').includes('保留 </script>'));
  const d=extract(q.archive.file),m=json(join(d,'index.json'));assert.equal(m.format,'melo-set/3');
  assert.equal(json(join(d,'rounds.json')).sheets.length,3);assert.equal(json(join(d,'notes.json')).items.length,2);
  const progress=json(join(d,'progress.json'));assert.equal(progress.summary[1].submitted,3);
  const v=await verifySet(d,{deep:true,digest:q.digest});assert(v.passed);assert.deepEqual(v.review,q.review);
  await assert.rejects(screen(dirs,false,null,true,j),/未复核/);
  await assert.rejects(screen([dirs[1]],true,null,false,j),/所有批注/);
});
test('只对最后的目标版应用严格复核，未采纳意见与他人原稿仍在包中',async()=>{
  const {dirs,adopted,separate}=await fixture();await assert.rejects(screen(dirs,false,null,true,separate),/未复核/);
  const q=await screen(dirs,true,null,true,adopted);assert(q.review.lastVersionClear);
  const d=extract(q.archive.file);assert.equal(json(join(d,'rounds.json')).sheets.length,3);
  const v=await verifySet(d,{deep:true,digest:q.digest});assert(v.passed&&v.review.lastVersionClear);assert.deepEqual(v.review.unresolved,[1,0]);
  await assert.rejects(screen([...dirs].reverse(),false,null,true,adopted),/未复核/);
});
test('处置记录并行分叉后必须重新确认；重写内部进度与摘要仍会被复算发现',async()=>{
  const {dirs,adopted,separate}=await fixture();const merged=await rounds.merge([adopted,separate]);
  const q=await screen(dirs,true,null,false,merged),d=extract(q.archive.file);
  const p=join(d,'progress.json'),i=join(d,'index.json'),m=json(i),data=json(p);
  assert.equal(data.summary[1].parallel,1);assert.equal(data.clear,false);data.clear=true;writeFileSync(p,JSON.stringify(data));m.progress=sha(readFileSync(p));writeFileSync(i,JSON.stringify(m));
  assert.deepEqual((await verifySet(d,{digest:q.digest})).issues,['index:digest']);
  const forged=await verifySet(d);assert(!forged.passed&&forged.issues.some(s=>s.includes('进度')));
});
test('每轮快照独立累计，回看不泄露后续决定，处置专属轮次也有统计',async()=>{
  const {dirs,versions,adopted}=await fixture();const last=versions.at(-1),f=join(resultDir('rounds-history'),'history.json');
  writeFileSync(f,JSON.stringify(adopted),{flag:'wx'});
  const trace=rounds.timeline(adopted,last);assert.deepEqual(trace.map(q=>q.round),[1,2,3]);
  assert.deepEqual(trace.map(q=>q.posts),[2,1,0]);assert.deepEqual(trace.map(q=>q.clear),[false,false,true]);
  const mid=run('rounds','check',dirs[1],'--through','2','--ledger',f);
  assert(!mid.clear);assert.equal(mid.summary[0].timeline.length,2);assert.equal(mid.summary[0].groups[0].decision,null);
  assert.equal(adopted.decisions.length,1);assert.throws(()=>rounds.through(adopted,0));
});

test('会审命令另存决定，不覆盖输入；旧版未签收不会被新版决定意外关闭',async()=>{
  const {dirs,j}=await fixture();const f=join(resultDir('rounds-cli'),'input.json');writeFileSync(f,JSON.stringify(j),{flag:'wx'});const before=sha(readFileSync(f));
  const q=run('rounds','decide',dirs[1],'--ledger',f,'--group','g1','--action','choose','--pick','1','--by','edit','--round','3','--reason','测试手工确认');
  assert.equal(q.remaining,0);assert.equal(sha(readFileSync(f)),before);
  assert.equal(exit('rounds','check',dirs[0],'--ledger',q.file,'--strict'),2);
  assert(run('rounds','check',dirs[1],'--ledger',q.file,'--strict').clear);
  assert.notEqual(exit('screen',dirs[1],'--rounds',q.file,'--meeting'),0);
});
