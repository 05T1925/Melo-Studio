import {field} from './field.mjs';

// Passed verbatim to the standalone player. All positions are evaluated at the
// requested frame; snow keeps a stable ID even when its density changes.
export function createWeather(noise){
  const presets={
    polar:{wind:.39,aurora:.91,mist:.33,snow:.38,water:.67},
    still:{wind:0,aurora:.22,mist:.72,snow:0,water:0},
    flurry:{wind:-.88,aurora:.48,mist:.55,snow:.94,water:.94}
  };
  const tau=2*Math.PI,{hash,wrap}=noise;
  function validate(s){
    const e=s.environment;
    if(e===undefined)return;
    if(s.art!=='@particles'||s.transparent)throw Error('自然环境需要实底粒子母版');
    if(!e||typeof e!=='object'||Array.isArray(e)||Object.keys(e).length!==5||
      Object.keys(presets.polar).some(k=>!Object.hasOwn(e,k)||!Number.isFinite(e[k])||e[k]<(k==='wind'?-1:0)||e[k]>1))throw Error('自然环境需完整数值：wind 为 −1 至 1，其余为 0 至 1');
  }
  function phase(s,f){
    const t=wrap(f/s.frames),sample=noise.at(noise.compile(s.seed),f,s.frames);
    return {t,a:t*tau,sample};
  }
  function flakes(s,clock){
    const {seed,environment:e}=s,{sample,t,a}=clock,points=[];
    for(let id=0;id<Math.round(e.snow*380);id++){
      const rand=c=>hash(seed,id,200+c),base=rand(0),layer=rand(1),rate=layer>.82?2:1;
      // Horizontal motion is periodic even for fractional or negative wind.
      // Reposition only in the invisible margins; never wrap a visible flake.
      const fall=wrap(rand(2)+t*rate),y=fall*1.2-.1;
      const v=sample(base,1-fall),lateral=(.13+.23*layer)*(fall-.5)+.051*v.windX+.018*Math.sin(a+tau*rand(3));
      const x=wrap(base+e.wind*lateral)*1.4-.2;
      points.push({id,x,y,layer,opacity:(.24+.55*layer)*(.89+.11*Math.sin(a+tau*rand(4))),size:.48+1.74*layer**3});
    }
    return points;
  }
  function render(s){
    const {width:w,height:h,seed,environment:e,palette,view,frame,field}=s;
    const clock=phase(s,frame),{a,sample}=clock,rand=(i,c)=>hash(seed,i,c+50);
    const u=Math.min(w,h),scale=u/720,cx=w/2,cy=h/2;
    const [night,sea,green,frost,amber='#FFC37F',white='#FFF5D6',violet='#8889FC']=palette;
    const n=x=>+x.toFixed(2),alpha=x=>+Math.max(0,Math.min(1,x)).toFixed(3);
    const point=(x,y)=>n(x)+' '+n(y);
    const path=(d,fill,o=1)=>`<path d="${d}" fill="${fill}" opacity="${alpha(o)}"/>`;
    const line=(d,col,width,o)=>`<path d="${d}" stroke="${col}" fill="none" stroke-width="${n(width*scale)}" stroke-linecap="round" opacity="${alpha(o)}"/>`;
    const circle=(x,y,r,color,o=1)=>`<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${color}" opacity="${alpha(o)}"/>`;
    const ellipse=(x,y,rx,ry,color,o)=>`<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="${color}" opacity="${alpha(o)}"/>`;
    const stop=(t,c,o)=>`<stop offset="${t}" stop-color="${c}" stop-opacity="${o}"/>`;
    const vertical=(id,stops)=>`<linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1">${stops.map(x=>stop(...x)).join('')}</linearGradient>`;
    const glow=(id,c)=>`<radialGradient id="${id}">${stop(0,c,1)}${stop(.34,c,.41)}${stop(1,c,0)}</radialGradient>`;
    const [panX,panY]=view?.state.pan??[0,0],zoom=view?.state.zoom??1;
    const horizon=cy+u*(.102+panY*.09),lake=h-horizon;
    const moonX=cx+u*(.316-panX*.16),moonY=cy-u*(.303-panY*.14),moonR=u*.038*(.9+.1*zoom);
    let back='<g id="fjord"><defs>';
    back+=vertical('sky-fjord',[[0,night,1],[.54,sea,.55],[.87,green,.51],[1,frost,.78]]);
    back+=vertical('lake-fjord',[[0,green,.35],[.18,sea,.84],[1,night,1]]);
    back+=vertical('veil-fjord',[[0,green,0],[.54,green,.17],[.9,green,.77],[1,frost,.23]]);
    back+=vertical('veil-iris',[[0,violet,0],[.54,violet,.28],[1,frost,.65]]);
    back+=glow('ice-haze',frost)+glow('fire-haze',amber)+glow('air-haze',green)+'</defs>';
    back+=`<rect width="${w}" height="${h}" fill="${night}"/><rect width="${w}" height="${n(horizon+1)}" fill="url(#sky-fjord)"/>`;
    // The moon stays round across aspect changes. Keep sky and water on the same axis.
    back+='<g id="night-sky">';
    for(let i=0;i<116;i++){
      const x=rand(i,0)*w,y=rand(i,1)*horizon*.91,r=(.32+rand(i,2)**4*1.25)*scale;
      back+=circle(x,y,r,frost,.47+.27*Math.sin(a+tau*rand(i,3)));
      if(i%17===0)back+=line(`M${point(x-r*3,y)}h${n(r*6)}M${point(x,y-r*4)}v${n(r*8)}`,white,.9,.54);
    }
    back+=circle(moonX,moonY,moonR*4.8,'url(#ice-haze)',.64)+circle(moonX,moonY,moonR,white,.96);
    back+=`<circle cx="${n(moonX)}" cy="${n(moonY)}" r="${n(moonR*1.28)}" fill="none" stroke="${frost}" stroke-width="${n(.65*scale)}" opacity=".34"/></g>`;
    // Curtain: overlapping translucent tapered strokes and a narrow luminous hem.
    if(e.aurora>0){
      back+=`<g id="sky-curtain" opacity="${e.aurora}">`;
      for(let k=0;k<2;k++){
        const count=110,dx=w/count;let rim='';
        for(let i=-4;i<=count+4;i++){
          const x=i/count,p=x+panX*.075,b=sample(p*.76,.32+k*.31),fold=Math.sin(8*p+1.8*k+e.wind*.7*Math.sin(a));
          const y=horizon*(.425+.095*k+.121*fold+.044*Math.sin(19*p-2*a+k)+.153*b.noise);
          const base=x*w,top=base+u*(.075*e.wind+.031*b.windX+.021*Math.sin(8*p+a));
          const high=horizon*(.28+.13*rand(i,12+k)+.14*(.5+.5*Math.sin(9*p-a+k)));
          const d=`M${point(base-dx*.85,y)}L${point(top-dx*1.3,y-high)}l${n(dx*2.7)} 0L${point(base+dx*.85,y)}Z`;
          back+=path(d,k?'url(#veil-iris)':'url(#veil-fjord)',(.33+.36*rand(i,15+k))*(.74+.24*fold)*(k?.57:1));
          rim+=(i===-4?'M':'L')+point(base,y);
        }
        back+=line(rim,k?violet:green,11,.07)+line(rim,k?violet:green,3,.16)+line(rim,frost,.82,.31);
      }
      back+='</g>';
    }
    // Three ridges and independent snow facets. Static randomness avoids edge shimmer.
    for(let layer=0;layer<3;layer++){
      const ridge=[],count=36-layer*6,col=[frost,sea,night][layer];
      for(let i=-2;i<=count+2;i++){
        const v=i/count,x=v*w-panX*u*(.10+layer*.09),side=Math.min(1,Math.abs(v-.5)*2.6);
        const elevation=u*(.039+.23*side)*(.42+rand(i,20+layer)*.59)*(1-layer*.19);
        ridge.push([x,horizon-elevation+layer*u*.022]);
      }
      back+=path('M'+ridge.map(p=>point(...p)).join('L')+`V${n(horizon+1)}H${n(-w*.3)}Z`,col,[.34,.87,.93][layer]);
      for(let j=1;j<ridge.length-1;j++){
        const [x,y]=ridge[j],[lx,ly]=ridge[j-1],[rx,ry]=ridge[j+1];
        if(y>=ly||y>=ry)continue;
        back+=path(`M${point(x,y)}L${point(lx,ly)}L${point(x-(x-lx)*.32,y+(ly-y)*.53)}l${point(4*scale,-1*scale)}L${point(x+(rx-x)*.14,y+(ry-y)*.46)}Z`,white,.42-layer*.115);
      }
    }
    if(e.mist){
      back+=`<g id="low-mist" opacity="${e.mist}">`;
      for(let i=0;i<10;i++){
        const y=horizon-u*(.013+.097*rand(i,28)),x=w*rand(i,29)+u*e.wind*.13*Math.sin(a+tau*rand(i,30));
        back+=ellipse(x,y,u*(.29+rand(i,31)*.46),u*(.016+.019*rand(i,32)),'url(#ice-haze)',.51);
      }
      back+='</g>';
    }
    back+=`<g id="lake"><rect y="${n(horizon)}" width="${w}" height="${n(lake)}" fill="url(#lake-fjord)"/>`;
    back+=ellipse(moonX,horizon+lake*.16,u*.095,lake*.42,'url(#ice-haze)',.15);
    // Hold the base texture when water is zero. Every moving term is phase-locked.
    for(let i=0;i<216;i++){
      const v=.01+.96*rand(i,41)**1.6,y=horizon+lake*v;
      const p=rand(i,42),wave=sample(p,1-v),light=i%5===0;
      const dx=e.water*u*(.043*wave.windX+.008*Math.sin(a*2+v*38)),x=(light?moonX+(p-.5)*u*(.056+v*.23):w*p)+dx;
      const length=scale*(light?4:9)*(1+rand(i,43)*4)*(.48+v);
      const shimmer=.72+.28*e.water*Math.sin(3*a+tau*rand(i,44));
      back+=line(`M${point(x-length/2,y)}q${point(length*.5,e.water*wave.windY*scale*3)} ${point(length,0)}`,light?white:(i%2?green:frost),.46+v*1.16,(light?.58:.23)*shimmer*(1-v*.64));
    }
    // Broken glints mirror the visible silhouette, never a second animated particle set.
    if(field.mix>.8){
      const projected=field.coords.map(view?view.project:([x,y,z])=>[cx+u*x/(1-.72*z),cy-u*y/(1-.72*z)]);
      const keel=Math.max(horizon,...projected.map(p=>p[1]));
      const stride=Math.max(1,Math.ceil(projected.length/144));
      back+='<g id="mirror-traces">';
      for(let i=0;i<projected.length;i+=stride){
        const [px,py]=projected[i],p=(keel-py)/u,v=sample(px/w,p);
        const x=px+u*e.water*v.windX*(.022+p*.18),y=keel+u*(.007+p*.45+e.water*.009*v.windY);
        const length=scale*(3+rand(i,47)*13);
        back+=line(`M${point(x-length/2,y)}h${n(length)}`,i%3?amber:white,.7+rand(i,48),((field.mix-.8)/.2)**2*Math.exp(-4*p)*.45);
      }
      back+='</g>';
    }
    back+='</g>';
    const bank=cy+u*.162;
    function pine(x,y,z){
      let d=`M${point(x,y-z)}`;
      for(const side of [1,-1]){
        const p=[];for(let i=1;i<=5;i++){
          const dy=z*(.15+i*.163);p.push(point(x+side*z*(.04+i*.024),y-z+dy));
          if(i<5)p.push(point(x+side*z*(.01+i*.014),y-z+dy-z*.033));
        }
        d+='L'+(side===1?p:p.reverse()).join('L');
      }
      return path(d+'Z',night)+line(`M${point(x,y-.13*z)}V${n(y)}`,night,1.5,1);
    }
    const houseX=cx-.343*u-panX*u*.24;
    back+='<g id="shore">'+path(`M0 ${n(horizon-1)}Q${point(houseX,horizon-21*scale)} ${point(houseX+u*.16,bank)}L0 ${n(bank+u*.04)}Z`,night);
    for(let i=0;i<30;i++)back+=pine(rand(i,60)*Math.max(0,houseX-u*.04),bank-u*.027,u*(.02+.105*rand(i,61)));
    back+=`<g transform="translate(${point(houseX,bank-u*.01)}) scale(${n(scale)})">`;
    back+=path('M-29 0V-26L-8-46L26-26V0Z',sea)+path('M-36-24L-8-51L35-24H24L-8-41L-29-23Z',frost)+path('M-16-20H-3V-3H-16ZM6-19H16V-9H6Z',amber);
    back+=circle(-7,-12,42,'url(#fire-haze)',.38)+line('M-38 0H43',frost,1.65,.79)+'</g>';
    for(let i=0;i<12;i++)back+=line(`M${point(houseX+u*.013*Math.sin(i+a*2)*e.water,bank+u*(.006+i*.005))}h${n(scale*(4+15*rand(i,62)))}`,amber,1.2,.52-i*.035);
    back+='</g></g>';
    let front='<g id="near-shore">';
    for(const side of [0,1]){
      const x=side?w:0,dir=side?-1:1;
      front+=path(`M${point(x,h-u*.19)}Q${point(x+dir*u*.11,h-u*.12)} ${point(x+dir*w*.42,h)}H${x}Z`,night);
      for(let i=0;i<14;i++){
        const p=rand(i,70+side);front+=pine(x+dir*p*.185*u,h-u*(.18-p*.125),u*(.04+.30*(1-p)*rand(i,73+side)));
      }
    }
    front+='</g>';
    if(e.snow){
      front+='<g id="snowfall">';
      for(const q of flakes(s,clock)){
        const x=w*q.x,y=h*q.y,r=q.size*scale;
        if(x<-r*4||x>w+4*r||y<-4*r||y>h+4*r)continue;
        if(q.layer>.92)front+=circle(x,y,r*3.7,'url(#ice-haze)',q.opacity*.39);
        front+=circle(x,y,r,white,q.opacity);
      }
      front+='</g>';
    }
    return {back,front};
  }
  return {presets,validate,phase,flakes,render};
}
export const weather=createWeather(field);
