import {sound} from './sound.mjs';

// A clip's transition is its incoming overlap. Durations are integer, end-exclusive.
// Keep this factory free of Node APIs so the editor uses exactly the same EDL.
export function createCut(audio){
  const modes=['cut','dissolve','wipe','iris','dip'];
  const int=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
  const okName=x=>typeof x==='string'&&/^[a-z][a-z0-9-]{0,31}$/.test(x);
  const record=(q,keys)=>q&&typeof q==='object'&&!Array.isArray(q)&&Object.keys(q).every(k=>keys.includes(k));
  const smooth=u=>u*u*(3-2*u);
  function layout(doc,bank){
    if(!record(doc,['art','title','width','height','fps','poster','fade','sources','clips','subtitles'])||doc.art!=='@reel'||typeof doc.title!=='string'||!doc.title.trim()||doc.title.length>90)throw Error('需要有标题的 @reel 剪辑配方');
    const {width,height,fps,clips,fade=[0,0]}=doc;
    if(!int(width,64,4096)||!int(height,64,4096)||width*height>9000000||!int(fps,1,60))throw Error('无效剪辑画幅或帧率');
    if(!Array.isArray(clips)||!int(clips.length,1,24))throw Error('剪辑支持 1–24 个镜头');
    const rows=[],seen=new Set();let frames=0,voiced=false;
    for(const [i,c] of clips.entries()){
      if(!record(c,['id','label','source','in','out','transition','gain','audio'])||!okName(c.id)||seen.has(c.id)||typeof c.label!=='string'||!c.label.trim()||c.label.length>40)throw Error(`镜头 ${i+1} 的 ID、名称或字段无效`);
      seen.add(c.id);
      if(!okName(c.source)||!Object.hasOwn(bank,c.source))throw Error(`${c.id} 找不到素材`);
      const {s,width:w,height:h}=bank[c.source];
      if(w!==width||h!==height||s.fps!==fps||s.transparent)throw Error(`${c.id} 需要同尺寸、同帧率、非透明素材`);
      if(!int(c.in,0,s.frames-1)||!int(c.out,c.in+1,s.frames))throw Error(`${c.id} 的素材入出点越界或倒序`);
      const len=c.out-c.in,t=c.transition===undefined?{type:'cut',frames:0}:c.transition;
      if(!record(t,['type','frames'])||!modes.includes(t.type)||(t.type==='cut'?t.frames!==0:!int(t.frames,2,len-1))||(!i&&t.frames))throw Error(`${c.id} 首镜头或转场长度不合法`);
      if(i&&rows[i-1].length<=rows[i-1].overlap+t.frames)throw Error(`${c.id} 相邻转场挤占或三镜头重叠，每镜须保留独立帧`);
      const gain=c.gain===undefined?1:c.gain,mode=c.audio===undefined?'source':c.audio;
      if(!Number.isFinite(gain)||gain<0||gain>1||!['source','mute','auto','ink','winter'].includes(mode))throw Error(`${c.id} 音源或音量无效`);
      const hasAudio=mode!=='mute'&&(mode!=='source'||!!s.sound);
      if(hasAudio&&mode!=='source')audio.preset(s,mode);
      voiced||=hasAudio;
      const start=frames-t.frames;
      frames=start+len;
      rows.push({index:i,id:c.id,label:c.label,source:c.source,in:c.in,out:c.out,length:len,start,end:frames,type:t.type,overlap:t.frames,audio:mode,gain,hasAudio});
    }
    if(frames>fps*120)throw Error('剪辑最长 120 秒');
    if(!Array.isArray(fade)||fade.length!==2||fade.some(x=>x!==0&&!int(x,2,frames-1))||fade[0]+fade[1]>=frames)throw Error('首尾淡化须为零或至少两帧，且不能占满全片');
    if(doc.poster!==undefined&&!int(doc.poster,0,frames-1))throw Error('海报帧超出剪辑区间');
    return {width,height,fps,frames,seconds:frames/fps,rows,fade:fade.slice(),voiced,
      shots:rows.map((r,i)=>({from:r.start,to:rows[i+1]?.start??frames,label:r.label})),
      transitions:rows.slice(1).map(r=>({id:r.id,type:r.type,from:r.start,to:r.start+r.overlap}))};
  }
  function at(timeline,f){
    if(!int(f,0,timeline.frames-1))throw Error('总片帧号越界');
    const {rows,frames,fade}=timeline;
    const active=rows.filter(c=>f>=c.start&&f<c.end);
    const next=active[1],u=next?smooth((f-next.start)/(next.overlap-1)):0;
    const fadeAt=(x,n)=>n&&x<n?smooth(x/(n-1)):1;
    return {frame:f,transition:next?.type??'cut',mix:u,visibility:fadeAt(f,fade[0])*fadeAt(frames-1-f,fade[1]),
      sources:active.map(c=>({id:c.id,index:c.index,source:c.source,frame:c.in+f-c.start}))};
  }
  function mix(timeline,bank,from=0,count=timeline.frames-from){
    const {fps,frames,rows,fade}=timeline;
    if(!int(from,0,frames-1)||!int(count,1,frames-from))throw Error('剪辑混音区间越界');
    const edge=f=>audio.boundary(f,fps),first=edge(from),last=edge(from+count),size=last-first;
    const acc=new Float32Array(size*2),cues=[];
    // Up to two signals at a time. Only synthesize the section touched by the cut.
    // At rates such as 29 fps the local and global boundaries may differ by one sample.
    const half=Math.PI/2;
    for(const c of rows){
      const begin=Math.max(from,c.start),end=Math.min(from+count,c.end);
      if(!c.hasAudio||begin>=end)continue;
      const s=bank[c.source].s,src=c.audio==='source'?s:{...s,sound:audio.preset(s,c.audio)};
      const local=c.in+begin-c.start;
      const base=edge(c.start),limit=edge(c.end),incoming=edge(c.start+c.overlap)-base;
      const outgoing=limit-edge(c.end-(rows[c.index+1]?.overlap??0));
      const offset=edge(c.in)+edge(begin)-base;
      const a=local>c.in?local-1:local,b=Math.min(c.out,local+(end-begin)+1);
      const data=audio.render(src,a,b-a);
      for(const e of data.report.cues){
        const shift=base-edge(c.in)+data.report.first-first;
        const start=Math.max(e.start+shift,edge(begin)-first),stop=Math.min(e.end+shift,edge(end)-first);
        if(stop>start)cues.push({...e,clip:c.id,sourceFrame:e.frame,frame:c.start+e.frame-c.in,offset:e.offset+shift,start,end:stop});
      }
      if(!c.gain)continue;
      const rampIn=incoming||Math.min(192,Math.floor((limit-base)/2));
      const rampOut=outgoing||Math.min(192,Math.floor((limit-base)/2));
      const p=edge(begin),stop=edge(end);
      for(let n=p;n<stop;n++){
        const pos=offset-data.report.first+n-p;
        const i=Math.max(0,Math.min(data.report.samples-1,pos))*2;
        let gain=c.gain;
        if(n<base+rampIn)gain*=Math.sin(half*(n-base)/(rampIn-1));
        if(n>=limit-rampOut)gain*=Math.sin(half*(limit-1-n)/(rampOut-1));
        const k=(n-first)*2;
        acc[k]+=data.pcm[i]*gain;acc[k+1]+=data.pcm[i+1]*gain;
      }
    }
    const pcm=new Int16Array(acc.length),bins=[];
    let energy=0,peak=0,hotSamples=0;
    const total=edge(frames),head=edge(fade[0]),tail=total-edge(frames-fade[1]);
    for(let i=0;i<size;i++){
      const pos=first+i,back=total-1-pos;
      const volume=(pos<head?smooth(pos/(head-1)):1)*(back<tail?smooth(back/(tail-1)):1);
      for(let ch=0;ch<2;ch++){
        const k=i*2+ch,x=acc[k]*volume,mag=Math.abs(x);
        if(mag>30000)hotSamples++;
        const y=pcm[k]=Math.round(mag>30000?Math.sign(x)*(30000+2600*Math.tanh((mag-30000)/2600)):x);
        energy+=y*y;peak=Math.max(peak,Math.abs(y));
      }
    }
    for(let f=from;f<from+count;f++){
      let sum=0;const a=2*(edge(f)-first),b=2*(edge(f+1)-first);
      for(let i=a;i<b;i++)sum+=pcm[i]**2;
      bins.push(Math.sqrt(sum/(b-a))/32768);
    }
    return {pcm,report:{rate:audio.rate,channels:2,from,count,first,samples:size,seconds:size/audio.rate,peak:peak/32768,rms:Math.sqrt(energy/pcm.length)/32768,hotSamples,cues,bins}};
  }
  return {modes,layout,at,mix};
}
export const cut=createCut(sound);
