export const editingPanel=`<div id="editor" hidden>
<div class="edit-title"><strong>文字时间轴</strong><span id="readout" class="mono"></span><button id="replay-type">从头播放</button><button id="poster-type">海报帧</button></div>
<div id="tracks"></div><div class="edit-grid">
<div class="type-fields"><label class="wide">文案 <input id="copy-line" type="text" maxlength="112" autocomplete="off"></label>
<label>入场<select id="entrance"><option value="rise">逐字上浮</option><option value="drift">轻移</option><option value="gather">聚拢</option><option value="wipe">遮罩揭幕</option></select></label>
<label>字号<input id="font-size" type="number" min="8" max="500"></label><label>纵坐标<input id="ypos" type="number" min="1"></label><label>字间延迟<input id="delay" type="number" min="0" max="30"></label>
<label>起始帧<input id="key0" type="number" min="0"></label><label>就位帧<input id="key1" type="number" min="1"></label><label>退场帧<input id="key2" type="number" min="2"></label><label>结束帧<input id="key3" type="number" min="3"></label>
<div class="wide"><span id="type-alert" role="status"></span><button id="reset-layer">还原本层</button></div></div>
<div class="curve"><svg id="curve-map" viewBox="-10 -10 120 120" aria-label="贝塞尔曲线，可拖动控制点"><path d="M0 0H100V100H0ZM0 50H100M50 0V100M0 100L100 0" fill="none" stroke="#ced4ca"/><path id="handles" stroke="#84968d" fill="none"/><path id="spline" stroke="#17634d" fill="none" stroke-width="2.5"/><circle id="cp1" fill="#d85c38" r="5"/><circle id="cp2" fill="#17634d" r="5"/></svg><div class="coords"><b>缓动曲线</b><label>X1<input id="curve0" type="number" step=".01" min="0" max="1"></label><label>Y1<input id="curve1" type="number" step=".01" min="0" max="1"></label><label>X2<input id="curve2" type="number" step=".01" min="0" max="1"></label><label>Y2<input id="curve3" type="number" step=".01" min="0" max="1"></label></div></div></div></div>`;
export const routePanel=`<section id="direct" hidden><h1>从手里的素材开始</h1><p class="note">选择输入和目标，查看所需技能、共用步骤与交付条件。这里不会调用渲染器或上传作品。</p>
<div class="route-row"><label>已有素材 <select id="input-kind"></select></label><div id="goals"></div></div>
<div class="route-row"><label><input type="checkbox" id="alpha">透明</label><label><input type="checkbox" id="repeat">循环</label><label><input type="checkbox" id="audio">带音轨</label><label>帧率 <input id="route-fps" type="number" min="1" max="60" value="24"></label><button class="dark" id="get-route">保存计划</button><button id="get-brief">保存简报</button></div>
<div id="decisions" role="status"></div><div id="steps"></div></section>`;
export const editorStyle=`
#editor{margin:12px 0 18px;padding:14px 18px;border-radius:14px;background:#fff;border:1px solid #e2e3db}#editor button{font-size:12px;padding:5px 9px}#editor button:hover{background:#e5ebe5;color:#1b302a}.edit-title,.route-row,#goals{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.edit-title strong{margin-right:auto}.edit-title button,#reset-layer,#get-brief{border:1px solid #dce1d9}.edit-grid{display:grid;grid-template-columns:1.55fr 1fr;gap:20px;margin-top:14px}.type-fields,.coords{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px 10px}.wide,.coords b{grid-column:1/-1}.wide:last-child{display:flex;justify-content:space-between;align-items:center}.type-fields label,.coords label{font-size:11px;color:#686e67}.type-fields input,.type-fields select,.coords input,.route-row select,#route-fps{padding:6px;border:1px solid #d9dfd5;border-radius:6px;font:13px system-ui;background:#fbfbf9;min-width:0;width:100%;display:block;color:#29352f;cursor:auto}#copy-line{font-size:16px}.curve{display:flex;align-items:center;justify-content:center;gap:12px;background:#f4f6f1;border-radius:10px;padding:9px}.coords{grid-template-columns:repeat(2,minmax(0,1fr));max-width:178px;min-width:0}#curve-map{width:min(48%,160px);touch-action:none;cursor:crosshair}.coords b{font-size:12px}#type-alert{font-size:12px;color:#984627}#tracks{display:grid;gap:4px;margin-top:10px}#tracks button{display:flex;align-items:center;gap:8px;text-align:left}#tracks button span{width:72px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#tracks i{flex:1;height:13px;border-radius:4px;position:relative;background:#e8eae6}#tracks i:after{content:'';position:absolute;height:21px;width:2px;top:-4px;background:#e67a51;left:var(--playhead)}#tracks button[aria-pressed=true]{background:#f0f5f0;color:#16533e;font-weight:650}.route-row{margin:12px 0;padding:16px;background:#fff;border-radius:12px}.route-row label{display:flex;align-items:center;gap:7px;font-size:13px;white-space:nowrap}.route-row input{accent-color:#226d57}.route-row select{width:auto}#route-fps{width:65px}#decisions{padding:12px 15px;border-left:3px solid #ca805d;background:#f2ece0;white-space:pre-line}#steps summary span{overflow-wrap:anywhere}#steps small{white-space:normal}#steps p{margin-bottom:4px}.guide-notices pre{max-height:240px;overflow:auto}#scenes{max-width:100%}#scenes button{padding:7px 9px}header nav{flex-wrap:wrap;justify-content:center}#shots{margin-bottom:8px}#cinema:has(#editor:not([hidden])) #paper{max-height:50vh}#cinema:has(#editor:not([hidden])) .screen{overflow:hidden}#cinema:has(#editor:not([hidden])) #paper svg{height:100%;max-height:50vh}#cinema:has(#editor:not([hidden])) .screen{background:#08192b}
@media(max-width:880px){.edit-grid{grid-template-columns:1fr;gap:10px}.curve{gap:19px}#scenes{width:100%}.flex{flex-wrap:wrap}#scenes button{flex:1;white-space:nowrap;padding:6px 5px}#editor{padding:12px}.type-fields{gap:7px}.curve svg{max-height:143px}.edit-title{gap:6px}.route-row{padding:12px}#readout{font-size:11px}}@media(max-width:540px){#scenes{display:grid;grid-template-columns:repeat(3,1fr)}.type-fields{grid-template-columns:repeat(2,minmax(0,1fr))}#readout{order:3;width:100%}header{justify-content:center}.route-row label{white-space:normal}#steps summary{flex-wrap:wrap}#tracks button span{width:56px}#editor button{padding:5px}#curve-map{max-width:128px}}
`;

export function mountEditor({jobs,scene,draw,pause,seek,start,engine,graph,plan,save}){
  const $=id=>document.getElementById(id), keys=[0,1,2,3];
  const original=new Map();
  for(const {s} of jobs)if(s.layers){engine.attach(s);original.set(s,structuredClone(s.layers));}
  let chosen=0;
  const active=()=>scene().layers[chosen];
  function bars(){
    const s=scene(),pct=f=>100*f/(s.frames-1)+'%';
    $('tracks').replaceChildren(...s.layers.map((l,i)=>{
      const b=document.createElement('button'),label=document.createElement('span'),bar=document.createElement('i');
      const [a,inAt,outAt,z]=l.keys.map(pct);label.textContent=l.label;
      bar.style.background=`linear-gradient(to right,#f1f1ec 0 ${a},#b9d6cb ${a} ${inAt},#447e70 ${inAt} ${outAt},#b9d6cb ${outAt} ${z},#f1f1ec ${z})`;
      b.append(label,bar);b.setAttribute('aria-pressed',String(i===chosen));
      b.onclick=e=>{chosen=i;sync();const r=bar.getBoundingClientRect();seek(e.target===bar?Math.round(Math.max(0,Math.min(1,(e.clientX-r.x)/r.width))*(s.frames-1)):l.keys[1]);};return b;
    }));
  }
  function diagram(l){
    const [x,y,u,v]=l.curve.map((n,i)=>100*(i%2?1-n:n));
    $('handles').setAttribute('d',`M0 100L${x} ${y} M100 0L${u} ${v}`);
    $('spline').setAttribute('d',`M0 100C${x} ${y} ${u} ${v} 100 0`);
    for(const [id,a,b] of [['cp1',x,y],['cp2',u,v]]){ $(id).setAttribute('cx',a);$(id).setAttribute('cy',b); }
  }
  function report(){
    $('type-alert').textContent='';$('settings').disabled=false;
    const s=scene(),l=active(),v=engine.sample(s,l,0,false).view;
    $('readout').textContent=`${l.label} · 完整显示 ${v.readSeconds.toFixed(2)} 秒 · 实际字号 ${v.effectiveSize.toFixed(1)}`;
    diagram(l);bars();
  }
  function sync(){
    const l=active();$('copy-line').value=l.text;$('entrance').value=l.preset;$('font-size').value=l.size;$('delay').value=l.stagger;$('ypos').value=l.at[1];
    keys.forEach(i=>{$('key'+i).value=l.keys[i];$('curve'+i).value=l.curve[i];});report();
  }
  function edit(){
    pause();const s=scene(),v=id=>$(id).valueAsNumber;
    const next={...active(),text:$('copy-line').value,preset:$('entrance').value,size:v('font-size'),stagger:v('delay'),at:[active().at[0],v('ypos')],keys:keys.map(i=>v('key'+i)),curve:keys.map(i=>v('curve'+i))};
    try{
      engine.validate({...s,layers:s.layers.map((l,i)=>i===chosen?next:l)});engine.layout(s,next);
      s.layers[chosen]=next;report();draw();
    }catch(e){$('settings').disabled=true;$('type-alert').textContent=e.message+'，画面保留上次有效值。';}
  }
  document.querySelectorAll('#editor input,#editor select').forEach(input=>input.oninput=e=>{if(!e.isComposing)edit();});
  $('copy-line').oncompositionend=edit;
  $('reset-layer').onclick=()=>{scene().layers[chosen]=structuredClone(original.get(scene())[chosen]);sync();seek(active().keys[1]);};
  $('poster-type').onclick=()=>seek(scene().poster??active().keys[1]);
  $('replay-type').onclick=()=>{seek(0);start();};
  let drag=null;const svg=$('curve-map');
  svg.onpointerdown=e=>{if(!['cp1','cp2'].includes(e.target.id))return;drag=e.target.id==='cp1'?0:2;svg.setPointerCapture(e.pointerId);};
  svg.onpointermove=e=>{if(drag===null||!svg.hasPointerCapture(e.pointerId))return;const v=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    const c=x=>(Math.round(Math.min(100,Math.max(0,x)))/100).toFixed(2);$('curve'+drag).value=c(v.x);$('curve'+(drag+1)).value=c(100-v.y);edit();};
  svg.onpointercancel=svg.onlostpointercapture=svg.onpointerup=()=>{drag=null;};
  function choose(){
    const s=scene();chosen=Math.max(0,s.layers?.findIndex(l=>l.id==='title')??0);$('editor').hidden=!s.layers;
    if(s.layers){sync();$('hint').textContent='点轨道定位，选中文字层修改文案和节奏。绿色深段为完整显示时间。使用「导出配方」保存改动。';}
  }
  function cursor(f){if(scene().layers)$('tracks').style.setProperty('--playhead',100*f/(scene().frames-1)+'%');}
  const input=$('input-kind');let current;
  for(const [id,x] of Object.entries(graph.sources))input.add(new Option(x.label,id));
  input.value='scene';
  function route(){
    const brief={source:input.value,targets:[...$('goals').querySelectorAll('input:checked')].map(x=>x.value),transparent:$('alpha').checked,loop:$('repeat').checked,audio:$('audio').checked};
    if($('route-fps').value!=='')brief.fps=$('route-fps').valueAsNumber;
    $('steps').replaceChildren();current=null;
    try{
      current=plan(brief,graph);
      $('decisions').textContent=`${current.deliverables.length} 种交付 · ${current.steps.length} 个步骤 · 仅规划\n`+current.beforeStart.join('\n');
      current.steps.forEach((q,i)=>{
        const d=document.createElement('details'),head=document.createElement('summary'),title=document.createElement('strong'),id=document.createElement('span'),gate=document.createElement('p'),meta=document.createElement('small');
        title.textContent=String(i+1).padStart(2,'0')+'　'+q.output;id.textContent=q.skill;head.append(title,id);
        gate.textContent=q.gate;meta.textContent=`${q.needs.join(' + ')} → ${q.id} · ${q.external?'宿主交接':q.ops.join(' / ')||'人工确认'}`;d.append(head,gate,meta);d.open=i===0;$('steps').append(d);
      });
    }catch(e){$('decisions').textContent=e.message;}
    $('get-route').disabled=$('get-brief').disabled=!current;
  }
  function options(){
    $('goals').replaceChildren(...graph.sources[input.value].targets.map((t,i)=>{
      const l=document.createElement('label'),c=document.createElement('input');c.type='checkbox';c.value=t;c.checked=input.value==='scene'?['still','preview','movie'].includes(t):i===0;c.onchange=route;l.append(c,graph.targets[t].label);return l;
    }));route();
  }
  input.onchange=options;options();
  for(const k of ['alpha','repeat','audio','route-fps'])$(k).oninput=route;
  for(const k of ['route','brief'])$('get-'+k).onclick=()=>{if(current)save(new Blob([JSON.stringify(k==='route'?current:current.brief,null,2)],{type:'application/json'}),k+'.json');};
  return {choose,cursor};
}
