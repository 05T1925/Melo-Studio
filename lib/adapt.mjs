import {join} from 'node:path';
import {writeFileSync,lstatSync} from 'node:fs';
import {aspects} from './aspects.mjs';
import {load,picture} from './scene.mjs';
import {cut} from './cut.mjs';
import {sound} from './sound.mjs';
import {sha,json,resultDir} from './registry.mjs';

export function store(path,data){writeFileSync(path,JSON.stringify(data,null,2)+'\n',{flag:'wx'});return path;}
export async function setup(file,options={}){
  if(options.layout!==undefined&&options.short!==undefined)throw Error('已有计划请在计划内设置短边');
  const job=await load(file,{dataOnly:true});if(!job.s._edit)throw Error('请提供 @reel 剪辑配方');
  const {doc,timeline}=job.s._edit,hash=job.sourceHash;
  if(doc.subtitles)throw Error('请提供未烧录字幕的原始剪辑');
  if(options.layout!==undefined){const st=lstatSync(options.layout);if(!st.isFile()||st.size>262144)throw Error('需要 256 KiB 以内画幅计划');}
  const plan=options.layout!==undefined?json(options.layout):aspects.plan(doc,hash,Number(options.short??720));
  aspects.validate(doc,hash,plan);
  return {job,doc,timeline,hash,plan};
}
export function measure({s},zones,obstacles=null){
  const {timeline,bank}=s._edit,results=[];
  for(const c of timeline.rows){
    const job=bank[c.source],scene=job.s,tracks=new Map();let frame;
    // Measure both contributors of overlaps even when the matte hides one.
    scene._watch=(key,x,y,pad)=>{
      if(![x,y,pad].every(Number.isFinite))throw Error('非有限测量坐标');
      const zone=key.startsWith('type:')?'title':'subject';
      if(!tracks.has(key))tracks.set(key,{key,zone,box:[Infinity,Infinity,-Infinity,-Infinity],min:Infinity,frame,missed:new Set()});
      const t=tracks.get(key),box=t.box,[l,top,r,b]=zones[zone];
      if(obstacles){
        const groups=obstacles[frame]??=Object.create(null);
        const v=groups[c.id+':'+key]??=[Infinity,Infinity,-Infinity,-Infinity];
        v[0]=Math.min(v[0],x-pad);v[1]=Math.min(v[1],y-pad);
        v[2]=Math.max(v[2],x+pad);v[3]=Math.max(v[3],y+pad);
      }
      box[0]=Math.min(box[0],x-pad);box[1]=Math.min(box[1],y-pad);box[2]=Math.max(box[2],x+pad);box[3]=Math.max(box[3],y+pad);
      const margin=Math.min(x-l,r-x,y-top,b-y)-pad;
      if(margin<t.min){t.min=margin;t.frame=frame;}
      if(margin<0)t.missed.add(frame);
    };
    try{
      for(frame=c.start;frame<c.end;frame++){
        picture(scene,job.draw,c.in+frame-c.start);
        // Preserve the secondary motifs of the layered ink template, too.
        // Keep these caption exclusions separate from the legacy action scan.
        if(obstacles&&scene.art==='@ink'&&scene.arrange?.boat){
          const group=obstacles[frame]??=Object.create(null);
          for(const [id,l,t,r,b] of [['boat',494,533,610,601],['stamp',92,188,142,239],['sun',805,81,1089,365]]){
            const [sx,sy,tx,ty]=scene.arrange[id];
            group[c.id+':'+id]=[l*sx+tx,t*sy+ty,r*sx+tx,b*sy+ty];
          }
        }
      }
    }finally{delete scene._watch;}
    const round=x=>+x.toFixed(3);
    const layers=[...tracks.values()].map(t=>({key:t.key,zone:t.zone,extent:t.box.map(round),margin:round(t.min),worst:t.frame,local:c.in+t.frame-c.start,missed:[...t.missed]}));
    results.push({clip:c.id,from:c.start,to:c.end,layers,clear:layers.length>0&&layers.every(t=>!t.missed.length)});
  }
  return {zones,shots:results,clear:results.every(q=>q.clear),scope:'题字按可见字形框；风铃按铃体与纸签外框；水墨按主笔采样线加线宽与纸纹；粒子按点心。重叠段两镜分别检查，不计装饰、泛光和实际平台 UI。'};
}
export function signature(t){return JSON.stringify([t.fps,t.frames,t.fade,t.rows.map(c=>[c.id,c.in,c.out,c.start,c.end,c.type,c.overlap,c.audio,c.gain])]);}
export function soundtrack(edit){
  const {timeline:t,bank}=edit;
  if(!t.voiced)return null;
  return sha(sound.wav(cut.mix(t,bank).pcm));
}
export async function compile(ctx,obstacles=null){
  const {job,doc,timeline,hash,plan}=ctx;
  const entries=aspects.formats.map(k=>[k,aspects.compose(doc,hash,plan,k)]);
  const out=resultDir('aspects'),layout=store(join(out,'layout.json'),plan),versions=[];
  const clock=signature(timeline),audio=soundtrack(job.s._edit);
  for(const [key,entry] of entries){
    const file=store(join(out,key+'.json'),entry.doc),next=await load(file,{dataOnly:true});
    if(signature(next.s._edit.timeline)!==clock||soundtrack(next.s._edit)!==audio)throw Error('不同画幅的分镜、帧率或混音不一致');
    const scan=measure(next,entry.zones,obstacles?(obstacles[key]=[]):null),bounds=store(join(out,key+'-bounds.json'),scan);
    const alerts=scan.shots.flatMap(s=>s.layers.filter(l=>l.missed.length).map(l=>({clip:s.clip,layer:l.key,worst:l.worst,margin:l.margin,frames:l.missed.length})));
    versions.push({key,file,bounds,width:next.s.width,height:next.s.height,sourceHash:next.sourceHash,clear:scan.clear,alerts});
  }
  return {out,layout,base:hash,frames:timeline.frames,fps:timeline.fps,clock:sha(clock),audio,clear:versions.every(v=>v.clear),versions};
}
