import {test} from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {mkdtempSync,writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {root,json,sha,folder} from '../lib/registry.mjs';
import {optics,framing,scanLens} from '../lib/lens.mjs';
import {raster} from '../lib/scene.mjs';
import {PNG} from 'pngjs';
import {plan,load,picture,validate} from '../lib/scene.mjs';
import {sampleCloud} from '../lib/particles.mjs';
const nova=join(root,'examples/nova.json');
function example(){
  const s=json(nova);
  const start={pan:[0,0],zoom:1,roll:0,focus:[0,0,.2]};
  s.lens={ease:'smooth',keys:[{frame:0,...start,bend:.7},{frame:96,pan:[.04,.03],zoom:1.08,roll:3,focus:[.25,.05,0]},{frame:192,...start}]};
  return s;
}
function save(s){
  const file=join(mkdtempSync(join(folder(join(root,'.cache')),'lens-')),'scene.json');
  writeFileSync(file,JSON.stringify(s),{flag:'wx'});return file;
}
const sample=(s,f)=>sampleCloud(s._cloud,s.particles,f,s.frames).coords;
const cli=(...args)=>spawnSync(process.execPath,[join(root,'studio.mjs'),...args],{encoding:'utf8'});

test('弧长与缓动解耦：非均参弯轨在等时间间隔维持近似均距',()=>{
  const scene=example();scene.lens.ease='linear';const rig=optics.compile(scene);
  const pts=Array.from({length:97},(_,i)=>optics.evaluate(rig,i).pan);
  const ds=pts.slice(1).map(([x,y],i)=>Math.hypot(x-pts[i][0],y-pts[i][1]));
  assert(Math.max(...ds)/Math.min(...ds)<1.006);
  assert(Math.abs(optics.evaluate(rig,48).zoom-Math.sqrt(1.08))<1e-10);
  assert.deepEqual(pts.at(-1),scene.lens.keys[1].pan);
});
test('停靠、焦点交接与循环端点不漂移，静止轨道不会除零',()=>{
  const scene=example(),rig=optics.compile(scene),at=f=>optics.evaluate(rig,f);
  for(const key of ['pan','roll','zoom','focus'])assert.deepEqual(at(0)[key],at(192)[key]);
  assert.deepEqual(at(96).focus,[.25,.05,0]);assert(Math.abs(at(96.01).zoom-at(95.99).zoom)<1e-8);
  const saved=at(24.5);at(191);at(1);assert.deepEqual(at(24.5),saved);
  scene.lens.keys[1].pan=[0,0];const still=optics.compile(scene);
  assert.deepEqual(optics.evaluate(still,32).pan,[0,0]);assert.throws(()=>optics.evaluate(rig,193));
});
test('镜头参数拒绝无效数值、缺口、旧母版误用和循环跳切',()=>{
  for(const change of [s=>s.lens.keys[2].roll=90,s=>s.lens.keys[0].frame=1,s=>s.lens.keys[1].frame=0,
    s=>s.lens.keys[1].focus[2]=1,s=>s.lens.keys[1].zoom=NaN,s=>s.lens.keys[1].bend=null,
    s=>s.lens.keys[1].zoom=-1,s=>s.lens.ease='quick',s=>s.lens.keys.pop(),s=>s._rig=true,s=>s.art='@ink']){
    const s=example();change(s);assert.throws(()=>validate(s));
  }
  const s=example();s.loop=false;assert.throws(()=>validate(s));s.lens.keys.at(-1).frame=191;validate(s);
});
test('投影与三维数据分离，轨迹表不进配方，轮廓与点阵共用取景',async()=>{
  const file=save(example()),{s,draw}=await load(file),old=await load(nova);
  assert(!JSON.stringify(s).includes('_rig'));
  for(const f of [0,39,95,96,97,126,191])assert.deepEqual(sample(s,f),sample(old.s,f));
  const frame=f=>sha(picture(s,draw,f));assert.equal(frame(0),sha(picture(old.s,old.draw,0)));
  const middle=frame(96);assert.notEqual(middle,sha(picture(old.s,old.draw,96)));frame(190);assert.equal(frame(96),middle);
  const xy=optics.view(s,s._rig,96).project(s._cloud.points[0].target).slice(0,2).map(v=>+v.toFixed(2));
  assert(picture(s,draw,96).includes('M'+xy.join(' ')));
});
test('镜头诊断按同一像素空间返回构图和焦点，包括出框反例',()=>{
  const s=example(),file=save(s),q=plan(file),res=cli('lens',file,'--frame','96');assert.equal(res.status,0,res.stderr);
  assert.deepEqual(JSON.parse(res.stdout),framing(q,96,sample(q,96)));
  assert.equal(JSON.parse(res.stdout).outside,0);s.lens.keys[1].pan=[1.7,1.7];
  const edge=plan(save(s)),view=framing(edge,96,sample(edge,96));assert.equal(view.outside,view.points);assert(view.margin<0&&!view.focusInFrame);
  assert.notEqual(cli('lens',file,'--frame','192').status,0);assert.notEqual(cli('lens',nova).status,0);
});

const halo=join(root,'examples/halo.json');
const image=(job,f)=>PNG.sync.read(raster(picture(job.s,job.draw,f)));
test('三种输出画幅保留设计锚点，全片逐帧检查主体与焦点不出框',async()=>{
  const job=await load(halo),s=job.s,original=sample(s,108);
  for(const [format,w,h] of [['landscape',1280,720],['portrait',720,1280],['square',720,720]]){
    s.lens.format=format;
    const report=scanLens(s,sampleCloud),png=image(job,108);
    assert.equal(report.clippedFrames,0);assert.equal(report.focusOutside,0);assert(report.minimumMargin>24);
    assert.equal(report.pointFrames,216*1350);assert.equal(png.width,w);assert.equal(png.height,h);
    assert.deepEqual(sample(s,108),original);assert.equal(report.width,w);assert.equal(report.height,h);
    assert(report.seamFocusStep<.1);
  }
});
test('焦点反投影适配旋角、纵深与竖屏，不改变原始焦深',()=>{
  const s=plan(halo);s.lens.format='portrait';
  for(const f of [0,25,82,106,143,178,215]){
    const v=optics.view(s,s._rig,f);
    for(const [x,y,z] of [[41,35,.28],[330,580,-.25],[600,1020,0]]){
      const q=v.project(v.unproject(x,y,z));assert(Math.hypot(x-q[0],y-q[1])<1e-8);assert.equal(q[2],z);
    }
  }
});
test('追光 A/B：亮点确有变化，光域以外和全透明背景不被整体提亮',async()=>{
  const job=await load(halo),{s}=job;s.transparent=true;s.lens.light.aperture=0;
  const before=image(job,108),[x,y]=optics.view(s,s._rig,108).focusXY;
  s.lens.light.glow=0;const after=image(job,108);let changed=0,outside=0;
  for(let i=0;i<before.data.length;i+=4){
    if(before.data.readUInt32BE(i)===after.data.readUInt32BE(i))continue;
    changed++;const p=i/4;
    if(Math.hypot(p%before.width+.5-x,Math.floor(p/before.width)+.5-y)>720*s.lens.light.spread+2)outside++;
  }
  assert(changed>100);assert.equal(outside,0);assert.equal(before.data[3],0);
});
test('局部离焦由焦深控制，关光后可逐像素恢复基线',async()=>{
  const q=await load(halo),s=q.s;const light=s.lens.light;delete s.lens.light;
  const dry=sha(image(q,0).data);s.lens.light={...light,glow:0,aperture:0};assert.equal(sha(image(q,0).data),dry);
  s.lens.light.aperture=1;assert.notEqual(sha(image(q,0).data),dry);
  const hold=sha(image(q,108).data);s.lens.light.aperture=0;assert.equal(sha(image(q,108).data),hold);
});
test('光影和输出画幅异常值拒绝，不对带字版本静默切换画幅',()=>{
  for(const light of [null,{},[],{glow:1,spread:0,aperture:1},{glow:-1,spread:.2,aperture:.6},{glow:1,spread:.2,aperture:2},{glow:.9,spread:.2,aperture:1,unknown:1}]){
    const s=example();s.lens.light=light;assert.throws(()=>validate(s),/光影/);
  }
  const s=example();s.lens.format='stretch';assert.throws(()=>validate(s),/画幅/);
  s.lens.format='portrait';s.layers=[];assert.throws(()=>validate(s),/文字/);
  assert.notEqual(cli('lens',halo,'--frame','11','--scan').status,0);
});
test('编辑镜头只改变取景：序列乱序重复结果稳定、裁切反例能被全片扫描识别',async()=>{
  const job=await load(halo),s=job.s,poster=sha(image(job,108).data);
  for(const f of [0,215,49,50,51,83,84,85,107,109,142,143,144,179,180,181])assert(!/NaN|Infinity/.test(picture(s,job.draw,f)));
  assert.equal(poster,sha(image(job,108).data));
  const damaged=json(halo);damaged.lens.keys[3].pan=[1.7,.4];const q=cli('lens',save(damaged),'--scan');
  assert.equal(q.status,0,q.stderr);const report=JSON.parse(q.stdout);assert(report.clippedFrames>0&&report.focusOutside>0&&report.minimumMargin<0);
});
