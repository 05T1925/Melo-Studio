import {test} from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,readFileSync} from 'node:fs';
import {PNG} from 'pngjs';
import {json,root,catalog,folder,sha} from '../lib/registry.mjs';
import {validate,load,picture,raster} from '../lib/scene.mjs';
import {sourceIndex,querySources,matchSources} from '../lib/sources.mjs';
import {diffFiles,blink} from '../lib/review.mjs';
const temp=()=>mkdtempSync(join(folder(join(root,'.cache')),'upstream-'));
const emit=(dir,i,arr=[],w=32,h=32)=>{
  const p=new PNG({width:w,height:h});p.data.fill(0);
  for(let k=3;k<p.data.length;k+=4)p.data[k]=255;
  for(const [x,y,v,a=255] of arr)p.data.set([v,v,v,a],(y*w+x)*4);
  const file=join(dir,`shot${i}.png`);writeFileSync(file,PNG.sync.write(p),{flag:'wx'});return file;
};
const cli=(...args)=>spawnSync(process.execPath,[join(root,'studio.mjs'),...args],{cwd:root,encoding:'utf8'});
const lock=()=>json(join(root,'skills/melo-director/references/upstreams.json'));
test('来源检索：上游版本锚定并保留旧目录，筛选可复现',()=>{
  const rows=sourceIndex();assert.equal(rows.length,catalog.references.length+catalog.picks.length);
  assert.equal(rows.filter(r=>r.commit).length,Object.keys(lock().entries).length);
  assert(rows.filter(r=>r.commit).every(r=>r.url.includes('/blob/'+r.commit+'/')));
  assert.equal(querySources(['Pixelmatch','--pinned','--mode','installed']).length,1);
  const org=querySources(['org:vibe-motion']);assert(org.length>0 && org.every(r=>r.repo.startsWith('vibe-motion/')));
  const q=querySources(['--skill','melo-review','--pinned','Vibe','Motion']);assert(q.length>0);assert(q.every(x=>x.skill==='review'&&x.mode==='method'));
  assert.deepEqual(q,matchSources(rows,{query:'vibe-motion',skill:'review',pinned:true}));
  assert.equal(querySources(['--area','不存在']).length,0);assert.throws(()=>querySources(['--mode','invalid']));
  assert.equal(cli('sources','--skill','missing').status,1);
});
test('字幕资料覆盖断行、字形、时间和旁挂格式，且不声明安装',()=>{
  const rows=querySources(['--area','字幕与阅读','--pinned']);
  assert(rows.length>=18&&new Set(rows.map(x=>x.repo)).size>=16);
  for(const term of ['Skill','SDK','禁则','字形','读速','避让','WebVTT','SRT','词级'])assert(matchSources(rows,{query:term}).length);
  assert(rows.every(x=>x.use==='research-only'&&x.url.includes(x.commit)&&x.limit));
});
test('多画幅资料可按技能、SDK 和方法查询，不能将外部资料标为本地实现',()=>{
  const picks=querySources(['--area','多画幅编排','--pinned']);
  assert(picks.length>=18&&new Set(picks.map(p=>p.repo)).size>=16);
  assert(picks.every(p=>p.use==='research-only'&&p.url.endsWith(p.file)&&p.limit));
  for(const term of ['Skill','SDK','安全区','AutoFlip','视口'])assert(matchSources(picks,{query:term}).length);
  for(const p of picks.filter(p=>p.licenseHint==='UNKNOWN'))assert.equal(p.mode,'restricted');
});
test('没有许可信息时不能标成可引入；拒绝失配路径、悬空指纹及重复条目',()=>{
  const l=lock(),k=Object.keys(l.entries)[0];l.entries[k].commit='x';assert.throws(()=>sourceIndex(catalog,l));
  const c=structuredClone(catalog);c.picks.find(x=>x.repo==='vibe-motion/skills').mode='trial';assert.throws(()=>sourceIndex(c,lock()));
  for(const mutate of [x=>x.pop(),x=>x.push(x[0]),x=>x[0].file='../test']){
    const src=structuredClone(catalog);mutate(src.picks);assert.throws(()=>sourceIndex(src,lock()));
  }
});
test('渐入彩色：单时钟、无状态、文字与图案共用色板，收尾精确回原图',async()=>{
  for(const id of ['letter','mark','seal']){
    const {s,draw}=await load(join(root,`examples/${id}.json`));const original=picture(s,draw,65),originalMid=picture(s,draw,44),pal=[...s.palette];
    s.reveal={start:31,end:65};validate(JSON.parse(JSON.stringify(s)));
    const early=picture(s,draw,30),mid=picture(s,draw,44);
    assert(mid!==originalMid);assert(picture(s,draw,65)===original);assert(picture(s,draw,44)===mid);assert.deepEqual(pal,s.palette);
    const p=PNG.sync.read(raster(early));let max=0;
    for(let k=0;k<p.data.length;k+=4)max=Math.max(max,Math.abs(p.data[k]-p.data[k+1]),Math.abs(p.data[k]-p.data[k+2]));
    assert(max<=1);if(id==='letter')assert.match(early,/id="melo-type-title"/);
  }
});
test('循环、越界和非法渐入参数不能静默带入成片',()=>{
  const s=json(join(root,'examples/letter.json'));
  for(const reveal of [null,true,{start:0,end:0},{start:-1,end:8},{start:5,end:2},{start:1,end:s.frames},{start:2.2,end:8}])assert.throws(()=>validate({...s,reveal}));
  assert.throws(()=>validate({...s,loop:true,reveal:{start:0,end:84}}));
  assert.throws(()=>validate({...s,reveal:{start:0,end:84,ease:'bad'}}),/仅允许/);
});
test('同帧比较：不同透明区的隐藏颜色不等于可见差异，不覆盖参考图',()=>{
  const d=temp(),a=emit(d,1,[[5,6,255,0]]),b=emit(d,2,[[5,6,0,0]]),h=sha(readFileSync(a));
  const report=diffFiles(a,b);assert.equal(report.hiddenRgbPixels,1);assert.equal(report.alphaPixels,0);assert.equal(report.rawPixels,1);assert.equal(report.perceptualPixels,0);assert.equal(report.passed,null);
  assert.equal(diffFiles(a,b,{exact:true}).passed,false);assert.equal(diffFiles(a,b,{'max-pixels':0}).passed,true);
  assert.equal(diffFiles(a,a,{exact:true}).passed,true);assert.equal(sha(readFileSync(a)),h);
});
test('显式预算越界保留差分图和可机器读取的退出码，拒绝错配画幅',()=>{
  const d=temp(),a=emit(d,50),b=emit(d,51,[[3,7,255],[4,7,255]]),c=emit(d,52,[],28);
  const res=cli('diff',a,b,'--include-aa','--max-pixels','1');assert.equal(res.status,2,res.stderr);
  const j=JSON.parse(res.stdout);assert.deepEqual(j.visualRegionXYWH,[3,7,2,1]);assert.equal(j.perceptualPixels,2);
  const mask=PNG.sync.read(readFileSync(join(j.out,'mask.png')));assert.equal(mask.data[4*(32*7+3)+3],255);
  assert.equal(json(join(j.out,'report.json')).passed,false);assert.throws(()=>diffFiles(a,c),/尺寸/);
  assert.throws(()=>diffFiles(a,b,{threshold:2}));assert.throws(()=>diffFiles(a,b,{exact:true,'max-pixels':1}));
});
test('移动亮点保留原始计数，邻域两侧匹配时不当作静态区域突闪',()=>{
  const d=temp();for(let i=0;i<3;i++)emit(d,i,[[5+i,7,224]]);
  const q=blink(d);assert.equal(q.rawCandidates[0].possibleMotion,1);assert.deepEqual(q.suspects,[]);
  assert.equal(blink(d,{radius:0}).suspects[0].frame,1);
  assert.throws(()=>blink(d,{radius:-1}));
});
test('低反差变化不可将阈值内误写为完全一致',()=>{
  const d=temp(),a=emit(d,0,[[8,9,128]]),b=emit(d,1,[[8,9,130]]);
  const r=diffFiles(a,b,{exact:true});assert.equal(r.rawPixels,1);assert.equal(r.perceptualPixels,0);assert.equal(r.passed,false);assert.match(r.notice,/阈值/);
});
test('短促明暗反转：中间帧可定位，保持和单调变化不报；大运动不计作已验',()=>{
  const d=temp();[0,0,190,0,0,80,160,160].forEach((v,i)=>emit(d,60+i,[[9,12,v]]));
  const report=blink(d);assert.equal(report.reviewed,6);assert.deepEqual(report.suspects,[{frame:62,pixels:1,peak:190,at:[9,12]}]);
  const moving=temp();emit(moving,0);emit(moving,1,Array.from({length:128},(_,i)=>[i%32,i>>5,255]));emit(moving,2);
  const s=blink(moving);assert.deepEqual(s.skipped,[1]);assert.equal(s.reviewed,0);assert.deepEqual(s.suspects,[]);
  const broken=temp();emit(broken,0);emit(broken,2);assert.throws(()=>blink(broken));
});
