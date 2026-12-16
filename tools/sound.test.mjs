import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {root,json,sha} from '../lib/registry.mjs';
import {sound} from '../lib/sound.mjs';
import {plan,validate} from '../lib/scene.mjs';
const input=join(root,'examples/flight.json');
const base={kind:'pluck',at:2,len:7,hz:330,pan:0,gain:.8,attack:.04,release:.23};
function scene(patch={},config={}){
  return {seed:117,frames:19,fps:29,loop:false,...config,sound:{master:.7,tracks:[{id:'notes',name:'清弦',gain:.89,events:[{...base,...patch}]}]}};
}
const cli=(...args)=>spawnSync(process.execPath,[join(root,'studio.mjs'),...args],{encoding:'utf8'});
const sample=(s,f)=>sound.boundary(f,s.fps);

test('非整除帧率：相邻片段拼回完整 PCM；任意反向区间不重置尾音',()=>{
  for(const fps of [23,29,59,60]){
    const s=scene({kind:'brush'},{fps}),all=sound.render(s),out=new Int16Array(all.pcm.length);
    for(const [f,n] of [[12,7],[3,9],[0,3]]){
      const {pcm,report}=sound.render(s,f,n);assert.equal(report.first,sample(s,f));
      out.set(pcm,2*report.first);assert.deepEqual(report.bins,all.report.bins.slice(f,f+n));
    }
    assert.equal(all.report.samples,Math.round(48000*s.frames/fps));assert.deepEqual(out,all.pcm);
  }
});
test('采样级起音、释放、左右声像与零主音量静音精确生效',()=>{
  const s=scene({pan:-1}),{pcm,report}=sound.render(s),i=2*sample(s,2),j=2*sample(s,9);
  assert(!pcm.slice(0,i+2).some(Boolean));assert(!pcm.slice(j-2).some(Boolean));assert(pcm.slice(i,j).some(Boolean));
  assert(pcm.every((x,k)=>!(k%2)||x===0));assert(report.peak<1&&report.peak>.05&&report.rms>0);
  s.sound.master=0;assert(!sound.render(s).pcm.some(Boolean));
});
test('跨缝声部从上一个周期续播，首尾与连续事件同样本',()=>{
  const s=scene({at:16,len:6,kind:'wind'},{loop:true,fps:24}),m=sound.render(s);
  const straight=sound.render(scene({at:0,len:6,kind:'wind'},{fps:24}),0,6).pcm;
  const tail=sound.render(s,16,3).pcm,head=sound.render(s,0,3).pcm;
  assert.deepEqual(straight,new Int16Array([...tail,...head]));assert.equal(m.report.cues.length,2);assert(m.report.bins[0]>0);
});
test('六种合成声源和固定种子可复现，叠加过载有预算保护',()=>{
  const outputs=new Set();for(const kind of sound.kinds){
    const s=scene({kind}),a=sound.render(s);assert(a.report.peak>0);outputs.add(sha(sound.wav(a.pcm)));
    assert.deepEqual(a.pcm,sound.render(s).pcm);
    if(['wind','brush'].includes(kind)){s.seed++;assert.notDeepEqual(a.pcm,sound.render(s).pcm);}
  }
  assert.equal(outputs.size,6);const s=scene();s.sound.tracks[0].events=Array(32).fill(base);
  const {report}=sound.render(s);assert(report.hotSamples>0);assert(report.peak<.92);
});
test('非法音轨、无效帧、非循环越界、超预算和外部路径均被拒绝',()=>{
  for(const p of [{at:19},{at:-1},{len:0},{len:18},{hz:NaN},{gain:2},{pan:null},{kind:'sample'},{file:'song.wav'},{attack:.9,release:.6}])assert.throws(()=>sound.render(scene(p)));
  const s=scene();assert.throws(()=>sound.render(s,2,18));assert.throws(()=>sound.render(s,1,0));assert.throws(()=>sound.validate({...s,frames:36000}));
  const tr=s.sound.tracks[0];s.sound.tracks.push(tr);assert.throws(()=>sound.validate(s));
  s.sound.tracks=[tr];tr.events=Array(385).fill(base);assert.throws(()=>sound.validate(s));
  assert.throws(()=>validate({...json(input),sound:null}));assert.throws(()=>sound.render(plan(input)));
});
test('手绘、形变、雪景和点阵预设取关键帧快照，不修改母版',()=>{
  for(const name of ['flight','fjord','nova','halo','letter','mark']){
    const s=plan(join(root,'examples',name+'.json')),before=JSON.stringify(s),q=sound.preset(s);
    assert.equal(JSON.stringify(s),before);assert(q.tracks.length>=2);const cues=q.tracks.flatMap(t=>t.events.map(e=>e.at));
    if(s.morph)assert(cues.includes(s.morph.start)&&cues.includes(s.morph.end));
    if(s.particles)assert(s.particles.keys.every(f=>cues.includes(f)));
  }
});
test('命令行输出标准双声道 PCM 和能量报告，切片不裁改完整配方',()=>{
  const hash=sha(readFileSync(input)),v=cli('sound',input,'--preset','ink','--from','71','--count','9');assert.equal(v.status,0,v.stderr);
  const q=JSON.parse(v.stdout),data=readFileSync(q.file);assert.equal(data.toString('ascii',0,4),'RIFF');assert.equal(data.readUInt32LE(24),48000);
  assert.equal(data.readUInt16LE(22),2);assert.equal(data.readUInt16LE(34),16);assert.equal(data.length,44+18000*4);
  assert.equal(json(q.analysis).bins.length,9);assert.equal(json(q.scene).frames,192);assert.deepEqual(json(q.scene).sound,json(q.score));
  assert.equal(sha(readFileSync(input)),hash);assert.notEqual(cli('sound',input,'--preset','bad').status,0);
});
