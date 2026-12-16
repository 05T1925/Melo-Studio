// One factory for the standalone player, hand-drawn points and fixed-frame export.
export function createBrush(){
  const defaults={mode:'auto',taper:.16,amount:.8,smooth:.45};
  const unit=n=>Number.isFinite(n)&&n>=0&&n<=1;
  const fmt=n=>+n.toFixed(3);
  const clamp=t=>Math.min(1,Math.max(0,t));
  const ease=t=>t*t*(3-2*t);
  function validate(b){
    if(b===undefined)return;
    if(!b||typeof b!=='object'||Array.isArray(b)||Object.keys(b).length!==4||
       !['auto','pressure','speed','uniform'].includes(b.mode)||!unit(b.amount)||!unit(b.smooth)||!unit(b.taper)||b.taper>.5)throw Error('笔锋需 mode、amount、smooth 和 0–0.5 的 taper');
  }
  function channels(stroke){
    const {points,pressure,time}=stroke;
    if(pressure===undefined&&time===undefined)return {};
    const same=a=>Array.isArray(points)&&Array.isArray(a)&&a.length===points.length;
    if(pressure!==undefined&&(!same(pressure)||!pressure.every(unit)))throw Error('压感须与手绘点一一对应，范围 0–1');
    if(time!==undefined&&(!same(time)||time[0]!==0||!time.every((x,i)=>Number.isFinite(x)&&x<=86400000&&(!i||x>=time[i-1]))))throw Error('相对毫秒需从零递增且与手绘点一一对应');
    return {...(pressure?{pressure}:{}),...(time?{time}:{})};
  }
  // Reconstruct the recorded signal on the *original* arclength domain. A reversed
  // stroke takes its original widths with it. Equal-time events never divide by zero.
  function profile(stroke,brush){
    const {points,pressure,time}=stroke;
    const mode=pressure&&['auto','pressure'].includes(brush.mode)?'pressure':
      time&&['auto','speed'].includes(brush.mode)?'speed':'uniform';
    if(mode==='uniform')return {mode,at:()=>1};
    const knots=[];let length=0;
    for(let i=0;i<points.length;i++){
      const p=points[i],q=points[i-1];
      const d=i?Math.hypot(p[0]-q[0],p[1]-q[1]):0;
      if(i&&d<1e-8)continue;
      length+=d;
      const speed=i?d/Math.max(1,time?time[i]-time[i-1]:1):0;
      const signal=mode==='pressure'?pressure[i]:1/(1+.82*speed);
      knots.push([length,signal]);
    }
    if(mode==='speed'&&knots.length>1)knots[0][1]=knots[1][1];
    const values=knots.map((q,i)=>{
      const prev=knots[i-1],next=knots[i+1];
      return !prev||!next?q[1]:q[1]+brush.smooth*(prev[1]-2*q[1]+next[1])*.25;
    });
    function at(t){
      const u=(stroke.reverse?1-t:t)*length;let lo=0,hi=knots.length-1;
      while(hi-lo>1){const j=(lo+hi)>>1;if(knots[j][0]<u)lo=j;else hi=j;}
      const k=lo===hi?0:clamp((u-knots[lo][0])/(knots[hi][0]-knots[lo][0]));
      const f=k+(ease(k)-k)*brush.smooth;
      const value=values[lo]+(values[hi]-values[lo])*f;
      return 1+brush.amount*(.2+1.6*value-1);
    }
    return {mode,at};
  }
  // Build opposing rails on the full path before clipping the leading edge.
  // Each pen lift starts a separate shape. Closed paths never acquire a taper seam.
  function outline(part,cut,width,at,style,amplitude,phase){
    const {start,end,points}=part;
    const closed=Math.hypot(points[0][0]-points.at(-1)[0],points[0][1]-points.at(-1)[1])<1e-6;
    const xy=i=>{
      const [x,y,u]=points[i],v=u+phase,amp=amplitude*Math.min(1,(u-start)/10,(end-u)/10);
      return [x+amp*(.6*Math.sin(v*.32)+.4*Math.cos(v*.73)),y+amp*(.55*Math.cos(v*.27)+.45*Math.sin(v*.63))];
    };
    const last=points.length-1;
    const point=i=>xy(closed?(i+last)%last:Math.max(0,Math.min(i,last)));
    function rail(i){
      const [x,y]=point(i),a=point(i-1),b=point(i+1);
      let dx=b[0]-a[0],dy=b[1]-a[1];
      if(Math.hypot(dx,dy)<1e-7){dx=x-a[0];dy=y-a[1];}
      const len=Math.max(1e-8,Math.hypot(dx,dy));
      return [x,y,-dy/len,dx/len];
    }
    const left=[],right=[];let tip,tipWidth,lo=Infinity,hi=0;
    const append=(p,u)=>{
      const t=clamp((u-start)/(end-start));
      const edge=closed||!style.taper?1:.055+.945*ease(clamp(Math.min(t,1-t)/style.taper));
      const r=width*edge*at(u)*.5;
      const [x,y,nx,ny]=p;
      left.push(`${fmt(x+r*nx)} ${fmt(y+r*ny)}`);right.push(`${fmt(x-r*nx)} ${fmt(y-r*ny)}`);
      tip=[fmt(x),fmt(y)];tipWidth=fmt(r*2);lo=Math.min(lo,tipWidth);hi=Math.max(hi,tipWidth);
    };
    let prev=rail(0);append(prev,start);
    for(let i=1;i<=last;i++){
      const p=rail(i),u=points[i][2],v=points[i-1][2];
      const stop=Math.min(cut,u),mid=(start+end)/2;
      // Short marks can otherwise consist of two tapered endpoints only.
      if(last<=2&&mid>v&&mid<stop)append(prev.map((x,k)=>x+(p[k]-x)*(mid-v)/(u-v)),mid);
      append(stop===u?p:prev.map((x,k)=>x+(p[k]-x)*(stop-v)/(u-v)),stop);
      if(u>=cut)break;
      prev=p;
    }
    return {d:'M'+left.join('L')+'L'+right.reverse().join('L')+'Z',tip,tipWidth,lo,hi};
  }
  function render(stroke,m,cut,width,style,amplitude,phase){
    const signal=profile(stroke,style);let d='',tip=null,tipWidth=0,lo=Infinity,hi=0;
    for(const part of m.parts){
      if(cut<=part.start)break;
      const q=outline(part,cut,width,u=>signal.at(u/m.length),style,amplitude,phase);
      d+=q.d;tip=q.tip;tipWidth=q.tipWidth;lo=Math.min(lo,q.lo);hi=Math.max(hi,q.hi);
    }
    return {d,tip,tipWidth,range:[d?lo:0,hi],source:signal.mode};
  }
  return {defaults,validate,channels,profile,render};
}
export const brush=createBrush();
