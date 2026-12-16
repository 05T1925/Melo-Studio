export const morphPanel=`<section id="morph-panel" hidden aria-label="轮廓形变">
  <div class="shape-row"><strong>轮廓形变</strong><span id="shape-meta"></span><button id="shape-a">原笔迹</button><button id="shape-mid">中间态</button><button id="shape-b">目标轮廓</button><button id="shape-reset">恢复形变</button></div>
  <div class="shape-row"><label>起始帧 <input id="shape-start" type="number" step="1"></label><label>到达帧 <input id="shape-end" type="number" step="1"></label><label>节奏 <select id="shape-ease"><option value="smooth">平滑起落</option><option value="linear">匀速</option></select></label><button id="shape-apply">应用节拍</button><label>飞墨 <input id="shape-dust" type="range" min="0" max="1" step=".01"><output id="shape-value"></output></label></div>
  <div id="shape-status" role="status"></div></section>`;
export const morphStyle=`.tools .buttons,#colors{max-width:100%;flex-wrap:wrap}.tools .buttons{min-width:0}#colors{min-width:0}@media(max-width:370px){#colors{gap:3px}#colors input[type=color]{width:24px;min-width:0}#shots button{min-width:0}}#morph-panel{margin:14px 0;padding:13px 16px;color:#28473f;background:#f7ebd6;border-radius:12px;border:1px solid #e4d1b3}#morph-panel[hidden]{display:none}.shape-row,.shape-row label{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:13px}.shape-row+.shape-row{margin:10px 0;gap:10px 18px}.shape-row strong{font-size:16px}#shape-meta{margin-right:auto}.shape-row button,.shape-row select,.shape-row input[type=number]{border:1px solid #d0b993;background:#fffaf1;padding:5px 8px;border-radius:7px;font:inherit;color:#24453f}.shape-row input[type=number]{width:72px}.shape-row input[type=range]{max-width:105px;accent-color:#b44c30}.shape-row #shape-apply{color:white;background:#245749;border-color:#245749}#shape-status,#shape-meta{font-size:12px;color:#705131}#morph-panel :focus-visible{outline:2px solid #98361c;outline-offset:2px}@media(max-width:520px){#shape-meta{flex-basis:100%}.shape-row+.shape-row{gap:9px}.shape-row input[type=number]{width:58px}#morph-panel{padding:10px}}`;
export function mountMorph({jobs,scene,draw,seek}){
  const el=n=>document.getElementById('shape-'+n);
  const originals=new Map(jobs.filter(j=>j.s.morph).map(({s})=>[s,structuredClone(s.morph)]));
  const earliest=s=>Math.max(...s._morph.map(p=>s.strokes[p.index].end));
  const jump=t=>{const {start,end}=scene().morph;seek(Math.round(start+(end-start)*t));};
  function sync(){
    const s=scene();document.getElementById('morph-panel').hidden=!s._morph;
    if(!s._morph)return;
    for(const k of ['start','end','ease','dust'])el(k).value=s.morph[k];
    el('value').textContent=s.morph.dust.toFixed(2);
    el('meta').textContent=`${s._morph.length} 笔 · ${s._morph.reduce((a,b)=>a+b.parts.length,0)} 段`;
    for(const k of ['start','end']){el(k).min=earliest(s);el(k).max=s.frames-1;}
    el('status').textContent='先写完，再形变。飞墨仅用于过渡，导出配方保存当前设置。';
  }
  el('a').onclick=()=>jump(0);el('mid').onclick=()=>jump(.5);el('b').onclick=()=>jump(1);
  el('dust').oninput=e=>{scene().morph.dust=e.target.valueAsNumber;el('value').textContent=scene().morph.dust.toFixed(2);draw();};
  el('reset').onclick=()=>{const s=scene();s.morph=structuredClone(originals.get(s));sync();seek(s.poster??s.morph.end);};
  el('apply').onclick=()=>{
    const s=scene(),start=el('start').valueAsNumber,end=el('end').valueAsNumber;
    if(!Number.isInteger(start)||!Number.isInteger(end)||start<earliest(s)||end<=start||end>=s.frames){
      el('status').textContent=`未修改。请填 ${earliest(s)} 至 ${s.frames-1} 之间的两个递增整数。`;return;
    }
    Object.assign(s.morph,{start,end,ease:el('ease').value});jump(.5);
    el('status').textContent='已更新形变；分镜、文字和装饰笔画保留各自的时间。';
  };
  return sync;
}
