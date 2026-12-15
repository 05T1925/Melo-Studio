export const cloudPanel=`<section id="cloud-panel" hidden aria-label="空间粒子编辑器">
  <div class="orbit-head"><div><b>空间粒子</b> <span id="orbit-meta"></span></div><button id="orbit-home">初始球面</button><button id="orbit-goal">聚合姿态</button><button id="orbit-reset">恢复参数</button></div>
  <div class="orbit-tune">${[['radius','球面半径','.08','.44','.001'],['turns','旋转圈数','-2','2','.01'],['depth','纵深','0','1','.01'],['size','点径倍率','.25','4','.01']].map(([k,n,l,h,step])=>`<label>${n}<output id="val-${k}"></output><input type="range" min="${l}" max="${h}" step="${step}" id="tune-${k}"></label>`).join('')}<label class="lines"><input type="checkbox" id="tune-links">近邻星网</label></div>
  <div class="orbit-keys"><span>关键帧</span>${['开始聚拢','到达轮廓','开始散开','回到球面'].map((s,i)=>`<label>${s} <input type="number" min="0" step="1" id="orbit-k${i}"></label>`).join('')}<button id="orbit-apply">应用节拍</button><span id="orbit-status" role="status"></span></div>
</section>`;
export const cloudStyle=`#cloud-panel{margin:16px 0;padding:16px;border:1px solid var(--line);background:#fff;border-radius:14px}.orbit-head,.orbit-keys,.orbit-tune{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.orbit-head>div{margin-right:auto}#cloud-panel button{font-size:12px;border:1px solid #c9d2ce;border-radius:8px}.orbit-tune{margin:14px 0;gap:17px}.orbit-tune label:not(.lines){flex:1 1 132px}.orbit-tune input[type=range]{display:block;width:100%;margin:10px 0 0;accent-color:#236b6f}.orbit-tune output{float:right;font-variant-numeric:tabular-nums;color:#206665}.orbit-keys,.orbit-tune,#orbit-meta{font-size:12px}.orbit-keys input{width:72px;border:1px solid #ced7d2;border-radius:6px;padding:4px;background:#fafaf7}.orbit-keys{padding-top:12px;border-top:1px solid #eef0eb}#orbit-status{color:#924124}#orbit-meta{color:#566862;margin-left:8px}#scenes{display:flex;flex-wrap:wrap;max-width:100%}#scenes button{white-space:nowrap}@media(max-width:760px){.orbit-head>div{flex-basis:100%}.orbit-keys label{flex:1 0 125px}.orbit-keys>span:first-child{width:100%}.orbit-head button{padding:6px}.orbit-tune{gap:11px}#cloud-panel{padding:11px}}`;
export function mountCloud({scene,jobs,pause,seek,draw}){
  const el=id=>document.getElementById(id),params=['radius','turns','depth','size'];
  const keyInputs=Array.from({length:4},(_,i)=>el('orbit-k'+i));
  const base=new Map(jobs.filter(j=>j.s._cloud).map(({s})=>[s,{params:structuredClone(s.particles),poster:s.poster}]));
  function sync(){
    const s=scene(),p=s.particles;
    el('cloud-panel').hidden=!s._cloud;
    if(!s._cloud)return;
    el('hint').textContent='同一批粒子在球面与笔画之间聚散。拖动时间轴查看过程；点击应用节拍后导出配方。';
    el('orbit-meta').textContent=p.count+' 点 · '+s._cloud.subpaths.length+' 段 · '+s._cloud.edges.length+' 条候选边';
    for(const k of params){el('tune-'+k).value=p[k];el('val-'+k).textContent=p[k];}
    el('tune-links').checked=p.links;
    keyInputs.forEach((input,i)=>{input.max=s.frames-1;input.value=p.keys[i];});
    el('orbit-status').textContent='';
  }
  for(const k of params)el('tune-'+k).oninput=e=>{
    const p=scene().particles;p[k]=e.target.valueAsNumber;el('val-'+k).textContent=p[k];draw();
  };
  el('tune-links').onchange=e=>{scene().particles.links=e.target.checked;draw();};
  el('orbit-home').onclick=()=>seek(0);
  el('orbit-goal').onclick=()=>seek(scene().particles.keys[1]);
  el('orbit-reset').onclick=()=>{
    pause();const s=scene(),initial=base.get(s);s.particles=structuredClone(initial.params);
    if(initial.poster===undefined)delete s.poster;else s.poster=initial.poster;
    sync();seek(s.poster??s.particles.keys[1]);
  };
  el('orbit-apply').onclick=()=>{
    const s=scene(),keys=keyInputs.map(n=>n.valueAsNumber);
    if(keys.some((v,i)=>!Number.isInteger(v)||v<0||v>=s.frames||(i>0&&v<=keys[i-1]))){
      el('orbit-status').textContent='请填片内递增的四个整数，未修改原节拍。';return;
    }
    s.particles.keys=keys;s.poster=Math.floor((keys[1]+keys[2])/2);seek(s.poster);
    el('orbit-status').textContent='已应用。分镜标记独立于聚散节拍。';
  };
  return sync;
}
