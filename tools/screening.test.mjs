import test from 'node:test';
import assert from 'node:assert/strict';
import {join,dirname} from 'node:path';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {execFileSync,spawnSync} from 'node:child_process';
import {root,resultDir,json,sha} from '../lib/registry.mjs';
import {deliver} from '../lib/delivery.mjs';
import {encode} from '../lib/media.mjs';
import {load,picture,raster} from '../lib/scene.mjs';
import {screen,verifySet} from '../lib/suite.mjs';
import {matchFrame} from '../lib/screening.mjs';

const call=(...a)=>spawnSync(process.execPath,[join(root,'studio.mjs'),...a],{encoding:'utf8'});
function example(){
  const d=resultDir('handoff-test'),file=join(d,'src.json');
  const s={...json(join(root,'examples/chimes.json')),title:'承接 </script> 标签',width:192,height:108};
  writeFileSync(file,JSON.stringify(s),{flag:'wx'});
  return async (mute,wrong=false)=>{
    const m=call('movie',file,'--from','40','--count','9',...(mute?['--mute']:[]));assert.equal(m.status,0,m.stderr);
    const film=JSON.parse(m.stdout).file;
    return deliver(file,{film,mute,from:40,count:9,receipt:join(dirname(film),'render.json'),...(wrong?{png:file}:{})});
  };
}
function unpack(path){
  const out=resultDir('transfer-test');
  execFileSync('python3',['-B','-c',`from zipfile import ZipFile
from pathlib import Path
import sys
with ZipFile(sys.argv[1]) as z:
    assert not z.testzip() and len(set(z.namelist()))==len(z.namelist())
    assert all(n.startswith('Melo-Delivery/') and '..' not in Path(n).parts for n in z.namelist())
    z.extractall(sys.argv[2])`,path,out]);return join(out,'Melo-Delivery');
}

test('对照按相同素材与源帧定位，不按时长百分比猜测，不混淆重复镜头',()=>{
  const a={sources:{old:{hash:'same'},extra:{hash:'other'}}},b={sources:{new:{hash:'same'}},rows:[{index:4,source:[['new',28]]}]};
  assert.deepEqual(matchFrame(a,b,{source:[['old',28]]}),{index:4,partial:false});
  assert(matchFrame(a,b,{source:[['old',28],['extra',4]]}).partial);
  assert(matchFrame(a,b,{source:[['old',30]]}).reason);
  b.rows.push({index:33,source:[['new',28]]});assert.match(matchFrame(a,b,{source:[['old',28]]}).reason,/多处/);
});
test('两份可迁移交付集解包后能按外部摘要深验，所有影片和审片页均被绑定',async()=>{
  const build=example(),a=await build(false),b=await build(true),q=await screen([a.dir,b.dir],true);
  assert(q.passed&&q.deep);assert.equal(q.versions.length,2);assert.equal(sha(readFileSync(q.archive.file)),q.archive.sha256);
  const d=unpack(q.archive.file),v=await verifySet(d,{deep:true,digest:q.digest});
  assert(v.passed&&v.pinned&&v.versions.every(x=>x.replay));assert(!existsSync(join(d,'v2','mix.wav')));
  assert(!readFileSync(q.file,'utf8').includes(root));assert(!readFileSync(q.file,'utf8').includes('承接 </script>'));
  assert.equal(call('verify-set',d,'--digest','a'.repeat(64)).status,2);
  writeFileSync(join(d,'screen.html'),'changed');assert((await verifySet(d)).issues.includes('screen:changed'));
  writeFileSync(join(d,'v1','film.mp4'),'wrong');assert((await verifySet(d)).issues.some(s=>s.includes('changed:film.mp4')));
});
test('失败样本可以做离线诊断，但禁止以正式交付形式打包；重复清单不进入对照',async()=>{
  const build=example(),bad=await build(false,true);assert(!bad.passed);
  const q=await screen([bad.dir]);assert(!q.passed&&existsSync(q.file));
  await assert.rejects(screen([bad.dir],true),/未通过/);
  await assert.rejects(screen([bad.dir,bad.dir]),/重复/);await assert.rejects(screen([]),/1–4/);
});
test('单帧错色在成片解码后定位到真实源片帧号，而非片段相对序号',async()=>{
  const d=resultDir('mismatch-test'),src=join(d,'test.json');
  const data={...json(join(root,'examples/chimes.json')),width:320,height:180};
  writeFileSync(src,JSON.stringify(data),{flag:'wx'});
  const {s,draw}=await load(src),source=[];
  for(let f=37;f<49;f++)source.push(raster(picture(f===43?{...s,palette:s.palette.map(()=> '#FFFFEE')}:s,draw,f)));
  const movie=await encode({fps:s.fps,count:12,source});
  const q=await deliver(src,{from:37,count:12,film:movie.file,mute:true});
  assert.deepEqual(q.errors,[43]);assert(!q.gates.picture&&q.gates.audio);
  const rows=json(join(q.dir,'frames.json'));assert(rows[6].faults.includes('rgb'));assert.equal(rows[6].frame,43);
});

test('总清单中的不合法版本目录不得进入重验，额外文件不能被隐式接收',async()=>{
  const build=example(),a=await build(false),q=await screen([a.dir],true),d=unpack(q.archive.file);
  writeFileSync(join(d,'unexpected.txt'),'extra',{flag:'wx'});assert.deepEqual((await verifySet(d)).issues,['set:inventory']);
  const p=join(d,'index.json'),m=json(p);m.versions[0].folder='../outside';writeFileSync(p,JSON.stringify(m));
  await assert.rejects(verifySet(d),/格式/);
});
