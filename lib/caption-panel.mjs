import {editor} from './aspect-panel.mjs';
import {createCaptions} from './captions.mjs';

// Only subtitle changes are editable here. The obstacle tracks are measured
// from the locked art layout, including both contributors of every overlap.
function install(seed,boxes,create,ui){
  const {$,text,make,button,save,views,formats,labels,type,seek,draw,stop,frame}=ui;
  const api=create(type.glyph),clock=seed.clock,history=[];
  let track=structuredClone(seed),current='tall',draftView=current,compiled={},selected=0,dirty=false,unsaved=false;
  const summary={speed:'读速偏快',short:'停留过短',overflow:'两行放不下',collision:'画面遮挡'};
  const msg=(v,warn=false)=>{text('message',v);$('message').classList.toggle('warn',warn);};
  $('controls').closest('section').hidden=true;$('guides').checked=false;$('views').classList.add('clean');
  $('save').textContent='导出字幕轨';$('recipe').textContent='本版配方';
  const number=id=>{if(!$(id).value.trim())throw Error('数字栏不可留空');return Number($(id).value);};
  function compile(t){
    const result={};
    for(const k of formats){
      const v=views[k],time=v.edit.timeline,layout=api.layout(t,k,time,clock,v.zones.title,boxes[k]);
      const sub=layout.overlay?api.prepare(layout.overlay,time):null;
      result[k]={...layout,sub};
    }
    return result;
  }
  function cursor(f){
    const i=track.cues.findIndex(c=>c.from<=f&&f<c.to),q=track.cues[i];
    for(const [ix,b] of [...$('cues').children].entries())b.classList.toggle('now',ix===i);
    text('active',q?'F'+f+'　'+(q.mode==='line'?q.beats.map(v=>v[1]).join(''):q.beats.findLast(v=>v[0]<=f)[1]):'F'+f+'　留白');
  }
  function gate(){
    $('save').disabled=dirty;$('recipe').disabled=dirty||!compiled[current].clear;
    for(const fmt of ['srt','vtt'])$(fmt).disabled=dirty||!compiled[current].overlay;
    $('undo').disabled=dirty||!history.length;
  }
  function display(){
    const status=compiled[current];
    text('target',labels[current]);
    $('cues').replaceChildren(...track.cues.map((c,i)=>{
      const report=status.report[i],b=button('',()=>{
        if(dirty){msg('请应用或放弃草稿，再换句。',true);return;}
        selected=i;populate();display();seek(c.from);
      });b.dataset.cue=c.id;b.setAttribute('aria-pressed',String(i===selected));
      b.append(make('small',`F${c.from} – ${c.to-1}   /   ${report.seconds}s   /   ${report.cps} 字/秒`),make('span',report.lines.join('\n')||report.text));
      if(report.issues.length){const n=make('small',report.issues.map(e=>summary[e]).join(' · '));n.className='warn';b.append(n);}return b;
    }));
    const alerts=[];for(const k of formats)for(const q of compiled[k].report)if(q.issues.length)alerts.push(labels[k]+' '+q.id+'：'+q.issues.map(s=>summary[s]).join('、')+(q.hits.length?' · F'+q.hits[0].frame+' '+q.hits[0].layer:''));
    text('checks',alerts.join('\n')||'三版字幕检查通过');$('checks').classList.toggle('warn',!!alerts.length);
    for(const k of formats)if(compiled[k].sub)views[k].edit.subtitle=compiled[k].sub;else delete views[k].edit.subtitle;
    gate();cursor(frame());
  }
  function populate(){
    const c=track.cues[selected],v=track.views[current];draftView=current;
    text('editing',c.id+' · '+labels[current]);
    for(const [id,val] of Object.entries({to:c.to,mode:c.mode,style:track.style,cps:track.maxCps,min:track.minSeconds,size:v.size,columns:v.columns,dock:v.dock,words:c.beats.map(([t,s])=>t+' '+s).join('\n')}))$(id).value=val;
    dirty=false;gate();
  }
  function select(k){current=k;if(!dirty)populate();display();}
  function update(t,ix){
    const next=compile(t);stop();history.push({track,selected});if(history.length>30)history.shift();
    track=t;selected=ix;compiled=next;unsaved=true;populate();display();draw();msg('已在本页应用。请导出字幕轨保存，应用不代表人工通过。');
  }
  const handle=fn=>()=>{try{fn();}catch(e){msg(e.message,true);}};
  $('form').oninput=()=>{dirty=true;gate();msg('有未应用的更改。当前编辑 '+labels[draftView]+'，文字及时刻三版共用。');};
  $('apply').onclick=handle(()=>{
    const next=structuredClone(track),c=next.cues[selected];
    c.beats=$('words').value.split('\n').map((s,i)=>{const m=/^(\d+) (.+)$/u.exec(s);if(!m)throw Error('第 '+(i+1)+' 行需要：起帧 空格 文字');return [+m[1],m[2]];});
    c.from=c.beats[0][0];c.to=number('to');c.mode=$('mode').value;
    next.style=$('style').value;next.maxCps=number('cps');next.minSeconds=number('min');
    next.views[draftView]={size:number('size'),columns:number('columns'),dock:$('dock').value};
    update(next,selected);if(frame()<c.from||frame()>=c.to)seek(c.from);
  });
  $('discard').onclick=()=>{populate();msg('已恢复上次应用的数据。');};
  $('undo').onclick=handle(()=>{
    if(!history.length)return;const h=history.pop();track=h.track;selected=h.selected;compiled=compile(track);unsaved=true;stop();populate();display();seek(track.cues[selected].from);msg('已撤销上次应用。');
  });
  $('load').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';if(!file)return;
    try{
      if(dirty)throw Error('请先应用或放弃草稿');if(file.size>524288)throw Error('文件超过 512 KiB');
      const candidate=JSON.parse(await file.text());if(candidate.clock!==clock)throw Error('请导入同一剪辑已锁定的字幕轨');
      update(candidate,0);seek(track.cues[0].from);
    }catch(error){msg('未导入：'+error.message,true);}
  };
  $('save').onclick=()=>{save('captions',track);unsaved=false;msg('已请求下载字幕轨，请确认保存。');};
  $('recipe').onclick=()=>save(current+'-captioned',{...views[current].doc,subtitles:compiled[current].overlay});
  for(const fmt of ['vtt','srt'])$(fmt).onclick=()=>{
    const a=make('a');a.download=current+'.'+fmt;
    a.href=URL.createObjectURL(new Blob([api.sidecar(compiled[current].overlay.cues,track.fps,fmt)],{type:'text/plain;charset=utf-8'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  };
  window.addEventListener('beforeunload',e=>{if(unsaved||dirty){e.preventDefault();e.returnValue='';}});
  compiled=compile(track);selected=Math.max(0,track.cues.findIndex(c=>c.from<=frame()&&frame()<c.to));populate();display();return {select,cursor};
}

export function captionEditor(ctx,{track,obstacles,result}){
  const literal=x=>JSON.stringify(x).replaceAll('<','\\u003c');
  const factory=`ui=>(${install})(${literal(track)},${literal(obstacles)},${createCaptions},ui)`;
  const panel=`<style>
  #book{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:20px}#book>div{min-width:0}#cues{display:grid;gap:8px;margin-top:12px;max-height:400px;overflow:auto}#cues button{text-align:left;white-space:pre-wrap;overflow-wrap:anywhere;display:grid;gap:4px;border-left-width:4px;line-height:1.48}#cues button.now{border-left-color:var(--gold)}#active{color:var(--gold)}#checks,#message{display:block;white-space:pre-wrap;overflow-wrap:anywhere;margin:8px 0}#form textarea,#form select{background:#101b22;border:1px solid var(--line);border-radius:7px;padding:7px;color:inherit;font:inherit;max-width:100%}#form textarea{width:100%;resize:vertical;margin:5px 0;font:14px/1.6 monospace}#form .row{margin-top:9px}#form input{width:68px;padding:5px}#form label{color:var(--dim);font-size:12px}#form label input,#form label select{color:#fff}#editing{color:var(--sea)}#apply{background:var(--sea);color:#16252b}#book button:disabled,header button:disabled{opacity:.48;cursor:default}#load{max-width:100%;font-size:12px}#book h2{overflow-wrap:anywhere}#book .warn{color:#ffaca5}#book footer{margin-top:8px}@media(max-width:820px){#book{grid-template-columns:minmax(0,1fr)}}
  </style><section id="book"><div><div class="line"><h2>字幕轨　<span id="target"></span></h2><small id="active"></small></div><div id="cues"></div><small id="checks" role="status"></small>
  <div class="row"><button id="srt">导出 SRT</button><button id="vtt">导出 WebVTT</button></div><footer>点击画面切换版本，再点句子定位。浅金色边标记正在播放的句子。旁挂字幕不含高亮动效。</footer></div>
  <div><div class="line"><h2>编辑　<span id="editing"></span></h2><button id="undo">撤销应用</button></div><div id="form"><small>每行一个节拍：总片起帧、一个空格、文字。末帧不计入显示。</small>
  <textarea rows="4" aria-label="字幕节拍" id="words" spellcheck="false"></textarea>
  <div class="row"><label>结束帧 <input type="number" id="to"></label><label>强调 <select id="mode"><option value="line">整句</option><option value="word">逐词</option><option value="glyph">逐字</option></select></label><label>全片 <select id="style"><option value="night">夜金</option><option value="paper">宣纸</option><option value="jade">青玉</option></select></label></div>
  <div class="row"><label>字号 <input type="number" id="size" min="22" max="72"></label><label>行字数 <input type="number" id="columns" min="4" max="32"></label><label>位置 <select id="dock"><option value="auto">自动避让</option><option value="top">顶部</option><option value="bottom">底部</option></select></label></div>
  <div class="row"><label>字/秒上限 <input type="number" id="cps" min="1" max="30"></label><label>最短秒数 <input type="number" step="0.1" id="min" min="0.2" max="5"></label></div></div>
  <div class="row" style="margin-top:12px"><button id="apply">应用修改</button><button id="discard">放弃草稿</button></div><small id="message" role="status">编辑只在本页内存中。离开前请导出字幕轨。整句放不下时该版暂不显示字幕。</small><details><summary>载入已锁定的字幕轨</summary><input type="file" id="load" aria-label="导入字幕轨" accept=".json"></details></div></section>`;
  return {...editor(ctx,{factory,panel}),track:result.track,clear:result.clear};
}
