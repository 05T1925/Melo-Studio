import {join} from 'node:path';
import {writeFileSync} from 'node:fs';
import {pkg,resultDir} from './registry.mjs';
import {createTakes} from './takes.mjs';
import {picture} from './scene.mjs';
import {createCut} from './cut.mjs';
import {createSound} from './sound.mjs';
import {composite} from './composite.mjs';
import {plotInk,measure} from './ink.mjs';
import {createBrush} from './brush.mjs';
import {createTween} from './morph.mjs';
import {sampleCloud} from './particles.mjs';
import {createLens} from './lens.mjs';
import {createWeather} from './weather.mjs';
import {createField} from './field.mjs';
import {fontAssets} from './timeline.mjs';

// Only precompiled geometry and built-in renderers are embedded. Parameter
// edits cannot change the seed, path topology, particle count or clip timing.
function mount(spec,record,assets,engine){
  const $=s=>document.getElementById(s),put=(id,v)=>$(id).textContent=v;
  const api=createTakes(spec),state=()=>api.replay(record),{from,count,mode}=spec.range,{fps,width,height}=spec.doc,last=from+count-1;
  let table=state(),right=[...table.versions.keys()][1]??'base',left='base',params={...table.versions.get(right)};
  let focus=spec.range.frame,frame=focus,clip,active=null,refs=new Map(),saved=false;
  let raf=0,node=null,audio=null,generation=0;
  const title=id=>id==='base'?'原稿':id,tag=f=>'F'+String(f).padStart(3,'0');
  const clock=f=>`${((f-from)/fps).toFixed(2)} s`;
  const show=s=>put('status',s),fail=e=>show(e.message);
  const run=fn=>async()=>{try{await fn();}catch(e){fail(e);}};
  const button=(text,fn)=>{const b=document.createElement('button');b.textContent=text;b.onclick=run(fn);return b;};
  const options=(el,entries,value)=>{el.replaceChildren(...entries.map(([v,label])=>new Option(label,v)));el.value=value;};
  function build(values){
    const doc=api.patch(values),bank=Object.create(null);
    for(const [i,c] of doc.clips.entries()){
      if(bank[c.source])continue;
      const job=assets[spec.doc.clips[i].source],raw=doc.sources[c.source];
      const s={...raw,seconds:raw.frames/raw.fps,...job.extra};
      if(s.lens)s._rig=optics.compile(s);if(s.layers)engine.attach(s);
      bank[c.source]={s,width,height,draw:job.draw};
    }
    return {bank,timeline:cut.layout(doc,bank),doc};
  }
  let original=build(table.versions.get(left)),draft=build(params);
  const svg=(q,f)=>picture({_edit:q},null,f,plotInk,sampleCloud,optics,weather);
  function draw(){
    const sources=api.points(frame);
    put('frame',tag(frame));$('scrub').value=frame;
    put('local',clock(frame)+'  ·  '+sources.map(q=>q.clip+' / '+q.source+' · '+tag(q.local)).join('  +  '));
    const a=svg(original,frame),b=svg(draft,frame);
    $('before').src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(a);
    $('after').src=a===b?$('before').src:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(b);
    put('same',a===b?'此帧画面相同':'同帧对照');
  }
  function stop(){
    generation++;cancelAnimationFrame(raf);raf=0;
    if(node){node.onended=null;node.stop();node.disconnect();node=null;}
    put('play','播放');
  }
  function seek(f,follow=true){
    stop();focus=frame=Math.min(last,Math.max(from,Math.round(f)));draw();
    const points=api.points(frame);if(follow&&!points.some(q=>q.clip===clip))fields(points.at(-1).clip);
  }
  function animate(start,end,clock){
    put('play','暂停');
    function tick(){const next=Math.min(end,start+Math.floor(clock()*fps));if(next!==frame){frame=next;draw();}if(frame<end)raf=requestAnimationFrame(tick);else{raf=0;put('play','播放');}}
    tick();
  }
  $('play').onclick=()=>{if(raf||node){stop();return;}const t=performance.now();animate(frame===last?from:frame,last,()=>(performance.now()-t)/1000);};
  async function listen(q){
    stop();const ticket=generation;
    audio??=new AudioContext();await audio.resume();if(ticket!==generation)return;
    const start=Math.max(from,focus-Math.floor(fps*.5)),n=Math.min(last-start+1,2*fps);
    const {pcm,report}=cut.mix(q.timeline,q.bank,start,n),buf=audio.createBuffer(2,report.samples,report.rate);
    for(let i=0;i<2;i++){const data=buf.getChannelData(i);for(let k=0;k<data.length;k++)data[k]=pcm[k*2+i]/32768;}
    const t=audio.currentTime;node=audio.createBufferSource();node.buffer=buf;node.connect(audio.destination);
    node.onended=()=>{if(generation===ticket){node.disconnect();node=null;seek(focus,false);}};node.start(t);
    animate(start,start+n-1,()=>audio.currentTime-t);
  }
  $('aud-a').onclick=run(()=>listen(original));$('aud-b').onclick=run(()=>listen(draft));
  $('listen').hidden=mode!=='synth';$('prev').onclick=()=>seek(frame-1);$('next').onclick=()=>seek(frame+1);
  $('scrub').min=from;$('scrub').max=last;$('scrub').oninput=e=>seek(+e.target.value);
  $('wipe').oninput=e=>$('viewer').style.setProperty('--split',e.target.value+'%');
  $('viewer').style.aspectRatio=width+'/'+height;
  document.addEventListener('keydown',e=>{if(e.target.matches('input,select,textarea')||e.metaKey||e.ctrlKey||e.altKey)return;
    if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();seek(frame+(e.key==='ArrowLeft'?-1:1));}});
  const delta=()=>api.fields.filter(f=>params[f.key]!==table.versions.get(right)[f.key]);
  function changes(){
    const src=table.versions.get(left),diff=api.fields.filter(f=>params[f.key]!==src[f.key]);
    put('a',title(left));put('b',title(right)+(delta().length?' · 草稿':''));put('n',diff.length+' 处差异');
    $('changes').replaceChildren(...diff.map(f=>{const b=button(f.clip+' · '+f.label+'    '+src[f.key]+' → '+params[f.key],()=>visit(f.clip));b.title=f.key;return b;}));
    if(!diff.length)put('changes','尚无差异。调整右侧参数后，再保存为候选。');
    $('branch').disabled=!delta().length;$('adopt').disabled=!!delta().length||table.selected===right;
    $('undo').disabled=!table.back||!!delta().length;$('export').disabled=!!delta().length;
    $('journal').disabled=!!delta().length;$('right').disabled=!!delta().length;
    put('dirty',delta().length?delta().length+' 处未存入分支':saved?'历史待导出':'配方已载入');
  }
  function fields(id){
    clip=id;$('shot').value=id;
    const sliders=[],colors=[];
    for(const f of api.fields.filter(f=>f.clip===id)){
      const label=document.createElement('label'),name=document.createElement('span'),input=document.createElement('input'),value=document.createElement('output');
      name.textContent=f.label;input.dataset.key=f.key;input.title=f.key;input.setAttribute('aria-label',f.label);
      if(f.min===null){input.type='color';label.append(input);colors.push(label);}
      else{input.type='range';input.min=f.min;input.max=f.max;input.step='any';label.append(name,input,value);sliders.push(label);}
      input.value=params[f.key];value.textContent=Number(params[f.key]).toFixed(2);
      input.oninput=run(()=>{
        stop();const v=f.min===null?input.value:+Number(input.value).toFixed(2);
        const next={...params,[f.key]:v};try{draft=build(next);}catch(e){input.value=params[f.key];throw e;}
        params=next;value.textContent=v;changes();draw();
      });
    }
    $('params').replaceChildren(...sliders);$('swatches').replaceChildren(...colors);
    const shot=api.visible.find(q=>q.id===id);put('span',shot.source+' / '+tag(shot.start)+' – '+tag(shot.end-1));
  }
  function visit(id){
    const s=api.visible.find(q=>q.id===id);fields(id);
    if(frame<s.start||frame>=s.end)seek(Math.min(last,Math.max(from,s.start+Math.floor(s.length/2))),false);
  }
  options($('shot'),api.visible.map(s=>[s.id,s.label+' · '+s.id]),api.visible[0].id);
  $('shot').onchange=e=>visit(e.target.value);
  function highlight(q,jump=true){
    active=q;put('opinion',q.opinions.map(o=>o.reviewer+' · '+o.text).join('\n'));
    const ref=record.events.find(e=>e.id===right)?.links.find(l=>l.group===q.id);
    if(jump&&(q.frame!==null||ref))seek(q.frame??ref.frame);else stop();
    put('link',refs.has(q.id)?'取消关联':q.frame===null?'手动参照当前帧':'关联此待办');
    $('link').disabled=q.verified;
    put('where',q.frame!==null?'定位到 '+tag(q.frame):ref?'此候选手动参照 '+tag(ref.frame):'未定位 · 请先选帧，原批注不变');
    for(const b of $('issues').children)b.setAttribute('aria-pressed',b.dataset.group===q.id);
  }
  $('issues').replaceChildren(...spec.issues.map(q=>{
    const b=button(q.id.toUpperCase()+'  '+(q.frame===null?'待定位':tag(q.frame))+(q.blocked?' · 分歧':''),()=>highlight(q));b.dataset.group=q.id;return b;
  }));$('review').hidden=!spec.issues.length;
  $('link').onclick=()=>{
    if(refs.has(active.id))refs.delete(active.id);else refs.set(active.id,active.frame===null?frame:null);
    put('linked',[...refs].map(([k,f])=>k+(f===null?'':' @ '+tag(f))).join(' / '));highlight(active,false);
  };
  function refresh(){
    stop();const items=[...table.versions.keys()].map(id=>[id,title(id)]);
    options($('right'),items,right);options($('left'),items,left);
    put('selected',title(table.selected));put('count',items.length-1+' 份候选');
    params={...table.versions.get(right)};draft=build(params);original=build(table.versions.get(left));
    refs.clear();put('linked','');$('reason').value='';$('new-id').value='';
    const rows=record.events.map(e=>{const p=document.createElement('p');p.textContent=(e.op==='add'?e.parent+' → '+e.id:e.op==='use'?'选用 '+e.id:'回退到 '+e.id)+'　'+e.reason;
      if(e.links?.length)p.textContent+='　'+e.links.map(l=>l.group+' / '+tag(l.frame)+(l.manual?' 手动':'')).join('，');return p;});
    $('history').replaceChildren(...rows.reverse());fields(clip??api.points(frame).at(-1).clip);changes();draw();
    if(active)highlight(active,false);
  }
  $('left').onchange=e=>{stop();left=e.target.value;original=build(table.versions.get(left));changes();draw();};
  $('right').onchange=e=>{right=e.target.value;refresh();};
  $('reset').onclick=()=>{refresh();show('已还原右侧草稿，保存的分支未改动。');};
  function append(op){
    const id=op==='add'?$('new-id').value.trim():right;
    const next=api.append(record,{op,id,parent:right,reason:$('reason').value.trim(),edits:delta().map(f=>({key:f.key,to:params[f.key]})),links:[...refs].map(([group,frame])=>({group,frame}))});
    if(new Blob([JSON.stringify(next,null,2)+'\n']).size>4194304)throw Error('候选历史超过 4 MiB');
    table=api.replay(next);record=next;saved=true;right=op==='add'?id:table.selected;refresh();show('已记录在本页，请导出历史以便继续编辑。');
  }
  $('branch').onclick=run(()=>append('add'));$('adopt').onclick=run(()=>append('use'));$('undo').onclick=run(()=>append('undo'));
  function save(value,name){const a=document.createElement('a');a.download=name+'.json';a.href=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)+'\n'],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);}
  $('export').onclick=()=>save(draft.doc,right+'-recipe');$('journal').onclick=()=>{save(record,'takes');saved=false;changes();show('已请求下载候选历史，请确认文件已保存。');};
  window.addEventListener('beforeunload',e=>{if(saved||delta().length){e.preventDefault();e.returnValue='';}});
  put('title',spec.doc.title);put('format',width+' × '+height+'　/　'+fps+' fps　/　'+count+' 帧');put('end',tag(last));
  refresh();const initial=spec.issues.find(q=>q.frame===focus);if(initial)highlight(initial);else if(spec.issues.length){$('link').disabled=true;put('opinion','选择意见，回到对应的素材帧。');}
}

export function workbench({spec,record,job}){
  const literal=x=>JSON.stringify(x).replaceAll('<','\\u003c');
  const bank=job.s._edit.bank,assets=Object.entries(bank).map(([key,{s,draw}])=>{
    const extra={_ink:s._ink,_morph:s._morph,_cloud:s._cloud};
    return `${literal(key)}:{extra:${literal(extra)},draw:(${String(draw)})}`;
  });
  const font=Object.values(bank).some(j=>j.s.layers)?fontAssets():{factory:'null',script:'',credits:''};
  const code=`const createTakes=${createTakes},sound=(${createSound})(),cut=(${createCut})(sound),composite=${composite},brush=(${createBrush})(),pose=(${createTween})(${measure}),plotInk=${plotInk},sampleCloud=${sampleCloud},optics=(${createLens})(),weather=(${createWeather})((${createField})()),picture=${picture};
  (${mount})(${literal(spec)},${literal(record)},{${assets.join(',')}},${font.factory});`;
  if(/<\/script/i.test(code)||Buffer.byteLength(code)>64*1024*1024)throw Error('候选页超出独立预览限制');
  const html=`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'"><title>候选对比台 · Melo Studio</title><style>
  *{box-sizing:border-box}body{margin:0;background:#10191f;color:#f4f0e5;font:14px/1.6 system-ui,"PingFang SC",sans-serif;--sea:#9cddce;--dim:#adc1c7;--line:#30414b;--gold:#ffcc89;color-scheme:dark}main{max-width:1480px;margin:auto;padding:20px clamp(12px,3.5vw,58px)}header,.row,.line,nav{display:flex;align-items:center;gap:9px;flex-wrap:wrap}.line,header{justify-content:space-between}header{border-bottom:1px solid var(--line);padding-bottom:14px}b{font-weight:600}header b{letter-spacing:.17em;font-size:13px}strong{color:var(--sea)}small,.muted,footer{color:var(--dim);font-size:12px}h1{font:500 clamp(21px,2vw,34px)/1.45 Georgia,"Songti SC",serif;margin:0}h2{font-size:15px;margin:0}h3{font-weight:500;font-size:13px;color:var(--sea);margin:0}.head{margin:20px 0 16px}.grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(294px,29%);gap:20px;align-items:start}.grid>*{min-width:0}section,aside{padding:17px;border:1px solid var(--line);border-radius:14px;background:#17242c;min-width:0}section+section{margin-top:14px}input,button,select,textarea{min-width:0;max-width:100%;font:inherit;border-radius:8px;padding:7px 10px;color:inherit;background:#101c24;border:1px solid #3e545d;accent-color:var(--sea)}button,select,summary,input[type=range],input[type=color]{cursor:pointer}button{font-size:13px}button:hover:enabled,button[aria-pressed=true]{color:var(--sea);border-color:var(--sea)}button:disabled{opacity:.48;cursor:default}.primary,.primary:hover:enabled{background:var(--sea);border-color:var(--sea);color:#0d2628;font-weight:650}:focus-visible{outline:2px solid var(--gold);outline-offset:3px}nav{justify-content:space-between;margin-bottom:12px}nav label{display:flex;align-items:center;gap:7px;min-width:0}nav select{max-width:170px}#viewer{position:relative;overflow:hidden;border:1px solid #485967;border-radius:10px;background:#04090e;isolation:isolate;--split:50%;width:100%;max-height:none}#viewer img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}#after{clip-path:inset(0 0 0 var(--split))}#bar{position:absolute;left:var(--split);height:100%;top:0;border-left:1px solid #fffbebd9}#bar:after{content:'‹  ›';position:absolute;top:50%;transform:translate(-50%,-50%);width:32px;height:32px;display:grid;place-items:center;border-radius:50%;color:#142029;background:#f3eedf;font-size:19px;font-weight:bold}#wipe{margin:0;position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:ew-resize}#viewer:focus-within{outline:2px solid var(--sea)}#a,#b{position:absolute;top:10px;left:10px;padding:4px 10px;color:#fff;border-radius:6px;font-size:12px;background:#0d1b23c9;max-width:42%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#b{left:auto;right:10px;color:var(--gold)}.rail{display:flex;align-items:center;gap:12px;margin:14px 0 8px;font:13px monospace}.rail input{flex:1;padding:0}.rail b{color:var(--gold)}#local{overflow-wrap:anywhere;margin:6px 0 0;display:block;font:12px/1.6 monospace;color:var(--dim)}#params label{display:grid;grid-template-columns:5em minmax(0,1fr) 3em;align-items:center;min-height:33px;font-size:13px}#params input{width:100%;padding:0;margin:0}output{color:var(--sea);font:13px monospace;text-align:right}#swatches{display:flex;gap:7px;flex-wrap:wrap;margin-top:9px}#swatches input{padding:0;border-radius:5px;overflow:hidden;width:30px;height:30px;border:0;background:none}#swatches input::-webkit-color-swatch-wrapper{padding:0}#swatches input::-webkit-color-swatch{border:1px solid #ffffff48;border-radius:6px}#issues,#changes{display:flex;gap:6px;flex-wrap:wrap;margin:12px 0}#changes button{font-size:12px}#opinion{white-space:pre-line;overflow-wrap:anywhere}#history{overflow-wrap:anywhere;max-height:250px;overflow:auto;font-size:13px;color:var(--dim)}#reason,#new-id{width:100%;margin:5px 0}textarea{resize:vertical}hr{border:0;border-top:1px solid var(--line);margin:15px 0}#status,#linked{color:var(--gold);font-size:12px;display:block}#status{margin-top:8px}#span{display:block;margin:8px 0}footer{margin:20px 0 6px}pre{white-space:pre-wrap;overflow-wrap:anywhere}details{margin-top:14px}summary{color:var(--sea)}[hidden]{display:none!important}
  @media(max-width:920px){.grid{grid-template-columns:minmax(0,1fr);gap:14px}nav select{max-width:130px}}@media(max-width:560px){main{padding:12px}section,aside{padding:12px}nav label{flex:1;min-width:110px}nav select{max-width:85px;flex:1}#same{display:none}.row{gap:5px}button{padding:7px 9px}#a,#b{top:5px;font-size:11px;padding:2px 6px}.head{margin:13px 0}#bar:after{height:26px;width:26px;font-size:16px}#format{display:block}}
  </style></head><body><main><header><div class="row"><svg width="33" height="26" viewBox="0 0 33 26" fill="none" stroke="#9cddce" stroke-width="2.5"><path d="M2 23V8l7 9 7-13 7 13 7-9v15"/><path d="M10 24l6-11 6 11"/></svg><b>MELO STUDIO</b><small> / 候选对比台</small></div><div class="row"><small id="count"></small><button id="journal" class="primary">导出历史</button></div></header>
  <div class="line head"><div><h1 id="title"></h1><small id="format"></small></div><div>当前选用　<strong id="selected"></strong></div></div>
  <div class="grid"><div><section><nav><label>左侧 <select id="left"></select></label><small id="same"></small><label>右侧 <select id="right"></select></label></nav>
  <div id="viewer"><img id="before" alt="左侧参考帧"><img id="after" alt="右侧试调帧"><div id="bar"></div><span id="a"></span><span id="b"></span><input type="range" id="wipe" aria-label="拖动分界线看前后差异" value="50"></div>
  <div class="rail"><b id="frame"></b><input type="range" id="scrub" aria-label="总片帧"><span id="end"></span></div><div class="line"><div class="row"><button id="prev" aria-label="上一帧">−1</button><button id="play">播放</button><button id="next" aria-label="下一帧">+1</button></div><div id="listen" class="row"><button id="aud-a">试听左侧</button><button id="aud-b">试听右侧</button></div></div><span id="local"></span><small>拖动画面分界线对照。试听从定位点前半秒开始，最长两秒，结束回到定位点。</small></section>
  <section id="review"><div class="line"><h2>会审待办</h2><small id="where"></small></div><div id="issues"></div><p id="opinion"></p><div class="row"><button id="link">关联此待办</button><small id="linked"></small></div></section>
  <section><div class="line"><h2>参数对照</h2><strong id="n"></strong></div><div id="changes"></div><details><summary>分支与选用记录</summary><div id="history"></div></details></section></div>
  <aside><div class="line"><h2>试调右侧</h2><button id="reset">重置草稿</button></div><hr><div class="line"><h3>镜头</h3><select aria-label="编辑镜头" id="shot"></select></div><small id="span"></small><div id="params"></div><div id="swatches"></div><hr>
  <div class="line"><h2>保存与选用</h2><small id="dirty"></small></div><input id="new-id" maxlength="32" placeholder="新候选编号，例如 dusk-01" aria-label="新候选编号"><textarea id="reason" rows="2" maxlength="360" placeholder="修改、选用或回退的依据" aria-label="操作依据"></textarea>
  <div class="row"><button id="branch" class="primary">另存候选</button><button id="adopt">选用右侧</button><button id="undo">回退选择</button></div><span id="status" role="status">操作只保存在本页内存。离开前请导出历史。</span><hr><button id="export">导出右侧配方</button><p class="muted">先保存草稿，再切换右侧。编号以小写字母开头，可含数字、连字符。选用不等于审片通过。</p></aside></div>
  <footer>MELO STUDIO　/　${pkg.version}　·　离线母版预览，非成片解码。重新打开请配合原交件、相同会审及导出的历史。${font.credits?`<details><summary>字体许可</summary><pre>${font.credits}</pre></details>`:''}</footer></main>${font.script}<script>${code}</script></body></html>`;
  const file=join(resultDir('workbench'),'takes.html');writeFileSync(file,html,{flag:'wx'});return {file,base:spec.base,candidates:record.events.filter(e=>e.op==='add').length};
}
