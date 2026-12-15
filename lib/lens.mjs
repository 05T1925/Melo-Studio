// Built once per edit. This entire factory also runs in the offline player.
// Screen displacement is measured along each rail; zoom, roll and focus use time.
export function createLens(){
  const between=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
  const vec=(x,n,limit)=>Array.isArray(x)&&x.length===n&&x.every(v=>between(v,-limit,limit));
  const record=(v,fields)=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).every(k=>fields.includes(k));
  const lerp=(a,b,t)=>a+(b-a)*t;
  function track(a,b,t){
    const dx=b.pan[0]-a.pan[0],dy=b.pan[1]-a.pan[1];
    const bend=4*t*(1-t)*(a.bend??0);
    return [a.pan[0]+dx*t-dy*bend,a.pan[1]+dy*t+dx*bend];
  }
  function table(a,b){
    const dist=[0];let last=a.pan;
    for(let i=1;i<=128;i++){
      const p=track(a,b,i/128);
      dist.push(dist.at(-1)+Math.hypot(p[0]-last[0],p[1]-last[1]));last=p;
    }
    return dist;
  }
  function parameter(dist,u){
    if(u<=0||u>=1||dist.at(-1)===0)return u;
    const target=dist.at(-1)*u;let lo=0,hi=dist.length-1;
    while(hi-lo>1){const mid=(hi+lo)>>1;if(dist[mid]<target)lo=mid;else hi=mid;}
    return (lo+(target-dist[lo])/(dist[hi]-dist[lo]))/(dist.length-1);
  }
  function compile(scene){
    const l=scene.lens;
    if(scene.art!=='@particles'||!record(l,['keys','ease'])||!['smooth','linear'].includes(l.ease??'smooth'))throw Error('镜头仅支持粒子母版，检查镜头字段与缓动');
    if(!Array.isArray(l.keys)||l.keys.length<2||l.keys.length>32)throw Error('需要 2–32 个镜头关键帧');
    const keys=l.keys.map((k,i)=>{
      if(!record(k,['frame','pan','zoom','roll','focus','bend'])||!Number.isSafeInteger(k.frame)||k.frame<0||(i>0&&k.frame<=l.keys[i-1].frame))throw Error('镜头帧号必须严格递增');
      if(!vec(k.pan,2,2)||!vec(k.focus,3,2)||!between(k.focus[2],-.8,.8)||!between(k.zoom,.2,4)||!between(k.roll,-180,180)||!between(k.bend===undefined?0:k.bend,-1,1))throw Error('镜头位置、倍率、旋角、焦点或弯曲度无效');
      return {...k,pan:k.pan.slice(),focus:k.focus.slice()};
    });
    const first=keys[0],last=keys.at(-1);
    if(first.frame!==0||last.frame!==scene.frames-(scene.loop?0:1))throw Error('镜头要覆盖全片；循环终点用 frames，非循环用 frames−1');
    if(scene.loop&&[...first.pan,first.zoom,first.roll,...first.focus].some((v,i)=>v!==[...last.pan,last.zoom,last.roll,...last.focus][i]))throw Error('循环镜头首尾姿态和焦点必须相同');
    const lengths=keys.slice(1).map((k,i)=>table(keys[i],k));
    return {keys,lengths,ease:l.ease??'smooth'};
  }
  function evaluate(rig,frame){
    if(!Number.isFinite(frame)||frame<0||frame>rig.keys.at(-1).frame)throw Error('镜头采样越界');
    let i=0;while(i<rig.keys.length-2&&rig.keys[i+1].frame<=frame)i++;
    const a=rig.keys[i],b=rig.keys[i+1],t=(frame-a.frame)/(b.frame-a.frame);
    const u=rig.ease==='linear'?t:Math.max(0,Math.min(1,t*t*t*(10+t*(6*t-15))));
    const fixed=u===0?a:u===1?b:null;
    const pan=fixed?fixed.pan.slice():track(a,b,parameter(rig.lengths[i],u));
    const zoom=fixed?fixed.zoom:a.zoom*Math.exp(Math.log(b.zoom/a.zoom)*u);
    const roll=fixed?fixed.roll:lerp(a.roll,b.roll,u);
    const focus=fixed?fixed.focus.slice():a.focus.map((x,j)=>lerp(x,b.focus[j],u));
    return {frame,segment:i,progress:u,arc:rig.lengths[i].at(-1),pan,zoom,roll,focus};
  }
  function view(scene,rig,frame){
    const state=evaluate(rig,frame),{pan,roll,zoom,focus}=state;
    const {width,height}=scene,unit=Math.min(width,height),r=roll*Math.PI/180,c=Math.cos(r),s=Math.sin(r);
    function project(point){
      const [X,Y,Z]=point,x=X-pan[0],y=Y-pan[1],scale=unit*zoom/(1-.72*Z);
      return [width/2+(x*c-y*s)*scale,height/2-(x*s+y*c)*scale,Z];
    }
    return {state,project,focusXY:project(focus).slice(0,2)};
  }
  return {compile,evaluate,view};
}
export const optics=createLens();

export function framing(s,frame,coords){
  if(!s._rig)throw Error('此母版尚未配置镜头');
  const v=optics.view(s,s._rig,frame);let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity,outside=0;
  for(const p of coords){
    const [x,y]=v.project(p);
    if(x<0||y<0||x>=s.width||y>=s.height)outside++;
    x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);
  }
  const [x,y]=v.focusXY;
  return {...v.state,focusXY:v.focusXY,focusInFrame:x>=0&&x<s.width&&y>=0&&y<s.height,
    boundsXYXY:[x0,y0,x1,y1],margin:Math.min(x0,y0,s.width-x1,s.height-y1),points:coords.length,outside};
}
