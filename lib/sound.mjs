// Identical PCM generator for Node and the offline player. No samples, no wall clock.
export function createSound(){
  const rate=48000,tau=2*Math.PI;
  const kinds=['bell','pluck','pad','wind','brush','spark'];
  const boundary=(frame,fps)=>Math.round(frame*rate/fps);
  const within=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b;
  const unit=v=>within(v,0,1);
  const record=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).every(k=>keys.includes(k));
  function validate(s){
    const q=s.sound;if(q===undefined)return;
    if(!Number.isInteger(s.fps)||!within(s.fps,1,60)||!Number.isInteger(s.frames)||s.frames<1||s.frames>s.fps*120)throw Error('合成声轨需要 1–60 fps、最多 120 秒');
    if(!record(q,['master','tracks'])||!unit(q.master)||!Array.isArray(q.tracks)||!within(q.tracks.length,1,8))throw Error('声音需要 0–1 总音量和 1–8 条音轨');
    let cost=0,total=0;const ids=new Set();
    for(const tr of q.tracks){
      if(!record(tr,['id','name','gain','events'])||typeof tr.id!=='string'||!/^[a-z][a-z0-9-]{0,31}$/.test(tr.id)||ids.has(tr.id)||typeof tr.name!=='string'||!tr.name.trim()||tr.name.length>30||!unit(tr.gain)||!Array.isArray(tr.events)||!tr.events.length)throw Error('音轨需要唯一 id、名称、0–1 增益和事件');
      ids.add(tr.id);
      for(const e of tr.events){
        if(!record(e,['at','len','kind','hz','gain','pan','attack','release'])||!kinds.includes(e.kind)||!Number.isInteger(e.at)||!within(e.at,0,s.frames-1)||!Number.isInteger(e.len)||!within(e.len,1,s.frames)||(!s.loop&&e.at+e.len>s.frames))throw Error('声音事件类型或帧区间无效，非循环不允许越过片尾');
        if(!unit(e.gain)||!within(e.pan,-1,1)||!within(e.hz,40,3000))throw Error('事件频率 40–3000 Hz、增益 0–1、声像 −1 至 1');
        if(!unit(e.attack)||!unit(e.release)||e.attack+e.release>1)throw Error('起音和释放为时长占比，合计不得超过 1');
        cost+=e.len;if(++total>384||cost>s.fps*300)throw Error('声音超过 384 个事件或 300 声部秒');
      }
    }
  }
  // Integer lattice noise, evaluated by position so clips need no filter warm-up.
  function noise(seed,x){
    const hash=k=>{let z=Math.imul(k+seed,0x9e3779b1);z=Math.imul(z^(z>>>16),0x7feb352d);return ((z^(z>>>15))>>>0)/2147483648-1;};
    const i=Math.floor(x),u=x-i,v=u*u*(3-2*u);
    return hash(i)*(1-v)+hash(i+1)*v;
  }
  function voice(e,i,n,seed){
    const t=i/rate,u=i/(n-1),a=tau*e.hz*t;
    const attack=Math.max(1,Math.min(n/2,Math.max(rate*.003,e.attack*(n-1))));
    const release=Math.max(1,Math.max(rate*.005,e.release*(n-1)));
    const k=Math.min(1,i/attack,(n-1-i)/release),env=k*k*(3-2*k);
    let y;
    switch(e.kind){
      case 'bell':y=(.64*Math.sin(a)+.22*Math.sin(2.006*a)*Math.exp(-2*t)+.11*Math.sin(3.87*a)*Math.exp(-4*t)+.06*Math.sin(5.41*a)*Math.exp(-8*t))*Math.exp(-3.8*u);break;
      case 'pluck':y=(.74*Math.sin(a)+.24*Math.sin(2*a+.15*Math.sin(9*t))+.13*Math.sin(3*a)*Math.exp(-7*t))*Math.exp(-5*u);break;
      case 'pad':y=(.53*Math.sin(a)+.30*Math.sin(a*1.003)+.13*Math.sin(2*a))*(.77+.19*Math.sin(5*t));break;
      case 'wind':y=(.68*noise(seed,e.hz*t)+.24*noise(seed+11,e.hz*3.6*t)+.08*noise(seed+29,e.hz*12*t))*(.66+.3*noise(seed+31,1.9*t));break;
      case 'brush':y=(.52*noise(seed,t*e.hz*2)+.25*noise(seed+1,t*e.hz*5)+.14*noise(seed+2,t*e.hz*7))*(.62+.34*noise(seed+4,t*35))*(1-.5*u);break;
      case 'spark':y=(.64*Math.sin(a*(1+.21*u))+.24*Math.sin(1.51*a)+.12*Math.sin(2.02*a))*Math.exp(-4.6*u);break;
    }
    return y*env;
  }
  function render(s,from=0,count=s.frames-from){
    validate(s);
    if(!s.sound)throw Error('母版尚未配音，请选预设或添加 sound');
    if(!Number.isInteger(from)||!Number.isInteger(count)||from<0||count<1||from+count>s.frames)throw Error('混音区间越界');
    const edge=f=>boundary(f,s.fps),first=edge(from),last=edge(from+count),size=last-first,period=edge(s.frames);
    const left=new Float32Array(size),right=new Float32Array(size),cues=[];
    for(const tr of s.sound.tracks){
      const salt=Array.from(tr.id).reduce((h,c)=>Math.imul(h,31)+c.charCodeAt(0)|0,s.seed);
      for(const [index,e] of tr.events.entries()){
        const start=edge(e.at),end=e.at+e.len<=s.frames?edge(e.at+e.len):period+edge(e.at+e.len-s.frames),n=end-start;
        const gain=s.sound.master*tr.gain*e.gain,angle=(e.pan+1)*Math.PI/4;
        const l=gain*Math.cos(angle),r=gain*Math.sin(angle);
        for(const pos of end>period?[start-period,start]:[start]){
          const lo=Math.max(first,pos),hi=Math.min(last,pos+n);
          if(hi<=lo)continue;
          cues.push({track:tr.id,index,kind:e.kind,frame:e.at,offset:pos-first,start:lo-first,end:hi-first});
          if(!gain)continue;
          for(let i=lo;i<hi;i++){
            const v=voice(e,i-pos,n,salt+index*71);
            left[i-first]+=v*l;right[i-first]+=v*r;
          }
        }
      }
    }
    // Fixed soft ceiling. Never normalize to a selection: a cut is an exact PCM slice.
    let peak=0,energy=0,limited=0;
    const pcm=new Int16Array(size*2),bins=[];
    for(let i=0;i<size;i++){
      const x=left[i],y=right[i];if(Math.max(Math.abs(x),Math.abs(y))>.85)limited++;
      const a=pcm[2*i]=Math.round(30000*Math.tanh(x)),b=pcm[2*i+1]=Math.round(30000*Math.tanh(y));
      peak=Math.max(peak,Math.abs(a),Math.abs(b));energy+=a*a+b*b;
    }
    for(let f=from;f<from+count;f++){
      const a=(edge(f)-first)*2,b=(edge(f+1)-first)*2;let e=0;
      for(let j=a;j<b;j++)e+=pcm[j]**2;
      bins.push(Math.sqrt(e/(b-a))/32768);
    }
    return {pcm,report:{rate,channels:2,from,count,first,samples:size,seconds:size/rate,peak:peak/32768,rms:Math.sqrt(energy/(size*2))/32768,hotSamples:limited,cues,bins}};
  }
  function wav(pcm){
    const bytes=new Uint8Array(44+pcm.byteLength),v=new DataView(bytes.buffer);
    const tag=(at,text)=>{for(let i=0;i<text.length;i++)v.setUint8(at+i,text.charCodeAt(i));};
    tag(0,'RIFF');v.setUint32(4,bytes.length-8,true);tag(8,'WAVEfmt ');v.setUint32(16,16,true);
    v.setUint16(20,1,true);v.setUint16(22,2,true);v.setUint32(24,rate,true);v.setUint32(28,rate*4,true);
    v.setUint16(32,4,true);v.setUint16(34,16,true);tag(36,'data');v.setUint32(40,pcm.byteLength,true);
    for(let i=0;i<pcm.length;i++)v.setInt16(44+i*2,pcm[i],true);
    return bytes;
  }
  // Presets take a snapshot of the visual keys. No dependency on a visual runtime.
  function preset(s,name='auto'){
    if(!['auto','winter','ink'].includes(name))throw Error('声音预设可选 auto、winter 或 ink');
    if(s.frames>120*s.fps)throw Error('预设最多支持 120 秒作品');
    const ink=name==='ink'||(name==='auto'&&s.strokes?.length&&!s.particles);
    const tracks=[];
    function track(id,label,gain){const events=[];tracks.push({id,name:label,gain,events});return events;}
    function cue(list,kind,at,duration,hz,gain,pan=0,attack=.018,release=.28){
      if(at<0||at>=s.frames)return;
      const len=Math.min(s.loop?s.frames:s.frames-at,Math.max(1,Math.round(duration*s.fps)));
      list.push({at,len,kind,hz,gain,pan,attack,release});
    }
    const bed=track('air',ink?'纸上风':'雪原风',.45),music=track('notes',ink?'弦音':'风铃',.73),fx=track('motion',ink?'墨迹':'星芒',.57);
    const seconds=s.frames/s.fps;
    cue(bed,'wind',0,seconds,ink?275:190,ink?.18:.31,-.22,.19,.26);
    if(seconds<=60)cue(bed,'wind',s.loop?Math.floor(s.frames*.47):0,seconds,ink?440:345,ink?.11:.19,.37,.26,.24);
    const seq=ink?[293.66,440,392,329.63,220]:[523.25,659.25,783.99,587.33,880];
    const marks=ink?(s.morph?[0,s.morph.start,s.morph.end]:s.shots.map(q=>q.from)):(s.particles?.keys??s.shots.map(q=>q.from));
    for(const [i,f] of marks.slice(0,24).entries())cue(music,ink?'pluck':'bell',f,Math.min(1.9,seconds/3),seq[i%seq.length],.54,i%2?.32:-.32);
    if(ink&&s.strokes?.length){
      for(const [i,b] of s.strokes.slice(0,48).entries())cue(fx,'brush',b.start,Math.min(.85,(b.end-b.start)/s.fps),640+(i%5)*94,.29,(i%5-2)*.16,.14,.37);
    }else for(const f of marks.slice(0,24))cue(fx,'spark',f,.48,1174.66,.23,.2);
    if(s.morph){cue(fx,'wind',s.morph.start,Math.min(20,(s.morph.end-s.morph.start)/s.fps),570,.52,.14,.48,.46);cue(fx,'bell',s.morph.end,1.8,880,.29,.23);}
    const q={master:.76,tracks:tracks.filter(t=>t.events.length)};validate({...s,sound:q});return q;
  }
  return {rate,boundary,validate,render,wav,preset,kinds};
}
export const sound=createSound();
