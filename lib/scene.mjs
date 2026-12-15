import {readFileSync,writeFileSync,mkdirSync,realpathSync,copyFileSync} from 'node:fs';
import {dirname,join,resolve,basename,relative} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Resvg} from '@resvg/resvg-js';
import {PNG} from 'pngjs';
import {root,folder,sha} from './registry.mjs';
import {compileInk,plotInk,lineScene} from './ink.mjs';

export function validate(s){
  const int=(k,a,b)=>{if(!Number.isInteger(s[k])||s[k]<a||s[k]>b)throw Error(`请检查 ${k}，范围 ${a}–${b}`);};
  int('width',64,4096);int('height',64,4096);int('fps',1,60);int('frames',1,36000);int('seed',0,4294967295);
  if(s.width*s.height>9000000)throw Error('超过项目像素预算');
  if(typeof s.title!=='string'||!s.title.trim()||typeof s.loop!=='boolean'||(s.art!=='@ink'&&!/^[a-zA-Z0-9_-]+\.mjs$/.test(s.art)))throw Error('缺少标题、循环约定或本地绘图模块');
  if(Object.hasOwn(s,'_ink'))throw Error('_ink 是内部采样数据，不能写入配方');
  if(!Array.isArray(s.palette)||s.palette.length<4||s.palette.some(c=>!/^#[0-9A-Fa-f]{6}$/.test(c)))throw Error('需要至少四个 #RRGGBB 色值');
  if(!Array.isArray(s.shots)||s.shots.length<1)throw Error('缺少分镜');
  let cursor=0;
  for(const shot of s.shots){
    if(shot.from!==cursor||!Number.isInteger(shot.to)||shot.to<=cursor||shot.to>s.frames||typeof shot.label!=='string'||!shot.label.trim())throw Error(`分镜在第 ${cursor} 帧不连续或为空`);
    cursor=shot.to;
  }
  if(cursor!==s.frames)throw Error('分镜没有覆盖片尾');return s;
}
export function plan(file){
  const path=resolve(file);const raw=readFileSync(path,'utf8');const scene=validate(JSON.parse(raw));
  const s={...scene,seconds:scene.frames/scene.fps};
  if(s.art==='@ink'||s.strokes!==undefined) Object.defineProperty(s,'_ink',{value:compileInk(s)});
  return s;
}
export function trace(file,frame=0){
  const s=plan(file);
  if(!s._ink)throw Error('这不是描边配方');
  frameRange(s,frame,1);
  return {title:s.title,frame,strokes:plotInk(s,frame).info};
}
export async function load(file){
  const f=realpathSync(file);const s=plan(f),art=join(dirname(f),s.art);
  if(s.art==='@ink')return {s,draw:lineScene,sourceHash:sha(readFileSync(f))};
  if(realpathSync(art)!==art)throw Error('绘图模块必须是同目录普通文件');
  const {draw}=await import(pathToFileURL(art)); if(typeof draw!=='function')throw Error('绘图模块要导出 draw 函数');
  return {s,draw,sourceHash:sha(readFileSync(f,'utf8')+'\n'+readFileSync(art,'utf8'))};
}
// Also embedded in the standalone player. Drawing functions must be self-contained.
export function picture(scene,draw,frame,plot=plotInk){
  const {width,height,fps,frames,shots}=scene;
  if(!Number.isInteger(frame)||frame<0||frame>=frames)throw Error(`帧号超出 [0,${frames})`);
  const shot=shots.find(c=>frame>=c.from&&frame<c.to);
  const context={...scene,frame,seconds:frame/fps,progress:frame/frames,shot,shotProgress:(frame-shot.from)/(shot.to-shot.from)};
  if(scene._ink)context.ink=plot(scene,frame);
  const inside=draw(context);
  if(typeof inside!=='string'||!inside.trim()||/<(?:script|foreignObject|iframe|image|style|animate|set|svg|!DOCTYPE)\b|\son\w+\s*=|(?:href\s*=\s*["'](?!#))|url\(\s*(?!#)|\b(?:Infinity|NaN)\b/i.test(inside))throw Error('仅支持独立静态 SVG 图层和内部引用');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${inside}</svg>`;
}
export function raster(svg){return new Resvg(svg,{font:{loadSystemFonts:false}}).render().asPng();}
export function frameRange(s,from=0,count=s.frames-from){
  if(!Number.isInteger(from)||!Number.isInteger(count)||from<0||count<1||from+count>s.frames)throw Error('输出帧段越界');
  return Array.from({length:count},(_,i)=>from+i);
}
export function writeFrame(scene,index,out,vector=false){
  const svg=picture(scene.s,scene.draw,index),png=raster(svg);
  const file=join(out,'frame-'+String(index).padStart(5,'0'));
  if(vector)writeFileSync(file+'.svg',svg,{flag:'wx'});
  writeFileSync(file+'.png',png,{flag:'wx'});
  return {frame:index,sha256:sha(png)};
}
export function board({s,draw},out){
  const w=Math.max(1,Math.min(480,Math.round(330*s.width/s.height))),h=Math.max(1,Math.round(w*s.height/s.width)),gap=8;
  const b=new PNG({width:w*3+gap*4,height:h*3+gap*4});b.data.fill(255);
  const ids=[];
  for(let k=0;k<9;k++){
    const i=Math.round((s.frames-1)*k/8);ids.push(i);
    const svg=picture(s,draw,i);
    const small=PNG.sync.read(new Resvg(svg,{fitTo:{mode:'width',value:w},font:{loadSystemFonts:false}}).render().asPng());
    PNG.bitblt(small,b,0,0,Math.min(w,small.width),Math.min(h,small.height),gap+(k%3)*(w+gap),gap+Math.floor(k/3)*(h+gap));
  }
  const path=join(out,'board.png');writeFileSync(path,PNG.sync.write(b),{flag:'wx'});return {path,frames:ids};
}
export function scaffold(name,template='orbit'){
  if(!/^[a-z][a-z0-9-]{0,39}$/.test(name||''))throw Error('作品名应以小写字母开头，只含小写字母、数字或连字符');
  if(!['orbit','winter','seal','mark'].includes(template))throw Error('未知模板，使用 orbit、winter、seal 或 mark');
  const source=plan(join(root,`examples/${template}.json`));
  const dir=join(folder(join(root,'work')),name);mkdirSync(dir);
  const file=join(dir,'scene.json');
  const {seconds,...s}=source;
  const art=s.art==='@ink'?s.art:'art.mjs';
  writeFileSync(file,JSON.stringify({...s,title:name,art},null,2)+'\n',{flag:'wx'});
  if(art!=='@ink') copyFileSync(join(root,'examples',s.art),join(dir,art),1);
  return {scene:relative(root,file),next:`node studio.mjs preview work/${basename(dir)}/scene.json`};
}
