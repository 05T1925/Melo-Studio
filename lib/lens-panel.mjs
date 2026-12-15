const fields=[['x','取景 X',-2,2],['y','取景 Y',-2,2],['zoom','倍率',.2,4],['roll','旋角 °',-180,180],['bend','弧高',-1,1],['fx','焦点 X',-2,2],['fy','焦点 Y',-2,2],['fz','焦深 Z',-.8,.8]];
export const lensPanel=`<section id="lens-deck" hidden aria-label="镜头与光影">
  <div class="lens-top"><b>镜头与光影</b><span id="lens-meter"></span><button id="lens-create">添加镜头</button><button id="lens-revert">恢复镜头</button></div>
  <div id="lens-body" hidden>
    <div class="lens-toolbar"><div id="lens-stops" role="group" aria-label="选择镜头关键帧"></div>
      <select id="lens-format" aria-label="输出画幅"><option value="native">原画幅</option><option value="landscape">横幅</option><option value="square">方形</option><option value="portrait">竖幅</option></select>
      <select id="lens-ease" aria-label="镜头缓动"><option value="smooth">平滑停靠</option><option value="linear">分段匀速</option></select></div>
    <div class="lens-dials">${[['glow','局部追光',0,1,.01],['spread','光域半径',.04,.5,.001],['aperture','离焦柔化',0,1,.01]].map(([k,n,a,b,h])=>`<label>${n}<output id="lens-${k}-out"></output><input type="range" min="${a}" max="${b}" step="${h}" id="lens-${k}"></label>`).join('')}</div>
    <div class="lens-keys">${fields.map(([key,title,a,b])=>`<label>${title}<input type="number" id="lens-${key}" min="${a}" max="${b}" step="any"></label>`).join('')}</div>
    <div class="lens-ops"><button id="lens-apply" class="dark">应用机位</button><button id="lens-pick" aria-pressed="false">在画面上选焦点</button><button id="lens-ab" aria-pressed="false">对照：关闭光影</button><span id="lens-status" role="status"></span></div>
  </div>
</section>`;
export const lensStyle=`#lens-deck{border-radius:13px;margin:15px 0;padding:16px 18px;background:#172735;color:#faf4df;font-size:13px;--accent:#f0c683}#lens-deck button,#lens-deck select{font:inherit;padding:6px 10px;border-radius:7px;border:1px solid #486071;background:#233849;color:#fff7e5}#lens-deck button:hover{border-color:var(--accent)}#lens-deck button[aria-pressed=true],#lens-deck #lens-apply{background:var(--accent);border-color:var(--accent);color:#172735}#lens-deck :focus-visible{outline:2px solid #fff;outline-offset:3px}.lens-top,.lens-toolbar,#lens-stops,.lens-ops{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.lens-top b{font-size:16px}.lens-toolbar{margin:12px 0}.lens-ops{margin-top:12px}#lens-stops,#lens-meter{margin-right:auto}#lens-meter,#lens-status{font-size:12px;color:#c8d9de}#lens-meter{font-variant-numeric:tabular-nums}.lens-dials,.lens-keys{display:grid;gap:14px}.lens-dials{grid-template-columns:repeat(3,minmax(0,1fr));margin:14px 0}.lens-dials output{float:right;color:var(--accent)}.lens-dials input[type=range]{width:100%;accent-color:var(--accent);display:block;margin:8px 0}.lens-keys{grid-template-columns:repeat(8,minmax(0,1fr));gap:8px}.lens-keys input{display:block;background:#10202d;color:#faf8f1;border:1px solid #435864;border-radius:6px;width:100%;min-width:0;margin-top:5px;padding:6px 5px;cursor:text;font:inherit}#lens-deck :disabled{opacity:.62}#paper.picking{cursor:crosshair;outline:2px solid #efae60;outline-offset:-2px}#lens-deck [hidden],#lens-deck[hidden]{display:none!important}@media(max-width:880px){.lens-keys{grid-template-columns:repeat(4,minmax(0,1fr))}.lens-dials{grid-template-columns:1fr;gap:6px}.lens-top{gap:6px}#lens-meter{order:3;width:100%}#lens-deck{padding:12px;font-size:12px}#lens-stops{gap:5px}#lens-deck button{padding:6px 8px}.lens-ops span{flex-basis:100%}}`;

export function mountLens({jobs,scene,seek,frame,pause,draw,resize,optics}){
  const el=id=>document.getElementById('lens-'+id),paper=document.getElementById('paper');
  const initial=new Map(jobs.filter(j=>j.s._cloud).map(({s})=>[s,structuredClone(s.lens)]));
  const selected=new Map(),ab=new Map();let picking=false;
  const controls=['glow','spread','aperture'];
  const last=s=>s.frames-(s.loop?0:1);
  const key=()=>selected.get(scene())??0;
  const messages=text=>{el('status').textContent=text;};
  function setPicking(enabled){
    picking=enabled;paper.classList.toggle('picking',enabled);el('pick').setAttribute('aria-pressed',String(enabled));
    if(!enabled&&el('status').textContent.startsWith('单击画面'))messages('已退出选点。');
  }
  function rebuild(next){
    const s=scene();
    try{
      const compiled=optics.compile({...s,lens:next});
      s.lens=next;Object.defineProperty(s,'_rig',{value:compiled,writable:true,configurable:true});
      return true;
    }catch(e){messages(e.message);return false;}
  }
  function update(f){
    const s=scene();if(!s._rig)return;
    const v=optics.view(s,s._rig,f),p=v.focusXY;
    el('meter').textContent=`${v.state.zoom.toFixed(2)}×　·　${v.state.roll.toFixed(1)}°　·　焦点 ${Math.round(p[0])}, ${Math.round(p[1])} px`;
    if(picking&&f!==s.lens.keys[key()].frame){setPicking(false);messages('已取消选点，请先定位机位。');}
  }
  function sync(){
    const s=scene();setPicking(false);
    el('deck').hidden=!s._cloud;if(!s._cloud)return;
    const l=s.lens;el('create').hidden=!!l;el('revert').hidden=!l;el('body').hidden=!l;
    el('meter').textContent=l?'':'当前为固定取景';if(!l)return;
    const stops=l.keys.slice(0,l.keys.length-(s.loop?1:0));
    if(!selected.has(s))selected.set(s,stops.reduce((best,k,i)=>Math.abs(k.frame-frame())<Math.abs(stops[best].frame-frame())?i:best,0));
    const k=l.keys[key()];
    el('stops').replaceChildren(...stops.map((stop,i)=>{
      const b=document.createElement('button');b.textContent='F '+stop.frame;
      b.setAttribute('aria-pressed',String(i===key()));b.onclick=()=>{selected.set(s,i);sync();seek(stop.frame);};return b;
    }));
    el('format').value=l.format??'native';el('format').disabled=!!s.layers;el('ease').value=l.ease??'smooth';
    const [x,y]=k.pan,[fx,fy,fz]=k.focus;
    for(const [id,v] of Object.entries({x,y,fx,fy,fz,zoom:k.zoom,roll:k.roll,bend:k.bend??0}))el(id).value=v;
    el('bend').disabled=key()===l.keys.length-1;
    const light=l.light??{glow:0,spread:.22,aperture:0};
    for(const name of controls){el(name).value=light[name];el(name).disabled=ab.has(s);el(name+'-out').textContent=light[name].toFixed(3);}
    el('ab').textContent=ab.has(s)?'对照：恢复光影':'对照：关闭光影';el('ab').setAttribute('aria-pressed',String(ab.has(s)));
    messages(`正在编辑 F ${k.frame}，${s.loop&&key()===0?'首尾同步。':'应用后生效。'}`);
  }
  el('create').onclick=()=>{
    const s=scene(),end=last(s),middle=Math.floor(end/2);
    const keys=[0,middle,end].map(f=>({frame:f,pan:[0,0],zoom:f===middle?1.04:1,roll:0,focus:[0,0,0]}));
    if(rebuild({keys,ease:'smooth',light:{glow:.7,spread:.22,aperture:.5}})){selected.set(s,1);sync();seek(middle);}
  };
  el('revert').onclick=()=>{
    const s=scene(),value=structuredClone(initial.get(s));ab.delete(s);selected.delete(s);
    if(value)rebuild(value);else{delete s._rig;delete s.lens;}
    resize();sync();seek(s.poster??s.particles.keys[1]);
  };
  for(const prop of ['format','ease'])el(prop).onchange=e=>{
    const s=scene();if(rebuild({...s.lens,[prop]:e.target.value})){resize();seek(frame());}
  };
  for(const prop of controls)el(prop).oninput=()=>{
    const s=scene();if(ab.has(s))return;
    s.lens.light=Object.fromEntries(controls.map(n=>[n,el(n).valueAsNumber]));
    el(prop+'-out').textContent=s.lens.light[prop].toFixed(3);draw();
  };
  el('ab').onclick=()=>{
    const s=scene();pause();
    if(ab.has(s)){const v=ab.get(s);if(v)s.lens.light=v;else delete s.lens.light;ab.delete(s);}
    else{ab.set(s,s.lens.light);s.lens.light={glow:0,spread:s.lens.light?.spread??.22,aperture:0};}
    sync();draw();if(ab.has(s))messages('对照中：导出静帧和配方均保留当前关闭状态。');
  };
  function apply(k){
    const s=scene(),l=structuredClone(s.lens);l.keys[key()]=k;
    if(s.loop&&key()===0)l.keys[l.keys.length-1]={...structuredClone(k),frame:s.frames};
    if(rebuild(l)){sync();seek(k.frame);messages(`已更新 F ${k.frame}，导出配方可保存。`);}
  }
  el('apply').onclick=()=>{
    const value=id=>el(id).valueAsNumber,k=scene().lens.keys[key()];
    apply({frame:k.frame,pan:[value('x'),value('y')],focus:[value('fx'),value('fy'),value('fz')],zoom:value('zoom'),roll:value('roll'),bend:value('bend')});
  };
  el('pick').onclick=()=>{
    if(picking){setPicking(false);messages('已退出选点。');return;}
    seek(scene().lens.keys[key()].frame);setPicking(true);messages('单击画面设置这一机位的焦点，Esc 取消。');
  };
  paper.addEventListener('click',e=>{
    if(!picking)return;
    const s=scene(),k=s.lens.keys[key()],v=optics.view(s,s._rig,k.frame),box=paper.querySelector('svg').getBoundingClientRect();
    const x=(e.clientX-box.left)/box.width*v.width,y=(e.clientY-box.top)/box.height*v.height;
    const focus=v.unproject(x,y).map(n=>+n.toFixed(5));setPicking(false);apply({...k,focus});
  });
  document.addEventListener('keydown',e=>{if(picking&&e.key==='Escape'){setPicking(false);messages('已退出选点。');}});
  return {sync,update,cancel:()=>setPicking(false)};
}
