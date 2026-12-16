import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {PNG} from 'pngjs';
import {root,json,sha} from '../lib/registry.mjs';
import {load,picture,plan,trace,raster,validate} from '../lib/scene.mjs';
import {compileInk,anchors,lineScene} from '../lib/ink.mjs';
import {compileMorph,pose,bake} from '../lib/morph.mjs';
const flight=join(root,'examples/flight.json');
const cli=(...args)=>spawnSync(process.execPath,[join(root,'studio.mjs'),...args],{encoding:'utf8'});
const command=(...args)=>{const v=cli(...args);assert.equal(v.status,0,v.stderr);return JSON.parse(v.stdout);};
function sample(d,target,align='auto'){
  const s={art:'@ink',title:'形变',width:300,height:160,fps:24,frames:96,seed:1,loop:false,transparent:true,
    palette:['#fffafa','#214040','#c0412c','#84cfc3'],shots:[{from:0,to:96,label:'运动'}],
    strokes:[{id:'a',d,start:0,end:20,color:1,width:6}],
    morph:{start:24,end:72,ease:'smooth',dust:0,targets:[{id:'a',d:target,align,width:16}]}};
  validate(s);s._ink=compileInk(s);s._morph=compileMorph(s);return s;
}
test('绕向和闭环起点改变时保持同一正方形，起点不沿边游走',()=>{
  const s=sample('M20 20 H120 V120 H20 Z','M120 120 V20 H20 V120 Z');
  const part=s._morph[0].parts[0];assert(part.closed&&part.reversed);assert.equal(part.shift,.5);
  for(const f of [24,25,37,48,71,72]){
    const g=pose(s,f).groups[0].paths[0];assert.deepEqual(g[0],g.at(-1));
    for(const [x,y] of g)assert(Math.min(Math.abs(x-20),Math.abs(x-120),Math.abs(y-20),Math.abs(y-120))<1e-6);
  }
});
test('先后两段分别配对，保留折角、每次抬笔以及透明间隙',()=>{
  const s=sample('M10 30H80 M200 55H280','M80 90H44V61H10 M200 110H280');
  const at=f=>pose(s,f).groups[0];assert.equal(at(48).width,11);assert.equal(at(48).paths.length,2);
  const first=at(72).paths[0];assert.deepEqual(first[0],[10,61]);assert(first.some(([x,y])=>Math.hypot(x-44,y-90)<1e-6));
  const im=PNG.sync.read(raster(picture(s,lineScene,48)));
  for(let y=0;y<im.height;y++)assert.equal(im.data[4*(y*im.width+145)+3],0);
});
test('锁定方向时拒绝会在中途完全坍缩的两条线，自动方向可通过',()=>{
  const a='M10 50H180',b='M180 50H10';assert.throws(()=>sample(a,b,'order'),/退化/);
  const s=sample(a,b);assert(s._morph[0].parts[0].reversed);assert.equal(pose(s,48)._ink[0].length,170);
});
test('形变参数拒绝错配、片外、非法目标、伪造缓存和不支持的铺色输入',()=>{
  for(const bad of ['M0 10H40 M50 20H90','M0 0H30V30Z','M1 1','M1 1H40 M0 0'])assert.throws(()=>sample('M10 10H20',bad));
  for(const patch of [{start:1},{end:192},{ease:'opaque'},{dust:1.4},{targets:[]},{targets:[{id:'unknown',d:'M0 0H2'}]}]){
    const s=plan(flight);Object.assign(s.morph,patch);assert.throws(()=>compileMorph(s));
  }
  const s=json(flight);for(const patch of [{_morph:{}},{loop:true},{washes:[{d:'<path>',opacity:1,color:1}]},{washes:[{d:'M0 0H10',opacity:2,color:1}]}])assert.throws(()=>validate({...s,...patch}));
  assert.throws(()=>pose(plan(flight),192));
});
test('原笔、中间态与目标乱序复现，不改样本、原始锚点及非参与笔画',async()=>{
  const {s,draw}=await load(flight),svg=f=>picture(s,draw,f),ref=sha(svg(97)),cfg=JSON.stringify(s),a=anchors(s,'upper',100);
  assert(!cfg.includes('_morph'));assert(!svg(68).includes('id="ink-dust"'));assert(svg(97).includes('id="ink-dust"'));assert(!svg(126).includes('id="ink-dust"'));
  for(const f of [0,191,67,68,69,125,126,127])assert(!/Infinity|NaN/.test(svg(f)));
  assert.equal(sha(svg(97)),ref);assert.equal(trace(flight,97).mix,.5);assert.equal(trace(flight,126).mix,1);
  assert.deepEqual(anchors(s,'upper',100),a);assert.equal(JSON.stringify(s),cfg);
  assert.equal(pose(s,100)._ink[0],s._ink[0]);assert.equal(pose(s,97).groups.length,4);
  const target=bake(s,126);target._ink=compileInk(target);
  const points=anchors(target,'upper',100);assert.notDeepEqual(points.positions,a.positions);
  assert.equal(points.positions.length,a.positions.length);
});
test('源角与目标角共存，时间轴单调；所有中间帧的宽度与坐标均有限',()=>{
  const s=plan(flight);let last=0;
  for(let f=0;f<s.frames;f++){
    const p=pose(s,f);assert(p.mix>=last&&p.mix<=1);last=p.mix;
    for(const g of p.groups){assert(Number.isFinite(g.width)&&g.width>0);for(const line of g.paths)for(const [x,y] of line)assert(x>0&&x<s.width&&y>0&&y<s.height);}
  }
  assert.equal(last,1);
});
test('完整字形与鹤形可分别转为独立复合路径，再转点阵且不覆盖输入',()=>{
  const original=readFileSync(flight);
  for(const [op,flag,value,count] of [['morph','--frame','126',4],['outline','--layer','title',18]]){
    const out=command(op,flight,flag,value,'--join');assert.deepEqual(out.strokes,[{id:'subject',parts:count}]);
    const scene=plan(out.file);assert(!scene.morph&&!scene.washes&&!scene.layers);
    const result=command('particleize',out.file,'--stroke','subject','--points','900');assert.equal(result.parts,count);
    const t=plan(result.file);assert.deepEqual(t._cloud.points.map(q=>q.target),anchors(scene,'subject',900).positions);
    for(const [i,j] of t._cloud.edges)assert.equal(t._cloud.points[i].part,t._cloud.points[j].part);
  }
  assert(readFileSync(flight).equals(original));assert.notEqual(cli('outline',flight,'--layer','missing').status,0);
  assert.notEqual(cli('morph',flight,'--frame','192').status,0);
});
