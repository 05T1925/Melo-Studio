import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {spawnSync,execFileSync} from 'node:child_process';
import {root,resultDir,json,sha} from '../lib/registry.mjs';
import {store} from '../lib/adapt.mjs';
import {captionCLI} from '../lib/caption-cli.mjs';
import {verifySet} from '../lib/suite.mjs';

const folder=resultDir('subtitle-test'),doc=json(join(root,'examples/voyage.json'));
const clip={...doc.clips[1],label:'试看 </script> 文本',in:90,out:114,transition:{type:'cut',frames:0}};
const file=store(join(folder,'clip.json'),{...doc,clips:[clip],sources:{[clip.source]:doc.sources[clip.source]},poster:9,fade:[0,0]});
const seed={...json(join(root,'examples/captions.json')),clock:null,frames:24,minSeconds:.5,cues:[{id:'bell',from:2,to:22,mode:'word',beats:[[2,'风过'],[10,'月明']]}]};
const track=store(join(folder,'track.json'),seed);
const args=[file,'--track',track,'--short','360'];
const digest=f=>sha(readFileSync(f));
const run=(...a)=>spawnSync(process.execPath,[join(root,'studio.mjs'),'caption',...a],{encoding:'utf8'});

test('编排完成后锁定剪辑时钟，同一轨道可重新生成所有旁挂和配方',async()=>{
  const v=await captionCLI(['plan',...args]);assert(v.clear);assert.equal(json(v.track).clock,v.clock);
  const next=await captionCLI(['plan',file,'--track',v.track,'--layout',v.layout]);
  for(const key of ['file','vtt','srt','reading'])assert.deepEqual(v.versions.map(q=>digest(q[key])),next.versions.map(q=>digest(q[key])));
  assert.equal(json(track).clock,null);
});
test('字幕编辑页带三画幅、轨道、检查与引用入口，不嵌入本机路径',async()=>{
  const v=await captionCLI(['edit',...args]),html=readFileSync(v.file,'utf8');assert(v.clear&&v.sources>=18);
  for(const key of ['words','dock','checks','srt','vtt','library','active','undo'])assert(html.includes(`id="${key}"`));
  assert(!html.includes('试看 </script> 文本')&&!html.includes(root));for(const [,s] of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(s);
});
test('读速超限阻断整批输出，保留诊断，不改变输入或自动删字',()=>{
  const fast=store(join(folder,'fast.json'),{...seed,maxCps:1}),before=digest(fast);
  for(const [op,k] of [['plan','--strict'],['render','--pack']]){
    const p=run(op,file,'--track',fast,k);assert.equal(p.status,2,p.stderr);
    const v=JSON.parse(p.stdout);assert(!v.passed&&!v.renders&&!v.suite);assert(v.versions.every(j=>json(j.reading).report[0].issues.includes('speed')));
  }
  assert.equal(before,digest(fast));assert.notEqual(run('edit',...args,'--pack').status,0);
});
test('放不下不截断；轨道时钟错位时拒绝换源',async()=>{
  const a=structuredClone(seed);a.views.tall.columns=4;a.cues[0].beats=[[2,'这行文字一定超过两个四字行']];a.maxCps=30;
  const fail=await captionCLI(['plan',file,'--track',store(join(folder,'overflow.json'),a)]);
  assert(!fail.clear);assert.equal(fail.versions[2].file,null);assert(!fail.versions[2].vtt);
  const changed=store(join(folder,'other.json'),{...json(file),clips:[{...clip,in:91,out:115}]});
  await assert.rejects(captionCLI(['plan',changed,'--track',fail.track]),/时钟/);
});
test('实片带字幕可迁移，摘要覆盖每份旁挂、读速报告和实际帧',async()=>{
  const v=await captionCLI(['render',...args,'--pack']);assert(v.passed&&v.suite.passed);const trace=json(v.index);
  assert.equal(trace.format,'melo-caption-render/1');assert.equal(trace.track,digest(v.track));
  for(const [i,s] of v.versions.entries()){
    for(const k of ['vtt','srt','reading'])assert.equal(trace.versions[i][k],digest(s[k]));
    assert.equal(v.renders[i].check.checked,24);assert.equal(trace.audio,digest(join(v.renders[i].check.dir,'mix.wav')));
    assert(readFileSync(join(v.renders[i].check.dir,'poster.svg'),'utf8').includes('id="melo-caption"'));
  }
  const dest=resultDir('caption-cold');execFileSync('python3',['-B','-c',`from zipfile import ZipFile
from pathlib import Path
import sys
with ZipFile(sys.argv[1]) as z:
    assert not z.testzip() and all(n.startswith('Melo-Delivery/') and '..' not in Path(n).parts for n in z.namelist())
    z.extractall(sys.argv[2])`,v.suite.archive.file,dest]);
  const check=await verifySet(join(dest,'Melo-Delivery'),{deep:true,digest:trace.set});assert(check.passed);assert.equal(check.versions.length,3);
});
