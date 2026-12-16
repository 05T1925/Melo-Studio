import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {root,json,sha} from '../lib/registry.mjs';
import {load,picture,raster,validate} from '../lib/scene.mjs';
import {weather} from '../lib/weather.mjs';
import {optics,scanLens} from '../lib/lens.mjs';
import {sampleCloud} from '../lib/particles.mjs';
import {PNG} from 'pngjs';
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

const fjord=join(root,'examples/fjord.json');
test('自然环境只接受实底粒子和完整参数，拒绝空值、越界与隐式转换',()=>{
  const s=json(fjord);assert.deepEqual(s.environment,weather.presets.polar);
  for(const e of Object.values(weather.presets))validate({...s,environment:e});
  for(const env of [null,[],{},false,{...s.environment,wind:-1.01},{...s.environment,rain:1},{...s.environment,water:'0'},{...s.environment,snow:NaN}])assert.throws(()=>validate({...s,environment:env}),/自然环境/);
  assert.throws(()=>validate({...s,transparent:true}),/实底/);
  assert.throws(()=>validate({...s,art:'@ink',lens:undefined}),/实底/);
});
test('落雪密度不重抽既有点位，负风与正风在不可见边缘换行',()=>{
  const s=json(fjord),sample=(f)=>weather.flakes(s,weather.phase(s,f));
  const few=sample(66);s.environment.snow=1;assert.deepEqual(sample(66).slice(0,few.length),few);
  const visible=q=>q.x>=0&&q.y>=0&&q.x<=1&&q.y<=1;
  for(const wind of [-1,0,1]){
    s.environment.wind=wind;let previous=sample(0),wraps=0;
    for(let f=1;f<=s.frames;f++){
      const next=sample(f);
      for(let i=0;i<next.length;i++){
        const a=previous[i],b=next[i];assert.equal(a.id,b.id);
        if(Math.abs(a.x-b.x)>.5||Math.abs(a.y-b.y)>.5){wraps++;assert(!visible(a)&&!visible(b));}
      }
      previous=next;
    }
    assert(wraps>=380);assert.deepEqual(previous,sample(0));
  }
});
test('预设、开关和乱序回访不改点阵；组装顺序是远景、主体、雪幕',async()=>{
  const {s,draw}=await load(fjord),at=f=>picture(s,draw,f),sky=at(96),base=sha(JSON.stringify(s._cloud));
  assert(sky.indexOf('id="night-sky"')<sky.indexOf('id="constellation"'));
  assert(sky.indexOf('id="constellation"')<sky.indexOf('id="snowfall"'));
  for(const id of ['fjord','lake','mirror-traces','sky-curtain','low-mist','snowfall','shore'])assert(sky.includes(`id="${id}"`));
  s.environment={...weather.presets.still};assert(!at(96).includes('id="snowfall"'));
  s.environment={...weather.presets.flurry};assert.notEqual(sha(at(96)),sha(sky));
  delete s.environment;assert(at(96).includes('id="observatory"'));assert(!at(96).includes('id="fjord"'));
  s.environment={...weather.presets.polar};for(const f of [191,0,123,122,74,73,12,11])assert(!/Infinity|NaN/.test(at(f)));
  assert.equal(at(96),sky);assert.equal(sha(JSON.stringify(s._cloud)),base);
});
test('天空、雪、雾和水纹分别可控，零水波下静止的机位与主体不产生水面跳变',async()=>{
  const {s,draw}=await load(fjord);const svg=f=>picture(s,draw,f);
  const layer=(x,id)=>{const start=x.indexOf(`<g id="${id}"`);assert(start>=0);return x.slice(start,x.indexOf('</g>',start));};
  const before=svg(96);s.environment.mist=0;s.environment.aurora=0;s.environment.snow=0;
  const after=svg(96);assert.equal(layer(before,'lake'),layer(after,'lake'));assert.equal(layer(before,'constellation'),layer(after,'constellation'));
  assert(!/id="(?:low-mist|sky-curtain|snowfall)"/.test(after));
  const context={...s,field:sampleCloud(s._cloud,s.particles,96,s.frames),view:optics.view(s,s._rig,96)};
  const lake=f=>layer(weather.render({...context,frame:f}).back,'lake');assert.notEqual(lake(2),lake(30));
  s.environment.water=0;assert.equal(lake(2),lake(30));
});
test('固定镜头与主体时，天空、湖面、镜像及雪幕在虚拟终点精确闭合',async()=>{
  const {s}=await load(fjord);
  for(const environment of Object.values(weather.presets)){
    const context={...s,environment,field:sampleCloud(s._cloud,s.particles,96,s.frames),view:optics.view(s,s._rig,96)};
    const at=frame=>sha(JSON.stringify(weather.render({...context,frame})));
    assert.equal(at(0),at(s.frames));assert.notEqual(at(0),at(s.frames-1));
  }
});
test('归帆横竖方三画幅的导出尺寸、点心、焦点与循环栅格接缝',async()=>{
  const {s,draw}=await load(fjord);
  for(const format of ['landscape','portrait','square']){
    s.lens.format=format;const report=scanLens(s,sampleCloud);assert.equal(report.clippedFrames,0);assert.equal(report.focusOutside,0);
    const images=[190,191,0,1].map(f=>PNG.sync.read(raster(picture(s,draw,f))));
    assert(images.every(x=>x.width===report.width&&x.height===report.height));
    const steps=images.slice(1).map((im,i)=>{const prev=images[i].data;let total=0;for(let k=0;k<prev.length;k+=4)total+=Math.abs(im.data[k+1]-prev[k+1]);return total;});
    assert(steps.every(x=>x>0));assert(steps[1]<1.25*Math.max(steps[0],steps[2]));
  }
});
