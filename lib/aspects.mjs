// Pure layout compiler: both the editor and the batch exporter use it. All
// translations are in target pixels; artwork stays in design coordinates.
export function createAspects(){
  const formats=['wide','square','tall'];
  const labels={wide:'横屏 16:9',square:'方屏 1:1',tall:'竖屏 9:16'};
  const check=(ok,msg)=>{if(!ok)throw Error(msg);};
  const between=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b;
  const shape=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
  const defaults=()=>({x:0,y:0,zoom:1,textX:0,textY:0,type:1});
  const round=x=>+x.toFixed(5);
  function plan(doc,hash,short=720){
    const margins={wide:[.04,.04,.04,.04],square:[.055,.06,.055,.07],tall:[.075,.09,.11,.15]};
    return {format:'melo-aspects/1',base:hash,short,views:Object.fromEntries(formats.map(k=>[k,{safe:margins[k],clips:Object.fromEntries(doc.clips.map(c=>[c.id,defaults()]))}]))};
  }
  function validate(doc,hash,p){
    check(doc.art==='@reel'&&doc.clips.every(c=>['@ink','@particles','@chimes'].includes(doc.sources[c.source]?.art)&&!doc.sources[c.source].arrange),'请从未经改版的内嵌水墨、粒子或风铃剪辑开始');
    check(shape(p,['format','base','short','views'])&&p.format==='melo-aspects/1'&&p.base===hash&&shape(p.views,formats),'画幅计划与母版不符');
    check(Number.isInteger(p.short)&&between(p.short,180,2160)&&p.short%18===0,'短边需为 180–2160 之间 18 的倍数');
    for(const k of formats){
      const v=p.views[k];check(shape(v,['safe','clips'])&&Array.isArray(v.safe)&&v.safe.length===4&&v.safe.every(x=>between(x,0,.35))&&shape(v.clips,doc.clips.map(c=>c.id)),'请核实四边内距或镜头清单');
      for(const [id,a] of Object.entries(v.clips)){
        check(shape(a,Object.keys(defaults()))&&[a.x,a.y,a.textX,a.textY].every(n=>between(n,-.4,.4))&&between(a.zoom,.5,1.6)&&between(a.type,.5,1.8),'取景或文字参数越界：'+id);
      }
    }
    return p;
  }
  function dimensions(p,k){
    check(formats.includes(k),'画幅仅支持 wide、square、tall');const u=p.short,v=u/9*16;
    return {width:k==='wide'?v:u,height:k==='tall'?v:u};
  }
  function zones(p,k){
    const {width:w,height:h}=dimensions(p,k),[l,t,r,b]=p.views[k].safe;
    const box=m=>[w*(l+m),h*(t+m),w*(1-r-m),h*(1-b-m)].map(round);
    return {subject:box(0),title:box(.03)};
  }
  function scene(src,k,w,h,a){
    const wide=k==='wide',tall=k==='tall',u=Math.min(w,h),z=u/720,W=src.width,H=src.height;
    const dx=a.x*w,dy=a.y*h,design=[W,H];
    const flight=src.art==='@ink'&&W===1280&&H===720&&src.washes?.length===15&&['dawn','quills','upper','across','return','drop','lake-threads'].every(id=>src.strokes.some(s=>s.id===id));
    const anchor=(sx,sy,x,y,scale,ys=scale)=>[scale,ys,x-sx*scale,y-sy*ys].map(round);
    const fit=Math.min(w/W,h/H),center=anchor(W/2,H/2,w/2+dx,h/2+dy,fit*a.zoom);
    const art={...src,width:w,height:h};
    const arrange={design,x:a.x,y:a.y,zoom:a.zoom};
    if(src.art==='@ink'){
      arrange.hero=center;
      if(flight){
        const level=tall?.69:.64;
        arrange.hero=wide?center:anchor(627,249,w*.48+dx,h*(tall?.445:.412)+dy,z*(tall?.94:.8)*a.zoom);
        arrange.sun=wide?[z,z,0,0]:anchor(947,223,w*.726,h*(tall?.306:.276),z*(tall?.84:.64));
        arrange.hills=wide?[z,z,0,0]:anchor(0,720,0,h,w/1280,h*(1-level)/204);
        arrange.boat=wide?[z,z,0,0]:anchor(554,571,w*.38,h*(level+.088),z*.88);
        arrange.stamp=wide?[z,z,0,0]:anchor(117,213,w*.143,h*(tall?.232:.249),z*.74);
        arrange.flock=wide?[z,z,0,0]:anchor(700,320,w*.49,h*(tall?.565:.525),z*.68);
      }
    }
    if(src.art==='@particles'){
      if(src.lens)art.lens={...src.lens,format:'native'};
      arrange.zoom=round(a.zoom*(wide?(src.environment?1:.98):tall?.88:.9));
      arrange.x+=tall?-.018:0;
    }
    if(src.layers)art.layers=src.layers.map((l,i)=>{
      const pair=flight&&!wide&&i<2;
      const x=pair?.16*w+(i?76:96)*z:l.at[0]/W*w;
      const y=pair?(tall?.149:.132)*h+(i?(tall?44:39):0)*z:l.at[1]/H*h;
      const factor=a.type*(pair?(tall?1:.86)*z:Math.min(u/Math.min(W,H),1.5*fit));
      return {...l,at:[round(x+a.textX*w),round(y+a.textY*h)],size:round(Math.min(500,Math.max(8,l.size*factor))),spacing:round(Math.min(60,l.spacing*factor))};
    });
    art.arrange=arrange;return art;
  }
  function compose(doc,hash,p,k){
    validate(doc,hash,p);const {width:w,height:h}=dimensions(p,k);
    const bank={},keys=new Map(),origin={};
    const clips=doc.clips.map(c=>{
      const a=p.views[k].clips[c.id],signature=JSON.stringify([c.source,...Object.keys(defaults()).map(n=>a[n])]);
      if(!keys.has(signature)){
        let id=c.source,i=0;
        if(Object.hasOwn(bank,id))do{id='aspect-'+(++i);}while(Object.hasOwn(bank,id)||Object.hasOwn(doc.sources,id));
        check(keys.size<12,'独立取景拆分超过 12 个素材');keys.set(signature,id);origin[id]=c.source;
        bank[id]=scene(doc.sources[c.source],k,w,h,a);
      }
      return {...c,source:keys.get(signature)};
    });
    return {doc:{...doc,width:w,height:h,sources:bank,clips},origin,zones:zones(p,k)};
  }
  return {formats,labels,plan,validate,compose,zones,dimensions,defaults};
}
export const aspects=createAspects();

export function validateArrangement(s){
  if(Object.hasOwn(s,'_watch'))throw Error('内部测量回调不可写入配方');
  if(s.arrange===undefined)return;
  const a=s.arrange,keys=['hero','sun','hills','boat','stamp','flock'];
  const ok=(x,lo,hi)=>Number.isFinite(x)&&x>=lo&&x<=hi;
  if(!['@ink','@particles','@chimes'].includes(s.art)||!a||!Array.isArray(a.design)||a.design.length!==2||!a.design.every(x=>Number.isInteger(x)&&ok(x,64,4096))||!ok(a.x,-.45,.45)||!ok(a.y,-.45,.45)||!ok(a.zoom,.4,1.6)||Object.keys(a).some(k=>!['design','x','y','zoom',...keys].includes(k)))throw Error('画幅编排数据无效');
  if(s.art==='@ink'&&!a.hero)throw Error('缺少主体变换');
  for(const k of keys)if(Object.hasOwn(a,k)){
    const v=a[k];if(!Array.isArray(v)||v.length!==4||v.some((x,i)=>i<2?!ok(x,.0001,150):!ok(x,-100000,100000)))throw Error('变换参数无效');
  }
  if(keys.slice(1).some(k=>k in a)&&!keys.every(k=>k in a))throw Error('水墨分层不完整');
}
