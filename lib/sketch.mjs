import {brush} from './brush.mjs';
// Shared controls for precompiled path designs and a local pointer sketchpad.
export const sketchPanel=`<div id="pen-row" hidden>
  <div class="pen-tools">
    <label>线宽 <input id="weight" type="range" min="0.3" max="2.5" step="0.05"><output id="weight-val"></output></label>
    <label>纸纹 <input id="noise" type="range" min="0" max="4" step="0.01"><output id="noise-val"></output></label>
    <label>节拍 <select id="ease"><option value="original">原笔序</option><option value="linear">匀速</option><option value="smooth">缓入缓出</option><option value="out">轻收笔</option></select></label>
    <label><input type="checkbox" id="tip">笔尖</label><button id="pen-reset">重置笔触</button>
  </div>
  <div class="pen-tools" id="brush-tools">
    <label><input id="brush-on" type="checkbox">变宽笔锋</label>
    <label>笔宽来源 <select id="brush-mode"><option value="auto">自动</option><option value="pressure">压感</option><option value="speed">速度</option><option value="uniform">等宽</option></select></label>
    ${[['taper','起收锋',.5],['amount','宽度响应',1],['smooth','信号平滑',1]].map(([id,label,max])=>`<label>${label} <input id="brush-${id}" type="range" min="0" max="${max}" step="0.01"><output id="brush-${id}-value"></output></label>`).join('')}
    <span id="brush-source" role="status"></span>
  </div>
  <div id="sketch-bar" hidden><div class="pen-tools"><label>下一笔 <select id="swatch"><option value="1">松墨</option><option value="2">朱砂</option><option value="3">湖蓝</option><option value="4">琥珀</option></select></label><button id="undo">撤回一笔</button><button id="redo">重做</button><button class="dark" id="replay">回放笔迹</button><button id="open-sketch">打开手绘配方</button><input type="file" hidden id="sketch-file" accept=".json,application/json"><span id="strokes" class="mono" role="status"></span></div></div>
</div>`;
export const sketchStyle=`
#brush-tools{margin:10px 0;color:#214a40;background:#e5f0ea;padding:10px 12px;border-radius:10px}#brush-tools :disabled{opacity:.48}#brush-source{font-size:12px}#brush-tools label{max-width:100%}
#scenes{flex-wrap:wrap;gap:2px}#scenes button:last-child{color:#90391f}#scenes button:last-child[aria-pressed=true]{color:#712b13;background:#f8daca}
#pen-row{margin:0 0 15px;border-top:1px solid var(--line);padding-top:8px}.pen-tools,.pen-tools label{display:flex;align-items:center;gap:9px}.pen-tools{flex-wrap:wrap;gap:10px 22px;font-size:13px}.pen-tools label{white-space:nowrap}.pen-tools output{font:12px ui-monospace,monospace;min-width:39px}.pen-tools input[type=range]{width:110px;flex:none;background:#a5b9b3;accent-color:#235e57}.pen-tools input[type=range]::-webkit-slider-thumb{background:#20584f}.pen-tools input[type=checkbox]{accent-color:#20584f}.pen-tools button{font-size:12px;border:1px solid var(--line)}.pen-tools button:disabled{opacity:.42;cursor:default}.pen-tools select{font:inherit;padding:5px;border:1px solid var(--line);border-radius:6px;background:transparent;color:inherit}#sketch-bar{margin-top:9px}#paper{position:relative;user-select:none}#paper.sketch{touch-action:none;cursor:crosshair}#paper.sketch:after{content:attr(data-tip);pointer-events:none;position:absolute;inset:0;display:grid;place-content:center;color:#637976;font-size:clamp(13px,2vw,18px)}#paper.sketch svg{pointer-events:none}
@media(max-width:740px){.flex{flex-wrap:wrap}#scenes{width:100%;margin-top:4px}#scenes button{flex:1;white-space:nowrap;padding:6px 4px;font-size:12px}.pen-tools{gap:7px 12px;font-size:12px}.pen-tools input[type=range]{width:76px}.pen-tools label{gap:5px}.pen-tools output{min-width:35px}#shots button{min-width:55px;white-space:normal}#shots{overflow-x:auto}}
`;

export function attachSketch({jobs,scene,measure,lineScene,pause,seek,start,draw,sound,mixControls}){
  const $=id=>document.getElementById(id),paper=$('paper');
  const palette=['#F5EFDF','#193E3C','#C84834','#367DA4','#C28225'];
  const canvas={title:'手绘板',art:'@ink',width:1280,height:720,seed:427,loop:false,frames:120,fps:24,
    palette:palette.slice(),strokes:[],_ink:[],pen:{weight:1,noise:.25,ease:'original',tip:true,brush:{...brush.defaults}},
    shots:[{from:0,to:100,label:'运笔'},{from:100,to:120,label:'停留'}]};
  jobs.push({s:canvas,original:palette,draw:lineScene});
  const defaults=new Map(jobs.map(j=>[j.s,{weight:1,noise:0,ease:'original',tip:true,...j.s.pen}]));
  const keys=['weight','noise','ease','tip'];
  const undone=[],retained=new Map(),knobs=['mode','taper','amount','smooth'];let active=null;
  $('brush-on').onchange=e=>{
    const s=scene();s.pen={...s.pen};
    if(e.target.checked)s.pen.brush={...(retained.get(s)??brush.defaults)};
    else{retained.set(s,s.pen.brush);delete s.pen.brush;}
    controls();draw();
  };
  for(const k of knobs)$('brush-'+k).oninput=e=>{
    const s=scene();if(!s.pen?.brush)return;
    s.pen.brush={...s.pen.brush,[k]:k==='mode'?e.target.value:e.target.valueAsNumber};controls();draw();
  };
  function controls(){
    const s=scene();$('pen-row').hidden=!s._ink;$('sketch-bar').hidden=s!==canvas;
    paper.classList.toggle('sketch',s===canvas);
    paper.setAttribute('aria-label',s===canvas?'手绘画布，按住鼠标或手指作画':s.title+'动画预览');
    paper.dataset.tip=s===canvas && !s.strokes.length?'按住拖动，画出第一笔':'';
    $('settings').disabled=s===canvas && !s.strokes.length;
    $('undo').disabled=!canvas.strokes.length;$('redo').disabled=!undone.length;
    $('replay').disabled=!canvas.strokes.length;
    $('strokes').textContent=`${canvas.strokes.length} / 64 笔`;
    $('hint').textContent=s===canvas?'画完后点「回放笔迹」。导出的 JSON 可以直接生成视频，离开前请保存。':s.art==='@ink'?'试调线宽与节奏，导出配方即可复现整段动画。SVG 和 PNG 只保存当前帧。':'点选色板试色，拖动时间轴定位。导出的配方需搭配 '+s.art+' 使用。';
    if(!s._ink)return;
    const pen={...defaults.get(s),...s.pen},style=s.pen?.brush;
    $('brush-on').checked=!!style;
    for(const k of knobs){
      const input=$('brush-'+k);input.disabled=!style;input.value=(style??retained.get(s)??brush.defaults)[k];
      if(k!=='mode')$('brush-'+k+'-value').textContent=input.valueAsNumber.toFixed(2);
    }
    const source=style&&s.strokes.length?brush.profile(s.strokes.at(-1),style).mode:null;
    $('brush-source').textContent=!style?'原始线条':source?'末笔：'+({speed:'按速度估算',pressure:'压感采样',uniform:'等宽基底'})[source]:'自动优先使用笔压，无笔压时按速度估算';
    for(const k of keys){if(k==='tip')$(k).checked=pen[k];else $(k).value=pen[k];}
    $('weight-val').textContent=Number(pen.weight).toFixed(2)+'×';$('noise-val').textContent=Number(pen.noise).toFixed(2);
  }
  for(const key of keys)$(key).oninput=()=>{
    const value=key==='tip'?$(key).checked:key==='ease'?$(key).value:$(key).valueAsNumber;
    scene().pen={...scene().pen,[key]:value};controls();draw();
  };
  $('pen-reset').onclick=()=>{retained.delete(scene());scene().pen=structuredClone(defaults.get(scene()));controls();draw();};
  function schedule(){
    const n=canvas.strokes.length,span=100-n;
    const total=canvas._ink.reduce((a,b)=>a+b.length,0);let sum=0;
    canvas.strokes.forEach((stroke,i)=>{stroke.start=i+Math.round(span*sum/total);sum+=canvas._ink[i].length;stroke.end=i+1+Math.round(span*sum/total);});
    controls();seek(119);
  }
  function sample(e){
    const r=paper.getBoundingClientRect();
    const pos=(x,bound)=>Math.round(10*Math.min(bound,Math.max(0,x*bound)))/10;
    return [pos((e.clientX-r.left)/r.width,1280),pos((e.clientY-r.top)/r.height,720)];
  }
  function append(e){
    if(!active||active.id!==e.pointerId)return;
    const pts=active.points,prev=pts.at(-1),p=sample(e);
    if(pts.length>=3000 || Math.hypot(prev[0]-p[0],prev[1]-p[1])<1.5)return;
    pts.push(p);
    active.time.push(Math.min(86400000,Math.max(active.time.at(-1),Math.round((e.timeStamp-active.epoch)*10)/10)));
    if(active.pressure)active.pressure.push(e.type==='pointerup'?active.pressure.at(-1):e.pressure);
    active.path.setAttribute('d','M'+pts.map(p=>p.join(' ')).join('L'));
  }
  paper.onpointerdown=e=>{
    if(scene()!==canvas||!e.isPrimary||e.button!==0||active||canvas.strokes.length>=64)return;
    e.preventDefault();seek(119);paper.setPointerCapture(e.pointerId);paper.dataset.tip='';
    const color=Number($('swatch').value),path=document.createElementNS('http://www.w3.org/2000/svg','path');
    for(const [key,val] of Object.entries({fill:'none',stroke:canvas.palette[color],'stroke-width':6*canvas.pen.weight,'stroke-linejoin':'round','stroke-linecap':'round'}))path.setAttribute(key,val);
    paper.querySelector('svg').append(path);
    active={id:e.pointerId,points:[sample(e)],color,path,epoch:e.timeStamp,time:[0],pressure:e.pointerType==='pen'?[e.pressure]:null};
  };
  paper.onpointermove=append;
  paper.onpointerup=e=>{
    if(active?.id!==e.pointerId)return;
    append(e);const {points,color,pressure,time}=active;active=null;
    if(points.length<2){controls();draw();return;}
    const left=80000-canvas._ink.reduce((a,b)=>a+b.size,0);
    try{const geometry=measure([points],false,left);canvas._ink.push(geometry);}
    catch(err){draw();$('strokes').textContent=err.message;return;}
    const measured=pressure&&pressure.some(v=>v>0&&v!==.5);
    canvas.strokes.push({id:'stroke-'+(1+canvas.strokes.length),points,time,...(measured?{pressure}:{}),width:6,color,ease:'linear'});
    undone.length=0;schedule();
  };
  paper.onpointercancel=paper.onlostpointercapture=e=>{if(active?.id===e.pointerId){active=null;controls();draw();}};
  $('undo').onclick=()=>{if(canvas.strokes.length){undone.push([canvas.strokes.pop(),canvas._ink.pop()]);schedule();}};
  $('redo').onclick=()=>{if(undone.length){const [b,m]=undone.pop();canvas.strokes.push(b);canvas._ink.push(m);schedule();}};
  $('replay').onclick=()=>{pause();seek(0);start();};
  // Only restore this pad's own plain coordinates. Do not import SVG markup, JS or rendered HTML.
  $('open-sketch').onclick=()=>{
    if(canvas.strokes.length){$('strokes').textContent='请先保存当前画稿，在新的放映页中打开配方。';return;}
    $('sketch-file').click();
  };
  $('sketch-file').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';if(!file)return;
    const ensure=ok=>{if(!ok)throw Error('不符合手绘板配方');};
    const num=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
    try{
      ensure(file.size<=8000000);
      const input=JSON.parse(await file.text()),p=input.pen;
      ensure(input.art==='@ink' && input.width===1280 && input.height===720 && input.seed===427 && input.frames===120 && input.fps===24);
      ensure(Array.isArray(input.palette)&&input.palette.length===5 && input.palette.every(c=>typeof c==='string'&&/^#[a-fA-F0-9]{6}$/.test(c)));
      ensure(num(p.weight,.3,2.5)&&num(p.noise,0,4)&&typeof p.tip==='boolean'&&['original','linear','out','smooth'].includes(p.ease));
      brush.validate(p.brush);sound.validate({...canvas,sound:input.sound});
      ensure(input.morph===undefined&&input.washes===undefined&&input.layers===undefined&&Array.isArray(input.strokes)&&input.strokes.length>0&&input.strokes.length<=64);
      let left=80000;const lines=[];
      const strokes=input.strokes.map((b,i)=>{
        ensure(b.id==='stroke-'+(i+1)&&Number.isInteger(b.color)&&num(b.color,1,4)&&b.width===6&&b.ease==='linear');
        ensure(Array.isArray(b.points)&&num(b.points.length,2,3000)&&b.points.every(q=>Array.isArray(q)&&q.length===2&&num(q[0],0,1280)&&num(q[1],0,720)));
        const m=measure([b.points],false,left);left-=m.size;lines.push(m);
        return {id:b.id,color:b.color,width:6,ease:'linear',points:b.points,...brush.channels(b)};
      });
      ensure(!canvas.strokes.length&&!active&&scene()===canvas);
      canvas.palette=input.palette;canvas.pen={weight:p.weight,noise:p.noise,tip:p.tip,ease:p.ease,...(p.brush?{brush:{...p.brush}}:{})};
      retained.delete(canvas);defaults.set(canvas,structuredClone(canvas.pen));
      canvas.strokes=strokes;canvas._ink=lines;undone.length=0;
      if(input.sound)canvas.sound=input.sound;else delete canvas.sound;
      mixControls.restoreInput();
      [...$('colors').children].forEach((c,i)=>{c.value=canvas.palette[i];c.title=c.value;});schedule();
    }catch{ $('strokes').textContent='未载入：请用空白手绘板打开本版导出的手绘配方。'; }
  };
  return {controls,isCanvas:()=>scene()===canvas};
}
