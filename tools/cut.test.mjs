import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {readFileSync,writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {root,json,resultDir,sha} from '../lib/registry.mjs';
import {openReel} from '../lib/reel.mjs';
import {createCut,cut} from '../lib/cut.mjs';
import {sound} from '../lib/sound.mjs';
const example=join(root,'examples/voyage.json');
function fixture(fps=24){
  const s={width:1280,height:720,fps,frames:90,loop:true,seed:456,sound:{master:.8,tracks:[{id:'tone',name:'夜',gain:1,
    events:[{kind:'bell',at:0,len:90,hz:440,pan:-.2,gain:.43,attack:.1,release:.15}]}]}};
  const bank={a:{s,width:1280,height:720},b:{s:{...s,seed:246},width:1280,height:720}};
  const doc={art:'@reel',title:'双镜',fps,width:1280,height:720,clips:[
    {id:'first',label:'甲',source:'a',in:3,out:38},
    {id:'last',label:'乙',source:'b',in:11,out:49,transition:{type:'dissolve',frames:9}}]};
  return {doc,bank};
}

test('四镜时间线：排他出点、三段重叠和每一帧回溯，所有边界不重帧',()=>{
  const {timeline:t}=openReel(example);assert.equal(t.frames,504);assert.equal(t.seconds,21);
  assert.deepEqual(t.rows.map(c=>[c.start,c.end]),[[0,168],[144,258],[236,376],[358,504]]);
  const visited=t.rows.map(()=>[]);
  for(let f=0;f<t.frames;f++){
    const q=cut.at(t,f);assert(q.sources.length>=1&&q.sources.length<=2);assert(q.mix>=0&&q.mix<=1);
    for(const k of q.sources)visited[k.index].push(k.frame);
  }
  t.rows.forEach((r,i)=>assert.deepEqual(visited[i],Array.from({length:r.length},(_,j)=>r.in+j)));
  for(const tr of t.transitions){assert.equal(cut.at(t,tr.from).mix,0);assert.equal(cut.at(t,tr.to-1).mix,1);assert.equal(cut.at(t,tr.to).sources.length,1);}
  assert.equal(cut.at(t,0).visibility,0);assert.equal(cut.at(t,503).visibility,0);assert.throws(()=>cut.at(t,504));
});
test('拒绝源片倒序、同名、缺失、画幅帧率错配和三重叠',()=>{
  const {doc,bank}=fixture();
  for(const patch of [{id:'first'},{source:'lost'},{in:50},{out:91},{gain:1.1},{transition:{type:'cut',frames:1}},{transition:{type:'wipe',frames:1}},{transition:{type:'dip',frames:35}}]){
    const p=structuredClone(doc);Object.assign(p.clips[1],patch);assert.throws(()=>cut.layout(p,bank));
  }
  const p=structuredClone(doc);p.clips.push({...p.clips[1],id:'tail',transition:{type:'wipe',frames:30}});assert.throws(()=>cut.layout(p,bank),/挤占/);
  for(const patch of [{width:720},{fps:23},{fade:[30,35]},{poster:64},{unknown:true}])assert.throws(()=>cut.layout({...doc,...patch},bank));
  bank.b.s.transparent=true;assert.throws(()=>cut.layout(doc,bank));
});
test('混音切片与整段完全一致，覆盖非整除帧率、交接中途开头和片尾',()=>{
  for(const fps of [23,24,29,59]){
    const {doc,bank}=fixture(fps);doc.fade=[4,6];const t=cut.layout(doc,bank),all=cut.mix(t,bank);
    const assembled=new Int16Array(all.pcm.length);
    for(const [from,n] of [[29,4],[1,28],[33,30],[0,1],[63,1]]){
      const q=cut.mix(t,bank,from,n);assembled.set(q.pcm,2*q.report.first);assert.deepEqual(q.report.bins,all.report.bins.slice(from,from+n));
    }
    assert.deepEqual(assembled,all.pcm);assert(!all.pcm[0]&&!all.pcm.at(-1));
  }
});
test('等功率交接使用全局时钟，交叠中心和两端可独立测量',()=>{
  const {doc,bank}=fixture();
  const synth=createCut({...sound,render:(s,f,n)=>({pcm:new Int16Array(4000*n).fill(10000),report:{samples:n*2000,first:f*2000,cues:[]}})});
  const t=synth.layout(doc,bank),{pcm}=synth.mix(t,bank),k=t.rows[1].start*4000;
  assert.equal(pcm[k],10000);assert.equal(pcm[k+9*4000-1],10000);assert(Math.abs(pcm[k+9*2000]-Math.sqrt(2)*10000)<1);
  doc.clips[1].audio='mute';const muted=synth.mix(synth.layout(doc,bank),bank);
  assert(muted.pcm.slice(35*4000).every(v=>v===0));assert(Math.abs(muted.pcm[k+9*2000]-7071)<2);
});
test('硬切不消耗帧数，避免切点脉冲；无音源时间线仍有精确静音长度',()=>{
  const {doc,bank}=fixture();delete doc.clips[1].transition;const t=cut.layout(doc,bank);assert.equal(t.frames,73);
  const {pcm}=cut.mix(t,bank);assert(pcm.slice(35*4000-2,35*4000+2).every(v=>v===0));
  for(const c of doc.clips)c.audio='mute';const silent=cut.layout(doc,bank);assert(!silent.voiced);
  const q=cut.mix(silent,bank);assert.equal(q.pcm.length,73*4000);assert.equal(q.report.peak,0);
  assert.throws(()=>cut.mix(t,bank,73,1));
});
test('内嵌清单与同目录数据源可迁移，拒绝脚本、文件夹和嵌套剪辑',()=>{
  const d=resultDir('cut-test'),f=join(d,'list.json'),s=json(example),local=join(d,'film.json');
  writeFileSync(local,readFileSync(join(root,'examples/flight.json')),{flag:'wx'});
  const check=input=>{s.sources.paper=input;writeFileSync(f,JSON.stringify(s));return openReel(f);};
  for(const bad of [{file:'../film.json'},{file:'list.json'},{art:'@reel'},{art:'art.mjs'},'unknown'])assert.throws(()=>check(bad));
  const q=check({file:'film.json'});assert.equal(q.doc.sources.paper.art,'@ink');
  assert.deepEqual(q.timeline,check(json(local)).timeline);
});
test('剪辑命令只读输入，可另存独立清单、逐帧报告与混音',()=>{
  const hash=sha(readFileSync(example));const v=spawnSync(process.execPath,[join(root,'studio.mjs'),'cut',example,'--frame','156','--pack','--mix'],{encoding:'utf8'});
  assert.equal(v.status,0,v.stderr);const q=JSON.parse(v.stdout);assert.deepEqual(q.position.sources.map(s=>s.frame),[156,36]);
  assert.equal(openReel(q.file).timeline.frames,504);assert.equal(json(q.analysis).samples,1008000);
  assert.equal(readFileSync(q.audio).length,44+1008000*4);assert.equal(sha(readFileSync(example)),hash);
});
