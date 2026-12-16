import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {root,resultDir,json,sha} from '../lib/registry.mjs';
import {deliver,verify} from '../lib/delivery.mjs';
import {rounds} from '../lib/round-cli.mjs';
import {notes} from '../lib/annotations.mjs';
import {view} from '../lib/evidence-view.mjs';
import {takeCLI} from '../lib/take-cli.mjs';

const run=(...args)=>JSON.parse(execFileSync(process.execPath,[join(root,'studio.mjs'),...args],{encoding:'utf8'}));
let common;
async function fixture(){
  if(common)return common;
  const out=resultDir('take-fixture'),src=join(out,'base.json'),ledger=join(out,'rounds.json');
  const chime={...json(join(root,'examples/chimes.json')),width:192,height:108};
  const recipe={art:'@reel',title:'候选试片',width:192,height:108,fps:chime.fps,poster:8,sources:{bell:chime},clips:[{id:'east',label:'微风',in:31,out:59,source:'bell',gain:.5}]};
  writeFileSync(src,JSON.stringify(recipe),{flag:'wx'});
  const a=run('movie',src,'--from','4','--count','12');
  const base=await deliver(src,{film:a.file,from:4,count:12,frame:8});assert(base.passed);
  const v=view(base.dir,base.digest,false),book=notes.add(notes.empty(),v,{id:'tone',text:'铃响 </script> 保留原文',frame:8,category:'sound'});
  writeFileSync(ledger,rounds.canonical(await rounds.submit(book,'demo','示例',1)),{flag:'wx'});
  const args=[base.dir,'--ledger',ledger];
  const one=run('takes','add',...args,'--id','first','--reason','提高增益','--set','east.gain=.8','--link','g1');
  const two=run('takes','add',...args,'--id','second','--history',one.file,'--reason','降低增益','--set','east.gain=.3','--link','g1');
  common={args:[...args,'--history',two.file],one,two,base,ledger};return common;
}
let batch;
async function renderBoth(){
  const {args}=await fixture();return batch??=await takeCLI(['render',...args,'--id','first','--id','second']);
}
test('命令行：从非零帧段定位会审，另存分支与原稿独立',async()=>{
  const {args,one,two,base}=await fixture();const v=await takeCLI(['list',...args]);
  assert.equal(v.selected,'base');assert.equal(v.issues[0].sources[0].local,39);assert.deepEqual(v.versions,['base','first','second']);
  const next=await takeCLI(['use',...args,'--id','first','--reason','试选']);assert.equal(next.sourceHash,one.sourceHash);
  const back=await takeCLI(['undo',...args.slice(0,3),'--history',next.file,'--reason','还原']);
  assert.equal(back.sourceHash,base.sourceHash);assert.equal(sha(readFileSync(two.file)),two.digest);assert((await verify(base.dir)).passed);
});
test('摘要和母版锁定，不接受换会审或无效参数',async()=>{
  const {args,two,base}=await fixture();await assert.rejects(takeCLI(['check',...args,'--digest','0'.repeat(64)]),/摘要/);
  await assert.rejects(takeCLI(['check',base.dir,'--history',two.file]),/母版或会审/);
  await assert.rejects(takeCLI(['add',...args,'--id','new','--set','east.gain=','--reason','空值']),/格式/);
  await assert.rejects(takeCLI(['render',...args]),/候选编号/);
});
test('对比台嵌入内置绘图与转义后的投稿，保持独立可解析',async()=>{
  const {args}=await fixture(),p=await takeCLI(['edit',...args]);const html=readFileSync(p.file,'utf8');
  assert.equal(p.candidates,2);assert(!html.includes('铃响 </script>'));assert.match(html,/id="wipe"/);assert(!html.includes(root));
  for(const [,code] of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(code);
});
test('同画异声批量复用全部源帧，两个候选分别实片核对',async()=>{
  const v=await renderBoth();assert(v.passed);const [a,b]=v.results;
  assert.equal(b.reused,12);assert.equal(a.rendered,12);assert.equal(b.delivery.checked,12);assert.equal(b.delivery.range.from,4);
  assert.notEqual(sha(readFileSync(join(a.delivery.dir,'mix.wav'))),sha(readFileSync(join(b.delivery.dir,'mix.wav'))));
  assert.deepEqual(readFileSync(join(a.delivery.dir,'poster.png')),readFileSync(join(b.delivery.dir,'poster.png')));
});
test('错误候选和错误帧段不能回送',async()=>{
  const {args,one}=await fixture(),[a]=(await renderBoth()).results;
  await assert.rejects(takeCLI(['send',...args,'--id','second','--delivery',a.delivery.dir]),/不属于/);
  const short=run('movie',one.scene,'--from','4','--count','8');const q=await deliver(one.scene,{film:short.file,from:4,count:8,frame:8});
  await assert.rejects(takeCLI(['send',...args,'--id','first','--delivery',q.dir]),/区间/);
});
test('正确候选可独立送审，回执可追溯，保留未决原文而不自动选用',async()=>{
  const {args,ledger,two}=await fixture(),[a]=(await renderBoth()).results;
  const v=await takeCLI(['send',...args,'--id','first','--delivery',a.delivery.dir,'--pack']);
  assert(v.passed&&v.deep&&!v.review.lastVersionClear);assert.deepEqual(json(v.ledger),json(ledger));assert.equal(v.versions.length,2);
  const t=json(v.ticket);assert.equal(t.selected,'base');assert.equal(t.set,v.digest);assert.equal(t.delivery,a.delivery.digest);assert.equal(t.history,two.digest);
});
