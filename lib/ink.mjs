import svgpath from 'svgpath';
import {brush} from './brush.mjs';

// Compile once. No SVG DOM, pathLength or dash semantics are needed in the player.
function flatten(d, budget){
  if(typeof d!=='string'||d.length>32000||!/^[\sMmLlHhVvCcSsQqTtAaZz0-9eE.,+-]+$/.test(d))throw Error('请输入单条路径 d，不是 SVG/XML 文件');
  const path=svgpath(d);
  if(path.err)throw Error(`路径错误：${path.err}`);
  const groups=[];let group,point,home;
  const put=p=>{
    if(p.some(x=>!Number.isFinite(x)||Math.abs(x)>100000))throw Error('路径坐标超限');
    if(--budget.left<0)throw Error('画面路径过于复杂');
    group.push(p);point=p;
  };
  const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
  const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  function cubic(a,b,c,d,k=0){
    const midAB=mid(a,b),midBC=mid(b,c),midCD=mid(c,d);
    // De Casteljau subdivision; check the control polygon as well as midpoint
    // deviation, so that inflections, coincident endpoints and reversals survive.
    const span=distance(a,d),poly=distance(a,b)+distance(b,c)+distance(c,d);
    const deviation=(p)=>Math.abs((p[0]-a[0])*(d[1]-a[1])-(p[1]-a[1])*(d[0]-a[0]));
    if(k>=16||poly<=.08||(span>0 && poly-span<=.06 && Math.max(deviation(b),deviation(c))<=.14*span))return put(d);
    const u=mid(midAB,midBC),v=mid(midBC,midCD),w=mid(u,v);
    cubic(a,midAB,u,w,k+1);cubic(w,v,midCD,d,k+1);
  }
  for(const [op,...a] of path.abs().unshort().unarc().segments){
    if(a.some(n=>!Number.isFinite(n)||Math.abs(n)>100000))throw Error('路径参数超限');
    if(op==='M'){group=[];groups.push(group);home=a;put(a);continue;}
    if(!group)throw Error('路径必须从 M 开始');
    if(op==='L')put(a);
    else if(op==='H')put([a[0],point[1]]);
    else if(op==='V')put([point[0],a[0]]);
    else if(op==='Z')put(home);
    else if(op==='C')cubic(point,a.slice(0,2),a.slice(2,4),a.slice(4));
    else if(op==='Q'){
      const end=a.slice(2),control=p=>[(p[0]+2*a[0])/3,(p[1]+2*a[1])/3];
      cubic(point,control(point),control(end),end);
    }else throw Error(`不支持的路径命令 ${op}`);
  }
  return groups;
}

// Self-contained: the same code measures a live drawing in the offline player.
export function measure(groups,reverse=false,limit=80000){
  let length=0,size=0;const parts=[];
  for(const g of (reverse?[...groups].reverse():groups)){
    const points=reverse?[...g].reverse():g;
    if(points.length<2)continue;
    const start=length,arr=[[...points[0],length]];
    for(let i=1;i<points.length;i++){
      const [x,y]=points[i-1],dx=points[i][0]-x,dy=points[i][1]-y;
      const dist=Math.hypot(dx,dy);if(dist<1e-8)continue;
      const steps=Math.ceil(dist/4);
      if(!Number.isFinite(steps)||size+steps>limit)throw Error('路径长度或采样点超出预算');
      for(let j=1;j<=steps;j++)arr.push([x+dx*j/steps,y+dy*j/steps,length+dist*j/steps]);
      length+=dist;size+=steps;
    }
    if(length>start)parts.push({start,end:length,points:arr});
  }
  if(!length)throw Error('没有可绘制的非零线段');
  return {length,size,parts,filtered:parts.length!==groups.length};
}
export function compileInk(s){
  if(s.strokes===undefined && s.art!=='@ink')return;
  if(!Array.isArray(s.strokes)||!s.strokes.length||s.strokes.length>128)throw Error('笔画数量须为 1–128');
  if(s.pen!==undefined && (!s.pen||typeof s.pen!=='object'||Array.isArray(s.pen)))throw Error('pen 必须为画笔对象');
  const p=s.pen??{},ids=new Set(),budget={left:40000};let remaining=80000;
  brush.validate(p.brush);
  const ease=['linear','smooth','out'];
  const range=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
  const bool=x=>x===undefined||typeof x==='boolean';
  if(!range(p.weight??1,.3,2.5)||!range(p.noise??0,0,4)||!bool(p.tip)||!bool(s.transparent)||!['original',...ease].includes(p.ease??'original'))throw Error('笔触样式不合法');
  return s.strokes.map((b,i)=>{
    if(!b||typeof b.id!=='string'||!/^[A-Za-z][\w-]{0,63}$/.test(b.id)||ids.has(b.id))throw Error(`第 ${i+1} 笔 id 无效或重复`);
    ids.add(b.id);
    if(!Number.isInteger(b.start)||!Number.isInteger(b.end)||b.start<0||b.end<=b.start||b.end>=s.frames)throw Error(`${b.id} 起止帧越界`);
    if(!Number.isInteger(b.color)||!s.palette[b.color]||!range(b.width,.1,200)||!bool(b.reverse)||!bool(b.tip)||!ease.includes(b.ease??'smooth'))throw Error(`${b.id} 色号、线宽或缓动无效`);
    if(('points' in b)===('d' in b))throw Error('每笔必须提供且只能提供 d 或 points');
    if('points' in b && (!Array.isArray(b.points)||b.points.length>4096||b.points.some(a=>!Array.isArray(a)||a.length!==2||!a.every(x=>range(x,-100000,100000)))))throw Error('手绘坐标无效');
    brush.channels(b);
    const groups='d' in b?flatten(b.d,budget):[b.points];
    const result=measure(groups,b.reverse,remaining);remaining-=result.size;return result;
  });
}

// Deterministic, additive paper texture. The displacement is anchored to distance,
// not the clock. Interpolate within the same displaced segment for partial frames.
export function plotInk(scene,frame){
  const pen=scene.pen??{},noise=pen.noise??0,weight=pen.weight??1;
  const fmt=n=>+n.toFixed(3);
  const info=[];let svg='';
  for(let i=0;i<scene.strokes.length;i++){
    const stroke=scene.strokes[i],m=scene._ink[i];
    const t=Math.min(1,Math.max(0,(frame-stroke.start)/(stroke.end-stroke.start)));
    const ease=pen.ease && pen.ease!=='original'?pen.ease:(stroke.ease??'smooth');
    const f=ease==='smooth'?t*t*(3-2*t):ease==='out'?1-(1-t)**3:t;
    const cut=m.length*f,width=stroke.width*weight,color=scene.palette[stroke.color];
    let tip=null,d='';
    // Skip the sampled string once complete. A filtered zero-length subpath
    // must not reappear as a round-cap dot by restoring the original d.
    const shape=pen.brush?brush.render(stroke,m,cut,width,pen.brush,noise,(scene.seed%2048)+i*61):null;
    if(shape){d=shape.d;tip=shape.tip;}
    else if(t===1 && !noise && stroke.d && !m.filtered){
      const last=m.parts.at(-1).points.at(-1);
      tip=[fmt(last[0]),fmt(last[1])];d=stroke.d;
    }else if(cut>0)for(const {start,end,points} of m.parts){
      if(cut<=start)break;
      let prev;
      for(let j=0;j<points.length;j++){
        const [x,y,u]=points[j],v=u+(scene.seed%2048)+i*61;
        const amp=noise*Math.min(1,(u-start)/10,(end-u)/10);
        let a=x+amp*(.6*Math.sin(v*.32)+.4*Math.cos(v*.73));
        let b=y+amp*(.55*Math.cos(v*.27)+.45*Math.sin(v*.63));
        if(u>cut && prev){const k=(cut-prev[2])/(u-prev[2]);a=prev[0]+k*(a-prev[0]);b=prev[1]+k*(b-prev[1]);}
        tip=[fmt(a),fmt(b)];d+=(j?'L':'M')+tip.join(' ');
        if(u>=cut)break;
        prev=[a,b,u];
      }
    }
    const active=t>0&&t<1;
    const a=scene.arrange;
    const mat=!a?null:!a.sun?a.hero:stroke.id==='dawn'?a.sun:stroke.id==='flock'?a.flock:
      ['boat','sail-mark'].includes(stroke.id)?a.boat:['lake-threads','reeds'].includes(stroke.id)?a.hills:a.hero;
    if(d){
      if(mat){
        const [sx,sy,x,y]=mat;svg+=`<g transform="matrix(${sx} 0 0 ${sy} ${x} ${y})">`;
        if(scene._watch&&mat===a.hero){
          const watch=(px,py)=>scene._watch('ink',x+sx*px,y+sy*py,(width/2+noise)*Math.max(sx,sy));
          for(const part of m.parts)for(const [px,py,u] of part.points)if(u<=cut)watch(px,py);
          if(tip)watch(...tip);
        }
      }
      svg+=shape?`<g id="${stroke.id}"><path d="${d}" fill="${color}"/>`:`<g id="${stroke.id}"><path d="${d}" fill="none" stroke="${color}" stroke-width="${fmt(width)}" stroke-linejoin="round" stroke-linecap="round"/>`;
      if(active && tip && pen.tip!==false && stroke.tip!==false){
        const radius=fmt(Math.min(12,2+(shape?.tipWidth??width)*.65)*Math.min(1,t*12,(1-t)*12));
        svg+=`<circle cx="${tip[0]}" cy="${tip[1]}" r="${radius}" fill="${color}"/><circle cx="${tip[0]}" cy="${tip[1]}" r="${fmt(radius*.42)}" fill="#ffffff"/>`;
      }
      svg+=mat?'</g></g>':'</g>';
    }
    info.push({id:stroke.id,length:fmt(m.length),subpaths:m.parts.length,progress:fmt(f),tip,active,
      ...(shape?{widthSource:shape.source,widthRange:shape.range,tipWidth:shape.tipWidth}:{})});
  }
  return {svg,info};
}
// Export the underlying design line only, before texture, thickness, camera or scene transforms.
// Give each lifted pen its own sampling domain. Preserve both endpoints for open strokes;
// never double-count the seam of a closed stroke. Residual slots use largest remainders.
export function anchors(s,id,count=24){
  if(!s._ink||!Number.isInteger(count)||count<2||count>4096)throw Error('需要描线路径，采样数为 2–4096');
  const index=s.strokes.findIndex(b=>b.id===id);
  if(index<0)throw Error(`未找到笔画 ${id??''}；请先用 trace 查询 id`);
  const m=s._ink[index];
  const runs=m.parts.map(({start,end,points},i)=>{
    const p=points.at(-1),q=points[0];
    const closed=Math.hypot(p[0]-q[0],p[1]-q[1])<1e-6;
    return {i,start,end,points,closed,n:closed?3:2};
  });
  const available=count-runs.reduce((a,r)=>a+r.n,0);
  if(available<0)throw Error('采样数不足以保留每个分段，请增加 --points');
  for(const r of runs){const share=available*(r.end-r.start)/m.length;r.n+=Math.floor(share);r.remainder=share%1;}
  const ranked=[...runs].sort((a,b)=>b.remainder-a.remainder||a.i-b.i);
  const extra=count-runs.reduce((a,r)=>a+r.n,0);
  for(let i=0;i<extra;i++)ranked[i].n++;
  const round=x=>+x.toFixed(7),scale=Math.min(s.width,s.height),positions=[],subpaths=[];
  for(const r of runs){
    subpaths.push({offset:positions.length,count:r.n,closed:r.closed});
    let k=1;
    for(let i=0;i<r.n;i++){
      const u=i/(r.closed?r.n:r.n-1),target=r.start+(r.end-r.start)*u;
      while(k<r.points.length-1&&r.points[k][2]<target)k++;
      const a=r.points[k-1],b=r.points[k],f=(target-a[2])/(b[2]-a[2]);
      const x=a[0]+f*(b[0]-a[0]),y=a[1]+f*(b[1]-a[1]);
      positions.push([round((x-s.width/2)/scale),round((s.height/2-y)/scale),0]);
    }
  }
  return {format:'melo-anchors/1',stroke:id,canvas:[s.width,s.height],space:'centered; +Y up; unit = shorter side; z = 0; before art transforms',subpaths,positions};
}

export function lineScene({width,height,palette,transparent,ink,washes,arrange:a}){
  const ground=washes?'<g id="wash-paper">'+washes.map((q,i)=>{
    const layer=`<path d="${q.d}" fill="${palette[q.color]}" opacity="${q.opacity}"/>`;
    if(!a)return layer;
    const [sx,sy,x,y]=!a.sun?a.hero:i<3?a.sun:i<12?a.hills:i===12?a.boat:a.stamp;
    return `<g transform="matrix(${sx} 0 0 ${sy} ${x} ${y})">${layer}</g>`;
  }).join('')+'</g>':'';
  return (transparent?'':`<rect width="${width}" height="${height}" fill="${palette[0]}"/>`)+ground+`<g id="ink-drawing">${ink.svg}</g>`;
}
