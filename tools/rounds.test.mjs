import test from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {writeFileSync,readFileSync} from 'node:fs';
import {root,resultDir,sha} from '../lib/registry.mjs';
import {notes} from '../lib/annotations.mjs';
import {createRounds} from '../lib/rounds.mjs';
import {rounds as api} from '../lib/round-cli.mjs';

const version=(name,offset)=>({digest:sha(name),report:{range:{from:offset}},sources:{a:{hash:sha('same')}},rows:[4,5,6].map((f,i)=>({frame:offset+i,index:i,source:[['a',f]]}))});
const v=version('A',10),b=version('B',33);
const add=(text='复听尾音',frame=10,book=notes.empty(),id='sound')=>notes.add(book,v,{text,id,frame,category:'sound'});
const step=(book,op)=>notes.update(book,v,'sound',op,'状态机测试');
const sheet=(who,round,book)=>api.submit(book,who,who,round);
const choose=(j,op,pick,reason='示例处理')=>api.decide(j,v,{group:'g1',by:'lead',round:4,op,pick,reason});
const fixed=step(add(),'fixed'),ok=step(fixed,'verified');

test('相同材料重导入不重复计数，按内容归一化顺序，与输入顺序无关',async()=>{
  const book=add('第二条',12,add(),'tail'),p=await sheet('a',1,book),reversed=await sheet('a',1,{...book,items:[...book.items].reverse()});
  assert.deepEqual(p,reversed);const q=await sheet('b',1,add());const j=await api.merge([p,reversed,q]);
  assert.equal(j.sheets.length,2);assert.deepEqual(j,await api.merge([q,p,j]));assert.deepEqual(j,await api.merge([j,j]));
  const report=api.summary(j,v);assert.equal(report.total,2);assert.equal(report.duplicates,1);assert.equal(report.active,3);assert.equal(report.people.length,2);
});
test('不同审阅者同号异帧独立，意见相同可并组但保留各人记录',async()=>{
  const a=await sheet('author',1,add()),q=await sheet('sound',1,add('其他意见',11));
  const j=await api.merge([a,q]);assert.equal(api.summary(j,v).total,2);assert.equal(api.project(j).items.length,2);
  const r=await sheet('third',1,add(' 复听尾音  '));const report=api.summary(await api.merge([j,r]),v);
  assert.equal(report.groups[0].kind,'duplicate');assert.equal(report.groups[0].rows.length,2);assert.equal(report.conflicts,0);
});
test('后轮只能延伸同一记录；省略、倒退和改写不能覆盖已有历史',async()=>{
  const p=await sheet('a',1,add('节奏',11,add(),'extra')),q=await sheet('a',2,fixed),last=await sheet('a',3,ok);
  const j=await api.merge([last,q,p]);const r=api.summary(j,v);assert.equal(r.active,2);assert.equal(r.submitted,4);assert.equal(r.verified,1);
  assert.deepEqual(r.people[0].rounds,[1,2,3]);const later=await sheet('a',4,add());
  const conflict=api.summary(await api.merge([j,later]),v);assert.equal(conflict.groups[0].kind,'fork');assert.equal(conflict.conflicts,1);
  assert.equal(api.summary(j,b).verified,0);assert.equal(api.summary(j,b).groups[0].rows[0].frame,33);
});
test('分歧不是投票；选用未复核意见仍然不能签收，旧版决定不能带到新版',async()=>{
  const j=await api.merge([await sheet('one',1,ok),await sheet('two',1,add('建议收尾再轻一些'))]);
  assert.equal(api.summary(j,v).groups[0].kind,'disagreement');const hold=await choose(j,'choose',2);assert(!api.summary(hold,v).clear);
  const accepted=await choose(j,'choose',1);assert(api.summary(accepted,v).clear);assert(!api.summary(accepted,b).clear);
  assert.equal(api.summary(accepted,v).groups[0].rows.length,2);assert(!api.summary(await choose(accepted,'reopen'),v).clear);
  assert.equal(j.decisions.length,0);assert.equal((await choose(j,'keep')).decisions.length,1);
});
test('并行处置合并后保留分叉，必须引用全部当前父记录才能收敛',async()=>{
  const j=await api.merge([await sheet('a',1,add()),await sheet('b',1,add('增加余韵'))]);
  const a=await choose(j,'choose',1),b=await choose(j,'keep');const both=await api.merge([a,b]);
  assert.deepEqual(both,await api.merge([b,a]));assert.equal(api.summary(both,v).parallel,1);assert.equal(api.summary(both,v).conflicts,1);
  const final=await choose(both,'keep',undefined,'合并两位处置人的分支');assert.equal(final.decisions.at(-1).parents.length,2);
  assert.equal(api.summary(final,v).conflicts,0);assert.equal(api.summary(final,v).historic.length,2);
  const extra=await sheet('third',3,add('建议删去'));assert.equal(api.summary(await api.merge([final,extra]),v).conflicts,1);
});
test('拒绝编号冒用、空批注、摘要漂移、错误轮次及缺少父提交',async()=>{
  const a=await sheet('a',1,add()),b=await api.submit(add(),'a','另一个名称',2);
  await assert.rejects(api.merge([a,b]),/多个名称/);await assert.rejects(sheet('a',0,add()));await assert.rejects(sheet('a',1,notes.empty()));
  const tampered=structuredClone(a);tampered.sheets[0].book.items[0].text='被修改';await assert.rejects(api.validate(tampered),/摘要/);
  const j=await api.merge([a,await sheet('b',1,add('需要确认'))]);await assert.rejects(choose(j,'choose',0));await assert.rejects(choose(j,'keep',undefined,' '));
  const chain=await choose(await choose(j,'keep'),'reopen');chain.decisions.shift();await assert.rejects(api.validate(chain),/父记录/);
  await assert.rejects(api.validate(j,[],true),/所有批注/);
});
test('在浏览器和命令端使用相同摘要，几何不同的意见不按文字误合并',async()=>{
  const portable=createRounds(notes,async text=>Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))).toString('hex'));
  const a=await sheet('a',1,add()),p=await portable.submit(add(),'a','a',1);assert.deepEqual(a,p);
  const book=add();book.items[0].rect=[.1,.2,.3,.4];const j=await portable.merge([a,await sheet('b',1,book)]);
  assert.equal(api.summary(j,v).total,2);assert.deepEqual(portable.summary(j,v),api.summary(j,v));
});
test('独立投稿和归并命令输出新文件，输入不变',()=>{
  const file=join(resultDir('round-test'),'n.json');writeFileSync(file,JSON.stringify(add()),{flag:'wx'});const before=readFileSync(file);
  const run=(...args)=>{const p=spawnSync(process.execPath,[join(root,'studio.mjs'),'rounds',...args],{encoding:'utf8'});assert.equal(p.status,0,p.stderr);return JSON.parse(p.stdout);};
  const first=run('submit',file,'--reviewer','edit','--name','剪辑席','--round','1');const merged=run('merge',first.file,first.file);
  assert.equal(merged.sheets,1);assert.equal(merged.repeatedSheets,1);assert.equal(first.digest,merged.digest);assert.notEqual(first.file,merged.file);assert(before.equals(readFileSync(file)));
});
