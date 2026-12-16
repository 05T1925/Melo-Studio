import test from 'node:test';
import assert from 'node:assert/strict';
import {join,dirname} from 'node:path';
import {readFileSync,writeFileSync,symlinkSync,mkdtempSync,readdirSync} from 'node:fs';
import {Worker} from 'node:worker_threads';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {PNG} from 'pngjs';
import {root,resultDir,json,sha,folder} from '../lib/registry.mjs';
import {load,plan,picture,raster} from '../lib/scene.mjs';
import {cut} from '../lib/cut.mjs';
import {sound} from '../lib/sound.mjs';
import {composite} from '../lib/composite.mjs';
const voyage=join(root,'examples/voyage.json');
const cli=(...a)=>spawnSync(process.execPath,[join(root,'studio.mjs'),...a],{encoding:'utf8'});
const run=(...args)=>{const v=cli(...args);assert.equal(v.status,0,v.stderr);return JSON.parse(v.stdout);};
function save(doc){const f=join(resultDir('reel-test'),'story.json');writeFileSync(f,JSON.stringify(doc),{flag:'wx'});return f;}
function card(color,hz){
  return {art:'@ink',width:160,height:90,frames:36,fps:24,seed:317,title:'片源',loop:false,
    palette:[color,'#469B81','#F8CB80','#FFFFFF'],shots:[{label:'色板',from:0,to:36}],
    strokes:[{id:'stroke',color:1,width:1,d:'M12 12H80',start:0,end:2,tip:false}],
    sound:{master:.7,tracks:[{id:'tones',name:'琴音',gain:.88,events:[{kind:'pad',at:0,len:36,gain:.5,pan:0,hz,attack:.2,release:.3}]}]}};
}
function documentFor(type){return {art:'@reel',title:'交接',width:160,height:90,fps:24,poster:15,fade:[0,0],
  sources:{a:card('#D83C21',245),b:card('#1748AF',392)},clips:[
    {id:'a',label:'A',source:'a',in:1,out:21},
    {id:'b',label:'B',source:'b',in:7,out:27,transition:{type,frames:type==='cut'?0:9}}]};}
const pic=(j,f)=>picture(j.s,j.draw,f);
const png=(j,f)=>PNG.sync.read(raster(pic(j,f)));
function pixel(image,x,y){const i=4*(y*image.width+x);return [...image.data.subarray(i,i+4)];}
const red=[216,60,33,255],blue=[23,72,175,255];

test('并行冷启动共享输出父目录，子目录各自独立，文件和符号链接仍拒绝',async()=>{
  const d=mkdtempSync(join(folder(join(root,'.cache')),'parallel-')),shared=join(d,'outputs');
  const gate=new Int32Array(new SharedArrayBuffer(4));
  const code=`import {workerData as d} from 'node:worker_threads';
    import {mkdtempSync} from 'node:fs';import {join} from 'node:path';
    const {folder}=await import(d.entry);
    if(Atomics.add(d.gate,0,1)===3)Atomics.notify(d.gate,0);
    else while(Atomics.load(d.gate,0)<4){const n=Atomics.load(d.gate,0);if(n>=4)break;if(Atomics.wait(d.gate,0,n,10000)==='timed-out')throw Error('线程未就绪');}
    mkdtempSync(join(folder(d.shared),'take-'));`;
  const url=new URL('data:text/javascript,'+encodeURIComponent(code));
  await Promise.all(Array.from({length:4},()=>new Promise((ok,fail)=>{
    const w=new Worker(url,{workerData:{gate,shared,entry:pathToFileURL(join(root,'lib/registry.mjs')).href}});
    w.once('error',fail);w.once('exit',c=>c?fail(Error('工作线程异常退出')):ok());
  })));
  assert.equal(folder(shared),shared);assert.equal(readdirSync(shared).length,4);
  const file=join(d,'taken');writeFileSync(file,'held',{flag:'wx'});assert.throws(()=>folder(file));
  if(process.platform!=='win32'){
    const alias=join(d,'alias');symlinkSync(shared,alias);assert.throws(()=>folder(alias));
  }
});

test('五种转场端点严格等于源镜头，遮罩方向和中段不透明度正确',async()=>{
  for(const type of cut.modes){
    const j=await load(save(documentFor(type))),{timeline:t,bank}=j.s._edit;
    if(type==='cut'){assert.equal(pic(j,19),pic(bank.a,20));assert.equal(pic(j,20),pic(bank.b,7));continue;}
    assert.equal(t.frames,31);assert.equal(pic(j,11),pic(bank.a,12));assert.equal(pic(j,19),pic(bank.b,15));
    const im=png(j,15),left=pixel(im,6,45),centre=pixel(im,80,45),right=pixel(im,150,45);
    if(type==='wipe'){assert.deepEqual(left,blue);assert.deepEqual(right,red);}
    if(type==='iris'){assert.deepEqual(left,red);assert.deepEqual(centre,blue);assert.deepEqual(right,red);}
    if(type==='dip')assert.deepEqual(centre,[0,0,0,255]);
    if(type==='dissolve'){assert.equal(centre[3],255);for(let i=0;i<3;i++)assert(Math.abs(centre[i]-(red[i]+blue[i])/2)<2);}
    assert(im.data.every((v,i)=>i%4!==3||v===255));
  }
});
test('同一素材重用时遮罩、渐变和内部引用分区，不出现重复根或交叉取色',()=>{
  const {timeline,bank}=plan(voyage)._edit;
  const paint=()=>'<svg><defs><linearGradient id="paint"/><clipPath id="stage"/></defs><g clip-path="url(#stage)"><path fill="url(#paint)"/></g></svg>';
  const svg=composite({timeline,bank},156,cut,paint);
  for(const prefix of ['in','out'])for(const id of ['paint','stage']){
    assert(svg.includes(`id="${prefix}-${id}"`));assert(svg.includes(`url(#${prefix}-${id})`));
  }
  assert.equal(svg.match(/<svg/g).length,1);assert.equal(svg.match(/id="edit-matte"/g).length,1);
});
test('端点黑场、三处转场、逆序定位与内嵌母版渲染逐字节一致',async()=>{
  const a=await load(voyage),b=await load(save(a.s._edit.doc));assert.equal(a.sourceHash,b.sourceHash);
  const master=sha(JSON.stringify(a.s._edit.doc));
  for(const f of [0,156,143,247,367,357,503,155,156,142]){
    const svg=pic(a,f);assert.equal(svg,pic(b,f));assert(!/NaN|Infinity/.test(svg));
    if(f===0||f===503)assert.deepEqual(pixel(png(a,f),670,302),[0,0,0,255]);
  }
  assert.equal(sha(JSON.stringify(a.s._edit.doc)),master);assert.throws(()=>pic(a,-1));assert.throws(()=>pic(a,504));
});
test('片段与整片同一帧采用相同 PCM；解码检查覆盖双镜重叠并拒绝错误参考',()=>{
  const doc=documentFor('dissolve'),f=save(doc),m=run('movie',f,'--from','9','--count','15');
  const {timeline,bank}=plan(f)._edit;
  const all=sound.wav(cut.mix(timeline,bank).pcm),part=readFileSync(join(dirname(m.file),'mix.wav'));
  assert(part.subarray(44).equals(all.subarray(44+9*8000,44+24*8000)));
  const v=run('probe',m.file,'--against',f,'--from','9');assert(v.sync.match&&v.joins.match);
  assert.equal(v.joins.from,9);assert.deepEqual(v.joins.contact[0].frames,[10,11,15,19,20]);
  assert(json(v.joins.analysis).results.some(k=>k.frame===15&&k.decodedFrame===6&&k.sources.length===2));
  assert(PNG.sync.read(readFileSync(v.joins.sheet)).width>0);
  doc.sources.b.palette[0]='#FFF2D9';const bad=cli('probe',m.file,'--against',save(doc),'--from','9');
  assert.equal(bad.status,2,bad.stderr);assert(!JSON.parse(bad.stdout).joins.match);assert(JSON.parse(bad.stdout).sync.match);
});
test('无声总片、主动静音和同画面原声不混淆；硬切不得隐式延长',()=>{
  const doc=documentFor('cut'),f=save(doc),muted=run('movie',f,'--mute','--from','17','--count','8');
  assert.deepEqual(muted.audio,[]);const v=run('probe',muted.file,'--against',f,'--mute','--from','17');assert(v.joins.match&&v.sync.match);
  for(const c of doc.clips)c.audio='mute';const silent=save(doc);
  const q=run('movie',silent,'--from','17','--count','8');assert.deepEqual(q.audio,[]);assert.equal(q.frames,8);
  assert.equal(q.firstRGBA,muted.firstRGBA);assert.equal(q.lastRGBA,muted.lastRGBA);
  assert(run('probe',q.file,'--against',silent,'--from','17').sync.match);
  assert.notEqual(cli('sound',f,'--preset','ink').status,0);
});
test('同目录素材修改影响来源摘要；真实竖幅以镜头输出尺寸校验',async()=>{
  const doc=documentFor('wipe'),f=save(doc),src=join(dirname(f),'local.json');
  writeFileSync(src,JSON.stringify(doc.sources.a),{flag:'wx'});doc.sources.a={file:'local.json'};writeFileSync(f,JSON.stringify(doc));
  const a=await load(f);writeFileSync(src,JSON.stringify(card('#BB1277',245)));const b=await load(f);
  assert.notEqual(a.sourceHash,b.sourceHash);assert.notEqual(pic(a,4),pic(b,4));
  const source=json(join(root,'examples/fjord.json'));source.lens.format='portrait';
  doc.sources={a:source,b:source};assert.throws(()=>plan(save(doc)),/尺寸/);
  doc.width=720;doc.height=1280;const p=await load(save(doc)),im=png(p,15);assert.deepEqual([im.width,im.height],[720,1280]);
});
