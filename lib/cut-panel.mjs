export const cutPanel=`<section hidden id="cut-room" aria-label="多镜头剪辑台">
  <div class="cut-row"><strong>剪辑台</strong><span id="cut-info"></span><button id="cut-play">从头播放</button><button id="cut-undo">撤销</button><button id="cut-reset">恢复初剪</button><button class="cut-primary" id="cut-save">导出剪辑</button></div>
  <div id="cut-strip"><div id="cut-bars"></div><i id="cut-cursor"></i></div>
  <div class="cut-row"><span id="cut-position"></span><button id="cut-before">交接前</button><button id="cut-during">交接中</button><button id="cut-after">交接后</button></div>
  <div class="cut-row cut-select"><label>当前镜头 <select id="cut-select"></select></label><button id="cut-up">前移</button><button id="cut-down">后移</button><button id="cut-copy">复制镜头</button><button id="cut-delete">移出时间轴</button></div>
  <div class="cut-fields">
    <label>镜头名称<input type="text" id="cut-name" maxlength="40"></label>
    <label>素材<select id="cut-source"></select></label>
    <label>入点（含）<input id="cut-in" type="number" min="0" step="1"></label>
    <label>出点（不含）<input id="cut-out" type="number" min="1" step="1"></label>
    <label>入场方式<select id="cut-mode"><option value="cut">硬切</option><option value="dissolve">交叉溶解</option><option value="wipe">左向右擦除</option><option value="iris">圆形揭幕</option><option value="dip">经黑场</option></select></label>
    <label>重叠帧数<input type="number" min="0" step="1" id="cut-overlap"></label>
    <label>镜头声音<select id="cut-audio"><option value="source">原声</option><option value="mute">静音</option><option value="auto">自动配音</option><option value="ink">笔墨</option><option value="winter">风雪</option></select></label>
    <label>增益 0–1<input type="number" id="cut-gain" min="0" max="1" step="0.01"></label>
  </div>
  <div class="cut-row"><label>片头淡入 <input type="number" min="0" id="cut-head"></label><label>片尾淡出 <input type="number" min="0" id="cut-tail"></label><button id="cut-apply" class="cut-primary">应用剪辑</button><button id="cut-poster">当前帧作封面</button></div>
  <div role="status" id="cut-note"></div>
</section>`;
export const cutStyle=`#cut-room{background:#e5ece9;border:1px solid #ccd9d4;border-radius:14px;padding:14px 16px;margin:12px 0;color:#1b3836;font-size:13px}#cut-room[hidden],#cut-room [hidden]{display:none!important}.cut-row,.cut-row label{display:flex;align-items:center;gap:7px;flex-wrap:wrap;min-width:0}.cut-row strong{font-size:17px}.cut-row span{margin-right:auto}#cut-room button,#cut-room select,#cut-room input{max-width:100%;min-width:0;border:1px solid #b6c9c1;border-radius:7px;background:#fcfdf9;color:#1b3836;padding:5px 9px;font:inherit}#cut-room button:hover{border-color:#236456}#cut-room .cut-primary{color:white;background:#17544b;border-color:#17544b}#cut-room :disabled{opacity:.5;cursor:default}#cut-room :focus-visible{outline:2px solid #9f431c;outline-offset:2px}#cut-strip{position:relative;height:67px;border-radius:9px;margin:12px 0 8px;background:#142d32;overflow:hidden}#cut-room #cut-bars button{position:absolute;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;top:4px;bottom:34px;font-weight:600;text-align:left;line-height:1;color:#07382f;background:#9dd9bd;border:none;border-radius:5px;box-shadow:inset 0 0 0 1px #163128}#cut-room #cut-bars button:nth-child(even){top:34px;bottom:4px;background:#a6cfe7;color:#15374f}#cut-room #cut-bars button[aria-pressed=true]{color:#4e3010;background:#ffd38a}#cut-room #cut-bars button:focus-visible{outline:2px solid white;outline-offset:-3px}#cut-cursor{position:absolute;top:0;bottom:0;width:2px;background:white;box-shadow:0 0 4px #0d222b;pointer-events:none}#cut-position,#cut-note,#cut-info{font-size:12px;color:#375952;font-variant-numeric:tabular-nums}#cut-note{margin-top:10px;min-height:1.5em}#cut-note[data-error=true]{color:#932e21}.cut-select{border-top:1px solid #bccfc7;padding-top:12px;margin-top:12px}.cut-fields{display:grid;gap:9px;grid-template-columns:repeat(8,minmax(0,1fr));margin:12px 0}.cut-fields label{display:block;min-width:0}.cut-fields input,.cut-fields select{display:block;width:100%;margin-top:5px}.cut-row input{width:70px}#cut-room .cut-select label{max-width:100%}#cut-select{width:min(240px,54vw)}#cinema > .flex:first-child{flex-wrap:wrap}#cinema > .flex:first-child #scenes{max-width:100%}@media(max-width:990px){.cut-fields{grid-template-columns:repeat(4,minmax(0,1fr))}}@media(max-width:550px){.cut-fields{grid-template-columns:repeat(2,minmax(0,1fr))}#cut-room{padding:11px;font-size:12px}#cut-room button{padding:6px 8px}#cut-position,#cut-info{flex-basis:100%}#cut-room #cut-bars button{padding:3px;font-size:11px}.cut-row input{width:58px}}`;

export function mountCut({jobs,scene,seek,start,frame,refresh,save,cut}){
  const el=k=>document.getElementById('cut-'+k);
  const state=new Map(),clone=structuredClone;
  const data=s=>({clips:clone(s._edit.doc.clips),fade:[...s._edit.timeline.fade],poster:s.poster});
  for(const {s} of jobs)if(s._edit)state.set(s,{initial:data(s),selected:0,undo:[]});
  const note=(text,error=false)=>{el('note').textContent=text;el('note').dataset.error=String(error);};
  const row=()=>scene()._edit.timeline.rows[state.get(scene()).selected];
  const options=(node,pairs)=>node.replaceChildren(...pairs.map(([key,value])=>new Option(value,String(key))));
  const choose=k=>{const s=scene();state.get(s).selected=k;sync();seek(s._edit.timeline.rows[k].start);};
  function cursor(f){
    const s=scene();if(!s._edit)return;
    const q=cut.at(s._edit.timeline,f);el('cursor').style.left=(100*f/s.frames)+'%';
    el('position').textContent=`总片 F${f}　`+q.sources.map(k=>s.shots[k.index].label+' F'+k.frame).join(' ＋ ')+(q.sources.length===2?' · '+Math.round(q.mix*100)+'%':'');
  }
  function sync(){
    const s=scene(),edit=s._edit;
    el('room').hidden=!edit;if(!edit)return;
    const {timeline,bank}=edit,{rows,frames,fade}=timeline,st=state.get(s),k=st.selected,r=rows[k];
    el('info').textContent=`${rows.length} 镜 · ${frames} 帧 · ${timeline.seconds.toFixed(2)} 秒 · 封面 F${s.poster}`;
    el('bars').replaceChildren(...rows.map((q,i)=>{
      const b=document.createElement('button');b.type='button';b.textContent=`${i+1}　${q.label}`;
      b.title=`${q.label} · [${q.start}, ${q.end})`;b.setAttribute('aria-label',b.title);b.setAttribute('aria-pressed',String(i===k));
      b.style.left=100*q.start/frames+'%';b.style.width=100*q.length/frames+'%';b.onclick=()=>choose(i);return b;
    }));
    options(el('select'),rows.map((q,i)=>[i,`${i+1} · ${q.label} / ${q.length} 帧`]));el('select').value=k;
    options(el('source'),Object.entries(bank).map(([key,b])=>[key,`${b.s.title} · ${b.s.frames} 帧`]));
    for(const [key,value] of Object.entries({name:r.label,source:r.source,in:r.in,out:r.out,mode:r.type,overlap:r.overlap,audio:r.audio,gain:r.gain,head:fade[0],tail:fade[1]}))el(key).value=value;
    el('up').disabled=el('mode').disabled=el('before').disabled=k===0;
    el('overlap').disabled=r.type==='cut';el('down').disabled=k===rows.length-1;el('delete').disabled=rows.length===1;
    el('undo').disabled=!st.undo.length;el('copy').disabled=rows.length>=24;
    note('上下两行是同一条时间轴，重叠处为转场。改动字段后请先应用，导出包含所有登记素材。');cursor(frame());
  }
  // Edit a copy; no mutation, pause or audio invalidation until the candidate passes.
  function commit(next,k,record=true,at){
    const s=scene(),st=state.get(s),edit=s._edit;
    if(edit.subtitle){note('带字幕的输出已绑定剪辑时钟。请先修改原剪辑，再重新编排字幕。',true);return;}
    const doc={...edit.doc,...next};
    const duration=doc.clips.reduce((x,c)=>x+c.out-c.in-(c.transition?.frames??0),0);
    const clamped=doc.poster>=duration;
    if(clamped)doc.poster=Math.max(0,Math.floor((duration-1)/2));
    let timeline;
    try{timeline=cut.layout(doc,edit.bank);}catch(e){note('未修改：'+e.message,true);return false;}
    if(record){st.undo.push({data:data(s),selected:st.selected});if(st.undo.length>30)st.undo.shift();}
    st.selected=k;Object.assign(edit,{doc,timeline});
    Object.assign(s,{frames:timeline.frames,seconds:timeline.seconds,shots:timeline.shots,poster:doc.poster});
    refresh();seek(at??timeline.rows[k].start);sync();
    note(clamped?'已应用；旧封面超出新时长，已移至中间帧。':'已应用。可撤销，导出剪辑可另存。');return true;
  }
  el('select').onchange=e=>choose(+e.target.value);
  el('mode').onchange=e=>{const hard=e.target.value==='cut';el('overlap').disabled=hard;if(hard)el('overlap').value=0;else if(!+el('overlap').value)el('overlap').value=12;};
  el('source').onchange=e=>{const s=scene()._edit.bank[e.target.value].s;el('in').value=0;el('out').value=s.frames;el('name').value=s.title;};
  el('apply').onclick=()=>{
    const next=data(scene()),k=row().index,num=k=>el(k).valueAsNumber;
    Object.assign(next.clips[k],{label:el('name').value.trim(),source:el('source').value,in:num('in'),out:num('out'),
      transition:{type:el('mode').value,frames:num('overlap')},gain:num('gain'),audio:el('audio').value});
    next.fade=[num('head'),num('tail')];commit(next,k);
  };
  for(const [id,delta] of [['up',-1],['down',1]])el(id).onclick=()=>{
    const next=data(scene()),k=row().index,j=k+delta,arr=next.clips;
    if(!arr[j])return;
    // Transitions belong to the edit point, not to a source when reordered.
    const a=arr[k],b=arr[j];arr[j]={...a,transition:b.transition};arr[k]={...b,transition:a.transition};commit(next,j);
  };
  el('copy').onclick=()=>{
    const next=data(scene()),k=row().index;let i=1;while(next.clips.some(c=>c.id==='copy-'+i))i++;
    const c=next.clips[k];next.clips.splice(k+1,0,{...c,id:'copy-'+i,label:c.label.slice(0,34)+' 副本',transition:{type:'cut',frames:0}});commit(next,k+1);
  };
  el('delete').onclick=()=>{
    const next=data(scene()),k=row().index;if(next.clips.length===1)return;
    next.clips.splice(k,1);next.clips[0].transition={type:'cut',frames:0};commit(next,Math.min(k,next.clips.length-1));
  };
  el('undo').onclick=()=>{const st=state.get(scene()),prior=st.undo.pop();if(prior)commit(prior.data,prior.selected,false);};
  el('reset').onclick=()=>{const initial=clone(state.get(scene()).initial);commit(initial,0,true,initial.poster);};
  el('poster').onclick=()=>{const next=data(scene());next.poster=frame();commit(next,row().index,true,frame());};
  el('play').onclick=()=>{seek(0);start();};
  el('before').onclick=()=>seek(row().start-1);
  el('during').onclick=()=>seek(row().start+Math.floor(row().overlap/2));
  el('after').onclick=()=>seek(row().start+row().overlap);
  function download(){save(new Blob([JSON.stringify(scene()._edit.doc,null,2)+'\n'],{type:'application/json'}),'reel.json');}
  el('save').onclick=download;
  return {sync,cursor,choose,download};
}
