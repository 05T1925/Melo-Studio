import test from 'node:test';
import assert from 'node:assert/strict';
import {join,dirname} from 'node:path';
import {readFileSync,writeFileSync,cpSync,renameSync,symlinkSync,existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {root,resultDir,json,sha} from '../lib/registry.mjs';
import {deliver,verify} from '../lib/delivery.mjs';
import {visualStats} from '../lib/inspector.mjs';
const invoke=(...args)=>spawnSync(process.execPath,[join(root,'studio.mjs'),...args],{encoding:'utf8'});
const run=(...args)=>{const v=invoke(...args);assert.equal(v.status,0,v.stderr);return JSON.parse(v.stdout);};
const write=(file,value)=>writeFileSync(file,JSON.stringify(value));
function fixture(){
  const dir=resultDir('review-test'),source=join(dir,'base.json');
  const data={...json(join(root,'examples/chimes.json')),width:256,height:144};write(source,data);
  const v=run('movie',source,'--from','13','--count','12'),folder=dirname(v.file);
  const opt={film:v.file,from:13,count:12,frame:18,receipt:join(folder,'render.json'),wav:join(folder,'mix.wav')};
  return {dir,source,data,opt};
}
function duplicate(path){const dir=join(resultDir('moved'),'另一个版本');cpSync(path,dir,{recursive:true});return dir;}

test('完整证据链可迁移，深验复现海报、声轨、帧表、图像与记录，输入不变',async()=>{
  const {source,opt}=fixture(),before=sha(readFileSync(source));
  const q=await deliver(source,opt);assert(q.passed);const dir=duplicate(q.dir);
  const r=await verify(dir,{digest:q.digest,deep:true});assert(r.integrity&&r.pinned&&r.passed&&r.replay);assert.equal(r.checked,12);
  const frames=json(join(dir,'frames.json'));assert.deepEqual(frames.map(x=>x.frame),Array.from({length:12},(_,i)=>i+13));
  assert.equal(frames[0].index,0);assert.equal(frames[0].pts,0);assert.equal(sha(readFileSync(source)),before);
  for(const name of ['manifest.json','frames.json','report.json','receipt.json'])assert(!readFileSync(join(dir,name),'utf8').includes(root));
  assert(!json(join(dir,'manifest.json')).binding.png);assert(json(join(dir,'manifest.json')).binding.wav);
});
test('缺件、换件、额外项、伪造清单和链接拒绝作为合格交付',async()=>{
  const {source,opt}=fixture(),q=await deliver(source,opt),d=duplicate(q.dir);
  renameSync(join(d,'poster.png'),join(d,'other.png'));writeFileSync(join(d,'mix.wav'),'different');
  const v=await verify(d);assert(!v.passed);assert.deepEqual(v.issues.sort(),['changed:mix.wav','extra:other.png','missing:poster.png']);
  const changed=duplicate(q.dir),p=join(changed,'manifest.json'),m=json(p);
  m.files[0].file='../recipe.json';write(p,m);assert(!(await verify(changed,{digest:q.digest})).passed);await assert.rejects(verify(changed),/角色/);
  if(process.platform!=='win32'){
    const dest=join(d,'poster.png');symlinkSync(join(q.dir,'poster.png'),dest);assert((await verify(d)).issues.includes('invalid:poster.png'));
  }
});
test('即使同时重写海报和内部摘要，外部摘要与深验仍能独立发现',async()=>{
  const {source,opt}=fixture(),q=await deliver(source,opt),d=duplicate(q.dir),p=join(d,'manifest.json'),m=json(p);
  const b=Buffer.from('different');writeFileSync(join(d,'poster.png'),b);
  Object.assign(m.files.find(x=>x.file==='poster.png'),{size:b.length,sha256:sha(b)});write(p,m);
  assert((await verify(d)).integrity);assert(!((await verify(d,{digest:q.digest})).passed));
  assert((await verify(d,{deep:true})).issues.includes('replay:poster.png'));
});
test('错海报、错混音和不符的历史记录独立判错，绝不改写输入',async()=>{
  const {source,opt,dir}=fixture(),bad=join(dir,'wrong.json');write(bad,{});
  const mark=await deliver(source,{...opt,png:bad,wav:bad,receipt:bad});
  assert(!mark.passed);assert.deepEqual(mark.gates,{picture:true,audio:true,receipt:false,poster:false,wav:false});
  assert.equal(readFileSync(bad,'utf8'),'{}');const v=await verify(mark.dir);assert(v.integrity&&!v.recordedPass&&!v.passed);
});
test('不执行脚本，拒绝错误帧区间及静音与混音混用',async()=>{
  const {source,opt,dir}=fixture();await assert.rejects(deliver(source,{...opt,frame:25}),/海报/);
  await assert.rejects(deliver(source,{...opt,mute:true}),/静音/);
  const file=join(dir,'external.json'),flag=join(dir,'ran');write(file,json(join(root,'examples/orbit.json')));
  writeFileSync(join(dir,json(file).art),`import {writeFileSync} from 'node:fs';writeFileSync(${JSON.stringify(flag)},'ran');`);
  await assert.rejects(deliver(file,opt),/脚本/);assert(!existsSync(flag));
});
test('无声对照不会把缺失的预期声轨判作已通过',async()=>{
  const {source,opt}=fixture();const muted=run('movie',source,'--from','13','--count','12','--mute');
  const common=['deliver',source,'--film',muted.file,'--from','13','--count','12'];
  const bad=invoke(...common);assert.equal(bad.status,2,bad.stderr);assert(!JSON.parse(bad.stdout).gates.audio);
  const ok=run(...common,'--mute');assert(ok.passed);assert(!existsSync(join(ok.dir,'mix.wav')));
  assert(run('verify',ok.dir,'--digest',ok.digest,'--deep').passed);
  const wrong=invoke('deliver',source,'--film',opt.film,'--from','13','--count','12','--mute');assert.equal(wrong.status,2);
});
test('错色与错声分开判定，定位帧号仍指向原时间轴',async()=>{
  const {source,opt,data}=fixture(),{film,from,count}=opt;
  const other=structuredClone(data);other.palette.fill('#DD9988');write(source,other);
  const a=await deliver(source,{film,from,count});assert(!a.gates.picture&&a.gates.audio);
  assert(a.errors.includes(13)&&a.errors.includes(24));
  data.sound.master=0;write(source,data);
  const b=await deliver(source,{film,from,count});assert(b.gates.picture&&!b.gates.audio);
  assert(b.errors.length>0);assert(json(join(b.dir,'frames.json')).some(x=>x.faults.includes('wave')));
});

test('局部更换画面不会被整帧均值掩盖，块坐标可追溯',()=>{
  const w=120,h=80,a=Buffer.alloc(w*h*4,255),b=Buffer.alloc(w*h*3,255);
  for(let y=30;y<40;y++)for(let x=20;x<30;x++)b.fill(0,3*(y*w+x),3*(y*w+x+1));
  const v=visualStats(a,b,w,h,new Uint8Array(w*h),true);assert(v.mae<8&&v.tile===255);assert.deepEqual(v.where,[2,3]);
});
