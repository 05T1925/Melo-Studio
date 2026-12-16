import {spawn,execFileSync} from 'node:child_process';
import {once} from 'node:events';
import {resolve} from 'node:path';
import {Resvg} from '@resvg/resvg-js';
import {PNG} from 'pngjs';
import {binary,sha} from './registry.mjs';
import {picture} from './scene.mjs';
import {cut} from './cut.mjs';

const round=x=>+x.toFixed(6);
export const limits={rgb:8,tile:32,rmsDelta:.04,residual:.045,ptsFrames:.05};

// Inspect every presentation timestamp. Frame count and average fps alone can
// conceal a repeated or missing frame with a compensating timestamp later.
function timestamps(file){
  const json=execFileSync(binary('ffprobe'),['-v','error','-protocol_whitelist','file','-f','mov','-select_streams','v:0','-show_frames','-show_entries','frame=best_effort_timestamp_time','-of','json',resolve(file)],{maxBuffer:4000000});
  return JSON.parse(json).frames.map(row=>Number(row.best_effort_timestamp_time));
}

// Read exactly one RGB24 frame at a time, independent of pipe chunk size.
async function decode(file,meta,accept){
  const stride=meta.width*meta.height*3,buf=Buffer.allocUnsafe(stride);
  const child=spawn(binary('ffmpeg'),['-nostdin','-v','error','-xerror','-protocol_whitelist','file','-f','mov','-i',resolve(file),'-map','0:v:0','-an','-vsync','0','-pix_fmt','rgb24','-f','rawvideo','pipe:1'],{stdio:['ignore','pipe','pipe']});
  const ended=once(child,'close').then(([code])=>code,()=>-1);
  let used=0,n=0,err='';child.stderr.on('data',q=>{err=(err+q).slice(-350);});
  try{
    for await(const part of child.stdout){
      for(let pos=0;pos<part.length;){
        const take=Math.min(stride-used,part.length-pos);part.copy(buf,used,pos,pos+take);pos+=take;used+=take;
        if(used===stride){if(n>=meta.frames)throw Error('解码帧超出声明');accept(buf,n++);used=0;}
      }
    }
  }catch(e){child.kill();await ended;throw e;}
  if(await ended!==0||used||n!==meta.frames)throw Error('实际画面解码不完整：'+err);
}

// Compare at native resolution. A second budget on signed block means highlights
// local changes which a global average would dilute. Lossy delivery is not RGBA equality.
export function visualStats(ref,rgb,w,h,prev,first){
  const cols=12,rows=8;
  let error=0,patch=0,where=[0,0],light=0,expected=0,step=0;
  for(let v=0;v<rows;v++)for(let u=0;u<cols;u++){
    const x0=Math.floor(u*w/cols),x1=Math.floor((u+1)*w/cols),y0=Math.floor(v*h/rows),y1=Math.floor((v+1)*h/rows);
    let dr=0,dg=0,db=0;
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      const k=y*w+x,i=k*3,p=k*4;
      if(ref[p+3]!==255)throw Error('透明母版不适用于实底影片，请先指定背景');
      const r=rgb[i]-ref[p],g=rgb[i+1]-ref[p+1],b=rgb[i+2]-ref[p+2];
      dr+=r;dg+=g;db+=b;error+=Math.abs(r)+Math.abs(g)+Math.abs(b);
      const val=(54*rgb[i]+183*rgb[i+1]+19*rgb[i+2]+128)>>8;
      expected+=(54*ref[p]+183*ref[p+1]+19*ref[p+2]+128)>>8;
      step+=Math.abs(prev[k]-val);prev[k]=val;light+=val;
    }
    const d=(Math.abs(dr)+Math.abs(dg)+Math.abs(db))/(3*(x1-x0)*(y1-y0));
    if(d>patch){patch=d;where=[u,v];}
  }
  return {mae:round(error/(3*w*h)),tile:round(patch),where,light:round(light/(w*h)),referenceLight:round(expected/(w*h)),motion:first?null:round(step/(w*h))};
}

function selection(s,start,count,cover){
  const ids=new Set([cover,start,start+count-1]);
  for(const q of s._edit?.timeline.transitions??[])ids.add(Math.floor((q.from+q.to)/2));
  for(let k=1;k<=7;k++)ids.add(start+Math.round(k*(count-1)/8));
  for(const q of s.shots)ids.add(q.from);
  return [...ids].filter(i=>i>=start&&i<start+count).slice(0,16).sort((a,b)=>a-b);
}
function tile(image,slot,w,h,source,video,width,height){
  // Adjacent columns always depict the same instant: reference / decoded / 6x difference.
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const ix=Math.floor((x+.5)*width/w),iy=Math.floor((y+.5)*height/h),p=iy*width+ix;
    const base=((slot*h+y)*image.width+x)*4;
    for(let c=0;c<3;c++){
      const a=source[p*4+c],b=video[p*3+c];image.data[base+c]=a;image.data[base+w*4+c]=b;
      image.data[base+w*8+c]=Math.min(255,Math.abs(a-b)*6);
    }
  }
}
export async function inspectVideo(file,meta,job,start,cover,levels){
  const {s,draw}=job,{width,height,frames,fps}=meta;
  const pts=timestamps(file),chosen=selection(s,start,frames,cover),prev=new Uint8Array(width*height);
  if(pts.length!==frames||pts.some(x=>!Number.isFinite(x)))throw Error('无法取得完整帧时间戳');
  const factor=Math.min(384/width,224/height,1),w=Math.max(1,Math.round(width*factor)),h=Math.max(1,Math.round(height*factor));
  const image=new PNG({width:w*3,height:h*(chosen.length+1)});image.data.fill(255);
  const rows=[];let worst=0,priority=-1,firstRGBA,lastRGBA;
  await decode(file,meta,(decoded,i)=>{
    const frame=start+i,svg=picture(s,draw,frame);
    const ref=new Resvg(svg,{font:{loadSystemFonts:false}}).render().pixels;
    if(ref.length!==width*height*4)throw Error('渲染尺寸变化');
    if(!i)firstRGBA=sha(ref);if(i===frames-1)lastRGBA=sha(ref);
    const v=visualStats(ref,decoded,width,height,prev,i===0),offset=round(Math.abs(pts[i]-i/fps)*fps);
    const faults=[],notes=[],audio=levels[i]??null;
    if(offset>limits.ptsFrames)faults.push('pts');
    if(v.mae>limits.rgb)faults.push('rgb');
    if(v.tile>limits.tile)faults.push('tile');
    if(audio&&Math.abs(audio.rms-audio.expected)>=limits.rmsDelta)faults.push('level');
    if(audio&&audio.residual>limits.residual)faults.push('wave');
    if(v.light<2)notes.push('dark');if(v.light>253)notes.push('bright');
    if(v.motion===0)notes.push('hold');
    const source=s._edit?cut.at(s._edit.timeline,frame).sources.map(q=>[q.id,q.frame]):[[s.art,frame]];
    const score=Math.max(v.mae/limits.rgb,v.tile/limits.tile,offset/limits.ptsFrames,(audio?.residual??0)/limits.residual);
    const pos=chosen.indexOf(frame);if(pos>=0)tile(image,pos,w,h,ref,decoded,width,height);
    if(score>priority){priority=score;worst=frame;tile(image,chosen.length,w,h,ref,decoded,width,height);}
    rows.push({frame,index:i,pts:pts[i],offset,...v,audio:audio&&{rms:round(audio.rms),expected:round(audio.expected),residual:round(audio.residual)},source,faults,notes});
  });
  // A single-frame flash/return relative to quiet neighbours is a review hint,
  // never a failure in itself (a flash or a dip can be intentional).
  for(let k=1;k<rows.length-1;k++){
    const a=rows[k-1].light,b=rows[k].light,c=rows[k+1].light;
    if(Math.abs(a-c)<6&&Math.min(Math.abs(a-b),Math.abs(b-c))>24)rows[k].notes.push('flash');
  }
  const errors=rows.filter(r=>r.faults.length).map(r=>r.frame);
  const peak=key=>rows.reduce((a,b)=>a[key]>=b[key]?a:b);
  return {rows,atlas:PNG.sync.write(image),firstRGBA,lastRGBA,summary:{frames,pass:!errors.length,errors,worst,peakMae:peak('mae').mae,peakMaeFrame:peak('mae').frame,peakTile:peak('tile').tile,peakOffset:peak('offset').offset,notes:rows.filter(r=>r.notes.length).length,limits,tiles:{width:w,height:h,frames:[...chosen,worst]}}};
}
