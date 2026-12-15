import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync,copyFileSync,existsSync,mkdtempSync,renameSync,symlinkSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {spawnSync} from 'node:child_process';
import {root,folder,inventory,applyFiles,sha} from '../lib/registry.mjs';
import {types} from '../lib/timeline.mjs';
import {plan,load,picture,raster} from '../lib/scene.mjs';
import {preview} from '../lib/preview.mjs';
const file=join(root,'examples/letter.json'),temp=()=>mkdtempSync(join(folder(join(root,'.cache')),'edition-'));
function fixture(){
  const kit=temp(),wb=join(kit,'.workbuddy');
  for(const name of ['package.json','catalog.json','studio.mjs','lib/registry.mjs',...inventory().map(r=>'skills/'+r.key)]){
    mkdirSync(dirname(join(kit,name)),{recursive:true});copyFileSync(join(root,name),join(kit,name));
  }
  const cli=(...args)=>spawnSync(process.execPath,[join(kit,'studio.mjs'),...args],{encoding:'utf8',cwd:kit});
  return {kit,wb,cli};
}
test('旧锁迁移、首次预检无副作用、资源指纹及私改保护',()=>{
  const {kit,wb,cli}=fixture();const preview=cli('deploy','--dry-run');assert.equal(preview.status,0);assert(!existsSync(wb));
  const files={};for(const i of inventory().filter(v=>v.entry&&v.id!=='melo-director')){
    const f=join(wb,'skills',i.key);mkdirSync(dirname(f),{recursive:true});writeFileSync(f,i.data);files[i.id]=i.hash;
  }
  const lock=join(wb,'melo-skills.lock.json');writeFileSync(lock,JSON.stringify({version:'1.1.0',files}));
  const res=cli('deploy','--update');assert.equal(res.status,0,res.stderr);
  const data=JSON.parse(readFileSync(lock));assert.equal(data.schema,2);assert.deepEqual(Object.keys(data.resources).sort(),inventory().filter(i=>!i.entry).map(i=>i.key).sort());
  assert.equal(cli('deploy','--verify').status,0);
  const script=join(wb,'skills/melo-director/scripts/plan.mjs');
  const demo=spawnSync(process.execPath,[script,'demo'],{cwd:temp(),encoding:'utf8'});assert.equal(JSON.parse(demo.stdout).mode,'plan-only');
  const privateFile=join(wb,'skills/melo-director/references/routes.json');writeFileSync(privateFile,'local');
  const entry=join(wb,'skills/melo-director/SKILL.md'),before=readFileSync(entry);
  writeFileSync(join(kit,'skills/melo-director/SKILL.md'),Buffer.concat([before,Buffer.from('revision')]));
  const diff=JSON.parse(cli('deploy','--dry-run','--update').stdout);
  assert(diff.entries.some(i=>i.action==='conflict'));assert(diff.entries.some(i=>i.action==='update'));
  assert.notEqual(cli('deploy','--update').status,0);assert.notEqual(cli('deploy','--verify').status,0);
  assert.deepEqual(readFileSync(entry),before);assert.equal(readFileSync(privateFile,'utf8'),'local');
});
test('部署中途写入失败会恢复旧内容、撤回新增文件并保全锁',()=>{
  const dir=temp(),a=join(dir,'old'),b=join(dir,'fresh'),c=join(dir,'lock');writeFileSync(a,'old');writeFileSync(c,'v1');let step=0;
  const changes=[{file:a,before:sha('old'),data:'new'},{file:b,before:null,data:'fresh'},{file:c,before:sha('v1'),data:'v2'}];
  assert.throws(()=>applyFiles(dir,changes,(src,dst)=>{if(++step===3)throw Error('write interrupted');renameSync(src,dst);}),/回退/);
  assert.equal(readFileSync(a,'utf8'),'old');assert(!existsSync(b));assert.equal(readFileSync(c,'utf8'),'v1');
});
test('资源不允许目录逃逸、未声明脚本或链接目标',()=>{
  const {kit,cli}=fixture(),f=join(kit,'catalog.json'),catalog=JSON.parse(readFileSync(f)),d=catalog.skills.find(s=>s.id==='melo-director');
  const good=d.resources;for(const bad of ['../other','scripts/file.sh','assets/../brief.json',good[0]]){d.resources=[...good,bad];writeFileSync(f,JSON.stringify(catalog));assert.notEqual(cli('deploy','--dry-run').status,0);}
  d.resources=good;writeFileSync(f,JSON.stringify(catalog));
  if(process.platform!=='win32'){const wb=join(kit,'.workbuddy');mkdirSync(wb);symlinkSync(temp(),join(wb,'skills'));assert.notEqual(cli('deploy').status,0);}
});
test('导演编排与场景校验不执行绘图代码；只读不依赖编码器',()=>{
  const {cli}=fixture();const demo=cli('route','check');assert.equal(demo.status,0,demo.stderr);assert.equal(JSON.parse(demo.stdout).pairs,13);
  const r=cli('route','scene','still','preview','movie');assert.equal(JSON.parse(r.stdout).steps.length,8);
  assert.notEqual(cli('route','scene','movie','--execute').status,0);
  const dir=temp(),f=join(dir,'test.json');const scene=plan(file);scene.art='throw.mjs';writeFileSync(f,JSON.stringify(scene));writeFileSync(join(dir,'throw.mjs'),'throw Error("not a plan")');assert.equal(plan(f).art,'throw.mjs');
});
test('时间轴按横轴反解曲线，四层关键帧清晰且末字按时到达',async()=>{
  const {s,draw}=await load(file);assert.equal(s.layers.length,4);
  assert(Math.abs(types.bezier(.5,[.25,.1,.25,1])-.802403)<.00001);
  assert.equal(types.bezier(-1,[0,0,1,1]),0);assert.equal(types.bezier(1,[0,0,1,1]),1);
  for(const l of s.layers){const [a,b,c,d]=l.keys;
    assert(!types.sample(s,l,a).svg);assert(!types.sample(s,l,d).svg);
    assert(types.sample(s,l,b).view.full);assert(types.sample(s,l,c).view.full);assert(types.sample(s,l,b).svg.includes('<path'));
  }
  const pic=picture(s,draw,s.poster);assert(!pic.includes('<text'));assert.equal((pic.match(/id="melo-type-/g)||[]).length,5);
  const png=sha(raster(pic));picture(s,draw,17);assert.equal(sha(raster(picture(s,draw,s.poster))),png);
  assert(!JSON.stringify(s).includes('_type'));
});
test('缺字、越界关键帧、重复图层等显式报错；长行收窄且不越图框',()=>{
  for(const patch of [{keys:[1,5,4,8]},{keys:[0,1,2,168]},{curve:[0,-1,0,1]},{text:''},{text:'a\nb'},{preset:'fake'},{color:-1},{id:'title'}]){
    const s=plan(file);Object.assign(s.layers[0],patch);assert.throws(()=>types.validate(s));
  }
  const s=plan(file);s.layers[0].text=String.fromCodePoint(0x10ffff);assert.throws(()=>types.attach(s),/字库/);
  const l=s.layers[1];l.text='灯火可亲'.repeat(10);const v=types.sample(s,l,60,false).view;
  assert(v.effectiveSize<l.size && v.width<=.9*s.width+.01 && v.delay<l.stagger);
});
test('场景基础字段先于文字读取：拒绝隐式字符串转换和空值',()=>{
  const source=JSON.parse(readFileSync(file,'utf8')),dir=temp(),candidate=join(dir,'bad.json');
  for(const [bad,msg] of [[null,/场景对象/],[{...source,palette:null},/色板/],[{...source,palette:source.palette.map(c=>[c])},/色板/],
    [{...source,palette:source.palette.slice(0,4)},/六色/],[{...source,art:['x.mjs']},/绘图模块/],[{...source,layers:[null]},/图层/],
    [{...source,shots:[null]},/分镜/],[{...source,transparent:0},/透明度/]]){
    writeFileSync(candidate,JSON.stringify(bad));assert.throws(()=>plan(candidate),msg);
  }
});
test('字库与许可按需携带，旧场景不增加字体载荷',async()=>{
  const one=readFileSync(preview([await load(file)]).file,'utf8');
  const old=readFileSync(preview([await load(join(root,'examples/mark.json'))]).file,'utf8');
  assert(one.includes('SIL OPEN FONT LICENSE')&&one.includes('Frederik De Bleser'));
  assert(!old.includes('SIL OPEN FONT LICENSE')&&old.length<1000000);assert(one.length>4000000);
});
