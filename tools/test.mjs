import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,mkdtempSync,readFileSync,writeFileSync,copyFileSync} from 'node:fs';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {PNG} from 'pngjs';
import {root,check,descriptions,sha,folder} from '../lib/registry.mjs';
import {frameRange,load,picture,raster,validate,plan} from '../lib/scene.mjs';
import {encode,probe,sheet,sequence} from '../lib/media.mjs';
import {preview} from '../lib/preview.mjs';
import {anchors,compileInk,measure,plotInk} from '../lib/ink.mjs';
import {trace} from '../lib/scene.mjs';

const inkJob=(d,extra={})=>{
  const stroke={id:'line',d,start:0,end:10,color:1,width:3,ease:'linear',...extra};
  const s={art:'@ink',width:128,height:72,frames:15,seed:9,palette:['#ffffff','#223344','#334455','#445566'],strokes:[stroke]};
  s._ink=compileInk(s);return s;
};
test('落笔不提前，按距离而非命令数推进；抬笔不搭桥',()=>{
  const s=inkJob('M0 0h10M100 20v30');
  assert.equal(plotInk(s,0).svg,'');assert.equal(s._ink[0].length,40);
  const mid=plotInk(s,5);assert.deepEqual(mid.info[0].tip,[100,30]);assert.match(mid.svg,/M100 20/);
  assert.doesNotMatch(plotInk(s,10).svg,/<circle/);assert.equal(plotInk(s,10).svg,plotInk(s,14).svg);
  assert.deepEqual(plotInk(inkJob('M0 0h10M100 20v30',{reverse:true}),5).info[0].tip,[100,30]);
  assert.deepEqual(plotInk(inkJob('M0 0h10M100 20v30',{reverse:true}),1).info[0].tip,[100,46]);
});
test('抬笔处的零长子路径在收笔后不恢复为圆点',()=>{
  for(const reverse of [true,false]){
    const s=inkJob('M10 10L10 10 M32 32H96',{reverse,width:8});
    for(const f of [9,10,14]){
      const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="128" height="72">${plotInk(s,f).svg}</svg>`;
      const {data}=PNG.sync.read(raster(svg));
      assert.equal(data[4*(10*128+10)+3],0);
      assert.equal(data[4*(32*128+50)+3],255);
    }
  }
  const regular=inkJob('M5 8Q9 11 40 20');
  assert.match(plotInk(regular,10).svg,/Q9 11 40 20/);
  assert.deepEqual(plotInk(regular,10).info[0].tip,[40,20]);
});
test('笔触数据不允许空值、标量或数组冒充对象',()=>{
  const s=inkJob('M0 0h45');
  for(const pen of [null,true,[],0,'rise'])assert.throws(()=>compileInk({...s,pen}),/pen/);
  assert.doesNotThrow(()=>compileInk({...s,pen:{noise:.2}}));
});
test('圆弧、贝塞尔简写、反向和闭合的几何长度',()=>{
  assert(Math.abs(inkJob('M0 0a30 30 0 0 1 60 0')._ink[0].length-Math.PI*30)<.17);
  assert.equal(inkJob('M0 0l30 0v40z')._ink[0].length,120);
  const s=inkJob('m0 0q20 -10 40 0t40 0c10 5 5 10 20 15s15 5 18 -2');
  assert.deepEqual(plotInk(s,10).info[0].tip,[118,13]);
  assert(inkJob('M0 0 C20 0 -20 0 0 0')._ink[0].length>20);
});
test('手绘直线与路径配方中途相同；乱序取样后纸纹稳定',()=>{
  const s=inkJob('M0 0 L100 0');const alt={...s,strokes:[{...s.strokes[0],points:[[0,0],[100,0]]}]};delete alt.strokes[0].d;alt._ink=compileInk(alt);
  assert.equal(plotInk(s,5).svg,plotInk(alt,5).svg);
  s.pen={noise:1.3,weight:1.6,tip:false};const a=plotInk(s,6).svg;
  assert.doesNotMatch(a,/<circle/);plotInk(s,8);plotInk(s,0);assert.equal(plotInk(s,6).svg,a);
  s.pen.ease='out';assert(plotInk(s,6).info[0].progress>.6);
});
test('错误数据、无效时序、空线和超量采样不进入渲染',()=>{
  for(const d of ['M0 0L0 0','<svg/>','M0 0Q12','M0 0L999999 1',''])assert.throws(()=>inkJob(d));
  for(const extra of [{end:15},{color:17},{width:0},{start:10},{ease:'magic'},{id:'<script>'},{points:[[0,0]]}])assert.throws(()=>inkJob('M0 0h1',extra));
  assert.throws(()=>measure([[[0,0],[900,0]]],false,8));
  const s=inkJob('M0 0h3');s.strokes.push(s.strokes[0]);assert.throws(()=>compileInk(s));
});
test('粒子锚点：等比归一、分笔、闭环去重、反向与预算下限',()=>{
  const s=inkJob('M28 36H100M64 0V72');const a=anchors(s,'line',6);
  assert.deepEqual(a.subpaths.map(x=>[x.offset,x.count]),[[0,3],[3,3]]);
  assert.deepEqual(a.positions,[[-.5,0,0],[0,0,0],[.5,0,0],[0,.5,0],[0,0,0],[0,-.5,0]]);
  const closed=anchors(inkJob('M28 0H100V72H28Z'),'line',4);
  assert.equal(new Set(closed.positions.map(String)).size,4);assert(closed.subpaths[0].closed);
  assert.deepEqual(anchors(inkJob('M28 36H100',{reverse:true}),'line',2).positions,[[.5,0,0],[-.5,0,0]]);
  assert.throws(()=>anchors(s,'line',3));assert.throws(()=>anchors(s,'missing',6));
  const star=anchors(plan(join(root,'examples/seal.json')),'crown',24);
  assert.equal(star.positions.length,24);assert.equal(star.subpaths.length,5);
});
test('两种新模板：分镜、静帧、收笔、配方大小与可迁移性',async()=>{
  for(const id of ['seal','mark']){
    const p=join(root,'examples',id+'.json'),{s,draw}=await load(p);
    assert(!JSON.stringify(s).includes('_ink'));assert(trace(p,s.frames-1).strokes.every(x=>x.progress===1&&!x.active));
    const a=picture(s,draw,0),b=picture(s,draw,s.frames-1),m=picture(s,draw,48);
    assert.notEqual(sha(raster(a)),sha(raster(b)));assert.equal(m,picture(s,draw,48));
    assert.equal(PNG.sync.read(raster(b)).width,s.width);
    if(s.art==='@ink')assert.equal(PNG.sync.read(raster(picture({...s,transparent:true,_ink:s._ink},draw,0))).data[3],0);
  }
});

const temp=mkdtempSync(join(folder(join(root,'.cache')),'tests-'));
const examples=['winter','orbit'].map(n=>join(root,'examples',n+'.json'));
test('本地工具解析与清单',()=>{assert.equal(check().skills.length,descriptions().length);});
test('时间轴拒绝重叠、空档、越界和外部模块',()=>{
  const s=plan(examples[0]);assert.equal(s.seconds,6);
  assert.deepEqual(frameRange(s,143),[143]);assert.throws(()=>frameRange(s,144,1));
  for(const patch of [{shots:[{from:1,to:s.frames,label:'a'}]},{shots:[{from:0,to:2,label:'a'},{from:1,to:s.frames,label:'b'}]},{art:'../other.mjs'},{fps:0},{frames:NaN},{width:6000}]) assert.throws(()=>validate({...s,...patch}));
});
test('乱序回访一致，PNG 尺寸、非空内容及首尾连续度',async()=>{
  const jobs=await Promise.all(examples.map(load));
  for(const {s,draw} of jobs){
    const sample=i=>PNG.sync.read(raster(picture(s,draw,i)));
    const a=sample(0),b=sample(Math.floor(s.frames/3)),c=sample(s.frames-1),d=sample(0),e=sample(1);
    assert.equal(a.width,s.width);assert.equal(a.height,s.height);
    assert.equal(sha(a.data),sha(d.data));assert.notEqual(sha(a.data),sha(b.data));
    const diff=(x,y)=>{let delta=0;for(let i=0;i<x.data.length;i++)delta+=Math.abs(x.data[i]-y.data[i]);return delta/x.data.length;};
    assert(diff(a,c)<Math.max(1,4*diff(a,e)));assert(diff(a,b)>.3);
    assert.throws(()=>picture(s,()=>'<image href="https://example.com/asset"/>',0));
  }
  const page=preview(jobs);assert.match(readFileSync(page.file,'utf8'),/Melo Studio/);
});
test('连号 PNG 经过管道、WAV 短音轨补齐、成片九宫格和错序拒绝',async()=>{
  const set=join(temp,'frames');mkdirSync(set);const bytes=[];
  for(let i=0;i<12;i++){
    const p=new PNG({width:128,height:72});p.data.fill(255);
    for(let k=0;k<p.data.length;k+=4){p.data[k]=i*18;p.data[k+2]=90;}
    bytes.push(PNG.sync.write(p));writeFileSync(join(set,`f${i}.png`),bytes.at(-1));
  }
  const wav=Buffer.alloc(44+4800);wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(24000,24);wav.writeUInt32LE(48000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(4800,40);
  const audio=join(temp,'audio.wav');writeFileSync(audio,wav);
  const result=await encode({count:12,fps:24,label:'test',audio,source:sequence(set).map(f=>readFileSync(f.file))});
  const film=probe(result.file);assert.deepEqual(film.audio,['aac']);assert.equal(film.seconds,.5);assert.equal(film.frames,12);
  assert.equal(sheet(result.file).frames.length,9);
  writeFileSync(join(set,'f13.png'),bytes[0]);assert.throws(()=>sequence(set));
  const transparent=PNG.sync.read(bytes[0]);transparent.data[3]=0;
  await assert.rejects(encode({fps:24,count:1,label:'reject',source:[PNG.sync.write(transparent)]}),/透明/);
  await assert.rejects(encode({fps:24,count:2,label:'reject',source:[bytes[0]]}),/实际输入/);
});
test('跨项目部署：重跑幂等，仅管理自身文件并保留本地私改',()=>{
  const f=join(temp,'project');mkdirSync(f);const wb=join(f,'.workbuddy');mkdirSync(wb);const kit=join(wb,'creative-skills');mkdirSync(kit);mkdirSync(join(kit,'lib'));mkdirSync(join(kit,'skills'));
  for(const name of ['package.json','studio.mjs','catalog.json','lib/registry.mjs'])copyFileSync(join(root,name),join(kit,name));
  for(const {id,resources=[]} of descriptions()) {
    mkdirSync(join(kit,'skills',id));
    for(const rel of ['SKILL.md',...resources]){
      if(rel.includes('/'))mkdirSync(join(kit,'skills',id,rel.split('/')[0]),{recursive:true});
      copyFileSync(join(root,'skills',id,rel),join(kit,'skills',id,rel));
    }
  }
  const cli=(...args)=>spawnSync(process.execPath,[join(kit,'studio.mjs'),'deploy',...args],{encoding:'utf8'});
  const init=cli();assert.equal(init.status,0,init.stderr);assert(JSON.parse(init.stdout).entries.every(e=>e.action==='add'));
  assert(JSON.parse(cli().stdout).entries.every(e=>e.action==='same'));
  const local=join(wb,'skills','melo-motion','SKILL.md');writeFileSync(local,'local change');assert.notEqual(cli('--update').status,0);assert.equal(readFileSync(local,'utf8'),'local change');
});
