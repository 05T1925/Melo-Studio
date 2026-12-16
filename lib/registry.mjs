import {fileURLToPath} from 'node:url';
import {resolve,join,dirname,basename,sep} from 'node:path';
import {readFileSync,writeFileSync,realpathSync,existsSync,statSync,lstatSync,mkdirSync,mkdtempSync,chmodSync,renameSync} from 'node:fs';
import {homedir} from 'node:os';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';

export const root=realpathSync(fileURLToPath(new URL('..',import.meta.url)));
export const json=f=>JSON.parse(readFileSync(f,'utf8'));
export const sha=b=>createHash('sha256').update(b).digest('hex');
export const catalog=json(join(root,'catalog.json'));
export const pkg=json(join(root,'package.json'));
export function folder(path) {
  // Parallel first exports can both observe an absent parent. Only accept a
  // competing mkdir after rechecking its type and canonical path below.
  if(!lstatSync(path,{throwIfNoEntry:false})){
    try{mkdirSync(path);}catch(err){if(err.code!=='EEXIST')throw err;}
  }
  if(!lstatSync(path).isDirectory()||realpathSync(path)!==path)throw Error(`不是独立目录：${path}`);
  return path;
}
export function resultDir(prefix='take') {
  if(!/^[a-z0-9-]+$/.test(prefix))throw Error('无效输出名');
  return mkdtempSync(join(folder(join(root,'outputs')),prefix+'-'));
}
export function binary(tool) {
  if(!['ffmpeg','ffprobe'].includes(tool))throw Error('未知编码组件');
  const platform=process.platform+'-'+process.arch;
  const path=join(root,'node_modules',`@${tool}-installer`,platform,tool+(process.platform==='win32'?'.exe':''));
  if(!existsSync(path)||realpathSync(path)!==path)throw Error(`未安装 ${tool} 的项目副本（${platform}），请在套件根执行 npm ci --ignore-scripts --no-audit --no-fund --cache .cache/npm`);
  const mode=statSync(path).mode;
  if(process.platform!=='win32' && !(mode & 0o100))chmodSync(path,(mode & 0o777)|0o100);
  return path;
}
export function descriptions() {
  const ids=new Set();
  return catalog.skills.map(s=>{
    if(!/^melo-[a-z0-9-]+$/.test(s.id)||ids.has(s.id))throw Error('重复或非法技能名');
    ids.add(s.id);
    const path=join(root,'skills',s.id,'SKILL.md');
    if(realpathSync(path)!==path)throw Error('技能源不能为链接');
    const text=readFileSync(path,'utf8');
    if(!text.startsWith(`---\nname: ${s.id}\ndescription: `)||!text.includes('\nagent_created: true\n---\n')||text.includes('TODO:'))throw Error(`技能格式有误：${s.id}`);
    return {...s,text,hash:sha(text)};
  });
}
export function check(){
  const lock=json(join(root,'package-lock.json'));
  for (const [name,version] of Object.entries(pkg.dependencies)) {
    const dir=join(root,'node_modules',name);
    if (realpathSync(dir)!==dir||json(join(dir,'package.json')).version!==version || lock.packages['node_modules/'+name]?.version!==version) throw Error(`请检查依赖 ${name}`);
  }
  const tools={};
  for(const name of ['ffmpeg','ffprobe'])tools[name]=execFileSync(binary(name),['-version'],{encoding:'utf8'}).split('\n')[0];
  if(!execFileSync(binary('ffmpeg'),['-hide_banner','-encoders'],{encoding:'utf8'}).includes('libx264'))throw Error('此版本缺少 H.264 编码器');
  const items=inventory();
  return {version:pkg.version,skills:items.filter(i=>i.entry).map(i=>i.id),resources:items.filter(i=>!i.entry).length,tools};
}

// One allowlist for every installed resource. Never discover files by walking a skill directory.
export function inventory(){
  const paths=new Set();
  return descriptions().flatMap(({id,resources=[]})=>{
    if(!Array.isArray(resources))throw Error(`资源清单无效：${id}`);
    return ['SKILL.md',...resources].map((rel,i)=>{
      const key=id+'/'+rel;
      if(paths.has(key)|| (i && !/^(assets|references|scripts)\/[a-z0-9_-]+\.(json|mjs|svg|txt)$/.test(rel)))throw Error(`非法或重复资源：${key}`);
      paths.add(key);
      const source=join(root,'skills',key);
      if(realpathSync(source)!==source||!statSync(source).isFile())throw Error(`资源不是本地文件：${key}`);
      const data=readFileSync(source);
      return {key,id,entry:i===0,data,hash:sha(data)};
    });
  });
}
const inspect=f=>lstatSync(f,{throwIfNoEntry:false});
function inspectDir(f){
  const st=inspect(f);
  if(st&&(!st.isDirectory()||realpathSync(f)!==f))throw Error(`目录不适用：${f}`);
}
function digest(f){
  const st=inspect(f);if(!st)return null;
  if(!st.isFile()||realpathSync(f)!==f)throw Error(`文件冲突：${f}`);
  return sha(readFileSync(f));
}
// Stage bytes on the same volume. Keep previous versions and a journal until the
// lock is written last. No project-owned directories or unrelated files are replaced.
export function applyFiles(wb,changes,install=renameSync){
  if(!changes.length)return;
  folder(wb);
  const journal=mkdtempSync(join(folder(join(wb,'melo-history')),'deploy-'));
  const log=changes.map(({file,before,data},i)=>({file,before,after:sha(data),i}));
  writeFileSync(join(journal,'transaction.json'),JSON.stringify(log,null,2),{flag:'wx'});
  const applied=[];
  try{
    for(const [i,c] of changes.entries()){
      if(!c.file.startsWith(wb+sep)||resolve(c.file)!==c.file)throw Error('目标越界');
      const stage=join(journal,`new-${i}`);writeFileSync(stage,c.data,{flag:'wx'});
      if(digest(stage)!==log[i].after)throw Error('暂存内容校验失败');
    }
    for(const {i,file,before,after} of log){
      let parent=wb;
      for(const part of dirname(file).slice(wb.length).split(sep).filter(Boolean))parent=folder(join(parent,part));
      if(digest(file)!==before)throw Error(`部署期间出现并发修改：${file}`);
      if(before)renameSync(file,join(journal,`previous-${i}`));
      applied.push({i,file,before,after});
      install(join(journal,`new-${i}`),file);
      if(digest(file)!==after)throw Error(`写入校验失败：${file}`);
    }
    writeFileSync(join(journal,'complete'),'ok\n',{flag:'wx'});
    return journal;
  }catch(err){
    const manual=[];
    for(const {i,file,before,after} of applied.reverse())try{
      const current=digest(file);
      if(current && current!==after){manual.push(file);continue;}
      if(current)renameSync(file,join(journal,`rejected-${i}`));
      if(before)renameSync(join(journal,`previous-${i}`),file);
    }catch{manual.push(file);}
    throw Error(`${err.message}；${manual.length?'保留并发修改，需人工核对 '+manual.join(','):'本次写入已回退'}；记录 ${journal}`);
  }
}
export function deploy({update=false,'dry-run':dry=false,verify=false}={}){
  const dir=dirname(root);
  const wb=basename(dir)==='.workbuddy' && basename(root)==='creative-skills'?dir:join(root,'.workbuddy');
  if(dirname(wb)===realpathSync(homedir())||dirname(wb)===dirname(dirname(wb)))throw Error('禁止部署到用户级或根目录');
  const dest=join(wb,'skills'),manifest=join(wb,'melo-skills.lock.json');
  inspectDir(wb);inspectDir(dest);
  const previous=digest(manifest),old=previous?json(manifest):{files:{}};
  if(old.schema!==undefined && old.schema!==2)throw Error('无法识别技能锁版本');
  const record={schema:2,version:pkg.version,files:{},resources:{}};
  const changes=[],entries=[];
  for(const {id,key,entry,data,hash} of inventory()){
    const field=entry?'files':'resources',name=entry?id:key;
    record[field][name]=hash;
    const file=join(dest,key),locked=old[field]?.[name];
    inspectDir(join(dest,id));inspectDir(dirname(file));
    const before=digest(file);
    const action=before===hash?'same':locked&&before!==locked?'conflict':!before?'add':!locked?'conflict':update?'update':'needs-update';
    entries.push({id,path:key,action,before,after:hash});
    if(action==='add'||action==='update')changes.push({file,before,data});
  }
  for(const field of ['files','resources'])for(const name of Object.keys(old[field]??{})){
    if(!Object.hasOwn(record[field],name))throw Error(`旧版登记项未列入新版，需手动确认：${name}`);
  }
  const lockChanged=JSON.stringify(record)!==JSON.stringify(old);
  const report={target:dest,version:pkg.version,entries,lockChanged};
  if(verify){if(lockChanged||entries.some(r=>r.action!=='same'))throw Error('技能或资源与版本锁不一致');return report;}
  if(dry)return report;
  const blocked=entries.filter(r=>['conflict','needs-update'].includes(r.action));
  if(blocked.length)throw Error('保留私改或缺少 --update：'+blocked.map(x=>x.path).join('、'));
  if(lockChanged)changes.push({file:manifest,before:previous,data:JSON.stringify(record,null,2)+'\n'});
  const journal=applyFiles(wb,changes);
  return {...report,journal};
}
