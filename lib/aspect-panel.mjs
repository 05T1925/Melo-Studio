import {join} from 'node:path';
import {writeFileSync} from 'node:fs';
import {resultDir,pkg} from './registry.mjs';
import {querySources} from './sources.mjs';
import {createAspects} from './aspects.mjs';
import {createCut} from './cut.mjs';
import {createSound} from './sound.mjs';
import {composite} from './composite.mjs';
import {createTween} from './morph.mjs';
import {createBrush} from './brush.mjs';
import {createLens} from './lens.mjs';
import {createWeather} from './weather.mjs';
import {createField} from './field.mjs';
import {picture} from './scene.mjs';
import {sampleCloud} from './particles.mjs';
import {measure,plotInk} from './ink.mjs';
import {fontAssets} from './timeline.mjs';

function mount(doc,hash,seed,timeline,assets,type,refs,subtitles=null){
  const api=createAspects(),$=id=>document.getElementById(id),text=(id,v)=>$(id).textContent=v;
  const {rows,frames,fps}=timeline,fmt=f=>'F'+String(f).padStart(3,'0');
  let plan=structuredClone(seed),current='tall',frame=Math.min(doc.poster??0,frames-1),clip,playing=0,source,audio,serial=0;
  const views={},images={},panes={},badges={},tags={};let captionUI;
  const checked=fn=>async()=>{try{await fn();}catch(e){text('status',e.message);}};
  const make=(tag,caption)=>{const el=document.createElement(tag);if(caption!==undefined)el.textContent=caption;return el;};
  const button=(label,fn)=>{const el=make('button',label);el.onclick=checked(fn);return el;};
  function build(k,p){
    const {doc:next,origin,zones}=api.compose(doc,hash,p,k),bank=Object.create(null);
    let min=Infinity,who='';
    const mark=(key,x,y,pad)=>{const [l,t,r,b]=key.startsWith('type:')?zones.title:zones.subject;
      const gap=Math.min(x-l,r-x,y-t,b-y)-pad;if(gap<min){min=gap;who=key;}};
    for(const [id,raw] of Object.entries(next.sources)){
      const template=assets[origin[id]],s={...raw,...template.fixed,_watch:mark,seconds:raw.frames/raw.fps};
      if(s.lens)s._rig=optics.compile(s);if(s.layers)type.attach(s);
      bank[id]={s,draw:template.draw,width:next.width,height:next.height};
    }
    const edit={bank,timeline:cut.layout(next,bank)};
    return {doc:next,zones,edit,paint(f){min=Infinity;who='';const svg=picture({_edit:edit},null,f,plotInk,sampleCloud,optics,weather);return {svg,min,who};}};
  }
  function activate(k){current=k;for(const id of api.formats)panes[id].setAttribute('aria-pressed',String(id===k));controls();captionUI?.select(k);}
  for(const k of api.formats){
    views[k]=build(k,plan);const v=views[k],el=panes[k]=button('',()=>activate(k));el.id='view-'+k;
    const top=make('span'),box=make('span');box.className='box';top.className='line';
    top.append(make('b',api.labels[k]),make('small',v.doc.width+' × '+v.doc.height));
    const image=images[k]=make('img');image.id=k;image.alt=api.labels[k];image.width=v.doc.width;image.height=v.doc.height;box.append(image);
    for(const name of ['subject','title']){const mask=make('i');mask.className=name;box.append(mask);}
    const status=badges[k]=make('small');status.className='meter';el.append(top,box,status);$('views').append(el);
  }
  function draw(only){
    for(const k of only?[only]:api.formats){
      const v=views[k],{svg,min,who}=v.paint(frame);
      images[k].src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
      badges[k].textContent=Number.isFinite(min)?(min<0?'超界 ':'当前余量 ')+Math.abs(min).toFixed(1)+' px · '+who:'未测到主体';
      badges[k].classList.toggle('warn',min<0);
      for(const [id,[l,t,r,b]] of Object.entries(v.zones)){
        const {width:w,height:h}=v.doc;panes[k].querySelector('.'+id).style.inset=`${100*t/h}% ${100-100*r/w}% ${100-100*b/h}% ${100*l/w}%`;
      }
    }
    captionUI?.cursor(frame);
    text('frame',fmt(frame));$('scrub').value=frame;text('time',(frame/fps).toFixed(2)+' / '+(frames/fps).toFixed(2)+' s');
    const active=cut.at(timeline,frame).sources;text('local',active.map(q=>q.id+' · '+fmt(q.frame)).join('  +  '));
    if(!active.some(q=>q.id===clip)){clip=active.at(-1).id;controls();}
    for(const r of rows)tags[r.id].setAttribute('aria-pressed',String(r.id===clip));
  }
  function stop(){serial++;cancelAnimationFrame(playing);playing=0;if(source){source.stop();source.disconnect();source=null;}text('play','播放');}
  function seek(f){stop();frame=Math.max(0,Math.min(frames-1,Math.round(f)));draw();}
  async function play(voiced){
    if(playing||source){stop();if(!voiced)return;}
    stop();const ticket=serial,start=frame===frames-1?0:frame;
    let clock;
    if(voiced){
      audio??=new AudioContext();await audio.resume();if(ticket!==serial)return;
      const edit=views.wide.edit,{pcm,report}=cut.mix(edit.timeline,edit.bank,start,frames-start);
      const buf=audio.createBuffer(2,report.samples,report.rate);
      for(let i=0;i<2;i++){const ch=buf.getChannelData(i);for(let n=0;n<ch.length;n++)ch[n]=pcm[n*2+i]/32768;}
      source=audio.createBufferSource();source.buffer=buf;source.connect(audio.destination);
      const t=audio.currentTime;source.start(t);clock=()=>audio.currentTime-t;
    }else{const t=performance.now();clock=()=>(performance.now()-t)/1000;}
    text('play','暂停');
    function tick(){if(ticket!==serial)return;const f=start+Math.floor(clock()*fps);if(frame!==f){frame=Math.min(f,frames-1);draw();}if(f>=frames)stop();else playing=requestAnimationFrame(tick);}
    tick();
  }
  $('play').onclick=checked(()=>play(false));$('listen').hidden=!timeline.voiced;$('listen').onclick=checked(()=>play(true));
  $('scrub').max=frames-1;$('scrub').oninput=e=>seek(+e.target.value);$('back').onclick=()=>seek(frame-1);$('ahead').onclick=()=>seek(frame+1);
  $('guides').onchange=e=>$('views').classList.toggle('clean',!e.target.checked);
  document.addEventListener('keydown',e=>{if(e.target.matches('input,select,textarea')||e.ctrlKey||e.metaKey||e.altKey)return;
    if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();seek(frame+(e.key==='ArrowLeft'?-1:1));}});
  for(const r of rows){const b=tags[r.id]=button(r.label+'　'+fmt(r.start),()=>{clip=r.id;seek(Math.min(r.end-1,Math.floor((r.start+r.end-1)/2)));controls();});b.dataset.clip=r.id;$('shots').append(b);}
  function apply(next){
    stop();const view=build(current,next);view.paint(frame);views[current]=view;plan=next;draw(current);text('status','修改只在本页有效，请导出计划，整段用 aspect plan --strict 复核。');
  }
  function controls(){
    if(!clip||subtitles)return;
    const shot=rows.find(r=>r.id===clip),raw=doc.sources[shot.source];
    text('which',api.labels[current]+'　/　'+shot.label);$('controls').replaceChildren();$('margins').replaceChildren();
    function slider(key,label,min,max,index){
      const field=index===undefined?plan.views[current].clips[clip][key]:plan.views[current].safe[index];
      const row=make('label'),input=make('input'),out=make('output');input.type='range';input.id='set-'+key;input.min=min;input.max=max;input.step=.005;input.value=field;
      const write=v=>out.textContent=(v*100).toFixed(1)+'%';write(field);
      input.oninput=checked(()=>{
        const next=structuredClone(plan),v=+input.value,settings=next.views[current],data=index===undefined?settings.clips[clip]:settings.safe,prop=index??key,last=data[prop];
        data[prop]=v;try{apply(next);write(v);}catch(e){input.value=last;throw e;}
      });row.append(make('span',label),input,out);$(index===undefined?'controls':'margins').append(row);
    }
    slider('x','水平',-.4,.4);slider('y','垂直',-.4,.4);slider('zoom','主体',.5,1.6);
    if(raw.layers){slider('textX','标题 X',-.4,.4);slider('textY','标题 Y',-.4,.4);slider('type','字号',.5,1.8);}
    ['左','上','右','下'].forEach((v,i)=>slider('edge'+i,v+'边距',0,.35,i));
  }
  $('reset').onclick=checked(()=>{const next=structuredClone(plan);next.views[current].clips[clip]=structuredClone(seed.views[current].clips[clip]);apply(next);controls();});
  $('edge-reset').onclick=checked(()=>{const next=structuredClone(plan);next.views[current].safe=seed.views[current].safe.slice();apply(next);controls();});
  function save(name,data){const a=make('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'}));a.download=name+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);}
  $('save').onclick=()=>save('layout',plan);$('recipe').onclick=()=>save(current,views[current].doc);
  const cards=refs.map(v=>{const item=make('article'),a=make('a',v.name);a.href=v.url;a.target='_blank';a.rel='noopener noreferrer';item.append(a,make('p',v.scope),make('small',v.limit),make('code',v.repo+' · '+v.commit.slice(0,9)+' · '+v.licenseHint));return item;});
  $('library').append(...cards);$('search').oninput=e=>cards.forEach((c,i)=>c.hidden=!JSON.stringify(refs[i]).toLowerCase().includes(e.target.value.toLowerCase().trim()));
  $('refs').onclick=()=>save('aspect-references',refs);
  if(subtitles)captionUI=subtitles({$,text,make,button,save,views,formats:api.formats,labels:api.labels,type,seek,draw,stop,frame:()=>frame});
  text('name',doc.title);text('meta',fps+' fps / '+frames+' 帧');draw();activate(current);
}

export function editor({job,doc,hash,plan,timeline},extension=null){
  const literal=x=>JSON.stringify(x).replaceAll('<','\\u003c'),bank=job.s._edit.bank;
  const jobs=Object.entries(bank).map(([key,{s,draw}])=>`${literal(key)}:{fixed:${literal({_ink:s._ink,_cloud:s._cloud,_morph:s._morph})},draw:(${draw})}`);
  const font=extension||Object.values(bank).some(x=>x.s.layers)?fontAssets():{script:'',factory:'null',credits:''};
  const references=querySources(['--area',extension?'字幕与阅读':'多画幅编排','--pinned']);
  const code=`const createAspects=${createAspects},sound=(${createSound})(),cut=(${createCut})(sound),composite=${composite},brush=(${createBrush})(),pose=(${createTween})(${measure}),plotInk=${plotInk},sampleCloud=${sampleCloud},optics=(${createLens})(),weather=(${createWeather})((${createField})()),picture=${picture};
  (${mount})(${literal(doc)},${literal(hash)},${literal(plan)},${literal(timeline)},{${jobs.join(',')}},${font.factory},${literal(references)},${extension?.factory??'null'});`;
  if(/<\/script/i.test(code)||Buffer.byteLength(code)>64*1024*1024)throw Error('三联预览超出离线限制');
  const html=`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'"><title>Melo Studio · 三画幅编排</title><style>
  *{box-sizing:border-box}body{margin:0;background:#101a21;color:#f2f0e7;font:14px/1.55 system-ui,"PingFang SC",sans-serif;--line:#364852;--sea:#9ce4d3;--gold:#ffc785;--dim:#acc0c8;color-scheme:dark}main{max-width:1550px;margin:auto;padding:20px clamp(12px,3vw,54px)}header,.line,.rail,.row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}header,.line{justify-content:space-between}header{border-bottom:1px solid var(--line);padding-bottom:14px}header b{letter-spacing:.16em}small,footer{color:var(--dim);font-size:12px}h1{font:500 clamp(23px,2.5vw,34px)/1.3 Georgia,"Songti SC",serif;margin:0}.head{margin:20px 0 16px}button,input{font:inherit;color:inherit;max-width:100%;min-width:0;border:1px solid #425962;background:#17262f;border-radius:8px;padding:7px 11px}input{accent-color:var(--sea)}button,summary,input[type=range]{cursor:pointer}button:hover,button[aria-pressed=true]{color:var(--sea);border-color:var(--sea);background:#1b343b}button:focus-visible,input:focus-visible,summary:focus-visible{outline:2px solid var(--gold);outline-offset:3px}#save,#play{background:var(--sea);color:#11232a;border-color:var(--sea);font-weight:650}#views{display:grid;gap:12px;grid-template-columns:minmax(0,1.64fr) minmax(0,1fr) minmax(0,.61fr)}#views button{padding:10px;display:flex;flex-direction:column;justify-content:space-between;gap:10px;align-items:stretch;text-align:left;border-radius:12px}#views button[aria-pressed=true]{box-shadow:inset 0 0 0 1px var(--sea)}#views .line{gap:3px}#views button b{font-size:13px}.box{position:relative;display:block;width:100%}.box img{display:block;width:100%;height:auto;border-radius:4px}.box i{position:absolute;pointer-events:none;box-shadow:0 0 0 1px #14283148}.subject{border:1px solid #88ffddbf}.title{border:1px dashed #ffd196d6}.clean i{display:none}.meter{overflow-wrap:anywhere;font:12px/1.5 ui-monospace,monospace}.warn{color:#ff9787}section,details{margin-top:14px;border-radius:12px;border:1px solid var(--line);padding:15px;background:#17242c}#frame,.gold,output{color:var(--gold)}#frame{font:600 17px monospace}#scrub{flex:1;padding:0}.rail{flex-wrap:nowrap;margin:0 0 12px}.row{gap:7px}#shots button{font-size:13px}#local,code{font:12px/1.6 monospace;color:var(--dim);overflow-wrap:anywhere}h2{margin:0;font-size:15px}#which,a,summary,.mint{color:var(--sea)}#controls,#margins{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px 24px;margin:14px 0 0}#controls label,#margins label{display:grid;grid-template-columns:4em minmax(0,1fr) 4em;align-items:center;font-size:13px}#controls input,#margins input{padding:0;width:100%}output{text-align:right;font:13px monospace}#status{margin-top:10px;display:block}details details{padding:8px 0 0;background:transparent;border:0;border-top:1px solid var(--line);border-radius:0}details .row{margin-top:12px}#library{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,310px),1fr));gap:15px}article{padding:15px 0;border-bottom:1px solid var(--line);overflow-wrap:anywhere}article p{margin:6px 0}article code{display:block;margin-top:6px}footer{margin:15px 0}pre{white-space:pre-wrap;overflow-wrap:anywhere}a{text-underline-offset:3px}[hidden]{display:none!important}
  @media(max-width:1000px){#views{gap:7px}#views button{padding:6px}#controls,#margins{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:730px){#views{grid-template-columns:1fr .64fr}#wide{grid-area:auto}#view-wide{grid-column:1/-1}#controls,#margins{grid-template-columns:1fr}#views .line{align-items:start;flex-direction:column}main{padding:13px}section,details{padding:12px}header{gap:7px}button{font-size:13px;padding:7px}.head{margin:12px 0}.meter{font-size:11px}.row{gap:5px}}
  </style></head><body><main><header><div class="row"><svg width="32" height="24" viewBox="0 0 32 24" fill="none" stroke="#9ce4d3" stroke-width="1.7"><path d="M2 20V5l7 9 7-12 7 12 7-9v15M10 21l6-10 6 10"/></svg><b>MELO STUDIO</b><small> / 三画幅编排</small></div><div class="row"><button id="recipe">导出本版配方</button><button id="save">导出画幅计划</button></div></header>
  <div class="line head"><div><h1 id="name"></h1><small id="meta"></small></div><label><input id="guides" type="checkbox" checked> 显示参考线　<small class="mint">主体</small> / <small class="gold">文字</small></label></div>
  <div id="views"></div><section><div class="rail"><b id="frame"></b><input type="range" min="0" id="scrub" aria-label="总片时间轴"><small id="time"></small></div><div class="line"><div class="row"><button id="back">−1</button><button id="play">播放</button><button id="ahead">+1</button><button id="listen">有声播放</button><span id="local"></span></div><div class="row" id="shots"></div></div></section>
  <section><div class="line"><h2>调整镜头　<span id="which"></span></h2><button id="reset">还原本镜</button></div><div id="controls"></div><details><summary>当前画幅的安全区</summary><div id="margins"></div><div class="row"><button id="edge-reset">还原边距</button><small>文字边距额外增加 3%，参考线不导出到影片。</small></div></details><small id="status" role="status">点击画面选择版本，点击镜头跳转。余量仅反映当前绘制帧，调整后请导出计划。</small></section>
  ${extension?.panel??''}<details id="research"><summary>开发参考　/　${references.length} 个固定文件 · 技能、SDK 与技术规范</summary><div class="row"><input id="search" type="search" placeholder="例如 SDK、Skill、视口" aria-label="筛选参考"><button id="refs">导出引用清单</button><small>仅方法参考；点标题可联网查看固定版本。</small></div><div id="library"></div></details>
  <footer>MELO STUDIO　/　${pkg.version}　·　预览来自母版，非解码成片。安全区不包含泛光、装饰或平台实际界面。${font.credits?`<details><summary>字体与引擎许可</summary><pre>${font.credits}</pre></details>`:''}</footer></main>${font.script}<script>${code}</script></body></html>`;
  const file=join(resultDir(extension?'caption-editor':'aspect-editor'),'editor.html');
  const output=extension?html.replace('<title>Melo Studio · 三画幅编排</title>','<title>Melo Studio · 字幕与阅读</title>').replace(' / 三画幅编排</small>',' / 字幕与阅读</small>'):html;
  writeFileSync(file,output,{flag:'wx'});return {file,base:hash,sources:references.length};
}
