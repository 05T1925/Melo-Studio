import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {root,json,resultDir} from '../lib/registry.mjs';
import {load,picture,raster,prepare} from '../lib/scene.mjs';
import {aspects as api,createAspects} from '../lib/aspects.mjs';
import {setup,compile,measure,store,signature,soundtrack} from '../lib/adapt.mjs';
import {aspectCLI} from '../lib/aspect-cli.mjs';
const src=join(root,'examples/voyage.json');
let cache;
const open=async()=>cache??=await setup(src);
const make=async(ctx,k,plan=ctx.plan)=>{
  const data=api.compose(ctx.doc,ctx.hash,plan,k);
  const file=store(join(resultDir('aspect-test'),'recipe.json'),data.doc);
  return {...data,job:await load(file)};
};
test('三画幅比例、独立素材及非等比背景重排不改节奏',async()=>{
  const ctx=await open(),{doc}=ctx,original=JSON.stringify(doc);
  for(const [i,k] of api.formats.entries()){
    const {job,doc:d}=await make(ctx,k);const next=job.s._edit;
    assert.deepEqual([d.width,d.height],[[1280,720],[720,720],[720,1280]][i]);
    assert.equal(signature(next.timeline),signature(ctx.timeline));
    assert.deepEqual(next.bank.harbour.s._cloud,ctx.job.s._edit.bank.harbour.s._cloud);
    assert.deepEqual(d.sources.paper.layers.map(l=>l.keys),doc.sources.paper.layers.map(l=>l.keys));
    if(i){assert.notDeepEqual(d.sources.paper.arrange.hero,d.sources.paper.arrange.hills);assert.notDeepEqual(d.sources.paper.layers[0].at,doc.sources.paper.layers[0].at);}
  }
  assert.equal(JSON.stringify(doc),original);
});
test('内嵌原稿与生成版完整混音逐样本一致',async()=>{
  const ctx=await open(),a=soundtrack(ctx.job.s._edit);assert(a);
  for(const k of api.formats)assert.equal(soundtrack((await make(ctx,k)).job.s._edit),a);
});
test('严格拒绝错误母版、不完整视图、画幅小数、非法矩阵与嵌套改版',async()=>{
  const {doc,hash,plan}=await open();
  for(const change of [p=>p.base='x',p=>delete p.views.tall,p=>p.short=721,p=>p.views.tall.clips.ink.zoom=2,p=>p.views.wide.safe=[.9,0,0,0],p=>delete p.views.square.clips.moon]){
    const p=structuredClone(plan);change(p);assert.throws(()=>api.compose(doc,hash,p,'wide'));
  }
  const next=api.compose(doc,hash,plan,'tall').doc;assert.throws(()=>api.compose(next,hash,plan,'tall'));
  next.sources.paper.arrange.hero[0]='bad';assert.throws(()=>prepare(next.sources.paper));
  await assert.rejects(setup(join(root,'examples/mark.json')),/剪辑/);
});
test('同一素材的两个镜头可独立取景，其他画幅不串改',async()=>{
  const {doc,hash}=await open(),d=structuredClone(doc);d.clips.push({...d.clips[0],id:'echo'});const p=api.plan(d,hash);
  p.views.tall.clips.echo.x=.07;const out=api.compose(d,hash,p,'tall');
  const key=out.doc.clips.at(-1).source;assert.notEqual(key,'paper');assert.equal(out.origin[key],'paper');
  assert.equal(api.compose(d,hash,p,'square').doc.clips.at(-1).source,'paper');
});
test('测量越界时指向对应镜头和源帧，恢复构图后通过',async()=>{
  const ctx=await open(),p=structuredClone(ctx.plan);p.views.tall.clips.moon.x=.28;
  const next=await make(ctx,'tall',p),q=measure(next.job,next.zones),bell=q.shots[1].layers.find(l=>l.key==='bell-2');
  assert(!q.clear&&bell.margin<0&&bell.missed.length);assert.equal(bell.local,bell.worst-144+24);
  const fixed=await make(ctx,'tall');assert(measure(fixed.job,fixed.zones).clear);
});
test('重排时所有转场邻帧可乱序重放，水墨、风铃和粒子绘图非空',async()=>{
  const ctx=await open(),{job}=await make(ctx,'square'),paint=f=>picture(job.s,job.draw,f);
  const x=paint(155);for(const f of [503,0,144,143,167,168,242,241,263,264,364,363,381,382])assert.match(paint(f),/width="720" height="720"/);
  assert.equal(x,paint(155));assert(raster(x).length>1000);assert.match(paint(190),/chime-1/);assert.match(paint(115),/melo-type-title/);
});
test('离线与命令行画幅计算完全一致，九比十六不由横版裁切得到',async()=>{
  const {doc,hash,plan}=await open(),browser=Function('return ('+String(createAspects)+')')()();
  const data=browser.compose(doc,hash,plan,'tall');assert.deepEqual(data,api.compose(doc,hash,plan,'tall'));
  assert.equal(data.doc.sources.harbour.width,720);assert.equal(data.doc.sources.harbour.arrange.design[0],1280);
});
test('CLI 可以保存并从计划重建三版，静音时间轴不合成额外声音',async()=>{
  const {doc}=await open();const source={...doc,clips:[{...doc.clips[1],audio:'mute',in:21,out:27,transition:{type:'cut',frames:0}}],poster:2,fade:[0,0]};
  const f=store(join(resultDir('aspect-fixture'),'film.json'),source),q=await aspectCLI(['plan',f,'--short','360']);
  assert.equal(q.audio,null);assert.equal(q.versions[2].height,640);
  const v=await compile(await setup(f,{layout:q.layout}));assert.deepEqual(q.versions.map(j=>json(j.file)),v.versions.map(j=>json(j.file)));
});
