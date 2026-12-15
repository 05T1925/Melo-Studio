import {fileURLToPath} from 'node:url';
import {resolve,join,dirname,basename} from 'node:path';
import {readFileSync,writeFileSync,realpathSync,existsSync,statSync,lstatSync,mkdirSync,mkdtempSync,chmodSync} from 'node:fs';
import {homedir} from 'node:os';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';

export const root=realpathSync(fileURLToPath(new URL('..',import.meta.url)));
export const json=f=>JSON.parse(readFileSync(f,'utf8'));
export const sha=b=>createHash('sha256').update(b).digest('hex');
export const catalog=json(join(root,'catalog.json'));
export const pkg=json(join(root,'package.json'));
export function folder(path) {
  if (!lstatSync(path,{throwIfNoEntry:false})) mkdirSync(path);
  if(realpathSync(path)!==path||!statSync(path).isDirectory())throw Error(`不是独立目录：${path}`);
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
  return {version:pkg.version,skills:descriptions().map(s=>s.id),tools};
}
// Place the kit inside a project's .workbuddy/creative-skills, or use it as a standalone project.
export function deploy({update=false}={}){
  const dir=dirname(root);
  const wb=basename(dir)==='.workbuddy' && basename(root)==='creative-skills'?dir:join(root,'.workbuddy');
  if(dirname(wb)===realpathSync(homedir()) || dirname(wb)===dirname(dirname(wb)))throw Error('禁止部署到用户级或根目录');
  const dest=folder(join(folder(wb),'skills'));
  const manifest=join(wb,'melo-skills.lock.json');
  if(lstatSync(manifest,{throwIfNoEntry:false}) && realpathSync(manifest)!==manifest)throw Error('清单为链接，取消部署');
  const old=existsSync(manifest)?json(manifest):{files:{}};
  const pending=descriptions().map(({id,text,hash})=>{
    const d=join(dest,id), f=join(d,'SKILL.md');
    if(!lstatSync(d,{throwIfNoEntry:false}))return {id,d,f,hash,text,action:'add'};
    if(realpathSync(d)!==d||!existsSync(f)||realpathSync(f)!==f)throw Error(`目标目录冲突：${id}`);
    const current=sha(readFileSync(f));
    if(current===hash)return {id,hash,action:'same'};
    if(!update||current!==old.files?.[id])throw Error(`保留项目私改或未授权更新：${id}；先比对再执行 deploy --update`);
    return {id,d,f,hash,text,action:'update'};
  });
  for(const s of pending){
    if(s.action==='same')continue;
    if(s.action==='add')mkdirSync(s.d);
    writeFileSync(s.f,s.text,{flag:s.action==='add'?'wx':'w'});
  }
  const record={version:pkg.version,files:Object.fromEntries(pending.map(s=>[s.id,s.hash]))};
  if(JSON.stringify(record)!==JSON.stringify(old))writeFileSync(manifest,JSON.stringify(record,null,2)+'\n');
  return {target:dest,entries:pending.map(({id,action})=>({id,action}))};
}
