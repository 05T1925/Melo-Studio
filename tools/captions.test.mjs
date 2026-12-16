import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {root,json} from '../lib/registry.mjs';
import {captions as api} from '../lib/caption-cli.mjs';
import {createCaptions} from '../lib/captions.mjs';
import {types} from '../lib/timeline.mjs';
import {load,picture,raster} from '../lib/scene.mjs';
import {store,setup,signature,measure} from '../lib/adapt.mjs';
import {aspects} from '../lib/aspects.mjs';
import {sha,resultDir} from '../lib/registry.mjs';
const template=()=>json(join(root,'examples/captions.json'));
const scene={width:720,height:720,frames:504,fps:24};
const one=(text='晴天')=>({...template(),cues:[{id:'a',from:10,to:58,mode:'line',beats:[[10,text]]}]});
const compose=(track,obstacles=[],zone=[40,40,680,680])=>api.layout(track,'square',scene,track.clock,zone,obstacles);

test('中文常见禁断、数字小数、拉丁词与成对省略号',()=>{
  for(const [word,i] of [['云，',1],['《书',1],['书》',1],['1.5',1],['1.5',2],['OK',1],['……',1],['——',1],['（ 云',2]])assert.equal(api.allowed(Array.from(word),i),false,word);
  assert(api.allowed(Array.from('山与水'),1));
  const r=compose(one('云从纸上飞起，风把山水翻过一页。'));assert.deepEqual(r.report[0].lines,['云从纸上飞起，','风把山水翻过一页。']);
});
test('按真实字形而非按字符数切行，不截字或静默缩小',()=>{
  const t=one('山河湖海');assert.equal(compose(t,[],[0,0,110,720]).report[0].lines.length,2);
  const failed=compose(t,[],[0,0,50,720]);assert.equal(failed.clear,false);assert.equal(failed.overlay,null);assert.deepEqual(failed.report[0].issues,['overflow']);
  assert.throws(()=>compose(one('山\u{10ffff}')),/字库/);
});
test('统一绝对帧，拒绝错误时钟、重叠及猜测出来的逐字时刻',()=>{
  const t=template();api.validate(t,scene,t.clock);assert.throws(()=>api.validate(t,scene,'f'.repeat(64)),/时钟/);
  for(const change of [j=>j.cues[1].from=30,j=>j.cues[1].beats[0][0]++,j=>j.cues[1].beats[1][0]=88,j=>j.cues[0].mode='glyph',j=>j.cues[0].beats[0][1]='<tag>',j=>j.cues[0].to=999,j=>j.views.tall.columns=0]){
    const j=template();change(j);assert.throws(()=>api.validate(j,scene,j.clock));
  }
});
test('读速独立于断行：非空白字符含标点，恰好等于预算可通过',()=>{
  const t=one('天 地，山河');t.maxCps=5;t.cues[0].to=34;assert(compose(t).clear);t.cues[0].to=33;
  const q=compose(t).report[0];assert.equal(q.characters,5);assert.deepEqual(q.issues,['short','speed']);
});
test('按整句选位，最后一帧的动作也能触发避让；锁定底部时保留冲突证据',()=>{
  const boxes=[],t=one();boxes[57]={'ink:type:title':[290,620,430,680]};boxes[58]={ignored:[0,0,720,720]};
  const q=compose(t,boxes);assert(q.clear);assert.equal(q.report[0].box[1],40);
  t.views.square.dock='bottom';const hit=compose(t,boxes);assert(!hit.clear);assert.deepEqual(hit.report[0].hits,[{frame:57,layer:'ink:type:title'}]);
  boxes[40]={all:[0,0,720,720]};t.views.square.dock='auto';assert(!compose(t,boxes).clear);
});
test('竖屏题词不得遮住水墨示例的小舟、日轮或印章',async()=>{
  const ctx=await setup(join(root,'examples/voyage.json')),v=aspects.compose(ctx.doc,ctx.hash,ctx.plan,'tall');
  const job=await load(store(join(resultDir('caption-boat'),'tall.json'),v.doc)),boxes=[];
  measure(job,v.zones,boxes);const t=one('云从纸上飞起，风把山水翻过一页。');
  for(const id of ['boat','sun','stamp'])assert(boxes[24]['ink:'+id]);
  const read=()=>api.layout(t,'tall',job.s,t.clock,v.zones.title,boxes).report[0];
  t.views.tall.dock='bottom';assert(read().hits.some(h=>h.layer==='ink:boat'));
  t.views.tall.dock='auto';const q=read();assert.deepEqual(q.issues,[]);assert(q.box[1]+q.box[3]<boxes[24]['ink:boat'][1]);
});
test('WebVTT 和 SRT 以绝对帧换算时间，不累计误差',()=>{
  const cues=[{id:'cue',from:29*61-1,to:29*61,lines:['山&水','再次相会']}];
  assert.equal(api.sidecar(cues,29,'srt'),'1\n00:01:00,966 --> 00:01:01,000\n山&水\n再次相会\n\n');
  assert.equal(api.sidecar(cues,29,'vtt'),'WEBVTT\n\ncue\n00:01:00.966 --> 00:01:01.000\n山&amp;水\n再次相会\n\n');
});
test('独立浏览器工厂和主库布局一致，不接受改变字形来源的伪造配方',()=>{
  const browser=Function('return ('+String(createCaptions)+')')()(types.glyph),t=template(),r=compose(t);
  assert.deepEqual(browser.layout(t,'square',scene,t.clock,[40,40,680,680],[]),r);const v=structuredClone(r.overlay);
  v.cues[0].lines=['新文本'];assert.throws(()=>api.prepare(v,scene),/原文/);
  const x=structuredClone(r.overlay);x.cues[0].y=690;assert.throws(()=>api.prepare(x,scene),/画布/);
});
test('全局字幕越过双镜转场只画一次，前后端点和乱序回访精确',async()=>{
  const ctx=await setup(join(root,'examples/voyage.json')),clock=sha(signature(ctx.timeline));assert.equal(template().clock,clock);
  const t=one();t.cues=[{id:'bridge',mode:'word',from:150,to:162,beats:[[150,'月'],[156,'光']]}];
  const v=api.layout(t,'wide',ctx.timeline,clock,[50,50,1230,670],[]);
  const file=store(join(resultDir('caption-join'),'test.json'),{...ctx.doc,subtitles:v.overlay});
  const j=await load(file),draw=f=>picture(j.s,j.draw,f);const original=f=>picture(ctx.job.s,ctx.job.draw,f);
  const saved=draw(156);assert.equal((saved.match(/id="melo-caption"/g)??[]).length,1);assert(!raster(saved).equals(raster(original(156))));
  for(const f of [149,162,0,503])assert.equal(draw(f),original(f));assert(draw(150).includes('melo-caption'));assert(draw(161).includes('melo-caption'));assert.equal(draw(156),saved);
  await assert.rejects(setup(file),/未烧录/);
});
