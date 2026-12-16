import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {readFileSync,writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {createAnnotations,notes} from '../lib/annotations.mjs';
import {root,sha,json,resultDir} from '../lib/registry.mjs';
import {deliver} from '../lib/delivery.mjs';
const hash=sha('paper');
function version(key,offset,locals,sources={ink:{hash}}){
  return {digest:sha(key),report:{range:{from:offset}},sources,rows:locals.map((local,i)=>({index:i,frame:offset+i,source:Array.isArray(local)?local:[['ink',local]],light:i+21,audio:{rms:i/10}}))};
}
const a=version('long',100,[17,18,19,20]),b=version('short',7,[18,19]);
const input={frame:101,text:'保留笔尖前方的留白',rect:[.2,.15,.1,.3]},book=notes.add(notes.empty(),a,input);
const mark=(q,v,s)=>notes.update(q,v,'note-1',s,'已逐帧对照');

test('以绝对帧和素材摘要定位，不依赖标题、切片序号或剪辑位置',()=>{
  const renamed=version('trim',50,[[['new',18]]],{new:{hash}});
  assert.equal(notes.locate(book.items[0],a).frame,101);
  assert.deepEqual(notes.locate(book.items[0],renamed),{match:'exact',frame:50,status:'pending'});
  const q=notes.summarize(book,[a,b]);assert.equal(q[1].rows[0].delta.frames,-94);assert.equal(q[1].rows[0].delta.luma,-1);
  assert.equal(q[1].rows[0].delta.rms,-.1);assert.equal(q[1].unresolved,1);
});
test('状态按目标清单隔离，修订不等于复核，同源新版本必须重新判定',()=>{
  assert.throws(()=>mark(book,a,'verified'));
  const fixed=mark(book,a,'fixed'),ok=mark(fixed,a,'verified');
  assert.equal(notes.locate(ok.items[0],a).status,'verified');assert.equal(notes.locate(ok.items[0],b).status,'pending');
  const returned=mark(ok,a,'reopened');assert.equal(notes.locate(returned.items[0],a).status,'reopened');
  assert.throws(()=>mark(returned,a,'verified'));assert.equal(book.items[0].events.length,1);
  assert.throws(()=>notes.update(ok,a,'note-1','reopened','  '));
  assert.throws(()=>notes.update(ok,a,'note-1','bind','尝试覆盖原始帧',103));
});
test('同一素材重复出现不能猜测，须人工选定帧并记录原因',()=>{
  const dup=version('duplicate',0,[18,18,19]);const row=notes.locate(book.items[0],dup);
  assert.equal(row.status,'ambiguous');assert.deepEqual(row.candidates,[0,1]);assert.throws(()=>mark(book,dup,'fixed'));
  const q=notes.update(book,dup,'note-1','bind','使用第二次出现的同一笔',1);
  assert.deepEqual(notes.locate(q.items[0],dup),{match:'manual',frame:1,status:'pending'});
  const ok=mark(mark(q,dup,'fixed'),dup,'verified');const moved=notes.update(ok,dup,'note-1','bind','重新定位到第一处',0);
  assert.equal(notes.locate(moved.items[0],dup).status,'pending');assert.equal(moved.items[0].events.length,5);
  assert.throws(()=>notes.validate(moved,[dup],true));assert(notes.validate(moved,[dup,a],true));
});
test('替换、剪除、找不到和交接的部分匹配要区分，部分命中不得自动落框',()=>{
  const q=book.items[0];for(const [v,code] of [[version('x',0,[18],{ink:{hash:sha('new')}}),'replaced'],[version('y',0,[16,20]),'removed'],
    [version('z',0,[[['other',18]]],{other:{hash:sha('new')}}),'missing'],[version('blend',0,[[['ink',18],['sky',7]]],{ink:{hash},sky:{hash:sha('sky')}}),'partial']]){
    assert.equal(notes.locate(q,v).status,code);assert.equal(notes.locate(q,v).frame,null);
  }
});
test('转场两侧必须完整匹配；事件的本地和总片帧不能被静默改写',()=>{
  const sources={ink:{hash},bell:{hash:sha('bell')}};
  const one=version('mix1',4,[[['ink',18],['bell',16]]],sources);
  const two=version('mix2',8,[[['bell',16],['ink',18]]],sources);
  const q=notes.add(notes.empty(),one,{...input,frame:4,category:'transition'});
  assert.equal(notes.locate(q.items[0],b).status,'partial');assert.equal(notes.locate(q.items[0],two).frame,8);
  const bad=structuredClone(q);bad.items[0].events[0].anchor.refs[0].local=19;assert.throws(()=>notes.validate(bad,[one]));
});
test('拒绝非法区域、空文本、重复编号、伪造历史及未登记字段',()=>{
  for(const rect of [[0,0,0,1],[.9,0,.2,.9],[-.1,.2,.1,.1],[0,0,1,Infinity],[],{},'bad'])assert.throws(()=>notes.add(notes.empty(),a,{...input,rect}));
  for(const p of [{text:''},{frame:99},{frame:100.1},{id:'bad/'},{category:'invalid'}])assert.throws(()=>notes.add(notes.empty(),a,{...input,...p}));
  assert.throws(()=>notes.add(book,a,{...input,id:'note-1'}));assert.throws(()=>notes.validate({...book,html:'not accepted'}));
  const bad=structuredClone(book);bad.items[0].events[0].op='verified';assert.throws(()=>notes.validate(bad));
});
test('网页可移植计算与命令端语义相同，二次定位不依赖缓存',()=>{
  const own=createAnnotations();assert.deepEqual(own.summarize(JSON.parse(JSON.stringify(book)),[a,b]),notes.summarize(book,[a,b]));
  const other=version('redo',0,[18,19,20]);other.rows[0].audio=null;assert.equal(own.summarize(book,[a,other])[1].rows[0].delta.rms,null);
});
test('命令行创建、标记、严格检查独立另存，不得改动交付清单',async()=>{
  const cli=(...args)=>spawnSync(process.execPath,[join(root,'studio.mjs'),...args],{encoding:'utf8'});
  const run=(...args)=>{const q=cli(...args);assert.equal(q.status,0,q.stderr);return JSON.parse(q.stdout);};
  const file=join(resultDir('annotation-test'),'source.json');writeFileSync(file,JSON.stringify({...json(join(root,'examples/chimes.json')),width:192,height:108}),{flag:'wx'});
  const m=run('movie',file,'--from','10','--count','7','--mute');const d=await deliver(file,{from:10,count:7,mute:true,film:m.file});
  const first=run('notes','add',d.dir,'--frame','14','--text','检查月色','--rect','.2,.1,.3,.3');
  assert.equal(cli('notes','check',d.dir,'--notes',first.file,'--strict').status,2);
  const step=(file,state)=>run('notes','mark',d.dir,'--id',first.id,'--notes',file,'--state',state,'--reason','样例状态测试');
  const done=step(step(first.file,'fixed').file,'verified');assert.notEqual(done.file,first.file);
  assert(run('notes','check',d.dir,'--notes',done.file,'--strict').clear);
  assert.equal(json(first.file).items[0].events.length,1);assert.equal(sha(readFileSync(join(d.dir,'manifest.json'))),d.digest);
});
