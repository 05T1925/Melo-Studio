import test from 'node:test';
import assert from 'node:assert/strict';
import {join,dirname} from 'node:path';
import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {PNG} from 'pngjs';
import {root,json,resultDir,sha} from '../lib/registry.mjs';
import {plan,load,validate,picture,raster} from '../lib/scene.mjs';
import {sound} from '../lib/sound.mjs';
import {probe} from '../lib/media.mjs';
import {compareAudio} from '../lib/audio-check.mjs';
const example=join(root,'examples/chimes.json');
const call=(...a)=>spawnSync(process.execPath,[join(root,'studio.mjs'),...a],{encoding:'utf8'});
function run(...a){const v=call(...a);assert.equal(v.status,0,v.stderr);return JSON.parse(v.stdout);}
function temporary(s){const f=join(resultDir('sync-test'),'scene.json');writeFileSync(f,JSON.stringify(s),{flag:'wx'});return f;}
function small(){return {...json(example),width:320,height:180};}

test('铃光按事件帧与左右位置触发，零增益不应改写画面，随机回访可复现',async()=>{
  const {s,draw}=await load(example),at=f=>picture(s,draw,f),base=at(96);
  assert(at(96).includes('r="92" stroke='));assert(!at(95).includes('r="92" stroke='));
  const hash=sha(raster(base));at(0);at(191);s.sound.master=0;assert.equal(sha(raster(at(96))),hash);
  s.sound.tracks[0].events.find(e=>e.at===96).at=99;
  assert.notEqual(at(96),base);assert(at(99).includes('r="92" stroke='));
  for(const patch of [{palette:s.palette.slice(0,7)},{transparent:true},{poster:192}])assert.throws(()=>validate({...small(),...patch}));
});
test('首拍保留铃光，循环交接不应出现整帧亮度突跳',async()=>{
  const {s,draw}=await load(example);
  const frames=[190,191,0,1,2].map(f=>PNG.sync.read(raster(picture(s,draw,f))).data);
  const steps=frames.slice(1).map((img,i)=>{let d=0;for(let j=1;j<img.length;j+=4)d+=Math.abs(img[j]-frames[i][j]);return d;});
  assert(steps.every(d=>d>0));assert(steps[1]<1.25*Math.max(steps[0],steps[2]));
});
test('合成片段 PCM 精确裁切，真实 AAC 与参考同相；错一帧和错误配方不能冒充通过',()=>{
  const src=temporary(small()),m=run('movie',src,'--from','91','--count','12');
  assert.deepEqual(m.audio,['aac']);assert.equal(m.soundtrack.source,'synth');
  assert.equal(m.audioInfo[0].channels,2);assert.equal(m.audioInfo[0].rate,48000);
  const audio=readFileSync(join(dirname(m.file),'mix.wav')),s=plan(src),expected=sound.wav(sound.render(s).pcm);
  assert(audio.subarray(44).equals(expected.subarray(44+91*8000,44+103*8000)));
  const check=run('probe',m.file,'--against',src,'--from','91').sync;
  assert(check.match&&check.correlation>.95&&check.startSkew===0);
  const bad=call('probe',m.file,'--against',src,'--from','92');assert.equal(bad.status,2,bad.stderr);assert.equal(JSON.parse(bad.stdout).sync.match,false);
  s.sound.master=0;assert.equal(compareAudio(m.file,probe(m.file),s,91).match,false);
});
test('强制静音不改变视频帧；零主音量保留静默 AAC；无音轨不能通过配音核对',()=>{
  const s=small(),src=temporary(s);const muted=run('movie',src,'--mute','--count','6');
  assert.deepEqual(muted.audio,[]);assert.equal(muted.soundtrack.source,'none');
  assert.notEqual(call('probe',muted.file,'--against',src).status,0);
  s.sound.master=0;const zero=temporary(s),silent=run('movie',zero,'--count','6');
  assert.equal(silent.firstRGBA,muted.firstRGBA);assert.equal(silent.lastRGBA,muted.lastRGBA);
  assert.deepEqual(silent.audio,['aac']);const q=run('probe',silent.file,'--against',zero).sync;
  assert(q.referenceSilent&&q.match&&q.correlation===null);
});
test('显式外部 WAV 替换合成音轨，署名只保存在本地报告，互斥与空输入应失败',()=>{
  const s=small(),src=temporary(s),wav=run('sound',src,'--preset','winter','--count','4').file;
  const m=run('movie',src,'--audio',wav,'--credit','原创测试音','--count','8');
  assert.equal(m.soundtrack.source,'external-wav');assert.equal(m.soundtrack.credit,'原创测试音');assert(!JSON.stringify(m.soundtrack).includes(wav));
  assert.equal(compareAudio(m.file,probe(m.file),s,0).match,false);
  assert.notEqual(call('movie',src,'--mute','--audio',wav).status,0);
  assert.notEqual(call('movie',src,'--credit','来源').status,0);
  assert.notEqual(call('movie',src,'--audio','').status,0);
});
test('旧母版继续无音轨；循环铃声首尾两边均非静音，最大峰值受控',()=>{
  const s=small();delete s.sound;const old=run('movie',temporary(s),'--count','5');assert.deepEqual(old.audio,[]);
  const {pcm,report}=sound.render(plan(example));assert(report.bins[0]>0&&report.bins.at(-1)>0);
  assert(report.peak<.8&&report.peak>.15&&report.hotSamples===0);
  for(const c of [0,1])assert(Math.abs(pcm[c]-pcm[pcm.length-2+c])/32768<.05);
  assert.equal(report.samples,384000);assert.equal(report.bins.length,192);
});
