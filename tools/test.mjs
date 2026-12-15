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
  for(const {id} of descriptions()) {mkdirSync(join(kit,'skills',id));copyFileSync(join(root,'skills',id,'SKILL.md'),join(kit,'skills',id,'SKILL.md'));}
  const cli=(...args)=>spawnSync(process.execPath,[join(kit,'studio.mjs'),'deploy',...args],{encoding:'utf8'});
  const init=cli();assert.equal(init.status,0,init.stderr);assert(JSON.parse(init.stdout).entries.every(e=>e.action==='add'));
  assert(JSON.parse(cli().stdout).entries.every(e=>e.action==='same'));
  const local=join(wb,'skills','melo-motion','SKILL.md');writeFileSync(local,'local change');assert.notEqual(cli('--update').status,0);assert.equal(readFileSync(local,'utf8'),'local change');
});
