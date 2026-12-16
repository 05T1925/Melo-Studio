import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {root,sha,json,resultDir} from '../lib/registry.mjs';
import {deliver} from '../lib/delivery.mjs';
import {notes} from '../lib/annotations.mjs';
import {view} from '../lib/evidence-view.mjs';
import {screen,verifySet} from '../lib/suite.mjs';
import {difference,revision} from '../lib/revision.mjs';
import {screenPage} from '../lib/screening.mjs';

const run=(...args)=>JSON.parse(execFileSync(process.execPath,[join(root,'studio.mjs'),...args],{encoding:'utf8'}));
function unpack(path){
  const out=resultDir('revision-test');
  execFileSync('python3',['-B','-c',`from zipfile import ZipFile
from pathlib import Path
import sys
with ZipFile(sys.argv[1]) as z:
    assert not z.testzip() and len(set(z.namelist()))==len(z.namelist())
    assert all(n.startswith('Melo-Delivery/') and '..' not in Path(n).parts for n in z.namelist())
    z.extractall(sys.argv[2])`,path,out]);return join(out,'Melo-Delivery');
}
let shared;
async function setup(){
  if(shared)return shared;
  const q={...json(join(root,'examples/chimes.json')),width:192,height:108},dirs=[],views=[];
  for(const [i,from] of [39,41,41].entries()){
    const f=join(resultDir('revision-src'),'scene.json');
    const data=structuredClone(q);if(i===2){data.palette[0]='#5D2706';data.sound.master=.16;}
    writeFileSync(f,JSON.stringify(data),{flag:'wx'});
    const m=run('movie',f,'--from',String(from),'--count','10'),d=await deliver(f,{film:m.file,from,count:10});
    assert(d.passed);dirs.push(d.dir);views.push(view(d.dir,d.digest,false));
  }
  const initial=notes.add(notes.empty(),views[0],{id:'sky',category:'picture',frame:42,text:'保留 </script> 原文，不插入标签',rect:[0,.05,.8,.23]});
  const mapped=notes.update(initial,views[2],'sky','bind','改色后手动确认帧',42);
  const fixed=notes.update(mapped,views[2],'sky','fixed','调整夜空和主音量');
  const signed=notes.update(fixed,views[2],'sky','verified','仅限验收夹具的状态测试');
  shared={dirs,views,initial,fixed,signed};return shared;
}

test('区域边界换算及像素均差：忽略框外内容，不强配不同尺寸',()=>{
  const a={w:4,h:2,bytes:Buffer.alloc(24)},b={...a,bytes:Buffer.from(a.bytes)};b.bytes[0]=90;
  assert.equal(difference(a,b,[.5,0,.5,1]).mae,0);assert.equal(difference(a,b,[0,0,.25,.5]).mae,30);
  assert.equal(difference(a,{...b,w:2}),null);assert.equal(difference(a,null),null);
});
test('实际解码的修订区域与音量变化必须按片段绝对帧比较，替换后不自动对齐',async()=>{
  const {dirs,views,initial,fixed}=await setup();const r=revision(dirs,views,initial,true);
  assert.equal(r.summary[1].rows[0].frame,42);assert.equal(r.summary[2].rows[0].status,'replaced');
  assert.equal(r.summary[2].rows[0].previous,null);
  const report=revision(dirs,views,fixed,true),last=report.summary[2].rows[0];
  assert.equal(last.match,'manual');assert(last.previous.visual.mae>0);assert(last.previous.rmsChange<0);
  assert.equal(last.previous.rmsBefore,views[1].rows[1].audio.rms);assert(!report.clear);
});
test('带批注的技术包可供复看，严格模式只检查最后版本，不能把已修订当作已复核',async()=>{
  const {dirs,views,initial,fixed,signed}=await setup();
  await assert.rejects(screen(dirs,false,fixed,true),/未复核/);
  await assert.rejects(screen(dirs,false,notes.empty(),true),/未复核/);
  await assert.rejects(screen(dirs.slice(1),true,initial),/所有批注/);
  const pending=await screen(dirs,true,fixed);assert(!pending.review.lastVersionClear);
  const saved=unpack(pending.archive.file),p=await verifySet(saved,{deep:true,digest:pending.digest});
  assert(p.passed&&!p.review.lastVersionClear);assert.equal(p.review.unresolved,1);
  const strict=await screen(dirs,true,signed,true);assert.deepEqual(strict.review.unresolved,[1,1,0]);
  const d=unpack(strict.archive.file),a=await verifySet(d,{deep:true,digest:strict.digest});assert(a.passed&&a.review.lastVersionClear);
  const page=readFileSync(join(d,'screen.html'),'utf8');assert(page.includes('ann-layer')&&!page.includes('保留 </script>'));
  assert.equal(json(join(d,'index.json')).format,'melo-set/2');
  const f=join(d,'notes.json');writeFileSync(f,JSON.stringify(fixed));assert(!(await verifySet(d)).passed);
  assert.equal(views[0].digest,sha(readFileSync(join(dirs[0],'manifest.json'))));
});
test('改写差异和内部摘要后，独立总摘要与深度重算各自拒绝错误结果',async()=>{
  const {dirs,fixed}=await setup(),q=await screen(dirs,true,fixed),d=unpack(q.archive.file);
  const file=join(d,'revision.json'),idx=join(d,'index.json'),r=json(file),m=json(idx);
  r.summary[2].rows[0].visual.mae=999;writeFileSync(file,JSON.stringify(r));m.revision=sha(readFileSync(file));writeFileSync(idx,JSON.stringify(m));
  assert(!(await verifySet(d,{digest:q.digest})).passed);assert((await verifySet(d,{deep:true})).issues.includes('revision:replay'));
});
test('不附批注保持旧式精简目录，1.9 页仍可按原总清单重验',async()=>{
  const {dirs,views}=await setup(),q=await screen([dirs[0]],true),d=unpack(q.archive.file),idx=join(d,'index.json'),m=json(idx);
  assert.equal(m.format,'melo-set/1');assert(!m.notes&&!m.revision);
  const legacy=screenPage([view(dirs[0],views[0].digest)],'1.9.0',true);
  assert(!legacy.includes('ann-layer'));m.version='1.9.0';m.page=sha(legacy);
  writeFileSync(join(d,'screen.html'),legacy);writeFileSync(idx,JSON.stringify(m));assert((await verifySet(d,{deep:true})).passed);
});
