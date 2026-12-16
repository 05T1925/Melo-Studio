export const soundPanel=`<section id="score" aria-label="声音设计">
  <div class="score-row"><strong>声音设计</strong><span id="mix-spec"></span><button id="mix-listen" aria-pressed="false">有声试听</button><button id="mix-wav">导出 WAV</button><button id="mix-reset">恢复原声</button></div>
  <div class="score-row" id="mix-presets"><span>按当前节拍配音</span><button id="mix-auto">自动</button><button id="mix-ink">笔墨</button><button id="mix-winter">风雪</button><button id="mix-remove">移除声轨</button></div>
  <div id="mix-body"><div id="mix-graph"><svg viewBox="0 0 720 54" preserveAspectRatio="none" aria-hidden="true"><path id="mix-bars"/></svg><i id="mix-head"></i><span id="mix-empty">点击试听或计算能量</span></div>
    <div id="mix-gains"></div>
    <div class="score-row"><label>事件 <select id="mix-event"></select></label><label>起始帧 <input type="number" min="0" step="1" id="mix-at"></label><button id="mix-apply">应用并定位</button><button id="mix-measure">计算能量</button></div>
  </div><div id="mix-status" role="status"></div>
</section>`;
export const soundStyle=`#score{margin:12px 0 14px;background:#162c35;color:#ecf7ef;border-radius:14px;padding:13px 16px;font-size:13px}#score[hidden],#score [hidden]{display:none!important}.score-row,.score-row label{display:flex;align-items:center;flex-wrap:wrap;gap:7px}.score-row strong{font-size:16px;letter-spacing:.05em}#mix-spec{margin-right:auto;color:#b3ccc8}#score button,#score select,#mix-at{font:inherit;color:#ecf7ef;padding:5px 10px;background:#24444f;border-radius:7px;border:1px solid #47616a;max-width:100%}#score button:hover{border-color:#a1dacc}#score #mix-listen{background:#b7edda;color:#103734;font-weight:600}#score #mix-listen[aria-pressed=true]{background:#ffd499}#score button:disabled{opacity:.54}#score :focus-visible{outline:2px solid #ffc886;outline-offset:2px}#mix-presets{margin:10px 0;color:#b3ccc8}#mix-at{width:78px}#mix-gains{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(145px,100%),1fr));gap:11px 20px;margin:12px 0}#mix-gains label{overflow-wrap:anywhere}#mix-gains output{float:right;color:#b7edda;font-variant-numeric:tabular-nums}#mix-gains input[type=range]{display:block;width:100%;margin:10px 0 5px;accent-color:#a6e3ce}#mix-graph{position:relative;overflow:hidden;background:#0d222c;border-radius:6px;height:48px}#mix-graph svg{height:100%;width:100%;fill:#89d5c4}#mix-head{position:absolute;top:0;bottom:0;width:2px;background:#ffbd76}#mix-empty{position:absolute;inset:0;display:grid;place-items:center;color:#b3ccc8}#mix-status{margin-top:10px;color:#c3dcd7;font-size:12px}#mix-event{max-width:min(300px,56vw)!important}#score label{min-width:0;max-width:100%}@media(max-width:640px){#score{padding:12px;font-size:12px}#mix-spec{flex-basis:100%;order:2}#score button{padding:6px 8px}#mix-gains{grid-template-columns:repeat(2,minmax(0,1fr))}#mix-presets span{flex-basis:100%}}`;

export function mountSound({jobs,scene,seek,frame,pause,start,isPlaying,save,sound,cut}){
  const el=k=>document.getElementById('mix-'+k),status=text=>{el('status').textContent=text;};
  const original=new Map(jobs.map(({s})=>[s,structuredClone(s.sound)]));
  let ctx=null,live=null,cache=null,armed=false,selected=0;
  const names={bell:'铃',wind:'风',brush:'笔',spark:'星',pad:'长音',pluck:'拨弦'};
  function cursor(f){el('head').style.left=(100*f/scene().frames)+'%';}
  function meter(){
    if(cache)return cache;
    const edit=scene()._edit;
    const q=edit?cut.mix(edit.timeline,edit.bank):sound.render(scene());cache=q;
    const {bins,peak,rms}=q.report,step=720/bins.length;
    let d='';
    for(let i=0;i<bins.length;i++){
      const h=Math.min(25,Math.sqrt(bins[i])*53);
      d+=`M${(i*step).toFixed(2)} ${(27-h).toFixed(2)}h${(step*.83).toFixed(2)}v${(h*2).toFixed(2)}h-${(step*.83).toFixed(2)}Z`;
    }
    el('bars').setAttribute('d',d);el('empty').hidden=true;
    el('spec').textContent=`${edit?'总片':scene().sound.tracks.length+' 轨'} · 峰值 ${peak.toFixed(3)} · RMS ${rms.toFixed(3)}`;
    return q;
  }
  function invalidate(){cache=null;el('bars').removeAttribute('d');el('empty').hidden=false;el('spec').textContent=scene().sound?`${scene().sound.tracks.length} 轨 · 48 kHz · 立体声`:'原作无声';}
  function stop(){
    if(!live)return;
    const old=live;live=null;
    try{old.source.stop();}catch{}old.source.disconnect();
    status('试听已暂停，按播放可从当前帧继续。');
  }
  function setArmed(v){armed=v;el('listen').setAttribute('aria-pressed',String(v));el('listen').textContent=v?'关闭试听':'有声试听';}
  function fallback(){stop();setArmed(false);status('当前音频设备不可用，继续静音播放；仍可导出 WAV。');}
  function begin(f){
    stop();if(!armed||(!scene().sound&&!scene()._edit?.timeline.voiced))return;
    try{
      if(!ctx||ctx.state==='closed')ctx=new AudioContext({sampleRate:sound.rate});
      const pending=ctx.resume(),{pcm,report}=meter(),s=scene();
      const buf=ctx.createBuffer(2,report.samples,sound.rate);
      for(let channel=0;channel<2;channel++){
        const out=buf.getChannelData(channel);
        for(let i=0;i<out.length;i++)out[i]=pcm[2*i+channel]/32768;
      }
      const source=ctx.createBufferSource();source.buffer=buf;source.loop=s.loop;source.connect(ctx.destination);
      const offset=sound.boundary(f,s.fps)/sound.rate,when=ctx.currentTime+.02;
      const token=live={source,when,offset,wall:performance.now(),frame:f};
      source.start(when,offset);pending.catch(()=>{if(live===token)fallback();});
      status(report.peak?'有声试听中。跳帧会暂停，按播放从所选帧继续。':'配方当前为零电平。');
    }catch{fallback();}
  }
  function clock(){
    if(!live)return null;
    if(ctx.state!=='running'){
      if(performance.now()-live.wall>1000)fallback();
      return live?.frame??null;
    }
    const t=ctx.currentTime-live.when,s=scene();
    if(t<=0)return live.frame;
    const seconds=t+live.offset;
    return s.loop?Math.floor((seconds%live.source.buffer.duration)*s.fps)%s.frames:Math.floor(seconds*s.fps);
  }
  const events=()=>scene().sound.tracks.flatMap(t=>t.events.map(e=>({tr:t,e})));
  function sync(){
    const s=scene(),q=s.sound;invalidate();
    el('presets').hidden=el('reset').hidden=el('gains').hidden=!!s._edit;
    for(const node of [el('event').parentNode,el('at').parentNode,el('apply')])node.hidden=!!s._edit;
    if(s._edit){
      const on=s._edit.timeline.voiced;
      el('body').hidden=el('listen').disabled=el('wav').disabled=!on;
      el('spec').textContent=on?'总片 · 48 kHz · 立体声':'总片无声';
      status('在剪辑台选择每镜的声音和增益。试听与 WAV 均为整条时间轴的混音。');cursor(frame());return;
    }
    el('body').hidden=!q;el('listen').disabled=el('wav').disabled=el('remove').disabled=!q;
    el('reset').disabled=!q&&!original.get(s);
    if(!q){setArmed(false);status('选择预设生成声音快照，未配音的作品按原样静音。');return;}
    const rows=[['总音量',q,'master'],...q.tracks.map(t=>[t.name,t,'gain'])];
    el('gains').replaceChildren(...rows.map(([label,obj,key],i)=>{
      const wrap=document.createElement('label'),value=document.createElement('output'),input=document.createElement('input');
      input.id='mix-gain-'+i;input.type='range';input.min='0';input.max='1';input.step='.01';input.value=obj[key];
      value.textContent=Math.round(obj[key]*100)+'%';wrap.append(label,value,input);
      input.oninput=()=>{pause();obj[key]=input.valueAsNumber;value.textContent=Math.round(obj[key]*100)+'%';invalidate();status('已暂停并更新混音。按播放重听，导出配方保存。');};
      return wrap;
    }));
    const rows2=events();selected=Math.min(selected,rows2.length-1);
    el('event').replaceChildren(...rows2.map(({tr,e},i)=>new Option(`${tr.name} · ${names[e.kind]} · F${e.at}`,String(i))));
    el('event').value=String(selected);el('at').max=s.frames-1;el('at').value=rows2[selected].e.at;
    status('试听开关不改变导出。移动声音事件需重新检查画面节拍。');cursor(frame());
  }
  function choose(){stop();selected=0;setArmed(false);sync();}
  el('listen').onclick=()=>{
    const playing=isPlaying();pause();setArmed(!armed);
    if(armed||playing)start();
    if(!armed&&el('status').textContent.indexOf('不可用')<0)status(playing?'已切换为静音播放，配方仍保留声音。':'已关闭试听，不改变配方。');
  };
  el('measure').onclick=()=>{pause();meter();status('显示每帧的双声道 RMS 能量，非主观响度。');};
  el('wav').onclick=()=>{pause();const audio=meter();save(new Blob([sound.wav(audio.pcm)],{type:'audio/wav'}),scene().title+'.wav');status('已导出整段 48 kHz 双声道 WAV。');};
  el('event').onchange=()=>{selected=+el('event').value;const e=events()[selected].e;el('at').value=e.at;seek(e.at);};
  el('apply').onclick=()=>{
    const e=events()[selected].e,old=e.at;e.at=el('at').valueAsNumber;
    try{sound.validate(scene());}catch(err){e.at=old;status('未修改：'+err.message);return;}
    pause();sync();seek(e.at);status('事件已定位到 F'+e.at+'。');
  };
  function replace(q){pause();if(q)scene().sound=q;else delete scene().sound;choose();seek(frame());}
  for(const name of ['auto','winter','ink'])el(name).onclick=()=>{
    try{replace(sound.preset(scene(),name));status('已按当前画面生成预设，修改画面节奏后可重新生成。');}catch(err){status(err.message);}
  };
  el('remove').onclick=()=>replace(null);el('reset').onclick=()=>replace(structuredClone(original.get(scene())));
  return {begin,stop,clock,cursor,choose,restoreInput:()=>{original.set(scene(),structuredClone(scene().sound));choose();}};
}
