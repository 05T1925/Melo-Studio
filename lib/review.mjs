import {readFileSync,statSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {parseArgs} from 'node:util';
import {PNG} from 'pngjs';
import pixelmatch from 'pixelmatch';
import {sequence} from './media.mjs';
import {resultDir,sha,pkg} from './registry.mjs';

function decode(file,expected){
  const stat=statSync(file);
  if(!stat.isFile()||stat.size>64*1024*1024)throw Error('仅接受不超过 64 MiB 的本地 PNG');
  const bytes=readFileSync(file);
  if(bytes.length<33||bytes.toString('hex',0,8)!=='89504e470d0a1a0a'||bytes.toString('ascii',12,16)!=='IHDR')throw Error('不是有效 PNG');
  const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20);
  if(!width||!height||width*height>9000000)throw Error('仅支持不超过 900 万像素的图像');
  if(expected&&(width!==expected.width||height!==expected.height))throw Error('尺寸不一致，拒绝缩放，请提供同尺寸画面');
  if(bytes[24]!==8)throw Error('仅支持 8 位 PNG，避免静默降低色深');
  const img=PNG.sync.read(bytes);
  return {width,height,data:img.data};
}
function value(x,min,max,integer=false){
  if(!/^(?:\d+\.?\d*|\.\d+)$/.test(String(x))||!Number.isFinite(+x)||+x<min||+x>max||(integer&&!Number.isSafeInteger(+x)))throw Error('参数越界或格式有误');
  return +x;
}
function store(kind,report,mask){
  const out=resultDir(kind);
  if(mask)writeFileSync(join(out,'mask.png'),PNG.sync.write(mask),{flag:'wx'});
  writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
  return {out,...report};
}
export function diffFiles(before,after,opts={}){
  const threshold=value(opts.threshold??.1,0,1),includeAA=!!opts['include-aa'];
  const exact=!!opts.exact,max=opts['max-pixels']===undefined?null:value(opts['max-pixels'],0,9000000,true);
  if(exact&&max!==null)throw Error('请选择 --exact 或 --max-pixels 中的一个');
  const a=decode(before),b=decode(after,a),{width,height}=a,count=width*height;
  if(max!==null&&max>count)throw Error('变化像素预算大于画面');
  const mask=new PNG({width,height});mask.data.fill(0);
  const perceptual=pixelmatch(a.data,b.data,mask.data,width,height,{threshold,includeAA,diffMask:true,checkerboard:true});
  let raw=0,alpha=0,hidden=0,x0=width,y0=height,x1=-1,y1=-1;
  for(let i=0;i<count;i++){
    const j=4*i,A=a.data,B=b.data;
    if(A[j+3]!==B[j+3])alpha++;
    if(A[j]!==B[j]||A[j+1]!==B[j+1]||A[j+2]!==B[j+2]||A[j+3]!==B[j+3]){
      raw++;if(A[j+3]===0&&B[j+3]===0)hidden++;
    }
    if(mask.data[j+3]){
      const x=i%width,y=Math.floor(i/width);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
    }
  }
  const passed=exact?raw===0:max===null?null:perceptual<=max;
  return store('diff',{format:'melo-diff/1',width,height,rgbaHashes:[sha(a.data),sha(b.data)],
    rawPixels:raw,alphaPixels:alpha,hiddenRgbPixels:hidden,perceptualPixels:perceptual,perceptualFraction:perceptual/count,
    visualRegionXYWH:x1<0?null:[x0,y0,x1-x0+1,y1-y0+1],mask:'mask.png',
    metric:`pixelmatch@${pkg.dependencies.pixelmatch} OKLab HyAB`,threshold,includeAA,checkerboard:true,
    budget:exact?'exact-rgba':max,passed,
    notice:raw>hidden&&perceptual===0?'RGBA 有变化，当前色差阈值或抗锯齿过滤未计入；请复查 --exact 或降低阈值。':
      raw>0&&raw===hidden?'差异仅位于完全透明的隐藏 RGB。':'差分结果仅用于定位，不判断画面质量。'},mask);
}

// Three-image rolling window, no web service or preloaded movie. Luma uses a black matte.
function luma(img){
  const p=img.data,v=new Uint8Array(img.width*img.height);
  for(let i=0,j=0;i<v.length;i++,j+=4)v[i]=Math.round((.2126*p[j]+.7152*p[j+1]+.0722*p[j+2])*p[j+3]/255);
  return v;
}
export function blink(dir,opts={}){
  const rows=sequence(dir);if(rows.length<3)throw Error('至少需要三张连续 PNG');
  const swing=value(opts.swing??30,1,255,true),motion=value(opts.motion??.03,0,1);
  const first=decode(rows[0].file),{width,height}=first,size=width*height;
  const minimum=value(opts['min-pixels']??Math.max(1,Math.ceil(size*.00005)),1,size,true);
  let prev=luma(first),now=luma(decode(rows[1].file,first));
  const radius=value(opts.radius??3,0,6,true),tolerance=Math.min(15,Math.floor(swing/2));
  function nearby(pixels,j,v){
    const x=j%width,y=Math.floor(j/width),x0=Math.max(0,x-radius),x1=Math.min(width-1,x+radius);
    for(let yy=Math.max(0,y-radius);yy<=Math.min(height-1,y+radius);yy++){
      for(let xx=x0;xx<=x1;xx++)if(Math.abs(pixels[yy*width+xx]-v)<=tolerance)return true;
    }
    return false;
  }
  const skipped=[],rawCandidates=[],suspects=[];
  for(let k=2;k<rows.length;k++){
    const next=luma(decode(rows[k].file,first)),frame=rows[k-1].i;
    let changed=0;
    // Reject a moving window before the more expensive spatial check.
    for(let j=0;j<size;j++){
      if(Math.abs(prev[j]-next[j])>10||Math.abs(now[j]-prev[j])>10||Math.abs(now[j]-next[j])>10)changed++;
      if(changed>size*motion)break;
    }
    if(changed>size*motion)skipped.push(frame);
    else{
      let raw=0,hit=0,peak=0,where=-1;
      for(let j=0;j<size;j++){
        const a=now[j]-prev[j],b=now[j]-next[j],amount=Math.min(Math.abs(a),Math.abs(b));
        if(a*b<=0||amount<swing||Math.abs(prev[j]-next[j])>Math.max(3,amount*.25))continue;
        raw++;
        if(radius && nearby(prev,j,now[j]) && nearby(next,j,now[j]))continue;
        hit++;if(amount>peak){peak=amount;where=j;}
      }
      if(raw>=minimum)rawCandidates.push({frame,pixels:raw,possibleMotion:raw-hit});
      if(hit>=minimum)suspects.push({frame,pixels:hit,peak,at:[where%width,Math.floor(where/width)]});
    }
    prev=now;now=next;
  }
  return store('blink',{format:'melo-blink/1',width,height,from:rows[0].i,toExclusive:rows.at(-1).i+1,
    matte:'black',swing,minimum,motion,radius,tolerance,windows:rows.length-2,reviewed:rows.length-2-skipped.length,
    skipped,rawCandidates,suspects,notice:'仅定位局部亮度短时回返；相似邻域可能是位移，也可能掩盖异常。跳过大范围变化，首尾无居中窗口。请回看原帧。'});
}
export function review(op,argv){
  const diff=op==='diff',str={type:'string'},bool={type:'boolean'};
  const options=diff?{threshold:str,'include-aa':bool,exact:bool,'max-pixels':str}:{swing:str,motion:str,radius:str,'min-pixels':str};
  const {values,positionals:args}=parseArgs({args:argv,allowPositionals:true,options});
  if(args.length!==(diff?2:1))throw Error(diff?'需两张同尺寸 PNG':'需一个连号 PNG 目录');
  const result=diff?diffFiles(args[0],args[1],values):blink(args[0],values);
  if(result.passed===false)process.exitCode=2;
  return result;
}
