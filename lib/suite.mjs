import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,readdirSync,realpathSync,lstatSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {parseArgs} from 'node:util';
import {root,resultDir,sha,pkg} from './registry.mjs';
import {verify} from './delivery.mjs';
import {screenPage} from './screening.mjs';
import {notes} from './annotations.mjs';
import {annotationExtension} from './annotation-panel.mjs';
import {revision} from './revision.mjs';
import {same,view} from './evidence-view.mjs';
import {readRounds,rounds} from './round-cli.mjs';
import {panelReview,panelStatus} from './panel-review.mjs';
import {roundExtension} from './round-panel.mjs';

const check=(ok,why)=>{if(!ok)throw Error(why);};
const valid=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
export {view};
const encode=value=>Buffer.from(JSON.stringify(value,null,2)+'\n');
function reviewFor(dirs,versions,book,all){
  const views=dirs.map((dir,i)=>view(dir,versions[i].digest,false));
  return revision(dirs,views,book,all);
}
function pageFor(dirs,versions,version,deep,book=null,report=null,ledger=null){
  let size=0;
  for(const dir of dirs)for(const file of ['film.mp4','proof.png','frames.json'])size+=lstatSync(join(dir,file)).size;
  check(size<=96*1024*1024,'对照页的影片、抽帧图与帧表合计不能超过 96 MiB，请先拆成片段');
  const extension=ledger?roundExtension(ledger,report):version==='1.9.0'?null:annotationExtension(book??notes.empty(),report);
  return Buffer.from(screenPage(dirs.map((p,i)=>view(p,versions[i].digest)),version,deep,extension));
}
export async function screen(inputs,pack=false,book=null,requireReviewed=false,ledger=null){
  check(!ledger||!book,'单人批注和多轮会审不能同时指定');
  check(!requireReviewed||book||ledger,'严格复核需要 --notes 或 --rounds');
  if(ledger){await rounds.validate(ledger);ledger=JSON.parse(rounds.canonical(ledger));}
  if(book)notes.validate(book);
  check(inputs.length>=1&&inputs.length<=4,'选取 1–4 个已生成的验收目录');
  const dirs=inputs.map(p=>resolve(p)),versions=[];
  for(const [i,dir] of dirs.entries()){
    const q=await verify(dir,{deep:pack});
    check(q.integrity,'第 '+(i+1)+' 份文件不完整：'+q.issues.join('、'));
    check(!versions.some(v=>v.digest===q.digest),'同一清单不能重复进入对照组');
    check(!pack||q.passed,'第 '+(i+1)+' 份未通过深验，不生成正式包：'+q.issues.join('、'));
    versions.push({folder:'v'+(i+1),digest:q.digest,passed:q.passed});
  }
  const panel=ledger?await panelReview(dirs,versions,ledger,pack):null;
  if(panel)book=panel.book;
  const report=book?reviewFor(dirs,versions,book,pack):null;
  check(!requireReviewed||(panel?panel.progress.clear:report.clear),'最后一版仍有未复核批注、未决分歧或批注为空，不生成严格交付');
  const html=pageFor(dirs,versions,pkg.version,pack,book,report,ledger);
  check(html.length<=180*1024*1024,'会审页面超过可复核体积，请拆分交件');
  const out=resultDir('screen'),file=join(out,'screen.html');
  writeFileSync(file,html,{flag:'wx'});
  const status={file,passed:versions.every(q=>q.passed),deep:pack,versions};
  let fields={};
  if(report){
    const journal=encode(book),delta=encode(report);
    status.notes=join(out,'notes.json');status.revision=join(out,'revision.json');
    status.review={lastVersionClear:report.clear,unresolved:report.summary.map(q=>q.unresolved),total:book.items.length};
    fields={notes:sha(journal),revision:sha(delta),requireReviewed};
    writeFileSync(status.notes,journal,{flag:'wx'});writeFileSync(status.revision,delta,{flag:'wx'});
  }
  if(panel){
    const history=Buffer.from(rounds.canonical(ledger)+'\n'),progress=encode(panel.progress);
    status.ledger=join(out,'rounds.json');status.progress=join(out,'progress.json');
    status.review=panelStatus(panel.progress);
    fields.ledger=sha(history);fields.progress=sha(progress);
    writeFileSync(status.ledger,history,{flag:'wx'});writeFileSync(status.progress,progress,{flag:'wx'});
  }
  if(pack){
    const buffer=encode({format:ledger?'melo-set/3':book?'melo-set/2':'melo-set/1',version:pkg.version,page:sha(html),versions,...fields});
    status.digest=sha(buffer);writeFileSync(join(out,'index.json'),buffer,{flag:'wx'});
    const input=JSON.stringify({out,dirs,digest:status.digest});
    status.archive=JSON.parse(execFileSync('python3',['-B',join(root,'tools/pack_delivery.py')],{input,encoding:'utf8'}));
  }
  return status;
}
export async function verifySet(input,{digest,deep=false}={}){
  const dir=resolve(input),index=join(dir,'index.json');
  check(realpathSync(dir)===dir&&lstatSync(index).isFile()&&lstatSync(index).size<16384,'请指定解包后带 index.json 的独立目录');
  const raw=readFileSync(index),id=sha(raw);
  const result={digest:id,pinned:digest!==undefined,deep,passed:false,versions:[],issues:[]};
  if(digest!==undefined){check(valid(digest),'需要完整总清单 SHA-256');if(digest!==id){result.issues.push('index:digest');return result;}}
  const data=JSON.parse(raw),{versions}=data;
  const multi=data.format==='melo-set/3',annotated=multi||data.format==='melo-set/2';
  if(multi)check(valid(data.ledger)&&valid(data.progress)&&typeof data.requireReviewed==='boolean','会审归档缺少完整摘要');
  if(annotated)check(valid(data.notes)&&valid(data.revision)&&typeof data.requireReviewed==='boolean'&&data.version!=='1.9.0','批注集摘要或版本不符');
  check((annotated||data.format==='melo-set/1')&&valid(data.page)&&/^\d+\.\d+\.\d+$/.test(data.version)&&Array.isArray(versions)&&versions.length>=1&&versions.length<=4&&new Set(versions.map(v=>v.digest)).size===versions.length&&versions.every((v,i)=>v.folder==='v'+(i+1)&&v.passed===true&&valid(v.digest)),'总清单格式不符');
  const names=['index.json','screen.html',...(annotated?['notes.json','revision.json']:[]),...(multi?['rounds.json','progress.json']:[]),...versions.map(v=>v.folder)];
  if(JSON.stringify(readdirSync(dir).sort())!==JSON.stringify(names.sort())){result.issues.push('set:inventory');return result;}
  const page=join(dir,'screen.html');
  if(!lstatSync(page).isFile()||lstatSync(page).size>180*1024*1024||sha(readFileSync(page))!==data.page)result.issues.push('screen:changed');
  const dirs=versions.map(v=>join(dir,v.folder));
  for(const [i,p] of dirs.entries()){
    const {folder,digest}=versions[i];
    try{
      const q=await verify(p,{digest,deep});result.versions.push({folder,...q});
      if(!q.passed)result.issues.push(folder+':'+q.issues.join(','));
    }catch(e){result.issues.push(folder+':'+e.message);}
  }
  let book=null,report=null,ledger=null;
  if(annotated&&!result.issues.length){
    try{
      const loadPart=(n,id,limit)=>{
        const f=join(dir,n);check(lstatSync(f).size<=limit*1024*1024,n+' 超出限制');return JSON.parse(same(f,id));
      };
      book=loadPart('notes.json',data.notes,4);report=loadPart('revision.json',data.revision,32);
      const views=dirs.map((p,i)=>view(p,versions[i].digest,false));notes.validate(book,views,true);
      const latest=notes.summarize(book,views).at(-1),clear=latest.total>0&&!latest.unresolved;
      check(report.format==='melo-revision/1'&&report.clear===clear&&(multi||!data.requireReviewed||clear),'复核状态冲突');
      result.review={lastVersionClear:clear,total:latest.total,unresolved:latest.unresolved};
      if(multi){
        ledger=loadPart('rounds.json',data.ledger,8);
        loadPart('progress.json',data.progress,32);
        const panel=await panelReview(dirs,versions,ledger,true);
        check(sha(encode(panel.book))===data.notes,'批注投影与会审原件不符');
        check(sha(encode(panel.progress))===data.progress,'会审分组、进度或处置复算不符');
        check(!data.requireReviewed||panel.progress.clear,'会审未满足严格交付条件');
        result.review=panelStatus(panel.progress);
      }
      if(deep&&sha(encode(revision(dirs,views,book,true)))!==data.revision)result.issues.push('revision:replay');
    }catch(e){result.issues.push('notes:'+e.message);}
  }
  if(deep&&!result.issues.length&&sha(pageFor(dirs,versions,data.version,true,book,report,ledger))!==data.page)result.issues.push('screen:replay');
  result.passed=!result.issues.length;return result;
}
export async function screenCLI(op,args){
  const options=op==='screen'?{pack:{type:'boolean'},notes:{type:'string'},rounds:{type:'string'},meeting:{type:'boolean'},'require-reviewed':{type:'boolean'}}:{deep:{type:'boolean'},digest:{type:'string'}};
  const {values,positionals}=parseArgs({args,allowPositionals:true,options});
  if(op!=='screen')check(positionals.length===1,'请提供一个已解包的交付集目录');
  check([values.notes,values.rounds,values.meeting].filter(x=>x!==undefined).length<=1,'请选择 --notes、--rounds 或 --meeting 中的一种');
  check(!values.meeting||(!values.pack&&!values['require-reviewed']),'空白会审仅用于收集意见，导出后使用 --rounds');
  const book=values.notes===undefined?null:(await import('./notes.mjs')).readNotes(values.notes);
  const ledger=values.meeting?rounds.empty():values.rounds===undefined?null:await readRounds(values.rounds);
  const result=op==='screen'?await screen(positionals,values.pack,book,values['require-reviewed'],ledger):await verifySet(positionals[0],values);
  if(!result.passed)process.exitCode=2;return result;
}
