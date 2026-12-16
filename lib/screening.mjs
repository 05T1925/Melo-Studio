// Match content, not elapsed percentages. A clip label can change between cuts.
export function matchFrame(a,b,row){
  const keys=(v,r)=>r.source.map(([id,f])=>v.sources[id].hash+':'+f).sort();
  const target=keys(a,row),candidates=b.rows.map(r=>({r,keys:keys(b,r)}));
  const exact=candidates.filter(x=>x.keys.join('|')===target.join('|'));
  const found=exact.length?exact:candidates.filter(x=>x.keys.some(k=>target.includes(k)));
  if(found.length!==1)return {reason:found.length?'多处复用了此素材帧，无法唯一定位':'对照版没有相同的素材帧'};
  return {index:found[0].r.index,partial:!exact.length};
}

function mount(list,match){
  const $=id=>document.getElementById(id),text=(id,s)=>$(id).textContent=s;
  const el=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e;};
  const action=(title,fn)=>{const b=el('button',title);b.onclick=fn;return b;};
  const reason={level:'声音能量',wave:'波形残差',pts:'帧时间戳',rgb:'全帧色差',tile:'分区色差',hold:'停留',dark:'暗场',bright:'亮场',flash:'亮度回返'};
  const gate={picture:'画面',audio:'音轨',poster:'原海报',wav:'原混音',receipt:'渲染记录'};
  const names={'recipe.json':'配方','poster.svg':'矢量海报','poster.png':'位图海报','film.mp4':'成片','receipt.json':'渲染记录','mix.wav':'立体声混音','frames.json':'逐帧数据','proof.png':'对照图','report.json':'判定记录'};
  const video=$('film'),other=$('other'),atlas=new Image();
  let index=0,current=0,comparing=false,mode='mae',choice=1,opening=true;
  const v=()=>list[index],pad=n=>String(n).padStart(2,'0');
  function stamp(row){const f=row.index,fps=v().report.meta.fps;return pad(Math.floor(f/(fps*60)))+':'+pad(Math.floor(f/fps)%60)+':'+pad(f%fps);}
  const caption=(j,r)=>r.source.map(([id,f])=>j.sources[id].label+' F'+f).join(' + ');
  function preview(item){
    const key='data:video/mp4;base64,'+item.film;
    return key;
  }
  function marker(i){const m=list[i].report.meta;return 'V'+pad(i+1)+' · '+Number(m.seconds.toFixed(2))+' 秒 · '+(m.audio.length?'有声':'无声');}
  function drawGraph(){
    const d=v(),rows=d.rows,c=$('graph'),g=c.getContext('2d'),w=c.width=1200,h=c.height=96;
    const key=mode,points=rows.map(r=>key==='rms'?r.audio?.rms??0:key==='residual'?r.audio?.residual??0:r[key]);
    const peak=Math.max(...points),high=peak||1,x=i=>i*w/Math.max(1,rows.length-1);
    g.fillStyle='#eef0e8';g.fillRect(0,0,w,h);g.strokeStyle='#d4d9d2';
    for(let i=1;i<12;i++){g.beginPath();g.moveTo(w*i/12,0);g.lineTo(w*i/12,h);g.stroke();}
    const line=(i,p)=>[x(i),h-6-(h-14)*p/high];
    g.beginPath();g.moveTo(0,h);points.forEach((p,i)=>g.lineTo(...line(i,p)));g.lineTo(w,h);g.closePath();g.fillStyle='#b5d8ce';g.fill();
    g.beginPath();points.forEach((p,i)=>g.lineTo(...line(i,p)));g.strokeStyle='#226962';g.lineWidth=2;g.stroke();
    for(const r of rows){if(r.notes.length||r.faults.length){g.fillStyle=r.faults.length?'#b63428':'#bc6a19';g.fillRect(Math.min(w-3,x(r.index)),0,3,12);}}
    const noAudio=(key==='rms'||key==='residual')&&!rows.some(r=>r.audio);
    text('high',noAudio?'无对照声轨':'峰值 '+peak.toFixed(key==='residual'?6:4));
  }
  function compare(){
    if(!comparing)return;
    const b=list[choice],result=match(v(),b,v().rows[current]);
    other.hidden=!!result.reason;$('empty').hidden=!result.reason;
    if(result.reason){text('empty',result.reason);text('peer-label','未对齐');return;}
    const r=b.rows[result.index];other.currentTime=(r.index+.4)/b.report.meta.fps;
    text('peer-label',(result.partial?'仅部分源帧相同':'素材帧对应')+' · F'+r.frame+' / '+caption(b,r));
  }
  function move(i,seek=true){
    const a=v(),n=a.rows.length;current=Math.min(n-1,Math.max(0,i));const row=a.rows[current];
    if(seek){opening=false;video.pause();video.currentTime=(current+.4)/a.report.meta.fps;}
    $('scrub').value=current;$('cursor').style.left=(100*current/Math.max(1,n-1))+'%';
    text('stamp',stamp(row));text('frame','F'+row.frame);text('origin',caption(a,row));
    text('mae',row.mae.toFixed(3));text('peak',row.tile.toFixed(3));text('level',row.audio?row.audio.rms.toFixed(4):'—');
    text('offset',row.offset.toFixed(5)+' 帧');text('wave',row.audio?row.audio.residual.toFixed(6):'无对照声轨');
    text('location','分区 '+(row.where[0]+1)+' 列 / '+(row.where[1]+1)+' 行');
    const flags=[...row.faults,...row.notes].map(k=>reason[k]);text('current-status',flags.join(' · ')||'未触发阈值');
    $('current-status').className=row.faults.length?'bad':row.notes.length?'warn':'pass';
    $('prev').disabled=current===0;$('next').disabled=current===n-1;
    for(const b of $('keys').children)b.setAttribute('aria-pressed',String(+b.dataset.frame===row.frame));
    compare();
  }
  function sample(f){
    const t=v().report.summary.tiles,k=t.frames.indexOf(f);if(k<0)return;
    text('proof-frame','F'+f+' · '+caption(v(),v().rows[f-v().report.range.from]));
    for(let col=0;col<3;col++){
      const c=$('proof'+col);c.width=t.width;c.height=t.height;
      c.getContext('2d').drawImage(atlas,col*t.width,k*t.height,t.width,t.height,0,0,t.width,t.height);
    }
    $('sample').value=String(f);
  }
  function jump(f){move(f-v().report.range.from);if(atlas.complete&&atlas.naturalWidth)sample(f);}
  function renderProof(){
    const t=v().report.summary.tiles,ids=[...new Set(t.frames)].sort((a,b)=>a-b);
    $('sample').replaceChildren(...ids.map(f=>new Option('F'+f,String(f))));
    $('keys').replaceChildren(...ids.map(f=>{
      const k=t.frames.indexOf(f),b=action('',()=>jump(f)),c=el('canvas');
      c.width=t.width;c.height=t.height;c.getContext('2d').drawImage(atlas,t.width,k*t.height,t.width,t.height,0,0,c.width,c.height);
      b.append(c,el('span','F'+f));b.dataset.frame=f;b.setAttribute('aria-pressed',String(f===v().rows[current].frame));return b;
    }));
    sample(v().report.range.frame);
  }
  function setCompare(on){
    comparing=on;video.pause();$('compare').setAttribute('aria-pressed',String(on));$('comparison').hidden=!on;$('choice').hidden=!on;
    $('stage').classList.toggle('dual',on);$('play').disabled=on;
    if(on){other.src=preview(list[choice]);other.muted=true;compare();}
    else{other.removeAttribute('src');other.load();}
  }
  function show(i){
    index=i;const a=v(),r=a.report,m=r.meta,t=r.summary,range=r.range;
    choice=(i+1)%list.length;setCompare(false);
    Array.from($('tabs').children).forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)));
    $('choice').replaceChildren(...list.flatMap((x,j)=>j===i?[]:[new Option(marker(j),String(j))]));$('choice').value=String(choice);
    text('title',a.title);text('spec',`${m.width} × ${m.height}　/　${m.fps} fps　/　${m.frames} 帧　/　${m.audio.length?'AAC · 48 kHz':'无音轨'}`);
    text('decision',r.passed?'自动核对通过':'需修订');$('decision').className=r.passed?'pass':'bad';
    text('total',m.frames+' / '+m.frames+' 帧');text('max',t.peakMae.toFixed(3)+' / '+t.limits.rgb);
    text('sync',Number.isFinite(r.audio.startSkew)?(r.audio.startSkew*1000).toFixed(2)+' ms':r.audio.match?'无音轨':'不匹配');
    text('corr',r.audio.correlation?.toFixed(6)??(r.audio.referenceSilent?'零电平参考':'—'));
    text('digest',a.digest);text('source',r.sourceHash);
    $('gates').replaceChildren(...Object.entries(gate).map(([key,label])=>{
      const val=r.gates[key],q=el('div',label),state=val===undefined?(key==='receipt'?'未提供':key==='wav'&&!m.audio.length?'不适用':'重建'):val?'符合':'不符';
      q.append(el('strong',state,val===false?'bad':val?'pass':'muted'));return q;
    }));
    $('issues').replaceChildren();const problems=a.rows.filter(x=>x.notes.length||x.faults.length).sort((x,y)=>y.faults.length-x.faults.length);
    text('alerts',`${t.errors.length} 帧异常 · ${t.notes} 帧提示`);
    for(const row of problems){const b=action('F'+row.frame+'  '+[...row.faults,...row.notes].map(k=>reason[k]).join(' / '),()=>jump(row.frame));b.className=row.faults.length?'bad':'warn';$('issues').append(b);}
    if(!problems.length)text('issues','无逐帧提示。文件与音轨结论请看上方。');
    $('files').replaceChildren(...a.manifest.files.map(f=>{
      const item=el('div');item.append(el('strong',names[f.file]),el('small',f.file+' · '+(f.size/1024).toFixed(1)+' KiB'),el('small',f.parents.length?'依据：'+f.parents.map(k=>names[k]).join('、'):'内容起点'),el('code',f.sha256));return item;
    }));
    $('worst').textContent='定位最大画差 F'+t.peakMaeFrame;$('worst').onclick=()=>jump(t.peakMaeFrame);
    $('scrub').max=m.frames-1;$('listen').disabled=!m.audio.length;video.muted=true;text('listen',m.audio.length?'开启声音':'无声版');
    video.src=preview(a);video.load();$('media-note').hidden=true;
    const initial=range.frame-range.from;opening=true;move(initial,false);
    video.onloadedmetadata=()=>{if(opening)video.currentTime=(initial+.4)/m.fps;};
    atlas.onload=renderProof;atlas.src='data:image/png;base64,'+a.atlas;
    drawGraph();
  }
  $('choice').onchange=e=>{choice=Number(e.target.value);setCompare(true);};
  $('tabs').replaceChildren(...list.map((a,i)=>action(marker(i),()=>show(i))));
  $('compare').hidden=list.length===1;$('compare').onclick=()=>setCompare(!comparing);
  $('prev').onclick=()=>move(current-1);$('next').onclick=()=>move(current+1);$('home').onclick=()=>move(0);
  $('scrub').oninput=e=>move(Number(e.target.value));
  $('sample').onchange=e=>jump(+e.target.value);
  $('metric').onchange=e=>{mode=e.target.value;drawGraph();};
  $('play').onclick=()=>{
    if(!video.paused){video.pause();return;}
    if(current===v().rows.length-1||opening)move(0);
    video.play().catch(()=>{$('media-note').hidden=false;});
  };
  $('listen').onclick=()=>{video.muted=!video.muted;text('listen',video.muted?'开启声音':'静音');};
  video.onerror=()=>{$('media-note').hidden=false;};
  let handle=0;
  function update(){if(video.paused)return;const f=Math.floor(video.currentTime*v().report.meta.fps);if(f!==current)move(f,false);handle=requestAnimationFrame(update);}
  video.onplay=()=>{text('play','暂停');cancelAnimationFrame(handle);update();};
  video.onpause=()=>{text('play','播放');cancelAnimationFrame(handle);};
  video.onended=()=>move(v().rows.length-1,false);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)video.pause();});
  window.addEventListener('keydown',e=>{
    if(e.target.closest('input,select,button')||e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();move(current+(e.key==='ArrowLeft'?-1:1));}
    if(e.code==='Space'){e.preventDefault();$('play').click();}
  });
  show(0);
}

// Keep the original bootstrap byte-identical when replaying a 1.9 package.
export function screenPage(list,version,deep,extension=null){
  const data=JSON.stringify(list).replaceAll('<','\\u003c');
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; media-src data:; img-src data:; base-uri 'none'; form-action 'none'"><title>Melo Studio · 离线审片室</title>
<style>
*{box-sizing:border-box}body{--ink:#182b2a;--dim:#506360;--line:#d6ddd5;--paper:#f6f6ef;--card:#fffef9;--mint:#b7eee0;--orange:#fb683c;margin:0;background:var(--paper);color:var(--ink);font:14px/1.55 -apple-system,BlinkMacSystemFont,'PingFang SC',sans-serif}main,header,footer{width:min(1300px,94%);margin:auto}button,select,input{font:inherit;cursor:pointer;color:inherit;min-width:0}button,select{background:transparent;border:1px solid var(--line);border-radius:7px;padding:6px 12px;max-width:100%}button:hover,select:hover{border-color:#508780}button[aria-pressed=true]{background:var(--ink);color:#fff;border-color:var(--ink)}button:disabled{opacity:.42;cursor:default}button:focus-visible,summary:focus-visible,input:focus-visible,select:focus-visible{outline:3px solid #f78e50;outline-offset:2px}[hidden]{display:none!important}header,.row,footer,.brand,#tabs{display:flex;align-items:center;flex-wrap:wrap;gap:9px}header,footer{justify-content:space-between;border-bottom:1px solid var(--line);padding:16px 0}.brand{font-size:20px;letter-spacing:-.6px;font-weight:700}.mark{width:22px;height:22px;border-radius:55% 6% 55% 6%;background:#fc693d;transform:rotate(26deg);box-shadow:inset -7px -4px 0 #d64924}.brand small{font:12px ui-monospace,monospace;letter-spacing:.15em;border-left:1px solid var(--line);padding-left:15px;margin-left:6px}.space{justify-content:space-between}.muted,small,footer{color:var(--dim)}small{font-size:12px}h1,h2,p,figure{margin:0}h1{font-size:clamp(26px,3.2vw,45px);font-weight:560;letter-spacing:.04em;line-height:1.3}h2{font-size:16px;font-weight:620}#tabs{gap:4px}#tabs button{font-size:13px}.heading{padding:22px 0 16px}.heading #spec{font:12px/1.7 ui-monospace,monospace;color:var(--dim)}.layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(264px,27%);gap:15px;align-items:start}.panel,aside{border-radius:15px;border:1px solid var(--line);background:var(--card);min-width:0;overflow:hidden}.panel{margin-bottom:16px}.stage{background:#0e1c1f;color:white}.videos{display:grid;grid-template-columns:minmax(0,1fr);gap:2px}.dual .videos{grid-template-columns:repeat(2,minmax(0,1fr))}figure{position:relative;min-width:0;background:#080f12;display:grid;place-items:center}video{width:100%;display:block;aspect-ratio:16/9;object-fit:contain;max-height:57vh}figcaption{position:absolute;bottom:9px;left:11px;background:#102225df;font:12px/1.5 ui-monospace,monospace;padding:5px 9px;border-radius:5px;max-width:96%}#empty{min-height:170px;padding:15px;color:#e4e6dc}#media-note{padding:9px 15px;color:#f4bb8a}.controls{padding:12px 14px;justify-content:space-between}.controls button{border:1px solid #46605f;color:#eef9f9;font-size:13px}.controls button:hover{border-color:var(--mint)}#play{background:var(--mint);color:#10362e;border:0;font-weight:650;min-width:64px}.mono,#frame,#stamp,.value,code{font-family:ui-monospace,Menlo,monospace;font-variant-numeric:tabular-nums}#frame{color:var(--mint)}#stamp{font-size:13px}.block{padding:15px}.strip{height:68px;position:relative;margin:12px 0 8px;overflow:hidden;border-radius:6px}.strip canvas{width:100%;height:100%}#cursor{position:absolute;top:0;bottom:0;width:2px;transform:translateX(-1px);background:#dd5226;pointer-events:none}#scrub{position:absolute;inset:0;margin:0;opacity:.001;width:100%;height:100%;cursor:crosshair}.strip:focus-within{outline:2px solid var(--orange);outline-offset:1px}.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;border-bottom:1px solid var(--line);padding:7px 0 10px}.stats div{display:grid;gap:3px}.value{font-size:17px}.mini{display:flex;align-items:baseline;justify-content:space-between;font-size:12px;margin-top:8px;gap:8px;flex-wrap:wrap}aside{padding:17px}.pass,.bad,.warn{font-weight:580;font-size:12px;letter-spacing:.01em;padding:3px 7px;border-radius:4px}.pass{color:#155941;background:#d7f0dc}.bad{color:#952c24;background:#ffe4dd}.warn{color:#814810;background:#feeac9}.pairs{margin:12px 0 16px}.pairs>div{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:10px 0;border-bottom:1px solid #e6e9e2}.pairs strong{font-size:13px;font-variant-numeric:tabular-nums}.pairs small{font-size:12px}#gates{display:flex;flex-wrap:wrap;gap:6px}#gates div{padding:6px 8px;border:1px solid var(--line);border-radius:7px;font-size:12px;display:flex;align-items:center;gap:6px}#issues{display:flex;gap:5px;flex-wrap:wrap;max-height:135px;overflow:auto;margin:10px 0 15px}#issues button{border:none;padding:6px 8px}#worst{width:100%;background:#f2f4ef;margin-top:12px;font-size:13px}.rule{border-top:1px solid var(--line);margin-top:16px;padding-top:16px}.rule small{display:block;line-height:1.75}#keys{display:flex;gap:6px;overflow-x:auto;margin:10px 0 0;padding:6px 2px 10px}#keys button{flex:0 0 104px;padding:3px;border-radius:7px;font:11px ui-monospace,monospace}#keys canvas{width:100%;display:block;border-radius:4px;margin-bottom:5px}.proofs{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:15px 0 8px}.proofs canvas{width:100%;border-radius:7px;background:#101a1d}.proofs label{font-size:12px;font-weight:560}.proofs label canvas{display:block;margin-top:6px}summary{cursor:pointer;font-size:15px;font-weight:600}#files{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:15px}#files div{min-width:0;border:1px solid var(--line);border-radius:8px;padding:12px;display:grid;gap:5px}code{font-size:11px;word-break:break-all;color:#255751}footer{font-size:12px;border-bottom:0;padding:4px 0 22px}#trace p{margin-top:9px}#origin{overflow-wrap:anywhere}#title{overflow-wrap:anywhere;max-width:100%}
@media(max-width:970px){.layout{grid-template-columns:minmax(0,1fr)}aside{margin-bottom:16px}.pairs{display:grid;grid-template-columns:repeat(2,1fr);gap:0 18px}.pairs>div{flex-wrap:wrap}#files{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:620px){.dual .videos,.proofs,#files{grid-template-columns:minmax(0,1fr)}#tabs{width:100%}header{padding:12px 0}.heading{padding:16px 0 12px}button,select,#tabs button{padding:6px 8px;font-size:12px}#spec{white-space:normal}.row{gap:6px}.block,aside,.controls{padding:12px}.value{font-size:14px}.stats{gap:6px}.pairs{grid-template-columns:1fr}.proofs canvas{max-height:300px;object-fit:contain}.dual video{max-height:29vh}.controls .row{gap:5px}.brand{font-size:18px}#keys button{flex-basis:88px}figcaption{font-size:10px}#choice{max-width:160px}#stamp{font-size:12px}}
</style></head><body><header><div class="brand"><i class="mark"></i>Melo Studio <small>审片室</small></div><nav id="tabs" aria-label="版本"></nav></header>
<main><div class="heading row space"><div style="min-width:0"><h1 id="title"></h1><div id="spec"></div></div><div class="row"><select hidden id="choice" aria-label="选择对照版本"></select><button id="compare" aria-pressed="false">同源帧对照</button></div></div>
<div class="layout"><section class="panel"><div id="stage" class="stage"><div class="videos"><figure><video id="film" preload="auto" playsinline muted aria-label="成片"></video><figcaption id="origin"></figcaption></figure><figure id="comparison" hidden><video id="other" preload="auto" playsinline muted aria-label="对照成片"></video><div id="empty" hidden></div><figcaption id="peer-label"></figcaption></figure></div>
<div id="media-note" hidden>当前设备无法播放内嵌影片，请查看下方离线抽帧对照。</div><div class="controls row"><div class="row"><button id="play">播放</button><button id="home">片头</button><button id="prev" aria-label="上一帧">‹</button><button id="next" aria-label="下一帧">›</button><button id="listen">开启声音</button></div><div class="row"><span id="frame"></span><span id="stamp" title="分:秒:帧"></span></div></div></div>
<div class="block"><div class="row space"><div class="row"><h2>逐帧核对</h2><select id="metric" aria-label="图表指标"><option value="mae">RGB 平均误差</option><option value="tile">分区偏差</option><option value="light">画面亮度</option><option value="motion">相邻帧变化</option><option value="rms">音频 RMS</option><option value="residual">波形残差</option></select></div><small id="high"></small></div>
<div class="strip"><canvas id="graph"></canvas><i id="cursor"></i><input id="scrub" type="range" min="0" step="1" aria-label="定位成片帧"></div><div class="row space"><small>拖动定位 · 橙色为提示，红色为异常</small><span id="current-status"></span></div>
<div class="stats"><div><small>全帧误差</small><span class="value" id="mae"></span></div><div><small>最大分区差</small><span class="value" id="peak"></span></div><div><small>声轨 RMS</small><span class="value" id="level"></span></div></div>
<div class="mini muted"><span id="location"></span><span>时钟差 <b id="offset"></b></span><span>波形残差 <b id="wave"></b></span></div></div></section>
<aside><div class="row space"><h2>验收摘要</h2><span id="decision"></span></div><div class="pairs"><div><small>画面覆盖</small><strong id="total"></strong></div><div><small>最大均差 / 上限</small><strong id="max"></strong></div><div><small>声画起点差</small><strong id="sync"></strong></div><div><small>音轨相关系数</small><strong id="corr"></strong></div></div>
<div id="gates"></div><div class="rule"><h2>建议复看</h2><small id="alerts"></small><button id="worst"></button><div id="issues"></div><small>暗场、亮场、停顿或亮度回返不一定是错误。请结合镜头节奏判断。</small></div><div class="rule"><small>同源帧对照以素材摘要与本地帧号匹配，不按时长比例推算。两个版本的淡化和混音可以不同。浏览器定位只用于复看，验收值来自实际解码。</small></div></aside></div>
<section class="panel block"><div class="row space"><h2>画面取样</h2><div class="row"><span class="muted" id="proof-frame"></span><select id="sample" aria-label="对照取样帧"></select></div></div><div id="keys" aria-label="取样帧"></div><div class="proofs"><label>母版渲染<canvas id="proof0"></canvas></label><label>影片解码<canvas id="proof1"></canvas></label><label>差异放大 6 倍<canvas id="proof2"></canvas></label></div><small>对照图固定在选中的取样帧。每帧均以原尺寸核对，缩略图不用于判定。</small></section>
<details class="panel block" id="trace"><summary>文件关系与 SHA-256</summary><p>清单摘要　<code id="digest"></code></p><p>母版摘要　<code id="source"></code></p><div id="files"></div><p class="muted">文件摘要能复核内容，不是数字签名。请从独立渠道取得总清单摘要。</p></details></main><footer><span>MELO STUDIO　/　${version}　·　${deep?'打包前已深验':'已核对清单，显示原验收结果'}</span><span>本地审片　/　技术核对不代替人工听审和授权确认</span></footer>
${extension?.markup??''}<script>${extension?`(list=>{(${String(mount)})(list,${String(matchFrame)});${extension.start}})(${data});`:`(${String(mount)})(${data},${String(matchFrame)});`}</script></body></html>`;
}
