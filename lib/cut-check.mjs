import {execFileSync} from 'node:child_process';
import {resolve,join} from 'node:path';
import {writeFileSync} from 'node:fs';
import {PNG} from 'pngjs';
import {binary,resultDir} from './registry.mjs';
import {cut} from './cut.mjs';
import {picture,raster} from './scene.mjs';

// The source renderer and decoder are independent. Compare a small RGB area grid;
// report selected frame numbers explicitly, including handles and clip boundaries.
export function checkCuts(file,meta,job,from=0){
  const {s,draw}=job,t=s._edit?.timeline;
  if(!t||!Number.isSafeInteger(from)||from<0||from+meta.frames>s.frames||s.fps!==meta.fps||meta.width!==s.width||meta.height!==s.height)throw Error('视频与剪辑配方的画幅、帧率或区间不一致');
  const end=from+meta.frames;
  const groups=t.transitions.map(tr=>{
    const a=tr.from,b=tr.to;
    const frames=a===b?[a-2,a-1,a,a+1,a+2]:[a-1,a,Math.floor((a+b)/2),b-1,b];
    return {id:tr.id,type:tr.type,frames:frames.filter(i=>i>=from&&i<end)};
  }).filter(g=>g.frames.length);
  const ids=[...new Set([from,end-1,Math.floor((from+end-1)/2),s.poster,t.fade[0],s.frames-1-t.fade[1],...groups.flatMap(g=>g.frames)])].filter(i=>i>=from&&i<end).sort((a,b)=>a-b);
  const factor=Math.min(256/s.width,216/s.height,1),w=Math.max(1,Math.round(s.width*factor)),h=Math.max(1,Math.round(s.height*factor));
  const select=ids.map(f=>`eq(n\\,${f-from})`).join('+'),stride=w*h*3;
  const data=execFileSync(binary('ffmpeg'),['-v','error','-nostdin','-protocol_whitelist','file','-i',resolve(file),'-an','-vf',`select=${select},scale=${w}:${h}:flags=area`,'-vsync','0','-f','rawvideo','-pix_fmt','rgb24','pipe:1'],{maxBuffer:ids.length*stride+65536});
  if(data.length!==ids.length*stride)throw Error('交接抽帧数量不符');
  const results=ids.map((f,i)=>{
    const p=PNG.sync.read(raster(picture(s,draw,f))).data;
    let diff=0;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const x0=Math.floor(x*s.width/w),x1=Math.floor((x+1)*s.width/w),y0=Math.floor(y*s.height/h),y1=Math.floor((y+1)*s.height/h);
      let red=0,green=0,blue=0;
      for(let yy=y0;yy<y1;yy++)for(let xx=x0;xx<x1;xx++){
        const k=4*(yy*s.width+xx);red+=p[k];green+=p[k+1];blue+=p[k+2];
      }
      const count=(x1-x0)*(y1-y0),at=i*stride+(y*w+x)*3;
      diff+=Math.abs(red/count-data[at])+Math.abs(green/count-data[at+1])+Math.abs(blue/count-data[at+2]);
    }
    const q=cut.at(t,f);
    return {frame:f,decodedFrame:f-from,transition:q.transition,sources:q.sources,mae:diff/stride};
  });
  const worst=results.reduce((a,b)=>b.mae>a.mae?b:a),limit=8;
  const contact=groups.length?groups:[{id:'range',type:'sample',frames:ids}];
  const columns=Math.max(...contact.map(g=>g.frames.length));
  const png=new PNG({width:columns*(w+6)+6,height:contact.length*(h+6)+6});png.data.fill(245);
  contact.forEach((g,row)=>g.frames.forEach((f,col)=>{
    const start=ids.indexOf(f)*stride;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const k=start+(y*w+x)*3,j=((row*(h+6)+6+y)*png.width+col*(w+6)+6+x)*4;
      png.data[j]=data[k];png.data[j+1]=data[k+1];png.data[j+2]=data[k+2];png.data[j+3]=255;
    }
  }));
  const out=resultDir('joins'),sheet=join(out,'joins.png'),analysis=join(out,'joins.json');
  const report={match:worst.mae<=limit,limit,from,frames:meta.frames,grid:[w,h],count:results.length,worstFrame:worst.frame,worstMae:worst.mae,contact,results,
    scope:'只比较标注帧的缩小 RGB 均值，0–255；同构图相邻帧可能无法区分。不是逐像素验证或主观审片。'};
  writeFileSync(sheet,PNG.sync.write(png),{flag:'wx'});writeFileSync(analysis,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
  const {results:details,...summary}=report;return {...summary,sheet,analysis};
}
