import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {readFileSync} from 'node:fs';
import {execFileSync,spawnSync} from 'node:child_process';
import {root,sha,resultDir,json} from '../lib/registry.mjs';
import {store,setup,compile} from '../lib/adapt.mjs';
import {aspectCLI} from '../lib/aspect-cli.mjs';
import {render} from '../lib/aspect-render.mjs';
import {verifySet} from '../lib/suite.mjs';

let fixture;
function input(){
  if(fixture)return fixture;
  const doc=json(join(root,'examples/voyage.json'));
  const first={...doc.clips[1],in:48,out:60,transition:{type:'cut',frames:0},label:'测试 </script> 文本'};
  fixture=store(join(resultDir('format-test'),'movie.json'),{...doc,sources:{[first.source]:doc.sources[first.source]},clips:[first],fade:[0,0],poster:4});
  return fixture;
}
const command=(...args)=>spawnSync(process.execPath,[join(root,'studio.mjs'),'aspect',...args],{encoding:'utf8'});

test('三联页不加载第三方脚本，含同帧编辑、独立导出与当前方法索引',async()=>{
  const page=await aspectCLI(['edit',input()]);const s=readFileSync(page.file,'utf8');
  assert.equal(page.sources,18);assert(!s.includes(root));assert(!s.includes('测试 </script> 文本'));assert(!/<script\s+src/i.test(s));
  for(const id of ['views','recipe','controls','library','scrub','margins'])assert(s.includes(`id="${id}"`));
  for(const [,body] of s.matchAll(/<script>([\s\S]*?)<\/script>/g))new Function(body);
});
test('错误设置先拒绝，不进入渲染流程',async()=>{
  const f=input(),v=await aspectCLI(['plan',f,'--short','360']);
  assert.notEqual(command('edit',f,'--short','360','--layout',v.layout).status,0);
  for(const args of [['plan',f,'--pack'],['plan',f,'--short','333'],['render',f,'--strict']])assert.notEqual(command(...args).status,0);
});
test('只有竖版越界时，严格扫描和渲染都必须停止，不出半套成片',async()=>{
  const f=input(),{plan}=await setup(f);plan.views.tall.clips.moon.x=.32;
  const path=store(join(resultDir('unsafe-layout'),'layout.json'),plan);
  for(const op of ['plan','render']){
    const q=command(op,f,'--layout',path,op==='plan'?'--strict':'--pack');assert.equal(q.status,2,q.stderr);
    const v=JSON.parse(q.stdout);assert.deepEqual(v.versions.map(x=>x.clear),[true,true,false]);assert(!v.renders&&!v.suite);
  }
});
test('画幅计划编译后源文件改变，不允许把结果绑定到旧摘要',async()=>{
  const report=await compile(await setup(input(),{short:360}));assert(report.clear);
  report.versions[0].sourceHash='0'.repeat(64);await assert.rejects(render(report),/发生变化/);
});
test('批量输出尺寸、原始混音、逐帧证据及三版归档都可复核',async()=>{
  const q=await aspectCLI(['render',input(),'--short','360','--pack']);assert(q.passed&&q.suite.passed);
  assert.deepEqual(q.versions.map(v=>[v.width,v.height]),[[640,360],[360,360],[360,640]]);
  assert.equal(sha(readFileSync(q.index)),q.digest);const index=json(q.index);
  for(const [i,r] of q.renders.entries()){
    assert.equal(sha(readFileSync(r.file)),index.versions[i].film);
    assert.equal(sha(readFileSync(join(r.check.dir,'mix.wav'))),index.audio);assert.equal(r.check.checked,12);
    assert.equal(index.versions[i].delivery,r.check.digest);assert.equal(index.versions[i].bounds,sha(readFileSync(q.versions[i].bounds)));
  }
  const dest=resultDir('aspect-unpack');
  execFileSync('python3',['-B','-c',`from zipfile import ZipFile
from pathlib import Path
import sys
with ZipFile(sys.argv[1]) as z:
    assert not z.testzip() and all(p.startswith('Melo-Delivery/') and '..' not in Path(p).parts for p in z.namelist())
    z.extractall(sys.argv[2])`,q.suite.archive.file,dest]);
  const v=await verifySet(join(dest,'Melo-Delivery'),{deep:true,digest:index.set});assert(v.passed);assert.equal(v.versions.length,3);
});
