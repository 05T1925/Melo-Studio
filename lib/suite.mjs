import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,readdirSync,realpathSync,lstatSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {parseArgs} from 'node:util';
import {root,resultDir,sha,pkg} from './registry.mjs';
import {verify} from './delivery.mjs';
import {screenPage} from './screening.mjs';

const check=(ok,why)=>{if(!ok)throw Error(why);};
const valid=x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x);
const same=(p,digest)=>{
  check(lstatSync(p).isFile(),'禁止使用链接或目录代替交付文件');
  const b=readFileSync(p);check(sha(b)===digest,'读取时文件已经改变');return b;
};
export function view(dir,digest,media=true){
  const m=JSON.parse(same(join(dir,'manifest.json'),digest));
  const read=f=>same(join(dir,f),m.files.find(q=>q.file===f).sha256);
  const doc=JSON.parse(read('recipe.json')),rows=JSON.parse(read('frames.json')),report=JSON.parse(read('report.json'));
  check(rows.length===report.meta.frames&&rows.length===m.range.count&&rows.every((r,i)=>r.index===i&&r.frame===i+m.range.from),'帧表与版本区间不符');
  const sources=doc.art==='@reel'?Object.fromEntries(doc.clips.map(c=>[c.id,{label:c.label,hash:sha(JSON.stringify(doc.sources[c.source]))}])):
    {[doc.art]:{label:doc.title,hash:sha(JSON.stringify(doc))}};
  const result={title:doc.title,digest,manifest:m,report,rows,sources};
  if(!media)return result;
  return {...result,film:read('film.mp4').toString('base64'),atlas:read('proof.png').toString('base64')};
}
function pageFor(dirs,versions,version,deep){
  let size=0;
  for(const dir of dirs)for(const file of ['film.mp4','proof.png','frames.json'])size+=lstatSync(join(dir,file)).size;
  check(size<=96*1024*1024,'对照页的影片、抽帧图与帧表合计不能超过 96 MiB，请先拆成片段');
  return Buffer.from(screenPage(dirs.map((p,i)=>view(p,versions[i].digest)),version,deep));
}
export async function screen(inputs,pack=false){
  check(inputs.length>=1&&inputs.length<=4,'选取 1–4 个已生成的验收目录');
  const dirs=inputs.map(p=>resolve(p)),versions=[];
  for(const [i,dir] of dirs.entries()){
    const q=await verify(dir,{deep:pack});
    check(q.integrity,'第 '+(i+1)+' 份文件不完整：'+q.issues.join('、'));
    check(!versions.some(v=>v.digest===q.digest),'同一清单不能重复进入对照组');
    check(!pack||q.passed,'第 '+(i+1)+' 份未通过深验，不生成正式包：'+q.issues.join('、'));
    versions.push({folder:'v'+(i+1),digest:q.digest,passed:q.passed});
  }
  const html=pageFor(dirs,versions,pkg.version,pack),out=resultDir('screen'),file=join(out,'screen.html');
  writeFileSync(file,html,{flag:'wx'});
  const status={file,passed:versions.every(q=>q.passed),deep:pack,versions};
  if(pack){
    const buffer=Buffer.from(JSON.stringify({format:'melo-set/1',version:pkg.version,page:sha(html),versions},null,2)+'\n');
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
  check(data.format==='melo-set/1'&&valid(data.page)&&/^\d+\.\d+\.\d+$/.test(data.version)&&Array.isArray(versions)&&versions.length>=1&&versions.length<=4&&new Set(versions.map(v=>v.digest)).size===versions.length&&versions.every((v,i)=>v.folder==='v'+(i+1)&&v.passed===true&&valid(v.digest)),'总清单格式不符');
  const names=['index.json','screen.html',...versions.map(v=>v.folder)];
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
  if(deep&&!result.issues.length&&sha(pageFor(dirs,versions,data.version,true))!==data.page)result.issues.push('screen:replay');
  result.passed=!result.issues.length;return result;
}
export async function screenCLI(op,args){
  const options=op==='screen'?{pack:{type:'boolean'}}:{deep:{type:'boolean'},digest:{type:'string'}};
  const {values,positionals}=parseArgs({args,allowPositionals:true,options});
  if(op!=='screen')check(positionals.length===1,'请提供一个已解包的交付集目录');
  const result=op==='screen'?await screen(positionals,values.pack):await verifySet(positionals[0],values);
  if(!result.passed)process.exitCode=2;return result;
}
