import {createAnnotations} from './annotations.mjs';
import {createRounds} from './rounds.mjs';

const markup=`<style>
#round-room,#round-tools,#round-tabs,#round-history{font-size:13px;overflow-wrap:anywhere;min-width:0}#round-room button,#round-tools button,#round-history button,#round-room select{font-size:12px;padding:6px 9px}#round-tabs{background:#e4ece5;display:flex;border-radius:10px;padding:4px;margin-bottom:14px;gap:5px}#round-tabs button{flex:1;border:none;font-size:13px;padding:7px 4px;font-weight:600}#round-tabs button[aria-pressed=true]{background:#fffefa;color:#174e42;box-shadow:0 1px 4px #0001}#round-tools{background:#183934;color:#f1f9f3;border-radius:12px;padding:10px 15px;margin:0 0 16px}#round-tools small{color:#bed6d0}#round-tools button{color:white;border-color:#5b7b71}#round-tools .accent,#round-room .accent{background:#bceede;color:#123c33;border-color:#aedecf;font-weight:600}#round-tools button:hover{border-color:white}#round-mark{display:inline-flex;align-items:center;gap:8px}#round-mark:before{content:'';display:block;width:8px;height:8px;border-radius:50%;background:#ffa877}#round-room .tagline{font:11px ui-monospace,monospace;letter-spacing:.08em;color:#536b65}#round-room .row{gap:6px}#round-room h2{font-size:16px}#round-filter{max-width:52%}.round-totals{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:10px 0}.round-totals div{background:#edf3ec;padding:8px 9px;border-radius:7px}.round-totals div:nth-child(2){background:#fbecdb}.round-totals b{display:block;font-size:23px;letter-spacing:-.6px;line-height:1.22;font-weight:600;font-variant-numeric:tabular-nums}#round-conflicts{color:#9b4018}#round-progress{height:5px;background:#e4eae4;border-radius:6px;overflow:hidden;margin:0 0 9px}#round-progress i{display:block;height:100%;background:#26785f}#round-groups{max-height:205px;overflow:auto;display:grid;gap:5px;padding:4px 2px;margin-top:7px;overscroll-behavior:contain}#round-groups button,#round-members button{width:100%;text-align:left;display:block;background:#fffef9;color:#243f39;line-height:1.45}#round-groups button[aria-pressed=true],#round-members button[aria-pressed=true]{border-color:#36816e;background:#e6f4ed;color:#164133}#round-groups em,#round-members em{font-size:11px;font-style:normal;color:#7c501f;white-space:normal}#round-groups b{font-weight:550;font-size:13px}#round-members{display:grid;gap:6px;margin:7px 0;max-height:268px;overflow:auto}#round-members p{font-size:13px;margin:5px 0;white-space:pre-wrap}#round-picked{padding:12px 0 0;margin-top:10px;border-top:1px solid var(--line)}#round-person,#round-region,#round-meta{color:#526d66;font-size:12px}#round-issue{margin:6px 0;font-size:12px}#round-summary{font-size:12px;margin:4px 0 10px}#round-jump{margin-bottom:6px}#round-note{margin-top:7px;font-size:12px;color:#395f55}#round-note[data-bad=true]{color:#a72c1f;font-weight:600}#round-dirty{color:#ffe3bd}#round-room textarea,#round-room input,#round-history input,#round-history textarea,#round-history select,#round-who input{min-width:0;width:100%;border:1px solid #a7b9b2;background:#fffef9;border-radius:7px;padding:8px;color:#173b34;font:inherit;resize:vertical;cursor:text}#round-tools input:focus-visible,#round-room textarea:focus-visible,#round-history textarea:focus-visible{outline:3px solid #ed916a;outline-offset:1px}#round-who{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) 86px;gap:10px;margin:11px 0 2px}#round-tools label,#round-history label{display:grid;gap:4px;min-width:0;font-size:12px}#round-who input{font-size:13px;line-height:1.35}#round-snap{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}#round-snap button{font-variant-numeric:tabular-nums;display:grid;gap:2px;text-align:left}#round-snap button[aria-pressed=true] small{color:#d5e7dc}#round-through{font-size:12px;color:#805122}#round-who small{grid-column:1/-1}#round-room details, #round-history details{border-top:1px solid var(--line);padding:9px 0 2px;margin:8px 0}#round-room summary{font-size:13px}#round-room textarea{margin:8px 0 5px}#round-members small{font-size:11px}#round-info{padding:7px 9px;background:#eff2eb;white-space:pre-line;margin:8px 0;border-radius:7px;font-size:12px}#round-rail{position:relative;height:22px;margin:0 10px 5px}#round-rail button{position:absolute;transform:translateX(-50%);padding:2px 5px;border-radius:5px;border:1px solid #a2c6b5;background:#daf4ec;font:11px ui-monospace,monospace;color:#1b4d3f}#round-rail button[data-blocked=true]{border-color:#c07045;background:#ffe4c8;color:#813709}#round-rail button[aria-pressed=true]{background:#224c41;color:white;z-index:2}#round-overlay{position:absolute;pointer-events:none;z-index:2}#round-box{position:absolute;border:2px solid #ffb360;background:#ffad4f15;box-shadow:0 0 0 1px #38200c4d}#round-box span{background:#ffc47e;color:#14261e;padding:3px 5px;font-size:12px}#round-history{padding:15px 17px}#round-history code{color:#244c41}#round-history .line{padding:8px 0;border-top:1px solid var(--line);white-space:pre-line}#round-history .line small{display:block;margin:4px 0}#round-history h2{margin:0 0 8px}#round-roster{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(198px,100%),1fr));gap:10px;margin-bottom:12px}#round-roster div{padding:11px 13px;border-radius:8px;background:#edf2e9;display:grid;gap:3px}#round-journal{max-height:380px;overflow:auto}#round-past{max-height:240px;overflow:auto;margin:6px 0}#round-footer{color:#53706a;font-size:12px;margin:11px 0 0}#round-new-form{margin-top:12px;display:grid;gap:8px}#round-new-form select{max-width:100%}#round-actions button,#round-own button{min-height:32px}#round-own{margin-top:8px}#round-unresolved{color:#83421f}#round-room .entry{border-left:2px solid #b1d0c4;padding-left:8px;margin:5px 0;font-size:12px;white-space:pre-line}#round-files{display:none!important}#round-dialog{font-size:12px;color:#fff1c3}#round-new-form input{cursor:text}#round-disposition{white-space:pre-line;font-size:12px;color:#33544e}#round-tools [hidden],#round-room [hidden]{display:none!important}
@media(min-width:971px){.layout:has(#round-room:not([hidden])){grid-template-columns:minmax(0,1fr) minmax(335px,31%)}}@media(max-width:970px){#round-groups{grid-template-columns:repeat(2,minmax(0,1fr))}#round-tools{padding:10px}#round-tools .row{gap:6px}#round-room{font-size:13px}}@media(max-width:550px){#round-groups{grid-template-columns:minmax(0,1fr)}#round-who{grid-template-columns:1fr 1fr}#round-tools input{font-size:13px}.round-totals div{padding:7px}#round-history{padding:12px}#round-tools button{padding:6px 8px}#round-person{width:100%}}
</style>
<section id="round-tools"><div class="row space"><div class="row"><b id="round-mark">多轮会审</b><small id="round-meta-top"></small><small id="round-dirty"></small></div><div class="row"><button id="round-toggle" aria-expanded="false">填写身份</button><button id="round-load">合并文件</button><button id="round-start">提交意见</button><button class="accent" id="round-save">导出会审</button><input type="file" accept=".json,application/json" multiple id="round-files" aria-label="导入投稿或会审文件"></div></div>
<div id="round-who" hidden><label>审阅者编号<input id="round-id" maxlength="32" placeholder="例如 picture"></label><label>显示名<input id="round-name" maxlength="40" placeholder="可省略，沿用已有名称"></label><label>轮次<input id="round-index" type="number" min="1" step="1" max="9999" value="1"></label><small>自报编号，不是账号认证。请用自己的编号；导入没有署名的 notes.json 前先确认作者。历史记录不会被覆盖。</small></div><div id="round-dialog" role="status"></div></section>
<div id="round-tabs"><button id="round-main" aria-pressed="true">会审进度</button><button id="round-tech" aria-pressed="false">技术验收</button></div>
<section id="round-room" aria-label="会审意见"><div class="row space"><h2 id="round-version">本版意见</h2><span id="round-state" class="warn"></span></div>
<div class="round-totals"><div><small>意见组</small><b id="round-total"></b></div><div><small>待处置</small><b id="round-conflicts"></b></div><div><small>已复核</small><b id="round-complete"></b></div></div>
<div id="round-progress"><i id="round-progress-fill"></i></div><div id="round-summary"></div><div id="round-through" class="row space"><select id="round-time" aria-label="回看轮次"></select><small id="round-readonly"></small></div>
<div id="round-new-form" hidden><div class="row space"><b id="round-position"></b><button id="round-cancel">取消</button></div><select id="round-category" aria-label="意见类别"></select><textarea rows="3" maxlength="600" id="round-text" aria-label="意见正文" placeholder="这处画面或声音需要如何改动？"></textarea><input id="round-rect" aria-label="归一化区域" placeholder="可选区域 x,y,w,h，0–1"><button id="round-add" class="accent">按当前身份提交</button></div>
<div class="row space"><select id="round-filter" aria-label="筛选分组"><option value="all">全部分组</option><option value="dispute">待处置</option><option value="duplicate">重复意见</option><option value="waiting">待复核</option><option value="done">已复核</option><option value="lost">需定位</option></select><select id="round-person" aria-label="按审阅者筛选"></select></div>
<div id="round-groups"></div><div id="round-picked" hidden><div class="row space"><b id="round-kind"></b><small id="round-region"></small></div><div id="round-members"></div><div class="row" id="round-jump"></div><div id="round-info"></div><div id="round-disposition"></div>
<details id="round-handle"><summary>处置分歧或更新个人意见</summary><textarea id="round-why" rows="2" maxlength="400" placeholder="填写本次决定或状态变化的依据" aria-label="操作依据"></textarea><div class="row" id="round-actions"></div><div class="row" id="round-own"></div><small>处置只改变本版需跟进的范围，不授予复核通过。更新个人意见需要原审阅者编号和更高的轮次。</small></details>
<details><summary>查看意见历史</summary><div id="round-past"></div></details></div>
<div id="round-note" role="status"></div><p id="round-footer">页面仅在内存中保存改动。离开前请导出会审文件。</p></section>
<div id="round-rail" aria-label="会审时间标记"></div><div id="round-overlay" aria-hidden="true"><div id="round-box" hidden><span></span></div></div>
<section id="round-history" class="panel"><div class="row space"><h2>审阅者与轮次</h2><small id="round-history-count" aria-live="polite"></small></div><div id="round-snap" aria-label="历轮累计进度"></div><div id="round-roster"></div><details><summary>各轮投稿与原文</summary><div id="round-journal"></div></details><details><summary>处置记录与并行分支</summary><div id="round-decisions"></div></details></section>`;

function mountMeeting(list,api,notes,seed,revision){
  const $=id=>document.getElementById(id),a=k=>$('round-'+k),put=(k,t)=>{a(k).textContent=t;};
  const el=(tag,s)=>{const q=document.createElement(tag);if(s!==undefined)q.textContent=s;return q;};
  const button=(s,fn)=>{const b=el('button',s);b.onclick=fn;return b;};
  const aside=document.querySelector('aside'),tech=el('div'),film=$('film'),layer=a('overlay');
  tech.append(...aside.childNodes);aside.append(a('tabs'),a('room'),tech);tech.hidden=true;
  const layout=document.querySelector('.layout');layout.before(a('tools'));layout.after(a('history'));
  film.parentElement.append(layer);document.querySelector('.strip').after(a('rail'));
  const index=()=>Array.from($('tabs').children).findIndex(b=>b.getAttribute('aria-pressed')==='true');
  const current=()=>list[index()],frame=()=>current().report.range.from+Number($('scrub').value);
  const ver=d=>{const i=list.findIndex(v=>v.digest===d);return i<0?'外部':'V0'+(i+1);};
  const key=(m)=>m.reviewer+':'+m.item.id;
  const labels={fixed:'标记修订',verified:'确认复核',reopened:'退回',open:'创建',bind:'绑定当前帧'};
  let journal=seed,snapshot=seed,summary,selected=null,reference=null,dirty=false,busy=false,draft=null,until=0;
  const initialRefs=api.heads(seed).map(m=>m.ref);
  const meta=(m)=>m.name+' · R'+m.round+' · '+m.item.id;
  const seek=f=>{if(f===null)return;film.pause();$('scrub').value=f-current().report.range.from;$('scrub').dispatchEvent(new Event('input',{bubbles:true}));};
  const msg=(s,error=false)=>{put('note',s);put('dialog',error?s:'');a('note').dataset.bad=String(error);};
  const picked=()=>summary.groups.find(g=>g.id===selected),member=()=>picked()?.rows.find(m=>m.ref===reference);
  const position=m=>m.frame===null?notes.states[m.status]:'F'+m.frame;
  const included=(g,m)=>g.retained.includes(m.ref);
  const showWho=on=>{a('who').hidden=!on;a('toggle').setAttribute('aria-expanded',String(on));};
  const identity=()=>{
    const id=a('id').value.trim(),round=a('index').valueAsNumber;
    if(!/^[a-z][a-z0-9-]{0,31}$/.test(id)||!Number.isInteger(round)||round<1||round>9999){showWho(true);throw Error('请填写自己的小写编号与 1–9999 的轮次。');}
    const old=journal.sheets.find(s=>s.reviewer===id),name=a('name').value.trim()||old?.name||id;
    if(old&&name!==old.name){showWho(true);throw Error('同一编号的名称不一致，请核实身份。');}
    return {id,name,round};
  };
  function download(data,filename){
    const link=el('a'),url=URL.createObjectURL(new Blob([api.canonical(data)+'\n'],{type:'application/json'}));
    link.href=url;link.download=filename;link.click();setTimeout(()=>URL.revokeObjectURL(url),15000);
  }
  async function change(fn){
    if(until){msg('历史轮次只读，切回最新后再编辑。',true);return;}
    if(busy)return;busy=true;a('time').disabled=true;
    try{
      const old=journal,reply=await fn();if(!reply)return;
      const next=reply.journal;await api.validate(next,list);
      if(api.canonical(old)===api.canonical(next)){msg('此投稿已存在，没有重复计数。');return;}
      journal=next;dirty=true;put('dirty','有未导出的更改');
      if(reply.reset){draft=null;a('new-form').hidden=true;a('text').value='';a('rect').value='';}
      a('why').value='';a('filter').value='all';a('person').value='';render(reply.prefer,reply.ref);msg(reply.msg);
    }catch(e){msg('未写入：'+e.message,true);}finally{busy=false;a('time').disabled=false;}
  }
  function fit(){
    const box=film.getBoundingClientRect(),host=film.parentElement.getBoundingClientRect(),{width,height}=current().report.meta;
    const k=Math.min(box.width/width,box.height/height),w=width*k,h=height*k;
    Object.assign(layer.style,{left:(box.left-host.left+(box.width-w)/2)+'px',top:(box.top-host.top+(box.height-h)/2)+'px',width:w+'px',height:h+'px'});
  }
  function overlay(){
    const m=member(),r=m?.item.rect,box=a('box');box.hidden=!r||m.frame!==frame()||a('room').hidden;
    if(!box.hidden){['left','top','width','height'].forEach((k,i)=>box.style[k]=100*r[i]+'%');box.firstChild.textContent=selected;}
    if(draft)a('add').disabled=frame()!==draft.frame||current().digest!==draft.digest;
    for(const b of a('own').children)b.disabled=b.dataset.op!=='bind'&&m?.frame!==frame();
  }
  function choose(g,m,go=true){
    selected=g.id;reference=m.ref;film.pause();a('why').value='';
    if(go)seek(m.frame);groups();detail();overlay();
  }
  function visible(g){
    const k=a('filter').value,who=a('person').value;
    return (!who||g.rows.some(m=>m.reviewer===who))&&(k==='all'||(k==='dispute'?g.blocked:k==='duplicate'?g.kind==='duplicate':k==='waiting'?!g.verified:k==='done'?g.verified:g.rows.some(m=>m.frame===null)));
  }
  function groups(){
    const available=summary.groups.filter(visible),box=a('groups');
    box.replaceChildren(...available.map(g=>{
      const b=button('',()=>choose(g,g.rows[0])),top=el('div');top.className='row space';
      top.append(el('b',g.id+' · '+(g.first===null?'待定位':'F'+g.first)+' · '+notes.kinds[g.rows[0].item.category]),el('em',g.blocked?'待处置':g.verified?'已复核':api.types[g.kind]));
      b.append(top,el('small',g.rows.map(m=>m.name).join(' / ')));b.dataset.group=g.id;b.setAttribute('aria-pressed',String(g.id===selected));return b;
    }));
    if(!available.length)box.textContent=summary.total?'当前筛选无结果':'填写身份后提交第一条意见，或导入审阅文件。';
    const rail=a('rail');rail.hidden=a('room').hidden||!available.some(g=>g.first!==null);
    rail.replaceChildren(...available.filter(g=>g.first!==null).map(g=>{
      const b=button(g.id,()=>choose(g,g.rows.find(m=>m.frame===g.first)));
      b.style.left=100*(g.first-current().report.range.from)/Math.max(1,current().rows.length-1)+'%';
      b.dataset.blocked=String(g.blocked);b.title='F'+g.first+' · '+api.types[g.kind];b.setAttribute('aria-pressed',String(g.id===selected));return b;
    }));
  }
  function detail(){
    const g=picked(),m=member();a('picked').hidden=!m;if(!m)return;
    put('kind',g.id+' · '+api.types[g.kind]);put('region',m.item.rect?'区域批注':'整帧批注');
    a('members').replaceChildren(...g.rows.map((q,i)=>{
      const b=button('',()=>choose(g,q));b.dataset.reviewer=q.reviewer;b.setAttribute('aria-pressed',String(q.ref===reference));
      b.append(el('small',(i+1)+'. '+meta(q)),el('p',q.item.text),el('em',position(q)+(q.frame===null?'':' · '+notes.states[q.status])+(included(g,q)?'':' · 保留原文，不计入本次跟进')));return b;
    }));
    a('jump').replaceChildren(...list.map((v,i)=>{
      const p=notes.locate(m.item,v),b=button(ver(v.digest)+' '+(p.frame===null?'—':'F'+p.frame),()=>{
        if(i!==index())$('tabs').children[i].click();render(key(m),m.ref);seek(p.frame);overlay();
      });b.title=notes.states[p.status];b.setAttribute('aria-pressed',String(i===index()));return b;
    }));
    const ix=initialRefs.indexOf(m.ref),delta=until?null:revision?.summary[index()]?.rows[ix];
    const lines=['原始位置 '+ver(m.item.events[0].anchor.digest)+' F'+m.item.events[0].anchor.frame+' · '+notes.states[m.status]];
    if(delta?.previous&&delta.frame===m.frame){
      const p=delta.previous;
      if(p.visual)lines.push('对上一版 RGB 均差 '+p.visual.mae.toFixed(3)+' / 255');
      if(p.rmsBefore!==null&&p.rmsAfter!==null)lines.push('声音 RMS '+p.rmsBefore.toFixed(5)+' → '+p.rmsAfter.toFixed(5));
    }else if(m.frame===null)lines.push('不自动定位。可回原版查看或由作者在新一轮重新绑定。');
    else if(ix<0)lines.push('导出会审文件，重新生成页面后更新差异。');
    put('info',lines.join('\n'));
    const d=journal.decisions.find(q=>q.id===g.decision);
    put('disposition',g.tips.length>1?'存在并行处置，未选定优先结果。请重新确认。':d?api.ops[d.op]+' · '+d.by+' · R'+d.round+'\n'+d.reason:g.blocked?'请对照各方原文后决定跟进方式。':'');
    a('actions').replaceChildren();
    if(g.rows.length>1)for(const [op,label] of Object.entries(api.ops)){
      const b=button(op==='choose'?'采纳选中项':label,()=>change(async()=>{
        const who=identity(),q=await api.decide(journal,current(),{group:g.id,by:who.id,round:who.round,op,reason:a('why').value.trim(),pick:op==='choose'?g.rows.indexOf(m)+1:undefined});
        return {journal:q,prefer:key(m),ref:m.ref,msg:'处置已记录，只对当前版本及本组成员生效。'};
      }));b.dataset.op=op;a('actions').append(b);
    }
    const ops=[...(notes.transitions[m.status]??[])];if(m.item.events[0].anchor.digest!==current().digest)ops.push('bind');
    a('own').replaceChildren(...ops.map(op=>{
      const b=button(labels[op],()=>change(async()=>{
        const who=identity(),target=current();
        if(who.id!==m.reviewer||who.round<=m.round)throw Error('只能以原作者的编号在更高轮次提交修订。');
        if(op!=='bind'&&frame()!==m.frame)throw Error('请先返回意见所在帧。');
        const personal=notes.update({format:'melo-notes/1',items:[m.item]},target,m.item.id,op,a('why').value.trim(),frame());
        const part=await api.submit(personal,who.id,who.name,who.round);
        return {journal:await api.merge([journal,part],list),prefer:key(m),msg:'已新增个人投稿，原轮次仍保留。'};
      }));b.dataset.op=op;return b;
    }));
    a('past').replaceChildren(...m.item.events.map(e=>{const q=el('div',ver(e.anchor.digest)+' F'+e.anchor.frame+' · '+labels[e.op]+(e.reason?'\n'+e.reason:''));q.className='entry';return q;}));
  }
  function rewind(round){
    if(busy||draft){a('time').value=String(until);msg('请先处理当前草稿或等待写入完成。',true);return;}
    const m=member();film.pause();until=round;a('why').value='';render(m&&key(m),reference);
    msg(until?'回看截至 R'+until+' 的累计记录，原始投稿和处置均未改动。':'已回到最新会审。');
  }
  a('time').onchange=e=>rewind(+e.target.value);
  function history(){
    const checkpoints=api.timeline(journal,current());
    a('time').replaceChildren(new Option('最新会审','0'),...checkpoints.map(t=>new Option('截至 R'+t.round,String(t.round))));
    a('time').value=String(until);put('readonly',until?'历史快照 · 只读':'');
    a('snap').replaceChildren(...checkpoints.map(t=>{
      const b=button('R'+t.round+'　新增 '+t.posts+' 份',()=>rewind(t.round));
      b.append(el('small',t.verified+'/'+t.total+' 组已复核 · '+t.conflicts+' 组待处置'));
      b.setAttribute('aria-pressed',String(until===t.round));return b;
    }));
    if(until)a('snap').append(button('回到最新',()=>rewind(0)));
    put('history-count',summary.submitted+' 条历史投稿意见 · '+summary.active+' 条当前意见');
    a('roster').replaceChildren(...summary.people.map(p=>{
      const q=el('div');q.append(el('strong',p.name+' / '+p.reviewer),el('small',p.rounds.map(n=>'R'+n).join(' · ')+'　'+p.sheets+' 份投稿'),el('span',p.verified+' / '+p.active+' 条已复核 · '+p.blocked+' 组待处置'));return q;
    }));
    a('journal').replaceChildren(...snapshot.sheets.map(s=>{
      const q=el('div');q.className='line';q.append(el('strong',s.name+' · R'+s.round+'　'),el('code',s.id.slice(0,12)));
      q.append(button('导出此稿',()=>download({...api.empty(),sheets:[s]},s.reviewer+'-r'+s.round+'.json')));
      for(const item of s.book.items)q.append(el('small',item.id+' · '+notes.states[notes.locate(item,current()).status]+'　'+item.text));return q;
    }));
    a('decisions').replaceChildren(...snapshot.decisions.map(d=>{
      const q=el('div');q.className='line';const live=summary.groups.some(g=>g.tips.includes(d.id));
      q.append(el('b',ver(d.target)+' · R'+d.round+' · '+d.by+'　'+api.ops[d.op]+(live?' / 本版当前':' / 历史或其他版本')),
        el('small',d.reason),el('small','处置 '+d.id.slice(0,10)+' · 父记录 '+(d.parents.map(s=>s.slice(0,10)).join(' / ')||'无')));
      for(const ref of d.members){const [id,n]=ref.split(':'),s=journal.sheets.find(k=>k.id===id);q.append(el('small',(d.pick===ref?'采纳 · ':'')+s.name+' R'+s.round+' · '+s.book.items.find(x=>x.id===n).text));}return q;
    }));
    if(!snapshot.decisions.length)put('decisions','暂无处置记录。');
  }
  function render(prefer,ref){
    snapshot=until?api.through(journal,until):journal;
    summary=api.summary(snapshot,current());const who=a('person').value;
    a('load').disabled=a('start').disabled=Boolean(until);a('handle').hidden=Boolean(until);
    a('person').replaceChildren(new Option('全部审阅者',''),...summary.people.map(p=>new Option(p.name+' · '+p.reviewer,p.reviewer)));
    if(summary.people.some(p=>p.reviewer===who))a('person').value=who;
    put('version',ver(summary.digest)+' 复核');put('total',summary.total);put('conflicts',summary.conflicts);put('complete',summary.verified);
    put('state',summary.clear?'意见已复核':summary.total?'尚未签收':'待投稿');a('state').className=summary.clear?'pass':'warn';
    a('progress-fill').style.width=100*summary.verified/Math.max(1,summary.total)+'%';
    put('summary',summary.duplicates+' 组重复 · '+summary.parallel+' 组并行决定 · '+summary.unresolved+' 组未复核');
    const n=new Set([...snapshot.sheets,...snapshot.decisions].map(s=>s.round)).size;
    put('meta-top',summary.people.length+' 位审阅者 / '+n+' 轮 / '+snapshot.sheets.length+' 份投稿'+(until?' · 历史只读':''));
    const available=summary.groups.filter(visible);
    const g=available.find(g=>g.rows.some(m=>m.ref===ref))??available.find(g=>g.rows.some(m=>key(m)===prefer))??available.find(g=>g.blocked)??available[0];
    selected=g?.id;reference=(g?.rows.find(m=>m.ref===ref)??g?.rows.find(m=>key(m)===prefer)??g?.rows[0])?.ref;
    a('save').disabled=!journal.sheets.length||Boolean(until);groups();detail();history();fit();overlay();
  }
  function switchPanel(on){a('room').hidden=!on;tech.hidden=on;a('main').setAttribute('aria-pressed',String(on));a('tech').setAttribute('aria-pressed',String(!on));groups();fit();overlay();}
  a('main').onclick=()=>switchPanel(true);a('tech').onclick=()=>switchPanel(false);
  a('toggle').onclick=()=>showWho(a('who').hidden);
  a('category').replaceChildren(...Object.entries(notes.kinds).map(([id,t])=>new Option(t,id)));
  a('start').onclick=()=>{
    if(draft){msg('已有草稿，请先提交或取消。',true);return;}
    switchPanel(true);film.pause();showWho(true);draft={frame:frame(),digest:current().digest};
    a('new-form').hidden=false;put('position',ver(draft.digest)+' · F'+draft.frame);a('text').focus();overlay();
  };
  a('cancel').onclick=()=>{draft=null;a('new-form').hidden=true;a('text').value='';a('rect').value='';};
  a('add').onclick=()=>change(async()=>{
    const who=identity();if(frame()!==draft.frame||current().digest!==draft.digest)throw Error('请先回到草稿绑定的版本与帧。');
    const raw=a('rect').value.trim();if(raw&&raw.split(',').some(x=>!x.trim()))throw Error('请填写完整的区域数值');
    const rect=raw?raw.split(',').map(Number):null;
    const ids=new Set(journal.sheets.filter(s=>s.reviewer===who.id).flatMap(s=>s.book.items.map(n=>n.id)));
    let k=1;while(ids.has('note-'+k))k++;const id='note-'+k;
    const book=notes.add(notes.empty(),current(),{id,category:a('category').value,text:a('text').value.trim(),frame:draft.frame,rect});
    const sheet=await api.submit(book,who.id,who.name,who.round);
    return {journal:await api.merge([journal,sheet],list),prefer:who.id+':'+id,reset:true,msg:'已新增独立投稿。请导出会审文件留存。'};
  });
  a('load').onclick=()=>a('files').click();
  a('files').onchange=e=>{
    const files=Array.from(e.target.files??[]);e.target.value='';if(!files.length)return;
    change(async()=>{
      if(files.length>47||files.reduce((n,f)=>n+f.size,0)>16*1024*1024)throw Error('请分批导入，每批不超过 47 份和 16 MiB。');
      const inputs=[journal];
      for(const f of files){
        const raw=JSON.parse(await f.text());
        if(raw.format==='melo-notes/1'){
          if(files.length!==1)throw Error('未署名批注必须逐份导入，以免误归到同一作者。');
          const who=identity();inputs.push(await api.submit(raw,who.id,who.name,who.round));
        }else inputs.push(raw);
      }
      const result=await api.merge(inputs,list);const added=result.sheets.length-journal.sheets.length;
      return {journal:result,msg:'已合并 '+added+' 份新投稿，原始分支保留；重复投稿不计入。'};
    });
  };
  a('save').onclick=()=>{download(journal,'rounds.json');dirty=false;put('dirty','');msg('已请求导出，请确认下载完成。原交付包不变。');};
  for(const k of ['text','why'])a(k).onkeydown=e=>e.stopPropagation();
  for(const k of ['filter','person'])a(k).onchange=()=>{a('why').value='';render();};
  $('tabs').addEventListener('click',e=>{if(!e.target.closest('button'))return;const m=member();a('why').value='';render(m&&key(m),reference);msg('当前处置只针对 '+ver(current().digest)+'。');});
  new MutationObserver(overlay).observe($('frame'),{childList:true,subtree:true,characterData:true});
  new ResizeObserver(fit).observe(film.parentElement);film.addEventListener('loadedmetadata',fit);
  window.addEventListener('beforeunload',e=>{if(dirty||draft){e.preventDefault();e.returnValue='';}});
  render();if(list.length>1)$('tabs').lastElementChild.click();
  const first=summary.groups.find(g=>g.blocked&&g.first!==null);
  if(first)choose(first,first.rows.find(m=>m.status==='fixed')??first.rows[0]);
  showWho(!journal.sheets.length);msg('按版本查看分歧；每条意见独立保留。审阅者编号为自报身份。');
}

export function roundExtension(ledger,revision){
  const literal=x=>JSON.stringify(x).replaceAll('<','\\u003c');
  const digest=`async s=>{if(!globalThis.crypto?.subtle)throw Error('当前浏览器无法计算摘要，请用本地浏览器或命令行处理');return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),n=>n.toString(16).padStart(2,'0')).join('');}`;
  return {markup,start:`const model=(${String(createAnnotations)})();(${String(mountMeeting)})(list,(${String(createRounds)})(model,${digest}),model,${literal(ledger)},${literal(revision)});`};
}
