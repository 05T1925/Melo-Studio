import {test} from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {root,json} from '../lib/registry.mjs';
import {plan,load,picture,raster,validate} from '../lib/scene.mjs';
import {readFileSync,mkdtempSync,writeFileSync} from 'node:fs';
import {PNG} from 'pngjs';
import {folder,sha} from '../lib/registry.mjs';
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

const nova=join(root,'examples/nova.json');
test('星潮鲸歌：母版重建、乱序回访、三维快照与正式构图一致',async()=>{
  const {s,draw}=await load(nova);const at=i=>picture(s,draw,i),before=at(56);
  assert(!JSON.stringify(s).includes('_cloud'));assert(!JSON.stringify(s).includes('_ink'));
  assert(at(0).includes('id="star-web"'));assert(at(s.poster).includes('id="silhouette"'));
  assert(!at(0).includes('id="silhouette"'));assert(!at(s.poster).includes('id="star-web"'));
  assert.equal(sha(at(56)),sha(before));
  const result=run('cloud',nova,'--frame','56');assert.equal(result.status,0,result.stderr);
  const data=json(JSON.parse(result.stdout).file);
  assert.deepEqual(data.positions,sampleCloud(s._cloud,s.particles,56,s.frames).coords);
  assert.deepEqual(data.config,s.particles);assert.deepEqual(data.edges,s._cloud.edges);
  assert.equal(s._cloud.subpaths.length,18);
});
test('短片全部帧的投影不越界，跨缝空间运动与相邻帧一致',()=>{
  const s=plan(nova),at=i=>sampleCloud(s._cloud,s.particles,i,s.frames).coords;
  const step=(a,b)=>a.reduce((v,p,i)=>v+Math.hypot(...p.map((x,k)=>x-b[i][k])),0)/a.length;
  for(let i=0;i<s.frames;i++)for(const [x,y,z] of at(i)){
    const k=Math.min(s.width,s.height)/(1-.72*z);
    assert(k>0&&Math.abs(k*x)<s.width/2&&Math.abs(k*y)<s.height/2);
  }
  const seam=step(at(s.frames-1),at(0));assert(seam>0);
  for(const distance of [step(at(0),at(1)),step(at(s.frames-2),at(s.frames-1))])assert(Math.abs(seam/distance-1)<.05);
});
test('场景识别：拒绝伪造内部缓存、错配笔画、越界海报和无效粒子字段',()=>{
  const s=json(nova);for(const patch of [{_cloud:{}},{strokes:[]},{strokes:[null]},{particles:null},{poster:s.frames},{art:'@ink'},{particles:{...s.particles,stroke:'missing'}}])assert.throws(()=>validate({...s,...patch}));
  const x=plan(mark);x._ink[0].parts[0].points[0][0]=-9999;
  assert.throws(()=>compileCloud(x,defaults('west-arc',48,x.frames)),/超出画幅/);
});
test('旧笔画独立成片：不导入自定义代码或传递未知字段，不覆盖输入',async()=>{
  const d=mkdtempSync(join(folder(join(root,'.cache')),'nova-')),src=join(d,'base.json');
  const s=json(seal);s.art='no-run.mjs';s.strokes.find(x=>x.id==='crown').extra='local-only';
  writeFileSync(src,JSON.stringify(s));writeFileSync(join(d,'no-run.mjs'),'throw Error("do not import")');
  const res=run('particleize',src,'--stroke','crown','--points','120');assert.equal(res.status,0,res.stderr);
  const summary=JSON.parse(res.stdout);assert.equal(summary.parts,5);assert.equal(summary.points,120);
  assert.equal(readFileSync(src,'utf8'),JSON.stringify(s));assert(!readFileSync(summary.file,'utf8').includes('local-only'));
  const job=await load(summary.file);assert.equal(job.s.art,'@particles');assert.equal(job.s.strokes.length,1);
  assert.deepEqual(job.s._cloud.points.map(p=>p.target),anchors(plan(src),'crown',120).positions);
});
test('透明 PNG 不烘焙背景且关闭连线不改变点位置',async()=>{
  const {s,draw}=await load(nova);s.transparent=true;const svg=picture(s,draw,0),p=PNG.sync.read(raster(svg));
  assert.equal(p.data[3],0);assert(p.data.some((x,i)=>i%4===3&&x>120));
  const before=sampleCloud(s._cloud,s.particles,0,s.frames).coords;
  s.particles.links=false;assert(!picture(s,draw,0).includes('id="star-web"'));
  assert.deepEqual(before,sampleCloud(s._cloud,s.particles,0,s.frames).coords);
});
test('原版预设支持更小竖屏空间投影，色板和节拍仍可回读',async()=>{
  const v=json(nova);v.width=360;v.height=640;
  const file=join(mkdtempSync(join(folder(join(root,'.cache')),'portrait-')),'scene.json');
  v.strokes[0].d='M180 122 Q314 308 180 516 Q46 308 180 122 Z';v.particles.count=192;
  writeFileSync(file,JSON.stringify(v));const {s,draw}=await load(file);
  const p=PNG.sync.read(raster(picture(s,draw,100)));assert.equal(p.width,360);assert.equal(p.height,640);
  assert.equal(s._cloud.points.length,192);assert.deepEqual(s.particles.keys,v.particles.keys);
});
