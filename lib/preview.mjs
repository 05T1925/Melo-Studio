import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {picture} from './scene.mjs';
import {createBrush} from './brush.mjs';
import {createSound} from './sound.mjs';
import {createCut} from './cut.mjs';
import {composite} from './composite.mjs';
import {cutPanel,cutStyle,mountCut} from './cut-panel.mjs';
import {mountSound,soundPanel,soundStyle} from './sound-panel.mjs';
import {createTween} from './morph.mjs';
import {mountMorph,morphStyle,morphPanel} from './morph-panel.mjs';
import {sampleCloud} from './particles.mjs';
import {createLens} from './lens.mjs';
import {createField} from './field.mjs';
import {createWeather} from './weather.mjs';
import {weatherPanel,weatherStyle,mountWeather} from './weather-panel.mjs';
import {lensPanel,lensStyle,mountLens} from './lens-panel.mjs';
import {cloudPanel,cloudStyle,mountCloud} from './particle-panel.mjs';
import {measure,plotInk,lineScene} from './ink.mjs';
import {attachSketch,sketchPanel,sketchStyle} from './sketch.mjs';
import {descriptions,pkg,resultDir} from './registry.mjs';
import {fontAssets} from './timeline.mjs';
import {editingPanel,routePanel,editorStyle,mountEditor} from './type-panel.mjs';
import {routes,browserPlanner} from '../skills/melo-director/scripts/plan.mjs';
import {sourcePanel,sourceStyle,sourceIndex,matchSources,mountSources,modes,fadePanel} from './sources.mjs';

// No HTTP service, external fonts, storage or eval. This player only embeds trusted, self-contained designs.
function play(jobs, skills, paint, plot, measure, lineScene, attachSketch, mountEditor, engine, graph, plan, mountSources, matchSources, refs, modes, showSources, sampleCloud, mountCloud, optics, mountLens, weather, mountWeather) {
  for(const {s} of jobs){
    if(s.lens)Object.defineProperty(s,'_rig',{value:optics.compile(s),writable:true,configurable:true});
    if(s._edit)for(const {s:src} of Object.values(s._edit.bank)){
      if(src.lens)Object.defineProperty(src,'_rig',{value:optics.compile(src)});
      if(src.layers)engine.attach(src);
    }
  }
  const $=id=>document.getElementById(id);
  const button=(text,fn)=>{const b=document.createElement('button');b.textContent=text;b.onclick=fn;return b;};
  let index=0,frame=0,running=false,raf=0,last=0,elapsed=0,current='',showingPoster=false;
  const scene=()=>jobs[index].s;
  const fmt=(f,s)=>String(Math.floor(f/s.fps)).padStart(2,'0')+':'+String(f%s.fps).padStart(2,'0');
  function draw(){
    const s=scene();current=paint(s,jobs[index].draw,frame,plot,sampleCloud,optics,weather);
    $('paper').innerHTML=current;editor.cursor(frame);lensControls.update(frame);mixControls.cursor(frame);cutControls.cursor(frame);
    $('time').textContent=fmt(frame,s)+' / '+fmt(s.frames,s);
    $('scrub').value=frame;
    $('scrub').style.setProperty('--fill',100*frame/Math.max(1,s.frames-1)+'%');
    $('frame').textContent='F '+String(frame).padStart(4,'0');
    [...$('shots').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(frame>=s.shots[i].from&&frame<s.shots[i].to)));
  }
  function tick(now){
    if(!running)return;
    const s=scene(),audioFrame=mixControls.clock();
    elapsed=audioFrame===null?elapsed+Math.min(150,now-last):0;last=now;
    const skip=Math.floor(elapsed*s.fps/1000);
    if(audioFrame!==null?audioFrame!==frame:skip>0){elapsed-=skip*1000/s.fps;frame=audioFrame??(frame+skip);
      if(frame>=s.frames&&!s.loop){frame=s.frames-1;pause();}else frame%=s.frames;
      draw();
    }
    if(running)raf=requestAnimationFrame(tick);
  }
  function pause(){running=false;cancelAnimationFrame(raf);mixControls.stop();$('play').textContent='播放';}
  function start(){if(running)return;if(showingPoster||(frame===scene().frames-1&&!scene().loop)){frame=0;showingPoster=false;draw();}running=true;mixControls.begin(frame);elapsed=0;last=performance.now();$('play').textContent='暂停';raf=requestAnimationFrame(tick);}
  function seek(f){pause();showingPoster=false;frame=Math.min(scene().frames-1,Math.max(0,f));draw();}
  function resize(){
    const s=scene(),{width,height}=optics.canvas(s);
    $('spec').textContent=[width+' × '+height,s.fps+' FPS',+(s.frames/s.fps).toFixed(3)+' S'].join('   /   ');
    $('paper').style.aspectRatio=width+'/'+height;
    $('paper').style.width='min(100%, '+(63*width/height)+'vh)';
  }
  function choose(i){
    pause();index=i;const s=scene();
    const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
    frame=s.layers?(s.poster??s.layers[0].keys[1]):sketch.isCanvas() || (reduce && s._ink)?s.frames-1:0;
    if(s._cloud)frame=s.poster??s.particles.keys[1];
    if(s._morph)frame=s.poster??s.morph.end;
    if(s.art==='@chimes'||s._edit)frame=s.poster??0;
    showingPoster=Boolean(s._edit||s.layers||s._cloud||s._morph||s.art==='@chimes');sketch.controls();editor.choose();cloudControls();morphControls();
    $('reset').hidden=!!s._edit;
    if(s._edit)$('hint').textContent='调节镜头后，请先应用剪辑。导出的 JSON 包含所有登记的源素材，可离线重建。';
    $('reveal').hidden=!!s._edit||s.loop||s.frames<2||sketch.isCanvas();
    $('reveal-on').checked=!!s.reveal;
    $('reveal-a').value=s.reveal?.start??0;
    $('reveal-b').value=s.reveal?.end??Math.max(1,Math.round((s.frames-1)*.58));
    for(const id of ['reveal-a','reveal-b'])$(id).max=s.frames-1;
    $('reveal-state').textContent=s.reveal?'线性色板 · 已启用':'只对色板生效，原配方不变';
    $('title').textContent=s.title;
    refresh();cutControls.sync();lensControls.sync();weatherControls();
    $('colors').replaceChildren(...s.palette.map((color,k)=>{
      const c=document.createElement('input');c.type='color';c.value=color;c.title=color;c.setAttribute('aria-label','调整颜色 '+(k+1));c.oninput=()=>{s.palette[k]=c.value;c.title=c.value;draw();};return c;
    }));
    [...$('scenes').children].forEach((b,j)=>b.setAttribute('aria-pressed',String(j===index)));draw();
    if(!reduce && !sketch.isCanvas() && !showingPoster)start();
  }
  function save(blob,name){const link=document.createElement('a'),url=URL.createObjectURL(blob);link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
  $('svg').onclick=()=>save(new Blob([current],{type:'image/svg+xml'}),scene().title+'-'+frame+'.svg');
  $('png').onclick=async()=>{
    const s=scene(),{width,height}=optics.canvas(s),n=frame,svg=current,img=new Image(),url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));
    try{img.src=url;await img.decode();const c=document.createElement('canvas');c.width=width;c.height=height;c.getContext('2d').drawImage(img,0,0);c.toBlob(b=>{if(b)save(b,s.title+'-'+n+'.png');});}finally{URL.revokeObjectURL(url);}
  };
  function refresh(){
    const s=scene();pause();$('scrub').max=s.frames-1;resize();mixControls.choose();
    $('shots').replaceChildren(...s.shots.map((q,i)=>{const b=button(q.label,()=>s._edit?cutControls.choose(i):seek(q.from));b.style.flex=q.to-q.from;return b;}));
  }
  const mixControls=mountSound({jobs,scene,seek,frame:()=>frame,isPlaying:()=>running,pause,start,save,sound,cut});
  const cutControls=mountCut({jobs,scene,seek,start,frame:()=>frame,refresh,save,cut});
  const sketch=attachSketch({jobs,scene,measure,lineScene,pause,seek,start,draw,sound,mixControls});
  const editor=mountEditor({jobs,scene,draw,pause,seek,start,engine,graph,plan,save});
  const cloudControls=mountCloud({scene,jobs,pause,seek,draw});
  const lensControls=mountLens({jobs,scene,seek,frame:()=>frame,pause,draw,resize,optics});
  const weatherControls=mountWeather({jobs,scene,weather,draw});
  const morphControls=mountMorph({jobs,scene,seek,draw});
  $('settings').onclick=()=>{if(scene()._edit)return cutControls.download();const {seconds,_ink,_cloud,_morph,...data}=scene();save(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),'scene.json');};
  $('reset').onclick=()=>{const f=frame,run=running;scene().palette=jobs[index].original.slice();choose(index);seek(f);if(run)start();};
  $('play').onclick=()=>running?pause():start();$('prev').onclick=()=>seek(frame-1);$('next').onclick=()=>seek(frame+1);
  $('scrub').oninput=e=>seek(Number(e.target.value));
  $('scenes').replaceChildren(...jobs.map(({s},i)=>button(s.title,()=>choose(i))));
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  for(const b of document.querySelectorAll('[data-page]'))b.onclick=()=>{
    const key=b.dataset.page;
    for(const el of document.querySelectorAll('main > section'))el.hidden=el.id!==key;
    for(const a of document.querySelectorAll('[data-page]'))a.setAttribute('aria-pressed',String(a===b));
    if(key!=='cinema'){pause();lensControls.cancel();}
  };
  skills.forEach((skill,i)=>{
    const d=document.createElement('details'),head=document.createElement('summary'),body=document.createElement('div');
    const title=document.createElement('strong'),tag=document.createElement('span'),code=document.createElement('code'),prompt=document.createElement('p'),pre=document.createElement('pre');
    title.textContent='0'+(i+1)+'　'+skill.name;tag.textContent=skill.tag+'　 /　'+skill.id;head.append(title,tag);
    code.textContent='node studio.mjs '+skill.command;prompt.textContent=skill.prompt;pre.textContent=skill.text.split('\n---\n').at(-1).trim();
    const copy=button('复制创作指令',async()=>{const text='请使用 '+skill.id+'。'+skill.prompt;try{await navigator.clipboard.writeText(text);copy.textContent='已复制';}catch{const area=document.createElement('textarea');area.value=text;body.append(area);area.select();copy.textContent='选中文字后复制';}});
    body.append(prompt,code,copy,pre);d.append(head,body);d.open=i===0;$('library').append(d);
  });
  function reveal(action){
    const s=scene(),on=$('reveal-on'),a=$('reveal-a'),b=$('reveal-b');
    if(action==='play'||action==='view')on.checked=true;
    if(on.checked&&(!a.value||!b.value||!a.validity.valid||!b.validity.valid||a.valueAsNumber>=b.valueAsNumber)){
      $('reveal-state').textContent='帧号必须在片内且严格递增，已恢复上次设置。';
      on.checked=!!s.reveal;a.value=s.reveal?.start??0;b.value=s.reveal?.end??s.frames-1;return;
    }
    if(on.checked)s.reveal={start:a.valueAsNumber,end:b.valueAsNumber};else delete s.reveal;
    $('reveal-state').textContent=s.reveal?'线性 sRGB · 导出配方可保留效果':'已恢复原色板';
    const mid=Math.round((a.valueAsNumber+b.valueAsNumber)/2);
    if(action==='play'){seek(0);start();}else seek(action==='view'||(action==='toggle'&&on.checked)?mid:frame);
  }
  $('reveal-on').onchange=()=>reveal('toggle');
  for(const id of ['reveal-a','reveal-b'])$(id).onchange=()=>reveal('edit');
  $('reveal-play').onclick=()=>reveal('play');$('reveal-view').onclick=()=>reveal('view');
  const first=jobs.findIndex(j=>!j.s.loop&&j.s.art==='@letter');
  const tryFade=first<0?null:()=>{
    document.querySelector('[data-page="cinema"]').click();choose(first);
    reveal(matchMedia('(prefers-reduced-motion: reduce)').matches?'view':'play');
    $('paper').scrollIntoView({block:'nearest'});
  };
  mountSources({rows:refs,modes,skills,match:matchSources,save,tryFade});
  choose(0);
  if(showSources)document.querySelector('[data-page="sources"]').click();
}

export function preview(entries,showSources=false) {
  const literal=x=>JSON.stringify(x).replaceAll('<','\\u003c');
  function emit({s,draw,width,height}){
    picture(s,draw,0);
    if(/<\/script/i.test(String(draw)))throw Error('绘图模块不能含脚本标签');
    if(s._edit){
      const {bank,doc,timeline}=s._edit;
      const sources=Object.entries(bank).map(([key,job])=>`${literal(key)}:${emit(job)}`);
      const overlay=s._edit.subtitle?`,subtitle:${literal(s._edit.subtitle)}`:'';
      return `{s:{...${literal(s)},_edit:{doc:${literal(doc)},timeline:${literal(timeline)},bank:{${sources.join(',')}}${overlay}}},original:[],draw:null}`;
    }
    const data=s._cloud?{...s,_cloud:s._cloud}:s._ink?{...s,_ink:s._ink,_morph:s._morph}:s;
    return `{s:${literal(data)},original:${literal(s.palette)},draw:(${String(draw)}),width:${width??s.width},height:${height??s.height}}`;
  }
  const jobs=entries.map(emit);
  const assets=entries.some(({s})=>s.layers||s._edit?.subtitle||(s._edit&&Object.values(s._edit.bank).some(j=>j.s.layers)))?fontAssets():{script:'',factory:'null',credits:''};
  const file=join(resultDir('studio'),'Melo-Studio.html');
  const html=`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src blob: data:; connect-src 'none'; base-uri 'none'; form-action 'none'"><title>Melo Studio · 创作技能库</title><style>
  *{box-sizing:border-box}body{--ink:#242727;--muted:#676b6a;--line:#d9d9d2;--pop:#cc4d2e;margin:0;background:#f6f5f0;color:var(--ink);font:14px/1.6 -apple-system,BlinkMacSystemFont,'PingFang SC',sans-serif}button,input{font:inherit;color:inherit;cursor:pointer}button{border:0;background:none;padding:7px 12px;border-radius:8px}button:hover{background:#e6e6df}button:focus-visible,input:focus-visible,summary:focus-visible{outline:3px solid #ea885e;outline-offset:3px}button[aria-pressed=true],.dark{background:var(--ink);color:white}.dark:hover{background:#454945}main,header,footer{width:min(1160px,92%);margin:auto}header,nav,.flex,.transport,.buttons,summary,footer,#colors{display:flex;align-items:center;gap:8px}header,.flex,summary,footer{justify-content:space-between}header{border-bottom:1px solid var(--line);padding:18px 0}.brand{font-size:23px;font-weight:720;letter-spacing:-1.1px;display:flex;align-items:center;gap:9px}.brand svg{width:30px;height:30px}nav button{font-size:13px}section{padding:22px 0 8px}h1{font-weight:590;letter-spacing:.015em;font-size:clamp(22px,3vw,34px);margin:0 0 3px}small,code,.mono,footer,summary span{font:12px/1.6 ui-monospace,'SF Mono',monospace;color:var(--muted)}#spec{white-space:pre;font-size:11px}#scenes{padding:3px;display:flex;background:#e7e8e1;border-radius:10px}#scenes button{font-size:13px}#scenes [aria-pressed=true]{background:#fff;color:var(--ink);box-shadow:0 1px 5px #0001}.stage{background:#11191e;margin:18px 0 0;border-radius:16px;overflow:hidden}.screen{display:grid;place-items:center;background:#0d1118}#paper svg{display:block;width:100%;height:auto}.transport{padding:13px 16px;color:#f8f7f1;gap:9px}.transport button{background:#27343d;line-height:20px;padding:6px 10px}.transport button:hover{background:#435663}#play{background:#d5f4df;color:#173226;min-width:57px;font-weight:600}.transport .mono{color:#d8e3e8;font-size:11px;white-space:nowrap}input[type=range]{flex:1;min-width:40px;width:100%;height:4px;border-radius:6px;appearance:none;background:linear-gradient(90deg,#d5f4df var(--fill),#3a4954 var(--fill))}input[type=range]::-webkit-slider-thumb{appearance:none;width:13px;height:13px;border-radius:50%;background:white}#shots{display:flex;gap:6px;margin:8px 0 18px}#shots button{font-size:12px;color:#4d5a56;border-radius:4px;background:#e4e5df;padding:6px 3px}#shots button[aria-pressed=true]{background:#cde3d9;color:#184538;box-shadow:inset 0 -2px #46856d}.tools{flex-wrap:wrap;row-gap:12px}input[type=color]{appearance:none;padding:0;border:none;background:none;width:29px;height:29px}input[type=color]::-webkit-color-swatch-wrapper{padding:0}input[type=color]::-webkit-color-swatch{border-radius:50%;border:1px solid #141a2022}.buttons button{border:1px solid var(--line);font-size:13px}.note{color:var(--muted);font-size:12px;margin:12px 0}footer{margin-top:13px;padding:17px 0 25px;border-top:1px solid var(--line);font-size:10px;letter-spacing:.07em}details{background:#fff;border-radius:12px;padding:17px 22px;margin:12px 0}summary{cursor:pointer}summary strong{font-size:17px}summary:after{content:'+';font-size:20px}details[open] summary:after{content:'−'}summary span{margin-left:auto}pre,code{font-size:13px;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.85}code{display:block;background:#14222a;color:#ccead9;border-radius:8px;padding:12px 16px;margin:10px 0}pre{color:#535956}details button{padding-left:0;color:#11644a;text-decoration:underline}#guide{max-width:760px;margin:auto;padding:36px 0}#guide h2{font-size:17px;margin-top:23px}textarea{width:100%}
  @media(max-width:620px){header{flex-wrap:wrap;gap:10px}.brand{font-size:19px}.brand svg{width:23px;height:23px}nav{gap:2px}nav button{padding:6px 8px;font-size:12px}.transport{padding:10px 9px;gap:5px}#frame{display:none}#scenes button{font-size:12px;padding:6px}#spec{font-size:10px}#shots button{font-size:10px}#colors{gap:5px}.transport button{padding:6px 7px}#play{min-width:46px;font-size:12px}.transport .mono{font-size:10px}summary span{font-size:10px}summary strong{font-size:14px}details{padding:14px}.flex{flex-wrap:wrap}.buttons{gap:4px}section{padding-top:16px}}@media(max-width:415px){header{justify-content:center}#scenes{margin-top:4px}.transport #time{font-size:9px}}
  ${sketchStyle}${editorStyle}${sourceStyle}${cloudStyle}${lensStyle}${weatherStyle}${morphStyle}${soundStyle}${cutStyle}</style></head><body><header><div class="brand"><svg viewBox="0 0 32 32" aria-hidden="true"><g fill="#dd5b3d">${Array.from({length:9},(_,i)=>`<ellipse cx="16" cy="8.6" rx="2.7" ry="7.9" transform="rotate(${40*i} 16 16)"/>`).join('')}</g><circle cx="16" cy="16" r="4.8" fill="#252926"/></svg>Melo Studio</div>
  <nav><button data-page="cinema" aria-pressed="true">放映室</button><button data-page="direct">导演台</button><button data-page="library">技能库</button><button data-page="sources">参考库</button><button data-page="guide">快速开始</button></nav></header>
  <main><section id="cinema"><div class="flex"><div><h1 id="title"></h1><div id="spec" class="mono"></div></div><div id="scenes"></div></div>
  <div class="stage"><div class="screen"><div id="paper" role="img" aria-label="作品动画预览"></div></div><div class="transport"><button id="play">播放</button><button id="prev" aria-label="上一帧">‹</button><button id="next" aria-label="下一帧">›</button><span class="mono" id="frame"></span><input id="scrub" type="range" min="0" step="1" aria-label="逐帧定位"><span class="mono" id="time" title="秒:帧"></span></div></div>
  <div id="shots"></div>${cutPanel}${soundPanel}${morphPanel}${weatherPanel}${lensPanel}${cloudPanel}${fadePanel}${editingPanel}${sketchPanel}<div class="flex tools"><div class="buttons"><div id="colors"></div><button id="reset">原色</button></div><div class="buttons"><button id="settings">导出配方</button><button id="svg">存为 SVG</button><button id="png" class="dark">下载 PNG</button></div></div>
  <p class="note" id="hint"></p></section>
  ${routePanel}${sourcePanel}<section id="library" hidden><h1>创作技能</h1><p class="note">从一个画面开始，也可以直接选中某个阶段。命令在创作库根目录执行。</p></section>
  <section id="guide" hidden><h1>从第一帧开始</h1><p>预览页可离线打开。制作视频、编辑画面与跨项目复用时，使用源码包和 Node.js 20 以上版本。</p>
  <h2>01　准备本地创作库</h2><p>已部署的项目无需重复安装。在新项目中，将源码目录放到 <b>.workbuddy/creative-skills/</b>，再从这个目录执行：</p><code>npm ci --ignore-scripts --no-audit --no-fund --cache .cache/npm\nnode studio.mjs check\nnode studio.mjs deploy</code>
  <h2>多轮会审 · 汇总不同意见</h2><p>用 --meeting 从空白会审开始。为每位审阅者保留独立编号和轮次；导入已有批注或带署名的会审文件后，按帧检查分组、并行处置和复核进度。导出会审 JSON 后再生成正式交件。不要使用其他人的身份确认通过。</p><code>node studio.mjs screen 原版目录 修订版目录 --meeting\nnode studio.mjs rounds check 修订版目录 --ledger rounds.json --strict\nnode studio.mjs screen 原版目录 修订版目录 --rounds rounds.json --pack</code>
  <h2>字幕与阅读 · 同一帧，不同换行</h2><p>使用字幕编辑台选择镜头和句子，分开设置每版的字号、行长和位置。应用修改后导出字幕轨，不能把有声配乐当成对白。按提示复查整句和接缝，再输出影片。旁挂字幕文件请与无字幕原片配合。</p><code>node studio.mjs caption edit examples/voyage.json --track examples/captions.json\nnode studio.mjs caption plan examples/voyage.json --track captions.json --strict\nnode studio.mjs caption render examples/voyage.json --track captions.json --pack</code>
  <h2>三画幅编排 · 从同一分镜出发</h2><p>在独立编排页选择画幅和镜头，调节主体与题字位置。导出画幅计划并对原母版执行严格扫描。未测或越界时先看报告中的镜头和最紧帧，再单独修订。参考库按「多画幅编排」筛选相关技能与 SDK。</p><code>node studio.mjs aspect edit examples/voyage.json\nnode studio.mjs aspect plan examples/voyage.json --layout layout.json --strict\nnode studio.mjs aspect render examples/voyage.json --layout layout.json --pack</code>
  <h2>候选对比 · 从会审回到创作</h2><p>用已验收的内嵌剪辑打开候选台。点击待办，拖动分界线比较两份配方，试听同一帧段。保存分支后记得导出候选历史。选用只代表创作选择，不等同人工复核。</p><code>node studio.mjs takes edit 原版目录 --ledger 会审.json\nnode studio.mjs takes render 原版目录 --history 候选.json --ledger 会审.json --id soft\nnode studio.mjs takes send 原版目录 --history 候选.json --ledger 会审.json --id soft --delivery 新版目录</code>
  <h2>批注与修订 · 从原版到新剪</h2><p>先用 deliver 为原版和新版各生成验收目录，再用 screen 打开离线审片。暂停后选「新建批注」，在画面上拖框或输入位置，保存后导出批注 JSON。换版本时按素材和帧号定位，不自动关闭旧意见。带上 --notes 才会随包发送批注。</p><code>node studio.mjs screen 原版目录 修订版目录\nnode studio.mjs notes check 修订版目录 --notes 批注.json --strict\nnode studio.mjs screen 原版目录 修订版目录 --notes 批注.json --pack</code>
  <h2>审片与交付 · 从实际成片回溯</h2><p>先导出配方并在本地生成影片。将以下示例的影片、渲染记录和验收目录替换为实际路径。审片页使用成片解码数据，不把这里的实时预览当作成片证据。切换多个版本时可按相同素材帧号定位。</p><code>node studio.mjs deliver examples/voyage.json --film 影片.mp4 --receipt 渲染记录.json\nnode studio.mjs screen 验收目录 --pack\nnode studio.mjs verify-set 解包后的目录 --deep</code>
  <h2>剪辑台 · 一纸入夜</h2><p>点击上下错开的镜头条定位；它们共用同一总片时钟。每一镜的出点不含该帧，入场帧与前镜重叠。修改后点「应用剪辑」，再按「交接前 / 交接中 / 交接后」逐点看。重排不移动转场槽。导出剪辑保存内嵌素材的 JSON，另用有声试听或本地输出视频。</p><code>node studio.mjs new night --template voyage\nnode studio.mjs cut work/night/scene.json --frame 156\nnode studio.mjs movie work/night/scene.json</code>
  <h2>声音设计 · 月下听铃</h2><p>点「有声试听」从海报进入片头。普通播放默认静音，点选事件可定位；调轨道后按播放继续。导出 WAV 是整段声音，导出配方会保留节拍和音量。要导出无声影片，请移除声轨，或在本地使用 --mute。预设按现有笔画、形变或粒子节拍生成快照，不会随其他编辑自动重排。</p><code>node studio.mjs sound examples/chimes.json\nnode studio.mjs movie examples/chimes.json\nnode studio.mjs probe 成片.mp4 --against examples/chimes.json</code>
  <h2>文字与编排</h2><p>在导演台选择已有素材和交付目标，下载的 brief.json 可在本地重新规划。编排不执行渲染。在「冬日有光」里编辑文字、逐字节奏、关键帧和曲线，点击「从头播放」查看整段。保存配方后在同一目录调用工具。画面按简体和拉丁单字转路径，不支持复杂连写或所有罕见字。</p><code>node studio.mjs route brief brief.json\nnode studio.mjs timeline scene.json --frame 104\nnode studio.mjs movie scene.json</code>
  <h2>02　建立自己的作品</h2><p>在 work/my-film 中编辑 scene.json 的色板、画幅和分镜，以及 art.mjs 中独立的 draw 函数。不要让函数依赖浏览器状态或系统时间。仅打开和执行可信源码。</p><code>node studio.mjs new my-film\nnode studio.mjs plan work/my-film/scene.json\nnode studio.mjs preview work/my-film/scene.json</code>
  <h2>路径与手绘</h2><p>试试放映室的「手绘板」：画两笔，调线宽与纸纹，点「回放笔迹」，把配方保存为 scene.json。无需另写代码，就能在创作库中生成 MP4。也可以使用标志模板，把自己的 SVG 路径 d 写入 strokes，按画布坐标绘制，不需要粘贴完整 SVG。start 是落笔前一刻，end 是完成帧。时间栏采用秒:帧。</p><code>node studio.mjs new my-logo --template mark\nnode studio.mjs trace work/my-logo/scene.json --frame 48\nnode studio.mjs anchors work/my-logo/scene.json --stroke m-outer --points 24\nnode studio.mjs preview work/my-logo/scene.json\nnode studio.mjs movie work/my-logo/scene.json</code>
  <h2>03　输出与验收</h2><code>node studio.mjs still work/my-film/scene.json --frame 24\nnode studio.mjs board work/my-film/scene.json\nnode studio.mjs movie work/my-film/scene.json</code><p>每次输出都会得到新的 outputs 子目录。使用 probe 和 sheet 加 MP4 路径复核。帧号从 0 开始，末帧不重复；静帧与视频导出不回写源码。依赖授权及技术来源见 catalog.json。</p>
  <h2>笔锋与形变 · 云起成鹤</h2><p>选择「原笔迹」「中间态」「目标轮廓」对比同一组笔画。手绘板抬笔后按压力或速度生成轮廓。先改起收锋与宽度响应，再调形变节拍。飞墨只在过渡中出现。导出配方保存整段，静帧只保留当前画面。</p><code>node studio.mjs new cloudbird --template flight\nnode studio.mjs morph work/cloudbird/scene.json --frame 126\nnode studio.mjs outline work/cloudbird/scene.json --layer title</code>
  <h2>自然环境 · 极光归帆</h2><p>先按播放，再试「静湖薄雾」「逆风飞雪」。风向影响雪花横移和雾的漂动，水波控制水面扰动。关闭环境可保留相同机位和主体核对效果，导出时按当前状态保存。使用横竖切换后，分别检查点阵和实际海岸线。</p><code>node studio.mjs new harbour --template fjord\nnode studio.mjs field work/harbour/scene.json --scan\nnode studio.mjs lens work/harbour/scene.json --scan</code>
  <h2>镜头与光影 · 流萤蝶影</h2><p>点击机位标签定位，编辑数值后点「应用机位」，或点「在画面上选焦点」后单击画面。聚光和离焦滑杆即时生效。展示中的首个机位与循环终点联动。横竖和方形只改变取景窗口，不改原始粒子。检查不同画幅：粒子中心不出框也要复看星芒和光晕。</p><code>node studio.mjs new firefly --template halo\nnode studio.mjs lens work/firefly/scene.json --scan\nnode studio.mjs movie work/firefly/scene.json</code>
  <h2>空间粒子 · 星潮鲸歌</h2><p>点击播放从球面出发，或点「聚合姿态」查看笔画。半径、旋转圈数和纵深在散开或过渡时最明显。四个帧号分别控制开始、到达、离开和回归；点击「应用节拍」后导出配方。若要使用现有作品的一笔，用 particleize 另存数据版，不执行外部绘图模块。点位取设计线而非笔刷粗细，导出的坐标是投影前的三维坐标。</p><code>node studio.mjs new star --template nova\nnode studio.mjs particleize examples/mark.json --stroke m-outer --points 320\nnode studio.mjs cloud examples/nova.json --frame 100</code>
  <h2>参考与审片</h2><p>在参考库按领域、技能或许可标识检索，筛选后可导出 JSON。点「在放映室试色」可试用色板渐显。diff 默认只报告差异；blink 只标出值得回看的低运动窗口，不代表自动验收通过。</p><code>node studio.mjs sources --skill review --pinned\nnode studio.mjs diff before.png after.png --exact\nnode studio.mjs blink frames</code>
  <h2>04　把好用的方法变成下一个技能</h2><p>在 skills 下按 melo- 加短名建立文件夹，参照现有 SKILL.md 写明适用场景、输入、操作和验收；同步在 catalog.json 的 skills 列表补上入口。测试通过后再部署，已手动调整的项目副本会被保留。</p><code>npm test\nnode studio.mjs deploy --update --dry-run\nnode studio.mjs deploy --update\nnode studio.mjs deploy --verify\npython3 -B tools/bundle.py</code><p>重新打包只包含通用仓库白名单里的文件，不会带上你的 work、历史作品或系统依赖。增加公共示例或运行模块时，同时更新 tools/bundle.py 的清单。多文件技能在 catalog.json 的 resources 逐项声明相对路径。先用 deploy --update --dry-run 查看差异，更新后用 deploy --verify 核对。</p>${assets.credits?`<details class="guide-notices"><summary>开源许可 · OpenType.js 与马善政字体</summary><pre>${assets.credits}</pre></details>`:''}</section></main>
  <footer><span>MELO STUDIO　/　${pkg.version}</span><span>LOCAL　·　SVG / PNG / MP4</span></footer>${assets.script}<script>const sound=(${String(createSound)})(),cut=(${String(createCut)})(sound),composite=${String(composite)},mountCut=${String(mountCut)},mountSound=${String(mountSound)},brush=(${String(createBrush)})(),pose=(${String(createTween)})(${String(measure)}),mountMorph=${String(mountMorph)};(${String(play)})([${jobs.join(',')}],${literal(descriptions())},${String(picture)},${String(plotInk)},${String(measure)},${String(lineScene)},${String(attachSketch)},${String(mountEditor)},${assets.factory},${literal(routes)},${browserPlanner()},${String(mountSources)},${String(matchSources)},${literal(sourceIndex())},${literal(modes)},${Boolean(showSources)},${String(sampleCloud)},${String(mountCloud)},(${String(createLens)})(),${String(mountLens)},(${String(createWeather)})((${String(createField)})()),${String(mountWeather)});</script></body></html>`;
  writeFileSync(file,html,{flag:'wx'});return {file,scenes:entries.map(x=>x.s.title)};
}
