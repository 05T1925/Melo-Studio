// Fixed, integer wave numbers make a seamless unit tile in x, y and time.
// Evaluate a stream function and its analytic derivatives, never integrate a prior frame.
export function createField(){
  const tau=2*Math.PI,wrap=x=>x-Math.floor(x);
  function hash(seed,index,channel){
    let x=(seed+Math.imul(index+11,0x9e3779b1)+Math.imul(channel+1,0x85ebca77))>>>0;
    x=Math.imul(x^(x>>>16),0x7feb352d);x=Math.imul(x^(x>>>15),0x846ca68b);
    return ((x^(x>>>16))>>>0)/4294967296;
  }
  function compile(seed){
    if(!Number.isSafeInteger(seed)||seed<0||seed>0xffffffff)throw Error('风场种子应为无符号 32 位整数');
    // Independent mode phases; attenuate short waves before taking derivatives.
    const modes=[[1,1,1],[2,-1,-1],[1,3,2],[3,2,1],[4,-3,2],[5,1,-2],[3,6,3],[7,-5,-3],[9,4,4],[6,11,4],[13,-7,5],[16,9,-5]];
    let weight=0,slope=0;
    const waves=modes.map(([i,j,k],id)=>{
      const freq=Math.hypot(i,j),a=(.75+.5*hash(seed,id,0))/freq**1.65;
      weight+=a;slope+=a*freq;
      return {i,j,k,a,phase:hash(seed,id,1)};
    });
    return {waves,weight,slope};
  }
  function at(field,frame,frames){
    if(!Number.isSafeInteger(frames)||frames<1||!Number.isFinite(frame)||frame<0||frame>frames)throw Error('风场采样时间越界');
    const t=wrap(frame/frames);
    const waves=field.waves.map(w=>({...w,offset:w.phase+t*w.k}));
    return (x,y)=>{
      if(!Number.isFinite(x)||!Number.isFinite(y))throw Error('无效风场坐标');
      x=wrap(x);y=wrap(y);
      let sum=0,dx=0,dy=0;
      for(const w of waves){
        const theta=tau*(w.i*x+w.j*y+w.offset),v=w.a*Math.cos(theta);
        sum+=w.a*Math.sin(theta);dx+=v*w.i;dy+=v*w.j;
      }
      return {noise:sum/field.weight,windX:dy/field.slope,windY:-dx/field.slope};
    };
  }
  return {compile,at,hash,wrap};
}
export const field=createField();

// Diagnostic lattice: normalized field-space, not output pixels or physical speeds.
export function probeField(s,frame,scan=false){
  const source=field.compile(s.seed),grid=(f)=>{
    const sample=field.at(source,f,s.frames);
    return Array.from({length:48},(_,i)=>{
      const x=(i%8+.5)/8,y=(Math.floor(i/8)+.5)/6;
      return {x,y,...sample(x,y)};
    });
  };
  const meta={format:'melo-field/1',seed:s.seed,frames:s.frames,grid:[8,6],space:'unit tile; x right, y up; dimensionless'};
  if(!scan){
    if(!Number.isInteger(frame)||frame<0||frame>=s.frames)throw Error('风场帧号越界');
    return {...meta,frame,samples:grid(frame)};
  }
  const first=grid(0);let prev=first,peakStep=0,peakFrame=0,peakSpeed=0,seamStep=0;
  const diff=(p,q)=>Math.hypot(p.windX-q.windX,p.windY-q.windY);
  for(let i=1;i<=s.frames;i++){
    const next=grid(i);
    for(let k=0;k<next.length;k++){
      const p=next[k],d=diff(p,prev[k]);
      peakSpeed=Math.max(peakSpeed,Math.hypot(p.windX,p.windY));
      if(d>peakStep){peakStep=d;peakFrame=i%s.frames;}
      if(i===s.frames)seamStep=Math.max(seamStep,d);
    }
    prev=next;
  }
  return {...meta,peakSpeed,peakStep,peakFrame,seamStep,closed:prev.every((p,i)=>diff(p,first[i])===0&&p.noise===first[i].noise),
    scope:'当前种子的归一化基础场，闭合只比较虚拟终点；不等于画面、雪或视频已验收。'};
}
