const sliders=[['wind','风向与强度',-1],['aurora','极光',0],['mist','湖雾',0],['snow','落雪',0],['water','水波',0]];
export const weatherPanel=`<section id="weather" hidden aria-label="自然环境">
  <div class="air-row"><strong>自然环境</strong><div id="air-sets" role="group" aria-label="环境预设">
    <button id="air-polar">极光初雪</button><button id="air-still">静湖薄雾</button><button id="air-flurry">逆风飞雪</button></div>
    <button id="air-bypass">关闭环境</button><button id="air-reset">重置环境</button></div>
  <div id="air-knobs">${sliders.map(([k,label,min])=>`<label>${label}<output id="air-${k}-value"></output><input id="air-${k}" type="range" min="${min}" max="1" step="0.01"></label>`).join('')}</div>
  <div id="air-note" role="status"></div></section>`;
export const weatherStyle=`#weather{background:#e3f0eb;color:#173e38;padding:15px 18px;border-radius:13px;margin:14px 0;font-size:13px}#weather[hidden],#weather [hidden]{display:none!important}.air-row,.air-row>div{display:flex;align-items:center;flex-wrap:wrap;gap:6px}.air-row strong{font-size:16px;margin-right:10px}#air-sets{margin-right:auto}#weather button{font-size:13px;background:#f8fffc;color:#204c45;padding:6px 10px;border:1px solid #aacac0;border-radius:8px}#weather button[aria-pressed=true]{color:#fff;background:#176355;border-color:#176355}#weather :focus-visible{outline:2px solid #075548;outline-offset:2px}#air-knobs{display:grid;gap:18px;grid-template-columns:repeat(5,minmax(0,1fr));margin-top:13px}#air-knobs output{float:right;font-variant-numeric:tabular-nums}#air-knobs input{display:block;accent-color:#146859;width:100%;margin:9px 0 0}#air-note{margin-top:9px;font-size:12px;color:#35635a}@media(max-width:840px){#air-knobs{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}#air-knobs label:first-child{grid-column:1/-1}#weather{padding:12px}#weather button{font-size:12px;padding:6px 8px}}`;
export function mountWeather({jobs,scene,weather,draw}){
  const el=k=>document.getElementById('air-'+k),box=document.getElementById('weather');
  const initial=new Map(jobs.filter(({s})=>s._cloud).map(({s})=>[s,structuredClone(s.environment)]));
  const saved=new Map(),names=Object.keys(weather.presets),keys=Object.keys(weather.presets.polar);
  function sync(){
    const s=scene(),e=s.environment;
    box.hidden=!s._cloud||!!s.transparent;if(box.hidden)return;
    el('knobs').hidden=!e;el('bypass').textContent=e?'关闭环境':saved.has(s)?'恢复环境':'启用环境';
    for(const id of names)el(id).setAttribute('aria-pressed',String(!!e&&keys.every(k=>e[k]===weather.presets[id][k])));
    if(e)for(const k of keys){el(k).value=e[k];el(k+'-value').textContent=e[k].toFixed(2);}
    el('note').textContent=e?'负值向左，正值向右。切换预设会替换五个参数；导出配方保存当前画面。':'使用原粒子背景。选预设可加入湖景，其他机位和点阵保持不变。';
  }
  function apply(value){
    const s=scene();
    if(value){weather.validate({...s,environment:value});s.environment={...value};}else delete s.environment;
    sync();draw();
  }
  for(const name of names)el(name).onclick=()=>apply(weather.presets[name]);
  for(const k of keys)el(k).oninput=e=>apply({...scene().environment,[k]:e.target.valueAsNumber});
  el('bypass').onclick=()=>{
    const s=scene();if(s.environment){saved.set(s,s.environment);apply(null);}else apply(saved.get(s)??weather.presets.polar);
  };
  el('reset').onclick=()=>{saved.delete(scene());apply(initial.get(scene()));};
  return sync;
}
