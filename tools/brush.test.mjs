import test from 'node:test';
import assert from 'node:assert/strict';
import {brush} from '../lib/brush.mjs';
import {compileInk,plotInk,anchors,lineScene} from '../lib/ink.mjs';
import {picture,raster} from '../lib/scene.mjs';
import {PNG} from 'pngjs';

function make(data,settings={}){
  const s={art:'@ink',width:240,height:120,fps:24,frames:25,shots:[{from:0,to:25}],seed:27,transparent:true,
    palette:['#fffafa','#214040','#c0412c','#84cfc3'],pen:{tip:false,brush:{...brush.defaults,...settings}},
    strokes:[{id:'ink',width:12,start:0,end:20,ease:'linear',color:1,...data}]};
  s._ink=compileInk(s);return s;
}
const stroke={points:[[20,60],[60,60],[100,60],[140,60],[180,60]],time:[0,4,90,130,133],pressure:[.15,.55,1,.4,.1]};
const at=(s,n)=>plotInk(s,n).info[0];

test('压感优先，显式速度模式和无信号等宽回退不混用',()=>{
  const s=make(stroke,{taper:0,smooth:0});assert.equal(at(s,10).widthSource,'pressure');
  assert(at(s,10).tipWidth>at(s,5).tipWidth);s.pen.brush.mode='speed';
  assert.equal(at(s,10).widthSource,'speed');assert(at(s,10).tipWidth>at(s,20).tipWidth);
  const plain=make({d:'M10 20H210'},{mode:'pressure',taper:0});
  assert.equal(at(plain,20).widthSource,'uniform');assert.deepEqual(at(plain,20).widthRange,[12,12]);
  assert.equal(at(make({...stroke,pressure:undefined}),5).widthSource,'speed');
});
test('反向保持同一位置的压感；纹理跳帧与前一帧无关，抬笔不连桥',()=>{
  const a=make(stroke,{taper:0}),b=make({...stroke,reverse:true},{taper:0});
  for(const f of [1,4,8,12,18,19])assert.equal(at(a,f).tipWidth,at(b,20-f).tipWidth);
  const lifted=make({d:'M10 60H80 M150 60H220'});lifted.pen.noise=.5;
  const ref=picture(lifted,lineScene,15);picture(lifted,lineScene,20);picture(lifted,lineScene,1);assert.equal(picture(lifted,lineScene,15),ref);
  assert.deepEqual(at(lifted,10).tip,[80,60]);assert(at(lifted,11).tip[0]>150);
  const p=PNG.sync.read(raster(picture(lifted,lineScene,20)));
  assert.equal(p.data[(60*240+115)*4+3],0);assert(p.data[(60*240+45)*4+3]>0);
});
test('起收锋不随可见长度重算，短笔可见，闭合线不产生接缝',()=>{
  const s=make({d:'M20 60H180'});assert.equal(plotInk(s,0).svg,'');assert(at(s,20).tipWidth<1);
  assert(at(s,10).tipWidth>=12);assert.equal(at(make({d:'M10 20h2'}),20).widthRange[1],12);
  const loop=make({d:'M50 30H170V90H50Z'});assert.deepEqual(at(loop,20).widthRange,[12,12]);
  const p=PNG.sync.read(raster(picture(loop,lineScene,20)));assert.equal(p.data[(60*240+110)*4+3],0);
});
test('变宽不改变设计锚点；禁用后恢复旧 SVG；同点和同毫秒不产生非数',()=>{
  const s=make({...stroke,points:[[20,60],[60,60],[60,60],[140,60],[180,60]],time:[0,0,0,16,25]},{mode:'speed'});
  const anchor=anchors(s,'ink',22);assert(!/NaN|Infinity/.test(picture(s,lineScene,20)));
  delete s.pen.brush;assert.deepEqual(anchors(s,'ink',22),anchor);assert(plotInk(s,20).svg.includes('stroke-width="12"'));
});
test('输入通道拒绝伪压感、时间倒序、曲线夹带手绘采样和未知笔锋字段',()=>{
  for(const p of [{time:[0,1,2,0,5]},{pressure:[1,1]},{time:[1,2,3,4,5]},{pressure:[0,0,0,0,2]},{pressure:null}])assert.throws(()=>make({...stroke,...p}));
  assert.throws(()=>make({d:'M0 0H15',time:[0,3]}));
  for(const p of [{mode:'unknown'},{smooth:NaN},{amount:-.1},{taper:.51},{x:1}])assert.throws(()=>make(stroke,p));
});
