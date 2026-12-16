import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {binary} from './registry.mjs';
import {notes} from './annotations.mjs';

// Frame maps refer to source time, not the time within an exported slice. Only
// sample uniquely located or explicitly bound frames. Never shift to improve a score.
function samples(dir,view,positions){
  const ids=[...new Set(positions)].sort((a,b)=>a-b);
  const out=new Map();if(!ids.length)return out;
  const {width,height}=view.report.meta,scale=Math.min(1,192/width,144/height);
  const w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale));
  const stride=w*h*3,filter=ids.map(f=>`eq(n\\,${f-view.report.range.from})`).join('+');
  const data=execFileSync(binary('ffmpeg'),['-v','error','-nostdin','-xerror','-protocol_whitelist','file','-f','mov','-i',join(dir,'film.mp4'),'-map','0:v:0','-an','-vf',`select=${filter},scale=${w}:${h}:flags=area`,'-vsync','0','-pix_fmt','rgb24','-f','rawvideo','pipe:1'],{maxBuffer:stride*ids.length+65536});
  if(data.length!==stride*ids.length)throw Error('批注对应实际解码帧数量异常');
  for(const [i,f] of ids.entries())out.set(f,{w,h,bytes:data.subarray(i*stride,(i+1)*stride)});
  return out;
}
export function difference(a,b,rect){
  if(!a||!b||a.w!==b.w||a.h!==b.h)return null;
  const {w,h}=a,[x,y,r,s]=rect??[0,0,1,1];
  const x0=Math.floor(x*w),y0=Math.floor(y*h),x1=Math.min(w,Math.ceil((x+r)*w)),y1=Math.min(h,Math.ceil((y+s)*h));
  let total=0,peak=0;
  for(let j=y0;j<y1;j++)for(let i=x0;i<x1;i++)for(let k=0;k<3;k++){
    const p=(j*w+i)*3+k,d=Math.abs(a.bytes[p]-b.bytes[p]);total+=d;peak=Math.max(peak,d);
  }
  const pixels=(x1-x0)*(y1-y0);if(!pixels)return null;
  return {grid:[w,h],box:[x0,y0,x1-x0,y1-y0],pixels,mae:+(total/(pixels*3)).toFixed(5),peak};
}
export function revision(dirs,views,book,all){
  notes.validate(book,views,all);
  const summary=notes.summarize(book,views);
  const sets=summary.map((q,i)=>samples(dirs[i],views[i],q.rows.filter(row=>row.frame!==null).map(row=>row.frame)));
  for(const [i,version] of summary.entries())for(const [k,row] of version.rows.entries()){
    const item=book.items[k],start=views.findIndex(v=>v.digest===row.originDigest);
    row.visual=start<0?null:difference(sets[start].get(row.origin),sets[i].get(row.frame),item.rect);
    if(i>0){
      const prev=summary[i-1].rows[k],a=prev.frame,b=row.frame;
      if(a===null||b===null){row.previous=null;continue;}
      const level=(j,f)=>views[j].rows[f-views[j].report.range.from].audio?.rms;
      const l=level(i-1,a),r=level(i,b);
      row.previous={digest:views[i-1].digest,frame:a,visual:difference(sets[i-1].get(a),sets[i].get(b),item.rect),
        rmsBefore:l??null,rmsAfter:r??null,rmsChange:l===undefined||r===undefined?null:+(r-l).toFixed(6)};
    }
  }
  const last=summary.at(-1);
  return {format:'melo-revision/1',summary,clear:last.total>0&&last.unresolved===0,
    scope:'从实际成片按对应帧缩小取样；visual 为相对原始锚点、previous 为相对前一个输入版本的同一区域 RGB 均差。RMS 为解码后单帧能量。差值不代表修订已获认可。'};
}
