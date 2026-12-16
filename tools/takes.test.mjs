import test from 'node:test';
import assert from 'node:assert/strict';
import {createTakes} from '../lib/takes.mjs';
import {root,json} from '../lib/registry.mjs';
import {openReel} from '../lib/reel.mjs';
import {cut} from '../lib/cut.mjs';
import {join} from 'node:path';
const path=join(root,'examples/voyage.json');
function fixture(){
  const src=openReel(path,json(path));
  const doc={...src.doc,poster:15,fade:[0,0],clips:['first','again'].map((id,i)=>({id,label:id,source:'harbour',in:12,out:36,audio:'winter',transition:i?{type:'wipe',frames:4}:{type:'cut',frames:0}}))};
  const spec={doc,shots:cut.layout(doc,src.bank).rows,range:{mode:'synth',from:7,count:31},base:'a',ledger:'b',issues:[{id:'g1',frame:21,members:['n1']},{id:'g2',frame:null,members:['n2']}]};
  return {spec,api:createTakes(spec)};
}
const action=(id='a',parent='base',key='first.environment.snow',to=.73)=>({op:'add',id,parent,edits:[{key,to}],links:[{group:'g1'}],reason:'雪量测试'});
test('重叠帧给出两条真实源帧，区间从非零起算',()=>{
  const {api}=fixture();assert.deepEqual(api.anchor('g1').sources.map(s=>[s.clip,s.local]),[['first',33],['again',13]]);
  for(const n of [6,38,7.1,null])assert.throws(()=>api.anchor('g2',n));assert.throws(()=>api.anchor('g1',19));
  assert.equal(api.anchor('g2',37).sources[0].local,29);
});
test('共享素材局部拆分，原始和未选镜头逐字不变',()=>{
  const {api,spec}=fixture(),before=JSON.stringify(spec.doc),j=api.append(api.empty(),action()),next=api.patch(api.replay(j).versions.get('a'));
  assert.equal(next.sources[next.clips[0].source].environment.snow,.73);assert.equal(next.clips[1].source,'harbour');assert.deepEqual(next.sources.harbour,spec.doc.sources.harbour);
  assert.equal(JSON.stringify(spec.doc),before);assert.equal(openReel(path,next).timeline.frames,44);
});
test('两条独立分支和子版，选择与撤销不改变创作内容',()=>{
  const {api}=fixture();let j=api.empty();for(const a of [action(),action('b','base','again.gain',.3),action('c','a','again.gain',.7)])j=api.append(j,a);
  const before=api.replay(j);assert.equal(before.selected,'base');assert.equal(before.versions.get('c')['first.environment.snow'],.73);
  assert.equal(before.versions.get('b')['first.environment.snow'],before.versions.get('base')['first.environment.snow']);
  for(const id of ['a','c'])j=api.append(j,{op:'use',id,reason:'试用'});
  for(const id of ['a','base']){j=api.append(j,{op:'undo',reason:'对照'});assert.equal(api.replay(j).selected,id);}
  assert.throws(()=>api.append(j,{op:'undo',reason:'越界'}));assert.deepEqual(api.replay(j).versions,before.versions);
});
test('只改音量不拆分共用资产，静音区间不提供增益',()=>{
  const {api,spec}=fixture();const next=api.patch(api.replay(api.append(api.empty(),action('a','base','again.gain',0))).versions.get('a'));
  assert.deepEqual(next.sources,spec.doc.sources);assert.equal(next.clips[1].gain,0);
  spec.range.mode='mute';assert(!createTakes(spec).fields.some(k=>k.key.endsWith('.gain')));
});
test('不可编辑的素材字段、超界、重复及空修改被拒绝',()=>{
  const {api}=fixture();for(const [k,v] of [['first.in',15],['first.gain',NaN],['first.gain',1],['first.palette.0','none'],['first.environment.snow',2],['again.particles.size',0],['first.seed',5]])assert.throws(()=>api.append(api.empty(),action('a','base',k,v)));
  const a=action();a.edits.push(...a.edits);assert.throws(()=>api.append(api.empty(),a));assert.throws(()=>api.append(api.empty(),action('a','none')));
});
test('重放核对历史、原值、目标版本及手动参照，不容无关镜头挂靠',()=>{
  const {api}=fixture(),a=action();a.links=[{group:'g2',frame:30}];assert.throws(()=>api.append(api.empty(),a));a.links[0].frame=12;
  const j=api.append(api.empty(),a);assert(j.events[0].links[0].manual);
  for(const mutate of [q=>q.base='z',q=>q.ledger='d',q=>q.events[0].links[0].sources[0].local++,q=>q.events[0].changes[0].from=-1,q=>q.events[0].extra=1]){const q=structuredClone(j);mutate(q);assert.throws(()=>api.replay(q));}
});
test('同一修改在独立导出的浏览器工厂重放一致',()=>{
  const {api,spec}=fixture();const remote=Function('return ('+String(createTakes)+')')()(structuredClone(spec));
  const a=action('a','base','again.palette.0','#113355');a.edits.push({key:'again.particles.size',to:1.33});
  const j=remote.append(remote.empty(),a);assert.deepEqual(j,api.append(api.empty(),a));assert.deepEqual(api.patch(api.replay(j).versions.get('a')),remote.patch(remote.replay(j).versions.get('a')));
});
