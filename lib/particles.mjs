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
