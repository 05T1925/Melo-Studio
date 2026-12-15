import KDBush from 'kdbush';
import {anchors} from './ink.mjs';

// Compile once. No spatial index, node dependency or random stream in the playback path.
export function compileCloud(scene,config){
  const {frames,seed,loop}=scene;
  const allowed=['stroke','count','keys','radius','turns','depth','size','links'];
  if(!config||typeof config!=='object'||Array.isArray(config)||Object.keys(config).some(k=>!allowed.includes(k)))throw Error('粒子参数无效或存在未知字段');
  const {stroke,count,keys,radius,turns,depth,size,links}=config;
  if(typeof stroke!=='string'||!Number.isInteger(count)||count<2||count>4096)throw Error('需指定笔画与 2–4096 个点');
  if(!Array.isArray(keys)||keys.length!==4||keys.some((x,i)=>!Number.isSafeInteger(x)||x<0||x>=frames||(i&&x<=keys[i-1])))throw Error('四个粒子关键帧须在片内严格递增');
  if(!Number.isInteger(seed)||seed<0||seed>4294967295||!Number.isSafeInteger(frames)||frames<4||typeof loop!=='boolean')throw Error('无效的种子或时间轴');
  const range=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
  if(!range(radius,.08,.44)||!range(turns,-2,2)||!range(depth,0,1)||!range(size,.25,4)||typeof links!=='boolean')throw Error('粒子半径、旋转、纵深、大小或连线无效');
  const {positions,subpaths}=anchors(scene,stroke,count);
  const unit=Math.min(scene.width,scene.height);
  if(positions.some(([x,y])=>Math.abs(x)*unit>scene.width/2+.001||Math.abs(y)*unit>scene.height/2+.001))throw Error('目标笔画超出画幅，先将路径移入画布');
  // Fibonacci sphere: equal-height bands, half-step from poles, one shared seeded phase.
  const random=(id,ch)=>{
    let v=(seed^Math.imul(id+1,0x7feb352d)^Math.imul(ch+1,0x6c8e9cf5))>>>0;
    v=Math.imul(v^(v>>>16),0x85ebca6b);v=Math.imul(v^(v>>>13),0xc2b2ae35);
    return ((v^(v>>>16))>>>0)/4294967296;
  };
  const shift=2*Math.PI*random(count,5),step=Math.PI*(3-Math.sqrt(5));
  const index=new KDBush(count),points=[];
  for(const [part,run] of subpaths.entries()){
    for(let j=0;j<run.count;j++){
      const i=run.offset+j,y=1-2*(i+.5)/count,r=Math.sqrt(1-y*y),a=shift+i*step;
      const x=r*Math.cos(a),z=r*Math.sin(a);
      points.push({id:i,part,x,y,z,target:positions[i],lag:random(i,0)*.16,weight:random(i,1),phase:random(i,2)*Math.PI*2});
      index.add(x,y);
    }
  }
  index.finish();
  // XY is only a broad phase. The back of the sphere must not connect to the front.
  const span=Math.min(1.7,5.15/Math.sqrt(count)),edges=[],degree=new Uint8Array(count);
  let candidates=0;
  for(const p of points){
    const near=[];
    for(const i of index.within(p.x,p.y,span)){
      if(i<=p.id||points[i].part!==p.part)continue;
      const q=points[i];candidates++;
      const d=(q.x-p.x)**2+(q.y-p.y)**2+(q.z-p.z)**2;
      if(d<=span**2)near.push([d,i]);
    }
    near.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
    for(const [,i] of near){
      if(degree[p.id]>=3)break;
      if(degree[i]>=3)continue;
      degree[p.id]++;degree[i]++;edges.push([p.id,i]);
    }
  }
  return {points,edges,subpaths,span,candidates};
}

export function defaults(stroke,count,frames){
  if(frames<4)throw Error('至少需要四帧');
  const last=frames-1;
  return {stroke,count,keys:[0,Math.floor(last*.45),Math.max(Math.floor(last*.45)+1,Math.ceil(last*.66)),last],radius:.355,turns:.65,depth:.75,size:1,links:true};
}

// Pure function: also embedded verbatim in the standalone player.
export function sampleCloud(compiled,config,frame,frames){
  if(!Number.isSafeInteger(frame)||frame<0||frame>=frames)throw Error('粒子帧号越界');
  const {keys,radius,turns,depth}=config,[a,b,c,d]=keys;
  const time=frame/frames,angle=Math.PI*2*time;
  const progress=frame<b?(frame-a)/(b-a):frame>c?(d-frame)/(d-c):1;
  const ease=t=>t<=0?0:t>=1?1:t*t*t*(10+t*(6*t-15));
  const mix=ease(progress),coords=[];
  for(const p of compiled.points){
    const f=ease((progress-p.lag)/(1-p.lag));
    if(f===1){coords.push([...p.target]);continue;}
    const wave=Math.sin(Math.PI*f),spin=angle+2*Math.PI*turns*f;
    const cs=Math.cos(spin),sn=Math.sin(spin);
    const x=p.x*cs+p.z*sn,z=p.z*cs-p.x*sn;
    const tilt=.32+.16*Math.sin(angle),Y=p.y*Math.cos(tilt)-z*Math.sin(tilt),Z=p.y*Math.sin(tilt)+z*Math.cos(tilt);
    const drift=wave*.055*Math.sin(5*p.x+4*p.y+angle+p.phase);
    const distance=radius*(1-f)*(1+.35*wave);
    coords.push([p.target[0]*f+distance*x+drift*Y,p.target[1]*f+distance*Y-drift*x,depth*(distance*Z+wave*.07*Math.sin(p.phase+angle))]);
  }
  return {frame,mix,coords};
}

// Project immutable 3D coordinates into editable SVG, without a second render loop.
export function starScene({width:w,height:h,progress,particles:p,cloud,field,palette,transparent,view,lens}){
  const [night,sea,blue,ice,amber=ice,white=ice]=palette;
  const u=Math.min(w,h),scale=u/720,cx=w/2,cy=h/2,t=progress*2*Math.PI;
  const n=v=>+v.toFixed(2),alpha=v=>+v.toFixed(3);
  const dot=(x,y,r)=>`<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}"/>`;
  const flare=(x,y,r)=>`M${n(x-r)} ${n(y)}q${n(r)} 0 ${n(r)} ${n(-r*1.55)}q0 ${n(r*1.55)} ${n(r)} ${n(r*1.55)}q${n(-r)} 0 ${n(-r)} ${n(r*1.55)}q0 ${n(-r*1.55)} ${n(-r)} ${n(-r*1.55)}Z`;
  const {mix,coords}=field;
  const pos=view?coords.map(view.project):coords.map(([x,y,z])=>{const k=u/(1-z*.72);return [cx+k*x,cy-k*y,z];});
  let svg=`<defs><radialGradient id="sky"><stop stop-color="${sea}"/><stop offset="1" stop-color="${night}"/></radialGradient><radialGradient id="soft"><stop stop-color="${blue}" stop-opacity=".34"/><stop offset="1" stop-color="${blue}" stop-opacity="0"/></radialGradient></defs>`;
  if(!transparent){
    svg+=`<g id="observatory"><rect width="${w}" height="${h}" fill="${night}"/><ellipse cx="${cx}" cy="${cy}" rx="${w*.61}" ry="${h*.68}" fill="url(#sky)"/>`;
    let grains='',stars='';
    for(let i=0;i<Math.min(300,cloud.points.length);i++){
      const q=cloud.points[i],x=w*q.phase/(2*Math.PI),y=h*(q.weight*.94+.03)+scale*4*Math.sin(t+q.phase);
      grains+=dot(x,y,scale*(.38+q.lag*4));if(i%23===0)stars+=flare(x,y,scale*(2.7+1.1*Math.sin(t+i)));
    }
    svg+=`<g fill="${ice}" opacity=".46">${grains}</g><path d="${stars}" fill="${amber}" opacity=".78"/>`;
    let ticks='';
    for(let i=0;i<120;i++){
      const a=2*Math.PI*i/120,dx=Math.cos(a),dy=Math.sin(a),r=u*.43,d=u*(i%10===0?.012:.004);
      ticks+=`M${n(cx+r*dx)} ${n(cy+r*dy)}l${n(dx*d)} ${n(dy*d)}`;
    }
    svg+=`<g stroke="${blue}" fill="none" opacity=".22" stroke-width="${n(.8*scale)}"><circle cx="${cx}" cy="${cy}" r="${n(u*.423)}"/><path d="${ticks}"/><ellipse cx="${cx}" cy="${cy}" rx="${n(u*.63)}" ry="${n(u*.27)}" transform="rotate(-17 ${cx} ${cy})"/></g></g>`;
  }
  const light=view&&lens?.light;
  const R=light?light.spread*u:0;
  let sparks='',blur='';
  if(light&&(light.glow||light.aperture)){
    svg+=`<defs><radialGradient id="warm-core"><stop stop-color="${white}" stop-opacity=".82"/><stop offset=".27" stop-color="${amber}" stop-opacity=".45"/><stop offset="1" stop-color="${amber}" stop-opacity="0"/></radialGradient><radialGradient id="bokeh"><stop stop-color="${ice}" stop-opacity=".36"/><stop offset=".62" stop-color="${blue}" stop-opacity=".26"/><stop offset="1" stop-color="${blue}" stop-opacity="0"/></radialGradient></defs>`;
  }
  const bins=Array.from({length:15},()=>[]);let stars='',halos='';
  for(const q of cloud.points){
    const [x,y,z]=pos[q.id],wgt=q.weight,lit=.5+.5*Math.sin(q.phase+t*2);
    const level=Math.max(0,Math.min(4,Math.floor(2.5+z*5+(lit-.5)*1.2+mix*.85)));
    const r=scale*p.size*(.6+1.26*wgt**2)*(.93+z*.65+.15*lit),warm=wgt>.91;
    // A continuous depth cue for point sprites, not an image-wide blur filter.
    const defocus=light?.aperture?light.aperture*Math.min(1,Math.abs(z-view.state.focus[2])*3):0;
    const core=r*(1-.71*defocus);
    if(defocus>0&&wgt>.48){
      const circle=n(r+defocus*scale*6.4);
      blur+=`<circle cx="${n(x)}" cy="${n(y)}" r="${circle}" opacity="${alpha(defocus*.85)}"/>`;
    }
    if(light?.glow){
      const dx=x-view.focusXY[0],dy=y-view.focusXY[1],distance=Math.hypot(dx,dy);
      const falloff=Math.max(0,1-(distance/R)**2)**2;
      const gain=light.glow*falloff*(1-.74*defocus);
      if(gain>.002){
        const extent=Math.min(R-distance,r*(4+7*gain));
        sparks+=`<circle cx="${n(x)}" cy="${n(y)}" r="${n(extent)}" opacity="${alpha(gain*(.32+.55*wgt))}"/>`;
      }
    }
    bins[(warm?10:q.id%3?5:0)+level].push(dot(x,y,core));
    if(q.id%9===0)halos+=dot(x,y,core*7.2);
    if(wgt>.973)stars+=flare(x,y,core*(1.9+lit));
  }
  if(blur)svg+=`<g id="depth-cue" fill="url(#bokeh)">${blur}</g>`;
  svg+=`<g id="aura" fill="url(#soft)">${halos}</g>`;
  if(sparks)svg+=`<g id="local-light" fill="url(#warm-core)">${sparks}</g>`;
  if(p.links&&mix<1){
    const bins=Array.from({length:7},()=>[]),limit=cloud.span*u*p.radius*1.65;
    for(const [a,b] of cloud.edges){
      const [x,y,z]=pos[a],[X,Y,Z]=pos[b];
      const k=Math.max(0,1-Math.hypot(x-X,y-Y)/limit)*(.72+.25*(z+Z));
      const bucket=Math.min(6,Math.floor(7*k));
      if(bucket>0)bins[bucket].push(`M${n(x)} ${n(y)}L${n(X)} ${n(Y)}`);
    }
    svg+=`<g id="star-web" stroke="${blue}" opacity="${alpha(1-mix)}" stroke-width="${n(.88*scale)}" fill="none">`;
    bins.forEach((lines,i)=>{if(lines.length)svg+=`<path d="${lines.join('')}" opacity="${alpha(i*.085)}"/>`;});svg+='</g>';
  }
  if(mix>.82){
    let d='';
    for(const part of cloud.subpaths){
      for(let i=0;i<part.count;i++){
        const target=cloud.points[part.offset+i].target;
        const [x,y]=view?view.project(target):[cx+u*target[0],cy-u*target[1]];
        d+=(i?'L':'M')+n(x)+' '+n(y);
      }
      if(part.closed)d+='Z';
    }
    svg+=`<g id="silhouette" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity="${alpha(((mix-.82)/.18)**2)}"><path d="${d}" stroke="${blue}" stroke-width="${n(7*scale)}" opacity=".1"/><path d="${d}" stroke="${ice}" stroke-width="${n(.95*scale)}" opacity=".67"/></g>`;
  }
  svg+='<g id="constellation">';
  bins.forEach((marks,i)=>{if(marks.length)svg+=`<g fill="${[blue,ice,amber][Math.floor(i/5)]}" opacity="${alpha(.34+.155*(i%5))}">${marks.join('')}</g>`;});
  if(stars)svg+=`<path d="${stars}" fill="${white}"/>`;
  return svg+'</g>';
}
