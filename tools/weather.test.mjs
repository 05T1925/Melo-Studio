import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {root} from '../lib/registry.mjs';
import {field,probeField} from '../lib/field.mjs';
const example=join(root,'examples/halo.json');
const run=(...args)=>spawnSync(process.execPath,[join(root,'studio.mjs'),...args],{encoding:'utf8'});
const spec={seed:9371,frames:216};

test('周期场：空间负坐标、跨整周与虚拟终点一致，末帧仍在运动',()=>{
  const src=field.compile(0),sample=t=>field.at(src,t,144);
  for(const [x,y] of [[.125,-.5],[0,0],[-.75,.75],[.5,1]]){
    const p=sample(0)(x,y);assert.deepEqual(sample(144)(x,y),p);
    assert.deepEqual(sample(0)(x-4,y+3),p);assert.notDeepEqual(sample(143)(x,y),p);
  }
});
test('同一相位与帧率无关，反向跳转不改变样本，显式种子控制相位',()=>{
  const source=field.compile(spec.seed),get=(f,n)=>field.at(source,f,n)(.38,.62);
  const q=get(17,120);get(119,120);get(0,120);assert.deepEqual(q,get(34,240));assert.deepEqual(q,get(17,120));
  assert.notDeepEqual(q,field.at(field.compile(spec.seed+1),17,120)(.38,.62));
  assert.notDeepEqual(q,field.at(field.compile(0xffffffff),17,120)(.38,.62));
});
test('旋转梯度的数值散度接近零，峰值受控且空间不退化',()=>{
  const source=field.compile(spec.seed),epsilon=1e-6;let peak=0;
  for(const f of [0,1,43,108,215,216]){
    const get=field.at(source,f,216);
    for(let i=0;i<64;i++){
      const x=i/64,y=i*.37;
      const div=(get(x+epsilon,y).windX-get(x-epsilon,y).windX+get(x,y+epsilon).windY-get(x,y-epsilon).windY)/(2*epsilon);
      const {noise,windX,windY}=get(x,y);assert(Math.abs(div)<1e-6);assert(Math.abs(noise)<=1);
      peak=Math.max(peak,Math.hypot(windX,windY));
    }
  }
  assert(peak>.25&&peak<=1);
});
test('循环接缝不仅值闭合，两侧时间导数也衔接',()=>{
  const src=field.compile(194),p=f=>field.at(src,f,180)(.27,.94),e=.001;
  for(const k of ['noise','windX','windY'])assert(Math.abs((p(e)[k]-p(0)[k])/e-(p(180)[k]-p(180-e)[k])/e)<.00003);
  const q=probeField(spec,0,true);assert(q.closed);assert(q.seamStep>0&&q.seamStep<=q.peakStep);
});
test('拒绝隐式类型、无效坐标与越界时间；命令行网格和全片扫描互斥',()=>{
  for(const n of [false,null,-1,2**32,'1',NaN,.1])assert.throws(()=>field.compile(n));
  const src=field.compile(1);assert.throws(()=>field.at(src,1,0));assert.throws(()=>field.at(src,-1,10));
  assert.throws(()=>field.at(src,0,50)(0,Infinity));assert.throws(()=>probeField(spec,spec.frames));
  const q=run('field',example,'--frame','72');assert.equal(q.status,0,q.stderr);assert.equal(JSON.parse(q.stdout).samples.length,48);
  assert(JSON.parse(run('field',example,'--scan').stdout).closed);
  assert.notEqual(run('field',example,'--scan','--frame','0').status,0);assert.notEqual(run('field',example,'--frame','216').status,0);
});
