import {compileInk,measure} from './ink.mjs';

// Compile a correspondence once. Never reorder source subpaths or connect pen lifts.
function ring(part){
  const {points,start,end}=part;
  const closed=Math.hypot(points[0][0]-points.at(-1)[0],points[0][1]-points.at(-1)[1])<1e-6;
  const knots=points.map((p,i)=>i===points.length-1?1:(p[2]-start)/(end-start));
  function get(t){
    if(closed)t-=Math.floor(t);
    if(t<=0)return points[0].slice(0,2);
    if(t>=1)return points.at(-1).slice(0,2);
    let i=0,j=knots.length-1;
    while(j-i>1){const m=(i+j)>>1;if(knots[m]<=t)i=m;else j=m;}
    const k=(t-knots[i])/(knots[j]-knots[i]);
    return [0,1].map(c=>points[i][c]+(points[j][c]-points[i][c])*k);
  }
  return {closed,knots,get};
}
function match(a,b,align){
  const A=ring(a),B=ring(b),closed=A.closed;
  if(closed!==B.closed)throw Error('开放笔画和闭环不能直接配对');
  let shift=0,sign=1,best=Infinity;
  if(align==='auto'){
    // Uniform samples for the score, original vertices for the actual geometry.
    const count=closed?48:17,base=Array.from({length:count},(_,i)=>A.get(i/(closed?count:count-1)));
    const score=(start,dir)=>{
      let cost=0;
      for(let j=0;j<count;j++){
        const [x,y]=B.get(start+dir*j/(closed?count:count-1));
        cost+=(base[j][0]-x)**2+(base[j][1]-y)**2;
        if(cost>=best)return;
      }
      best=cost;sign=dir;shift=start;
    };
    for(const dir of [1,-1]){
      if(!closed){score(dir===1?0:1,dir);continue;}
      const step=Math.max(1,Math.ceil((B.knots.length-1)/96));
      for(let i=0;i<B.knots.length-1;i+=step)score(B.knots[i],dir);
    }
    if(closed){
      const centre=shift;
      for(const k of B.knots)if(Math.min(Math.abs(k-centre),1-Math.abs(k-centre))<.02)score(k,sign);
    }
  }
  const knots=[...A.knots,...B.knots.map(t=>{const u=sign*(t-shift);return closed?u-Math.floor(u):u;})];
  knots.sort((x,y)=>x-y);
  const pairs=[];let prev=-1;
  for(const u of knots){
    if(u-prev<1e-9||u>1-1e-9)continue;
    pairs.push([A.get(u),B.get(shift+sign*u)]);prev=u;
  }
  pairs.push(closed?pairs[0]:[A.get(1),B.get(shift+sign)]);
  return {closed,shift,reversed:sign<0,pairs};
}

export function validateMorph(s){
  const m=s.morph;
  if(m===undefined)return;
  if(s.art!=='@ink'||s.loop||!m||typeof m!=='object'||Array.isArray(m)||Object.keys(m).some(k=>!['start','end','ease','targets','dust'].includes(k)))throw Error('形变仅支持非循环 @ink 和指定字段');
  if(!Number.isInteger(m.start)||!Number.isInteger(m.end)||m.start<0||m.start>=m.end||m.end>=s.frames||!['smooth','linear'].includes(m.ease))throw Error('形变需要片内递增起止帧和 smooth 或 linear');
  if(!Number.isFinite(m.dust)||m.dust<0||m.dust>1||!Array.isArray(m.targets)||!m.targets.length||m.targets.length>32)throw Error('形变飞墨为 0–1，配对数为 1–32');
  if(s.poster!==undefined&&(!Number.isInteger(s.poster)||s.poster<0||s.poster>=s.frames))throw Error('形变海报帧越界');
}
export function compileMorph(s){
  validateMorph(s);const {targets,start}=s.morph;
  const ids=new Set();let left=16000,partsLeft=128;
  return targets.map(t=>{
    if(!t||typeof t!=='object'||Array.isArray(t)||Object.keys(t).some(k=>!['id','d','points','align','width'].includes(k))||
       !['order','auto',undefined].includes(t.align)||('d' in t)===('points' in t))throw Error('每个形变目标需 id 和唯一的 d 或 points');
    const index=s.strokes.findIndex(b=>b.id===t.id),source=s.strokes[index];
    if(!source||ids.has(t.id))throw Error('形变目标 ID 重复或找不到原笔画');
    if(start<source.end)throw Error('形变不得早于所选笔画完成帧');
    ids.add(t.id);
    const target={id:t.id,start:0,end:1,width:t.width===undefined?source.width:t.width,color:source.color,
      ...('d' in t?{d:t.d}:{points:t.points})};
    const a=s._ink[index],b=compileInk({...s,strokes:[target]})[0];
    if(a.filtered||b.filtered||a.parts.length!==b.parts.length)throw Error('形变要求抬笔段数量一致，不能有零长度段');
    left-=a.size+b.size;partsLeft-=a.parts.length;
    if(left<0||partsLeft<0)throw Error('形变超过 16000 段采样或 128 个子路径预算');
    const parts=a.parts.map((p,j)=>match(p,b.parts[j],t.align??'auto'));
    // A perfectly reversed line with order locked can collapse at one interior time.
    for(const part of parts){
      const [[p,q]]=part.pairs;
      const pivot=part.pairs.find(([x])=>Math.hypot(x[0]-p[0],x[1]-p[1])>1e-7);
      if(!pivot)throw Error('原笔画退化');
      const [x,y]=pivot,j=Math.abs(x[0]-p[0])>Math.abs(x[1]-p[1])?0:1;
      const a=x[j]-p[j],b=y[j]-q[j],u=a/(a-b);
      if(u>0&&u<1&&part.pairs.every(([v,w])=>[0,1].every(k=>Math.abs((v[k]-p[k])*(1-u)+(w[k]-q[k])*u)<1e-7)))throw Error('形变中间态退化为点，请使用自动对齐或调整点序');
    }
    return {index,id:t.id,width:target.width,parts};
  });
}

// Also serialized into the player with the same measure() implementation.
export function createTween(measure){
  function pose(s,frame){
    if(!s._morph)return s;
    const {start,end,ease,dust}=s.morph;
    if(!Number.isInteger(frame)||frame<0||frame>=s.frames)throw Error('形变帧号越界');
    const t=Math.max(0,Math.min(1,(frame-start)/(end-start)));
    const u=ease==='linear'?t:t*t*t*(10+t*(6*t-15));
    const strokes=s.strokes.slice(),lines=s._ink.slice(),groups=[],grains=[];
    const envelope=u<=0||u>=1?0:Math.sin(Math.PI*u);
    for(const item of s._morph){
      const stroke=s.strokes[item.index],width=stroke.width+(item.width-stroke.width)*u;
      const paths=item.parts.map((part,j)=>{
        const stride=Math.max(1,Math.ceil(part.pairs.length/48));
        return part.pairs.map(([a,b],i)=>{
          const [x,y]=u===0?a:u===1?b:[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u];
          if(dust&&envelope&&i%stride===0&&i+1<part.pairs.length){
            const angle=(s.seed%8192)+item.index*41+j*19+i*2.4,drift=dust*envelope*Math.min(s.width,s.height)*.073;
            const X=x+drift*Math.sin(angle+u*4),Y=y+drift*Math.cos(angle*1.7-u*3);
            grains.push(`<circle cx="${X.toFixed(2)}" cy="${Y.toFixed(2)}" r="${(.65+1.5*Math.abs(Math.sin(angle))).toFixed(2)}" fill="${s.palette[stroke.color]}"/>`);
          }
          return [x,y];
        });
      });
      groups.push({id:item.id,paths,width});
      // Use the same vertex partition during the initial write: extra knots
      // must not rotate width normals on the first frame of the transition.
      if(u>0||s.pen?.brush){
        const geometry=measure(paths);
        if(geometry.filtered)throw Error('形变中间态退化为点，请调整点序或选用自动对齐');
        lines[item.index]=geometry;
        // Do not reuse the source SVG shortcut for a deformed line.
        strokes[item.index]={...stroke,d:undefined,width};
      }
    }
    return {...s,strokes,_ink:lines,groups,mix:u,grains:grains.length?`<g id="ink-dust" opacity="${(.75*dust*envelope).toFixed(3)}">${grains.join('')}</g>`:''};
  }
  return pose;
}
export const pose=createTween(measure);

// Reusable design lines, intentionally not a snapshot of the composited frame.
export function bake(s,frame){
  if(!s._morph)throw Error('当前场景没有形变轨道');
  const q=pose(s,frame),{width,height,seed,fps,frames,shots,palette}=s;
  const strokes=q.groups.map(({id,paths,width})=>{
    const b=s.strokes.find(k=>k.id===id);
    const d=paths.map(p=>'M'+p.map(v=>v.map(x=>+x.toFixed(5)).join(' ')).join('L')).join(' ');
    if(d.length>32000)throw Error('定格路径过长，请简化目标');
    return {id,d,width,color:b.color,start:b.start,end:b.end,ease:b.ease??'smooth',tip:false};
  });
  const data={title:s.title+' · F'+frame,art:'@ink',width,height,seed,fps,frames,shots,palette,loop:false,strokes};
  compileInk(data);return data;
}
