import {createAnnotations} from './annotations.mjs';

const markup=`<style>
#ann-tabs{display:flex;gap:4px;background:#e9eee6;padding:4px;border-radius:10px;margin:0 0 13px}#ann-tabs button{flex:1;border:none;font-weight:600;min-width:0}#ann-tabs button[aria-pressed=true]{background:#fffef9;color:#1e4a40;box-shadow:0 1px 4px #13382820}#ann-panel{font-size:13px;min-width:0;overflow-wrap:anywhere}#ann-panel button,#ann-panel select{font:inherit;padding:6px 9px}#ann-panel button:hover{border-color:#327869}#ann-panel .hot{color:#fff;background:#185a4e;border-color:#185a4e}#ann-panel .hot:hover{background:#124238}#ann-panel .row{gap:6px}#ann-panel textarea,#ann-panel input:not([type=file]){border:1px solid var(--line);border-radius:8px;width:100%;max-width:100%;padding:8px 9px;font:inherit;color:inherit;background:#fff;resize:vertical;cursor:text}#ann-panel textarea:focus-visible,#ann-panel input:focus-visible{outline:2px solid #f39154;outline-offset:2px}#ann-panel textarea{margin:6px 0 0;display:block;min-height:60px}.ann-tools{margin:9px 0}#ann-count{line-height:1.7;font-weight:600}#ann-panel small{font-size:12px}#ann-msg{white-space:pre-line;color:#4d645f;margin:8px 0;line-height:1.5;font-size:12px}#ann-msg[data-error=true]{color:#9d402d;font-weight:600}#ann-alert{font-size:12px;color:#8b4d19}.ann-bar{border-bottom:1px solid var(--line);padding-bottom:9px;margin-bottom:10px}#ann-list{display:grid;gap:5px;max-height:257px;overflow:auto;overscroll-behavior:contain;padding:3px}#ann-list button{display:grid;text-align:left;gap:4px;width:100%;background:#fcfcf7;color:var(--ink);padding:8px 9px}#ann-list button[aria-pressed=true]{background:#e5f4ee;border-color:#459381;color:#153e37}#ann-list button b{font-weight:550;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;white-space:pre-wrap}#ann-list span{font:11px ui-monospace,monospace;color:#4b625a}#ann-list em{font-style:normal;font-size:11px;line-height:1.6;color:#855027}#ann-list em[data-ok=true]{color:#196844}#ann-detail,#ann-editor{border-top:1px solid var(--line);padding-top:12px;margin-top:12px}#ann-body{white-space:pre-wrap;line-height:1.65;margin:6px 0}#ann-links button{padding:5px 7px;font-size:12px}#ann-links{margin-bottom:9px}#ann-diff{margin-top:9px;white-space:pre-line;background:#eff3eb;padding:9px 10px;color:#264943;line-height:1.7;font-size:12px;border-radius:8px}#ann-log{max-height:160px;overflow:auto;margin:6px 0;padding-left:22px}#ann-log li{border-left:2px solid #aad2c2;padding:4px 0 5px 7px;white-space:pre-line;font-size:12px}#ann-detail summary{font-size:12px;color:#477168;margin-top:8px}#ann-ops,#ann-reset{margin-top:7px}#ann-actions{margin-top:10px}#ann-bounds{margin:8px 0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}#ann-bounds label{font-size:12px;color:#425d53}#ann-bounds input{margin-top:3px}#ann-layer{position:absolute;z-index:3;pointer-events:none;overflow:hidden;touch-action:auto}#ann-layer.active{pointer-events:auto;cursor:crosshair;touch-action:none;box-shadow:inset 0 0 0 2px #ffbc71}#ann-layer .box{position:absolute;border:2px solid #ffaf48;outline:1px solid #29160e75;background:#ffb05516;box-shadow:0 1px 4px #0004;pointer-events:none}#ann-layer .box.selected{border-color:#ff6835;background:#ff68351b}#ann-layer .box span{position:absolute;left:-1px;top:-1px;min-width:21px;text-align:center;font:600 11px/20px ui-monospace,monospace;color:#142824;background:#ffbd76;border-radius:0 0 5px 0}#ann-rail{height:26px;position:relative;margin:0 12px 5px}#ann-rail button{position:absolute;top:3px;transform:translateX(-50%);padding:0;height:21px;min-width:21px;border-radius:7px 7px 7px 0;border:1px solid #e6c39b;background:#ffe3bd;color:#5d3818;font:11px ui-monospace,monospace}#ann-rail button[aria-pressed=true]{z-index:2;background:#ea622d;border-color:#d24610;color:white}#ann-rail button[data-verified=true]{background:#206655;color:#fff;border-color:#185542}#ann-rail button:hover{z-index:3}#ann-layer-note{position:absolute;top:10px;left:12px;z-index:4;background:#102b26ed;color:#ffe8c5;font-size:12px;border-radius:6px;padding:5px 9px;pointer-events:none}.ann-primary{font-weight:650}#ann-heading{display:flex;align-items:center;gap:6px;flex-wrap:wrap}#ann-filter{max-width:48%}#ann-locked{color:#8a401e;font-size:12px}.ann-float{margin:7px 0}#ann-tech[hidden],#ann-detail[hidden],#ann-editor[hidden]{display:none!important}#ann-panel details{border-bottom:1px solid var(--line);padding-bottom:8px}#ann-panel button[aria-pressed=true]:disabled{opacity:.9}#ann-panel button:disabled{cursor:default}#ann-import{display:none}
@media(min-width:971px){.layout:has(#ann-panel:not([hidden])){grid-template-columns:minmax(0,1fr) minmax(325px,31%)}}@media(max-width:970px){.layout:has(#ann-panel:not([hidden]))>section{margin-bottom:0}#ann-list{max-height:218px;grid-template-columns:repeat(2,minmax(0,1fr))}#ann-list button{min-width:0}#ann-layer-note{max-width:94%;top:4px;left:5px}}@media(max-width:520px){#ann-list{grid-template-columns:minmax(0,1fr)}#ann-panel button{font-size:12px}#ann-heading{width:100%}#ann-rail{margin:0 10px}.ann-tools{gap:4px}}
</style>
<div id="ann-tabs" role="group" aria-label="侧栏视图"><button id="ann-review" aria-pressed="true">审片批注</button><button id="ann-summary" aria-pressed="false">技术验收</button></div>
<section id="ann-panel" aria-label="批注与修订">
  <div class="row space"><strong id="ann-count"></strong><select aria-label="筛选批注" id="ann-filter"><option value="all">全部批注</option><option value="open">未复核</option><option value="fixed">已修订</option><option value="unplaced">需定位</option><option value="verified">已复核</option></select></div>
  <div class="row ann-tools"><button id="ann-new" class="hot">＋ 新建批注</button><button id="ann-load">导入</button><button id="ann-save">导出批注</button><input id="ann-import" type="file" accept="application/json,.json" aria-label="批注 JSON"></div>
  <div id="ann-alert"></div><div id="ann-msg" role="status"></div>
  <div id="ann-editor" hidden>
    <div class="row space"><b id="ann-at"></b><select id="ann-category" aria-label="批注分类"></select></div>
    <label><textarea id="ann-text" maxlength="600" rows="3" placeholder="记录这一帧需要关注的地方" aria-label="批注内容"></textarea></label>
    <div class="row ann-float"><button id="ann-draw" aria-pressed="false">框选区域</button><button id="ann-full">恢复整帧</button></div>
    <small id="ann-help">默认整帧。可拖框或填写相对画面的百分比。</small>
    <div id="ann-bounds" hidden><label>左侧 %<input aria-label="左侧百分比" id="ann-x" type="number" min="0" max="100" step="any"></label><label>顶部 %<input aria-label="顶部百分比" id="ann-y" type="number" min="0" max="100" step="any"></label><label>宽度 %<input aria-label="宽度百分比" id="ann-w" type="number" min="0" max="100" step="any"></label><label>高度 %<input aria-label="高度百分比" id="ann-h" type="number" min="0" max="100" step="any"></label></div>
    <div class="row ann-tools"><button id="ann-add" class="hot">保存批注</button><button id="ann-cancel">取消</button></div>
  </div>
  <div id="ann-list" aria-label="批注列表"></div>
  <div id="ann-detail" hidden>
    <div id="ann-heading"><b id="ann-name"></b><span id="ann-state"></span></div><p id="ann-body"></p>
    <div id="ann-links" class="row"></div><small id="ann-where"></small>
    <div class="row" id="ann-candidates"></div><div id="ann-diff"></div><button id="ann-pair" class="ann-float" hidden>对照上一版</button>
    <details><summary id="ann-history">操作记录</summary><ol id="ann-log"></ol></details>
    <div id="ann-actions"><small id="ann-locked"></small><textarea id="ann-reason" aria-label="操作依据" rows="2" maxlength="400" placeholder="填写修订、复核或重定位依据"></textarea><div id="ann-ops" class="row"></div></div>
  </div>
  <small class="muted" style="display:block;margin-top:12px">只在本页内编辑，请导出 JSON 留存。技术验收通过不等于批注已复核。</small>
</section>
<div id="ann-layer" aria-hidden="true"></div><span id="ann-layer-note" hidden></span><div id="ann-rail" aria-label="批注帧定位"></div>`;

function mountAnnotations(list,api,seed,report){
  const $=id=>document.getElementById(id),a=id=>$('ann-'+id),put=(id,value)=>{a(id).textContent=value;};
  const create=(tag,value)=>{const node=document.createElement(tag);if(value!==undefined)node.textContent=value;return node;};
  const btn=(label,fn)=>{const b=create('button',label);b.onclick=fn;return b;};
  const aside=document.querySelector('aside'),tech=create('div'),film=$('film'),figure=film.parentElement,layer=a('layer');
  tech.id='ann-tech';tech.append(...aside.childNodes);aside.append(a('tabs'),a('panel'),tech);
  figure.append(layer,a('layer-note'));document.querySelector('.strip').after(a('rail'));
  const actions={open:'新建',bind:'手动定位',fixed:'标记已修订',verified:'确认复核',reopened:'退回修订'};
  const message=(s,bad=false)=>{put('msg',s);a('msg').dataset.error=String(bad);};
  let journal=api.validate(seed,list),dirty=false,selected=null,draft=null,drag=null;
  const currentIndex=()=>Array.from($('tabs').children).findIndex(t=>t.getAttribute('aria-pressed')==='true');
  const version=()=>list[currentIndex()];
  const now=()=>version().report.range.from+Number($('scrub').value);
  const find=id=>journal.items.find(item=>item.id===id);
  const tag=digest=>{const i=list.findIndex(v=>v.digest===digest);return i<0?'外部版本':'V'+String(i+1).padStart(2,'0');};
  const matches=()=>journal.items.map((note,i)=>({note,i,pos:api.locate(note,version())}));
  const active=()=>!a('panel').hidden;
  const fmt=x=>Number.isFinite(x)?x.toFixed(5):'—';
  const pts=['x','y','w','h'];
  const markDirty=()=>{dirty=true;put('alert','有未导出的改动');};
  function mode(on){
    a('panel').hidden=!on;tech.hidden=on;
    a('rail').hidden=!on||!a('rail').childElementCount;
    a('review').setAttribute('aria-pressed',String(on));a('summary').setAttribute('aria-pressed',String(!on));
    overlay();
  }
  a('review').onclick=()=>mode(true);a('summary').onclick=()=>mode(false);
  a('category').replaceChildren(...Object.entries(api.kinds).map(([id,name])=>new Option(name,id)));
  for(const key of ['reason','text'])a(key).onkeydown=e=>e.stopPropagation();
  function seek(f){
    if(f===null)return;
    film.pause();$('scrub').value=f-version().report.range.from;
    $('scrub').dispatchEvent(new Event('input',{bubbles:true}));
  }
  function switchTo(i,f){
    if(i!==currentIndex())$('tabs').children[i].click();
    seek(f);render();
  }
  function choose(id,jump=true){
    selected=id;const note=find(id),p=api.locate(note,version());
    a('reason').value='';film.pause();if(jump)seek(p.frame);render();
    message(p.frame===null?'未自动定位。请先对照原版，再指定当前版本的准确位置。':'已定位到 '+tag(version().digest)+' · F'+p.frame+'。');
  }
  function fit(){
    const {width,height}=version().report.meta,box=film.getBoundingClientRect(),parent=figure.getBoundingClientRect();
    const k=Math.min(box.width/width,box.height/height),w=width*k,h=height*k;
    Object.assign(layer.style,{width:w+'px',height:h+'px',left:(box.left-parent.left+(box.width-w)/2)+'px',top:(box.top-parent.top+(box.height-h)/2)+'px'});
  }
  function box(r,label,hot){
    if(!r)return;
    const b=create('div');b.className='box'+(hot?' selected':'');
    for(const [i,k] of ['left','top','width','height'].entries())b.style[k]=100*r[i]+'%';
    b.append(create('span',label));layer.append(b);
  }
  function overlay(){
    layer.replaceChildren();const f=now(),ready=draft&&draft.digest===version().digest&&draft.frame===f;
    layer.classList.toggle('active',Boolean(active()&&ready&&draft.area));
    a('layer-note').hidden=true;
    if(!active())return;
    if(draft){
      a('add').disabled=!ready;a('draw').disabled=!ready;
      if(ready&&draft.area){box(draft.rect,'+',true);put('layer-note','在画面内拖动选区');a('layer-note').hidden=false;}
      if(!ready)put('help','草稿仍绑定 '+tag(draft.digest)+' · F'+draft.frame+'。回到该帧后才能保存。');
      else put('help',draft.area?'拖动选区，或填写相对画幅的百分比。':'当前标记整帧，可切换到框选。');
      return;
    }
    const here=matches().filter(q=>q.pos.frame===f);
    for(const {note,i} of here)box(note.rect,i+1,note.id===selected);
    if(here.length){put('layer-note',here.map(q=>'#'+(q.i+1)).join(' · ')+'　'+here.length+' 条批注');a('layer-note').hidden=false;}
    const selectedNote=find(selected);
    if(selectedNote){
      const p=api.locate(selectedNote,version());
      for(const b of a('ops').children)b.disabled=b.dataset.op!=='bind'&&p.frame!==f;
      put('locked',p.frame===null?'先定位到正确帧，再写明原因并绑定。':p.frame!==f?'请回到 F'+p.frame+' 后再改变复核状态。':'');
    }
  }
  function drawRail(entries){
    const byFrame=new Map();
    for(const q of entries)if(q.pos.frame!==null){const f=q.pos.frame;if(!byFrame.has(f))byFrame.set(f,[]);byFrame.get(f).push(q);}
    a('rail').hidden=!active()||!byFrame.size;
    a('rail').replaceChildren(...Array.from(byFrame,([f,batch])=>{
      const chosen=batch.find(q=>q.note.id===selected)??batch[0];
      const b=btn(batch.length>1?batch.length+'条':String(chosen.i+1),()=>{mode(true);choose(chosen.note.id);});
      b.title='F'+f+' · '+batch.map(q=>q.note.text).join(' / ');b.setAttribute('aria-label',b.title);
      b.style.left=100*(f-version().report.range.from)/Math.max(1,version().rows.length-1)+'%';
      b.setAttribute('aria-pressed',String(chosen.note.id===selected));b.dataset.verified=String(batch.every(q=>q.pos.status==='verified'));return b;
    }));
  }
  function update(op){
    try{
      const reason=a('reason').value.trim(),item=find(selected),q=api.locate(item,version());
      if(op!=='bind'&&now()!==q.frame)throw Error('请先返回批注帧');
      film.pause();journal=api.update(journal,version(),selected,op,reason,now());
      markDirty();a('reason').value='';render();message(actions[op]+'已写入本版记录。');
    }catch(e){message(e.message,true);}
  }
  function details(){
    const item=find(selected);a('detail').hidden=!item||!!draft;if(!item||draft)return;
    const p=api.locate(item,version()),origin=item.events[0].anchor;
    put('name','#'+(journal.items.indexOf(item)+1)+' · '+api.kinds[item.category]);put('state',api.states[p.status]);a('state').className=p.status==='verified'?'pass':'warn';
    put('body',item.text);
    a('links').replaceChildren(...list.map((v,i)=>{
      const at=api.locate(item,v),b=btn(tag(v.digest)+' · '+(at.frame===null?'未定位':'F'+at.frame),()=>switchTo(i,at.frame));
      b.setAttribute('aria-pressed',String(i===currentIndex()));b.title=api.states[at.status];return b;
    }));
    const match={manual:'人工绑定',exact:'同源对应',original:'原始位置'}[p.match]??api.states[p.match];
    put('where',match+' · 原始 '+tag(origin.digest)+' F'+origin.frame+' · '+(item.rect?'框选区域':'整帧'));
    a('candidates').replaceChildren(...(p.candidates??[]).slice(0,8).map(f=>btn('查看候选 F'+f,()=>seek(f))));
    const saved=seed.items.find(q=>q.id===item.id),delta=report?.summary[currentIndex()]?.rows.find(q=>q.id===item.id);
    const prev=currentIndex()>0?api.locate(item,list[currentIndex()-1]):null;
    const valid=delta&&delta.frame===p.frame&&(!delta.previous||delta.previous.frame===prev?.frame)&&JSON.stringify(item.rect)===JSON.stringify(saved?.rect)&&JSON.stringify(item.events[0])===JSON.stringify(saved?.events[0]);
    a('pair').hidden=!prev||prev.frame===null||p.frame===null;
    const lines=[];
    if(p.frame===null)lines.push('无法确认对应关系，不沿用原版结论。');
    else if(valid&&delta.previous){
      const d=delta.previous;
      lines.push('对照上一版 F'+d.frame+' → F'+p.frame);
      if(d.visual)lines.push((item.rect?'区域':'整帧')+' RGB 均差 '+d.visual.mae.toFixed(3)+' / 255');
      lines.push('声音 RMS '+fmt(d.rmsBefore)+' → '+fmt(d.rmsAfter));
    }else if(valid&&delta.visual&&origin.digest!==version().digest)lines.push('对照原始位置 · RGB 均差 '+delta.visual.mae.toFixed(3));
    else if(origin.digest===version().digest)lines.push('原始批注。选择其他版本查看对应位置。');
    else lines.push('导出后使用 screen --notes 重新生成对照数据。');
    put('diff',lines.join('\n'));
    put('history','操作记录 · '+item.events.length);
    a('log').replaceChildren(...item.events.map(e=>create('li',tag(e.anchor.digest)+' F'+e.anchor.frame+' · '+actions[e.op]+(e.reason?'\n'+e.reason:''))));
    const ops=[...(api.transitions[p.status]??[])];if(origin.digest!==version().digest)ops.push('bind');
    a('ops').replaceChildren(...ops.map(op=>{const b=btn(op==='bind'?'绑定当前帧':actions[op],()=>update(op));b.dataset.op=op;if(op==='fixed'||op==='verified')b.className='hot';return b;}));
  }
  a('pair').onclick=()=>{
    const i=currentIndex(),note=find(selected),v=list[i-1];if(!v||!note)return;
    const p=api.locate(note,version()),prev=api.locate(note,v);if(prev.frame===null||p.frame===null)return;
    seek(p.frame);$('choice').value=String(i-1);
    $('choice').dispatchEvent(new Event('change',{bubbles:true}));
    // The ordinary comparator deliberately does not guess a replacement. Only
    // the explicit note action can align a manually bound pair of frames.
    if(prev.match==='manual'||p.match==='manual'){
      $('other').hidden=false;$('empty').hidden=true;
      $('other').currentTime=(prev.frame-v.report.range.from+.4)/v.report.meta.fps;
      $('peer-label').textContent='批注人工对齐 · '+tag(v.digest)+' F'+prev.frame;
    }
    message('左侧为当前版本，右侧为前一版。手工定位只适用于这一对帧。');fit();
  };
  function render(){
    const rows=matches(),filter=a('filter').value,hits=rows.filter(q=>filter==='all'||(filter==='open'?q.pos.status!=='verified':filter==='unplaced'?q.pos.frame===null:q.pos.status===filter));
    const done=rows.filter(q=>q.pos.status==='verified').length;
    put('count',tag(version().digest)+' · '+done+'/'+rows.length+' 已复核');put('review','批注 '+rows.length);
    a('new').disabled=a('load').disabled=!!draft;a('save').disabled=!rows.length||!!draft;
    a('editor').hidden=!draft;a('list').hidden=!!draft;a('filter').disabled=!!draft;
    a('list').replaceChildren(...hits.map(({note,i,pos})=>{
      const b=btn('',()=>choose(note.id)),top=create('span','#'+(i+1)+'　'+api.kinds[note.category]+'　'+(pos.frame===null?'—':'F'+pos.frame));
      const status=create('em',api.states[pos.status]);status.dataset.ok=String(pos.status==='verified');
      b.dataset.id=note.id;b.setAttribute('aria-pressed',String(selected===note.id));b.append(top,create('b',note.text),status);return b;
    }));
    if(!hits.length)put('list',rows.length?'该筛选下暂无批注。':'暂停在需要复看的位置，添加第一条批注。');
    const highlighted=a('list').querySelector('[aria-pressed=true]');
    if(highlighted){
      const container=a('list'),y=highlighted.getBoundingClientRect().top-container.getBoundingClientRect().top;
      if(y<0||y+highlighted.offsetHeight>container.clientHeight)container.scrollTop+=y-6;
    }
    drawRail(rows);details();fit();overlay();
  }
  function resetDraft(){draft=null;drag=null;a('text').value='';a('bounds').hidden=true;a('draw').setAttribute('aria-pressed','false');}
  function area(value){
    draft.area=value;draft.rect=null;a('draw').setAttribute('aria-pressed',String(value));a('bounds').hidden=!value;
    for(const k of pts)a(k).value='';overlay();
  }
  a('new').onclick=()=>{
    film.pause();draft={digest:version().digest,frame:now(),area:false,rect:null};
    put('at',tag(draft.digest)+' · F'+draft.frame);a('reason').value='';a('category').value='picture';
    render();message('意见会保存在当前页面，导出后可移交。');a('text').focus();
  };
  a('draw').onclick=()=>area(!draft.area);a('full').onclick=()=>area(false);
  a('cancel').onclick=()=>{resetDraft();render();message('已取消草稿。');};
  a('add').onclick=()=>{
    try{
      if(draft.digest!==version().digest||draft.frame!==now())throw Error('请回到原草稿位置');
      if(draft.area&&(!draft.rect||pts.some(k=>a(k).value==='')))throw Error('请完整填写区域，或选择恢复整帧');
      journal=api.add(journal,version(),{frame:draft.frame,text:a('text').value.trim(),rect:draft.rect,category:a('category').value});
      selected=journal.items.at(-1).id;resetDraft();a('filter').value='all';markDirty();render();message('已保存。请导出批注后再关闭。');
    }catch(e){message(e.message,true);}
  };
  for(const key of pts)a(key).oninput=()=>{
    const rect=pts.map(k=>a(k).valueAsNumber/100);draft.rect=rect.every(Number.isFinite)?rect:null;overlay();
  };
  const coord=e=>{const r=layer.getBoundingClientRect(),clamp=x=>Math.min(1,Math.max(0,x));return [clamp((e.clientX-r.left)/r.width),clamp((e.clientY-r.top)/r.height)];};
  layer.onpointerdown=e=>{if(!draft?.area||e.button!==0||!e.isPrimary)return;film.pause();layer.setPointerCapture(e.pointerId);drag={id:e.pointerId,from:coord(e)};};
  layer.onpointermove=e=>{
    if(!draft?.area||drag?.id!==e.pointerId)return;
    const [x,y]=coord(e),[u,v]=drag.from,xx=Math.round(x*10000),yy=Math.round(y*10000),uu=Math.round(u*10000),vv=Math.round(v*10000);
    draft.rect=[Math.min(xx,uu),Math.min(yy,vv),Math.abs(xx-uu),Math.abs(yy-vv)].map(n=>n/10000);
    pts.forEach((key,i)=>{a(key).value=(100*draft.rect[i]).toFixed(2);});overlay();
  };
  layer.onpointerup=e=>{layer.onpointermove(e);drag=null;};layer.onpointercancel=()=>{drag=null;};
  a('filter').onchange=()=>{selected=null;render();};
  a('save').onclick=()=>{
    const url=URL.createObjectURL(new Blob([JSON.stringify(journal,null,2)+'\n'],{type:'application/json'})),link=create('a');
    link.href=url;link.download='notes.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),15000);
    dirty=false;put('alert','');message('已请求导出，请确认下载完成。原交付包没有改变。');
  };
  a('load').onclick=()=>a('import').click();
  a('import').onchange=async e=>{
    const file=e.target.files?.[0];e.target.value='';if(!file)return;
    try{
      if(file.size>4*1024*1024)throw Error('批注文件超过 4 MiB');
      const incoming=api.validate(JSON.parse(await file.text()),list),next=structuredClone(journal);
      if(draft)throw Error('请先保存或取消草稿');
      for(const note of incoming.items){
        const pos=next.items.findIndex(n=>n.id===note.id);if(pos<0){next.items.push(note);continue;}
        const old=next.items[pos],shorter=Math.min(old.events.length,note.events.length);
        const head=q=>JSON.stringify({...q,events:q.events.slice(0,shorter)});
        if(head(old)!==head(note))throw Error('批注 '+note.id+' 有冲突，未写入任何改动');
        if(note.events.length>old.events.length)next.items[pos]=note;
      }
      journal=api.validate(next,list);selected=null;a('filter').value='all';markDirty();render();message('已合并 '+incoming.items.length+' 条输入，保留完整操作历史。');
    }catch(err){message('导入失败：'+err.message,true);}
  };
  $('tabs').addEventListener('click',e=>{
    if(!e.target.closest('button'))return;
    a('reason').value='';drag=null;render();message('当前 '+tag(version().digest)+'，复核结论仅适用于这一版。');
  });
  new MutationObserver(overlay).observe($('frame'),{childList:true,characterData:true,subtree:true});
  new ResizeObserver(fit).observe(figure);film.addEventListener('loadedmetadata',fit);
  window.addEventListener('beforeunload',e=>{if(dirty||draft){e.preventDefault();e.returnValue='';}});
  mode(true);render();message('点选意见定位到对应帧，切换版本可查看迁移结果。');
  if(journal.items.length){
    const last=list.length-1,focus=journal.items.find(item=>item.rect&&api.locate(item,list[last]).status==='fixed');
    if(focus){$('tabs').children[last].click();choose(focus.id);}
  }
}

export function annotationExtension(book,report){
  const data=q=>JSON.stringify(q).replaceAll('<','\\u003c');
  return {markup,start:`(${String(mountAnnotations)})(list,(${String(createAnnotations)})(),${data(book)},${data(report)});`};
}
