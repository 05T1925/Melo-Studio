import {test} from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {root,json} from '../lib/registry.mjs';
import {plan} from '../lib/scene.mjs';
import {anchors} from '../lib/ink.mjs';
import {defaults,compileCloud,sampleCloud} from '../lib/particles.mjs';
const seal=join(root,'examples/seal.json'),mark=join(root,'examples/mark.json');
const sample=(s,c,f)=>sampleCloud(compileCloud(s,c),c,f,s.frames);
const run=(...args)=>spawnSync(process.execPath,[join(root,'studio.mjs'),...args],{encoding:'utf8'});

test('五段原笔迹保持归一坐标，任意跳转和全部停留帧都不漂移',()=>{
  const s=plan(seal),c=defaults('crown',256,s.frames),cloud=compileCloud(s,c),snapshot=JSON.stringify(cloud);
  const goal=anchors(s,c.stroke,c.count),at=f=>sampleCloud(cloud,c,f,s.frames).coords;
  assert.equal(goal.subpaths.length,5);assert.deepEqual(cloud.subpaths,goal.subpaths);
  const reference=at(31);
  for(const f of [127,c.keys[1],0,20,c.keys[2],143])assert(at(f).flat().every(Number.isFinite));
  assert.deepEqual(at(31),reference);assert.equal(JSON.stringify(cloud),snapshot);
  for(let i=c.keys[1];i<=c.keys[2];i++)assert.deepEqual(at(i),goal.positions);
  assert.throws(()=>at(-1));assert.throws(()=>at(s.frames));
});
test('球面半径、极区、种子、点号和分段不受回放顺序影响',()=>{
  const s=plan(mark),c={...defaults('star',1024,s.frames),depth:1};
  const initial=sample(s,c,0).coords;
  assert.equal(new Set(initial.map(x=>x.join(','))).size,c.count);
  for(const pos of initial)assert(Math.abs(Math.hypot(...pos)-c.radius)<1e-12);
  assert.deepEqual(initial,sample(s,c,0).coords);
  const alt=plan(mark);alt.seed++;
  assert.notDeepEqual(initial,sample(alt,c,0).coords);
  assert.deepEqual(sample(s,c,c.keys[2]).coords,sample(alt,c,c.keys[2]).coords);
});
test('静态邻接三维复核：逐边与穷举结果一致，同一抬笔段且每点度不超过三',()=>{
  const s=plan(seal),c=defaults('crown',256,s.frames),{points,edges,span}=compileCloud(s,c);
  const dist=(p,q)=>(p.x-q.x)**2+(p.y-q.y)**2+(p.z-q.z)**2;
  const degree=Array(c.count).fill(0),expected=[];
  for(const p of points){
    const neighbors=points.filter(q=>p.id<q.id&&p.part===q.part&&dist(p,q)<=span**2).sort((a,b)=>dist(a,p)-dist(b,p)||a.id-b.id);
    for(const q of neighbors)if(degree[p.id]<3&&degree[q.id]<3){expected.push([p.id,q.id]);degree[p.id]++;degree[q.id]++;}
  }
  assert(edges.length>0);assert.deepEqual(edges,expected);assert(Math.max(...degree)<=3);
});
test('4096 点不做全量两两测距；拒绝过量点、无效键、越界形状和非法数值',()=>{
  const s=plan(mark),c=defaults('m-outer',4096,s.frames),p=compileCloud(s,c);
  assert(p.candidates<c.count*(c.count-1)/20);assert.equal(p.points.length,4096);
  for(const bad of [{count:4097},{stroke:'missing'},{keys:[0,1,2,s.frames]},{keys:[0,8,8,85]},{radius:.8},{size:NaN},{turns:Infinity},{links:1},{depth:-1},{bad:true}])assert.throws(()=>compileCloud(s,{...c,...bad}));
  assert.throws(()=>defaults('x',24,3));assert.throws(()=>compileCloud(plan(seal),defaults('crown',3,144)));
});
test('单帧导出可回读，错误帧和未指定笔画不能生成快照',()=>{
  const res=run('cloud',seal,'--stroke','crown','--points','24','--frame','72');assert.equal(res.status,0,res.stderr);
  const out=JSON.parse(res.stdout),q=json(out.file);assert.equal(q.format,'melo-cloud/1');assert.equal(q.frame,72);
  assert.deepEqual(q.positions,anchors(plan(seal),'crown',24).positions);assert.equal(q.subpaths.length,5);
  assert.notEqual(run('cloud',seal,'--stroke','crown','--frame','144').status,0);assert.notEqual(run('cloud',seal).status,0);
});
