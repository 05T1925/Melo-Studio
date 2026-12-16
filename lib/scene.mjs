import {readFileSync,writeFileSync,mkdirSync,realpathSync,copyFileSync} from 'node:fs';
import {dirname,join,resolve,basename,relative} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Resvg} from '@resvg/resvg-js';
import {PNG} from 'pngjs';
import {root,folder,sha} from './registry.mjs';
import {compileInk,plotInk,lineScene} from './ink.mjs';
import {types} from './timeline.mjs';
import {letter} from './letter.mjs';
import {compileCloud,sampleCloud,starScene} from './particles.mjs';
import {optics} from './lens.mjs';
import {weather} from './weather.mjs';
import {sound} from './sound.mjs';
import {chimeScene} from './chimes.mjs';
import {cut} from './cut.mjs';
import {openReel} from './reel.mjs';
import {validateArrangement} from './aspects.mjs';
import {composite} from './composite.mjs';
import {compileMorph,validateMorph,pose} from './morph.mjs';

export function validate(s){
  if(!s||typeof s!=='object'||Array.isArray(s))throw Error('需要场景对象');
  const int=(k,a,b)=>{if(!Number.isInteger(s[k])||s[k]<a||s[k]>b)throw Error(`请检查 ${k}，范围 ${a}–${b}`);};
  int('width',64,4096);int('height',64,4096);int('fps',1,60);int('frames',1,36000);int('seed',0,4294967295);
  if(s.width*s.height>9000000)throw Error('超过项目像素预算');
  if(typeof s.title!=='string'||!s.title.trim()||typeof s.loop!=='boolean'||typeof s.art!=='string'||(!['@ink','@letter','@particles','@chimes'].includes(s.art)&&!/^[a-zA-Z0-9_-]+\.mjs$/.test(s.art)))throw Error('缺少标题、循环约定或本地绘图模块');
  if(['_ink','_type','_cloud','_rig','_morph','_edit'].some(k=>Object.hasOwn(s,k)))throw Error('内部采样数据不能写入配方');
  validateArrangement(s);
  validateMorph(s);
  if(s.lens!==undefined)optics.compile(s,true);
  weather.validate(s);
  sound.validate(s);
  if(s.art==='@particles'){
    if(!s.particles||!Array.isArray(s.strokes)||s.strokes.length!==1||s.strokes[0]?.id!==s.particles.stroke)throw Error('粒子模板仅接收一笔与目标同名的路径，可含多个子路径');
    if(s.poster!==undefined&&(!Number.isInteger(s.poster)||s.poster<0||s.poster>=s.frames))throw Error('粒子海报越界');
  }else if(s.particles!==undefined)throw Error('粒子参数只适用于 @particles');
  if(s.reveal!==undefined){
    const r=s.reveal;
    if(!r||typeof r!=='object'||Array.isArray(r)||Object.keys(r).some(k=>!['start','end'].includes(k)))throw Error('渐入彩色仅允许 start 和 end 两个字段');
    if(s.loop||!Number.isInteger(r.start)||!Number.isInteger(r.end)||r.start<0||r.start>=r.end||r.end>=s.frames)throw Error('渐入彩色需要非循环作品及片内递增的 start、end 帧');
  }
  if(!Array.isArray(s.palette)||s.palette.length<4||s.palette.some(c=>typeof c!=='string'||!/^#[0-9A-Fa-f]{6}$/.test(c)))throw Error('色板需要至少四个 #RRGGBB 字符串');
  if(s.transparent!==undefined&&typeof s.transparent!=='boolean')throw Error('透明度标志无效');
  if(s.art==='@chimes'&&(s.palette.length<8||s.transparent||s.strokes!==undefined||
    (s.poster!==undefined&&(!Number.isInteger(s.poster)||s.poster<0||s.poster>=s.frames))))throw Error('月下听铃需要八色实底、片内海报，不支持附加笔画');
  if(s.art==='@letter' && (s.palette.length<6||s.transparent||s.strokes!==undefined))throw Error('冬日信笺使用六色实底，不接收额外描边字段');
  if(s.layers!==undefined||s.art==='@letter')types.validate(s);
  if(s.washes!==undefined){
    if(s.art!=='@ink'||!Array.isArray(s.washes)||!s.washes.length||s.washes.length>48)throw Error('铺色需要 1–48 个 @ink 背景层');
    const paths=s.washes.map((q,i)=>{
      if(!q||typeof q.d!=='string'||!Number.isFinite(q.opacity)||q.opacity<0||q.opacity>1)throw Error('铺色路径或透明度无效');
      return {id:'wash-'+i,d:q.d,color:q.color,width:1,start:0,end:1};
    });
    compileInk({...s,frames:2,strokes:paths});
  }
  if(!Array.isArray(s.shots)||s.shots.length<1)throw Error('缺少分镜');
  let cursor=0;
  for(const shot of s.shots){
    if(!shot||shot.from!==cursor||!Number.isInteger(shot.to)||shot.to<=cursor||shot.to>s.frames||typeof shot.label!=='string'||!shot.label.trim())throw Error(`分镜在第 ${cursor} 帧不连续或为空`);
    cursor=shot.to;
  }
  if(cursor!==s.frames)throw Error('分镜没有覆盖片尾');return s;
}
export function plan(file){
  const raw=JSON.parse(readFileSync(resolve(file),'utf8'));
  if(raw?.art!=='@reel')return prepare(raw);
  const edit=openReel(file,raw),{width,height,fps,frames,seconds,shots}=edit.timeline;
  const s={title:raw.title,art:'@reel',width,height,fps,frames,seconds,shots,poster:raw.poster??0,loop:false,palette:[]};
  Object.defineProperty(s,'_edit',{value:edit});return s;
}
export function prepare(input){
  const scene=validate(input);
  const s={...scene,seconds:scene.frames/scene.fps};
  if(s.art==='@ink'||s.strokes!==undefined) Object.defineProperty(s,'_ink',{value:compileInk(s)});
  if(s.art==='@particles'){
    const [width,height]=s.arrange?.design??[s.width,s.height];
    Object.defineProperty(s,'_cloud',{value:compileCloud(s.arrange?{...s,width,height,_ink:s._ink}:s,s.particles)});
  }
  if(s.lens)Object.defineProperty(s,'_rig',{value:optics.compile(s)});
  if(s.morph)Object.defineProperty(s,'_morph',{value:compileMorph(s)});
  return s;
}
export function trace(file,frame=0){
  const s=plan(file);
  if(!s._ink)throw Error('这不是描边配方');
  frameRange(s,frame,1);
  const q=pose(s,frame);
  return {title:s.title,frame,strokes:plotInk(q,frame).info,...(s.morph?{mix:q.mix}:{})};
}
export async function load(file,{dataOnly=false}={}){
  const f=realpathSync(file);const s=plan(f),art=join(dirname(f),s.art);
  if(dataOnly&&!s.art.startsWith('@'))throw Error('交付仅接受内置数据母版或剪辑，不加载外部绘图脚本');
  const renderers={'@particles':starScene,'@letter':letter,'@chimes':chimeScene,'@ink':lineScene};
  if(s._edit){
    for(const job of Object.values(s._edit.bank)){
      if(job.s.layers)types.attach(job.s);
      job.draw=renderers[job.s.art];
    }
    return {s,draw:null,sourceHash:sha(JSON.stringify(s._edit.doc))};
  }
  if(s.layers)types.attach(s);
  if(renderers[s.art])return {s,draw:renderers[s.art],sourceHash:sha(readFileSync(f))};
  if(realpathSync(art)!==art)throw Error('绘图模块必须是同目录普通文件');
  const {draw}=await import(pathToFileURL(art)); if(typeof draw!=='function')throw Error('绘图模块要导出 draw 函数');
  return {s,draw,sourceHash:sha(readFileSync(f,'utf8')+'\n'+readFileSync(art,'utf8'))};
}
// Also embedded in the standalone player. Drawing functions must be self-contained.
export function picture(scene,draw,frame,plot=plotInk,sample=sampleCloud,lens=optics,climate=weather){
  if(scene._edit)return composite(scene._edit,frame,cut,(job,f)=>picture(job.s,job.draw,f,plot,sample,lens,climate));
  const {fps,frames,shots}=scene;
  const {width,height}=scene._rig?lens.canvas(scene):scene;
  if(!Number.isInteger(frame)||frame<0||frame>=frames)throw Error(`帧号超出 [0,${frames})`);
  const shot=shots.find(c=>frame>=c.from&&frame<c.to);
  const context={...scene,width,height,frame,seconds:frame/fps,progress:frame/frames,shot,shotProgress:(frame-shot.from)/(shot.to-shot.from)};
  // Keep the unmodified palette as the source of truth even during reverse seeks.
  if(scene.reveal && frame<scene.reveal.end){
    const {start,end}=scene.reveal,u=Math.max(0,(frame-start)/(end-start)),k=u*u*(3-2*u);
    const linear=c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4;
    const encode=c=>c<=.0031308?12.92*c:1.055*c**(1/2.4)-.055;
    context.palette=scene.palette.map(hex=>{
      const rgb=[1,3,5].map(i=>linear(parseInt(hex.slice(i,i+2),16)/255));
      const gray=.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
      return '#'+rgb.map(c=>Math.round(255*encode(gray+(c-gray)*k)).toString(16).padStart(2,'0')).join('');
    });
  }
  if(scene._cloud){
    context.cloud=scene._cloud;
    context.field=sample(scene._cloud,scene.particles,frame,frames);
    context.view=scene._rig?lens.view(scene,scene._rig,frame):null;
    if(scene.arrange){
      const {zoom,x,y}=scene.arrange,base=context.view,u=Math.min(width,height);
      const project=q=>{
        const z=q[2]??0,k=u/(1-.72*z);
        const [a,b]=base?base.project(q):[width/2+q[0]*k,height/2-q[1]*k];
        return [width*(.5+x)+(a-width/2)*zoom,height*(.5+y)+(b-height/2)*zoom,z];
      };
      const state=base?.state??{zoom:1,pan:[0,0],roll:0,focus:[0,0,0]};
      context.view={...base,state,project,focusXY:project(state.focus).slice(0,2)};
      if(scene._watch)for(const q of context.field.coords){const [px,py]=project(q);scene._watch('particles',px,py,0);}
    }
  }else if(scene._ink){
    const source=context.palette===scene.palette?scene:{...scene,_ink:scene._ink,_morph:scene._morph,palette:context.palette};
    const q=scene._morph?pose(source,frame):source;
    context.ink=plot(q,frame);
    if(scene._morph){
      const m=scene.arrange?.hero;
      context.ink.svg+=m?`<g transform="matrix(${m[0]} 0 0 ${m[1]} ${m[2]} ${m[3]})">${q.grains}</g>`:q.grains;
    }
  }
  const env=scene.environment?climate.render(context):null;
  const art=draw(env?{...context,transparent:true}:context);
  if(typeof art!=='string')throw Error('绘图模块应输出 SVG 片段');
  const inside=(env?env.back+art+env.front:art)+(scene.layers?scene._type(frame,context.palette):'');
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
  const {width,height}=optics.canvas(s);
  const w=Math.max(1,Math.min(480,Math.round(330*width/height))),h=Math.max(1,Math.round(w*height/width)),gap=8;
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
  if(!['orbit','winter','seal','mark','letter','nova','halo','fjord','flight','chimes','voyage'].includes(template))throw Error('未知模板，使用 orbit、winter、seal、mark、letter、nova、halo、fjord、flight、chimes 或 voyage');
  const source=plan(join(root,`examples/${template}.json`));
  const dir=join(folder(join(root,'work')),name);mkdirSync(dir);
  const file=join(dir,'scene.json');
  const {seconds,...s}=source._edit?.doc??source;
  const art=s.art.startsWith('@')?s.art:'art.mjs';
  writeFileSync(file,JSON.stringify({...s,title:name,art},null,2)+'\n',{flag:'wx'});
  if(!art.startsWith('@')) copyFileSync(join(root,'examples',s.art),join(dir,art),1);
  return {scene:relative(root,file),next:`node studio.mjs preview work/${basename(dir)}/scene.json`};
}
