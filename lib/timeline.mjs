import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import {root} from './registry.mjs';

// Same pure clock in Node and the single-file player. No browser layout, system fonts or external requests.
export function createTypeEngine(getFont){
  const presets=['rise','drift','gather','wipe'];
  const clamp=t=>Math.max(0,Math.min(1,t));
  const round=n=>+n.toFixed(4);
  const valid=(n,a,b)=>Number.isFinite(n)&&n>=a&&n<=b;
  const cache=new Map();
  function validate(s){
    if(!Array.isArray(s.layers)||s.layers.length<1||s.layers.length>12)throw Error('需要 1–12 个文字图层');
    if(s.poster!==undefined&&(!Number.isInteger(s.poster)||!valid(s.poster,0,s.frames-1)))throw Error('海报帧越界');
    const ids=new Set();
    for(const line of s.layers){
      if(!line||typeof line!=='object'||Array.isArray(line))throw Error('文字图层必须为对象');
      const {id,label,text,size,spacing,at,color,keys,curve,preset,stagger}=line;
      if(typeof id!=='string'||!/^[a-z][a-z0-9-]{0,43}$/.test(id)||ids.has(id)||typeof label!=='string'||!label.trim())throw Error('文字层名称或 ID 无效、重复');
      ids.add(id);
      if(typeof text!=='string'||!text.trim()||Array.from(text).length>56||/[\u0000-\u001f\u007f]/.test(text))throw Error(`${label} 需要 1–56 个可显示字符，单行输入`);
      if(!Number.isInteger(color)||!s.palette[color]||!valid(size,8,500)||!valid(spacing,0,60)||!Array.isArray(at)||at.length!==2||!valid(at[0],1,s.width-1)||!valid(at[1],1,s.height-1))throw Error(`${label} 的位置、间距、字号或色号无效`);
      if(!presets.includes(preset)||!Number.isInteger(stagger)||!valid(stagger,0,30))throw Error(`${label} 的预设或字间延迟无效`);
      if(!Array.isArray(keys)||keys.length!==4||!keys.every((k,i)=>Number.isInteger(k)&&k>=0&&k<s.frames&&(!i||k>keys[i-1])))throw Error(`${label} 的四个关键帧必须在片内且严格递增`);
      if(!Array.isArray(curve)||curve.length!==4||!curve.every(n=>valid(n,0,1)))throw Error(`${label} 的缓动控制点须在 0–1 之间`);
    }
  }
  function bezier(t,[x1,y1,x2,y2]){
    if(t<=0||t>=1)return clamp(t);
    const val=(a,b,u)=>3*(1-u)*(1-u)*u*a+3*(1-u)*u*u*b+u*u*u;
    let lo=0,hi=1;
    for(let i=0;i<25;i++){const m=(lo+hi)/2;if(val(x1,x2,m)<t)lo=m;else hi=m;}
    return val(y1,y2,(lo+hi)/2);
  }
  function glyph(c){
    if(!cache.has(c)){
      const font=getFont();
      if(!font.charToGlyphIndex(c))throw Error(`字库没有「${c}」，请换用常用简体字或拉丁字符`);
      const g=font.charToGlyph(c),p=g.getPath(0,0,1000);
      const box=p.getBoundingBox();
      cache.set(c,{w:g.advanceWidth*1000/font.unitsPerEm,d:p.toPathData({decimalPlaces:1,flipY:false}),box});
    }
    return cache.get(c);
  }
  function layout(s,l){
    const [cx,cy]=l.at,chars=Array.from(l.text.trim()).map(glyph);
    const gap=l.spacing*1000/l.size;let x=0,visible=0;
    let left=0,right=0,top=Infinity,bottom=-Infinity;
    const letters=[];
    for(const g of chars){
      if(g.d){letters.push({...g,x});visible++;
        left=Math.min(left,x+g.box.x1);right=Math.max(right,x+g.w,x+g.box.x2);
        top=Math.min(top,g.box.y1);bottom=Math.max(bottom,g.box.y2);
      }
      x+=g.w+gap;
    }
    if(!visible)throw Error('没有可绘制的字形');
    const scale=Math.min(l.size/1000,1.8*Math.min(cx,s.width-cx)/(right-left),1.8*Math.min(cy,s.height-cy)/Math.max(1,bottom-top));
    const [a,b,c,d]=l.keys;
    const delay=l.preset==='wipe'?0:Math.min(l.stagger,(b-a-1)/Math.max(1,visible-1));
    return {letters,cx,cy,scale,left,right,top,bottom,delay,span:b-a-delay*(visible-1),read:[b,c],exit:[c,d]};
  }
  function sample(s,l,frame,paint=true){
    const {letters,cx,cy,scale,left,right,top,bottom,delay,span,read}=layout(s,l);
    const [a,b,c,d]=l.keys,exitPhase=bezier((frame-c)/(d-c),l.curve),whole=bezier((frame-a)/(b-a),l.curve);
    const width=(right-left)*scale,height=(bottom-top)*scale;
    const view={id:l.id,visible:frame>a&&frame<d,full:frame>=b&&frame<=c,read,readSeconds:round((c-b)/s.fps),effectiveSize:round(scale*1000),delay:round(delay),width:round(width),glyphs:letters.length};
    if(!paint||!view.visible)return {view,svg:''};
    const name='melo-type-'+l.id,mask=l.preset==='wipe';let svg='';
    if(mask){
      const margin=3;
      svg+=`<defs><clipPath id="${name}-cut"><rect x="${round(cx-width/2-margin)}" y="${round(cy-height/2-margin)}" width="${round((width+2*margin)*whole)}" height="${round(height+2*margin)}"/></clipPath></defs>`;
    }
    svg+=`<g id="${name}" fill="${s.palette[l.color]}" opacity="${round(1-exitPhase)}"${mask?` clip-path="url(#${name}-cut)"`:''}>`;
    for(const [i,g] of letters.entries()){
      const p=mask?1:bezier((frame-a-i*delay)/span,l.curve);if(p<=0)continue;
      const rest=(g.x-(right+left)/2)*scale;
      let x=cx+rest,y=cy-(top+bottom)*scale/2;
      if(l.preset==='rise')y+=height*(.58*(1-p)-.18*exitPhase);
      if(l.preset==='drift'){x-=height*.9*(1-p);y+=height*.26*Math.sin(Math.PI*p);}
      if(l.preset==='gather')x+=(1-p)*rest*.65;
      if(s._watch&&exitPhase<1){
        const x1=x+g.box.x1*scale,x2=x+g.box.x2*scale;
        const edge=mask?Math.min(x2,cx-width/2-3+(width+6)*whole):x2;
        if(edge>x1){s._watch('type:'+l.id,x1,y+g.box.y1*scale,0);s._watch('type:'+l.id,edge,y+g.box.y2*scale,0);}
      }
      svg+=`<path transform="translate(${round(x)} ${round(y)}) scale(${+scale.toFixed(7)})" opacity="${round(p)}" d="${g.d}"/>`;
    }
    return {view,svg:svg+'</g>'};
  }
  function attach(s){
    validate(s);for(const l of s.layers)layout(s,l);
    Object.defineProperty(s,'_type',{value:(f,palette=s.palette)=>{
      const state=palette===s.palette?s:{...s,palette};
      return s.layers.map(l=>sample(state,l,f).svg).join('');
    },configurable:true});
  }
  return {validate,attach,bezier,sample,layout,presets,glyph};
}
const family=join(root,'node_modules/@fontsource/ma-shan-zheng');
const fontPath=join(family,'files/ma-shan-zheng-chinese-simplified-400-normal.woff');
let font;
export const types=createTypeEngine(()=>{
  if(!font){
    const bytes=readFileSync(fontPath);
    font=createRequire(import.meta.url)('opentype.js').parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
  }
  return font;
});
export function fontAssets(){
  const engine=join(root,'node_modules/opentype.js');
  const js=readFileSync(join(engine,'dist/opentype.min.js'),'utf8').replace(/\/\/# sourceMappingURL=[^\n]+/g,'');
  if(/<\/script/i.test(js))throw Error('字体引擎不能内联');
  const licenses=[engine,family].map(path=>readFileSync(join(path,'LICENSE'),'utf8')).join('\n\n');
  const credits=licenses.replaceAll('&','&amp;').replaceAll('<','&lt;');
  return {credits,script:`<script>${js}\n</script>`,factory:`(()=>{let font;return (${createTypeEngine.toString()})(()=>font??=opentype.parse(Uint8Array.from(atob('${readFileSync(fontPath).toString('base64')}'),c=>c.charCodeAt(0)).buffer));})()`};
}
