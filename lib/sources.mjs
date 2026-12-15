import {join} from 'node:path';
import {parseArgs} from 'node:util';
import {catalog,root,json} from './registry.mjs';

export const modes={installed:'已接入',trial:'待试验',method:'方法参考',spec:'规范对照',restricted:'受限参考'};
const labels={
  'OpenType.js':['vector','矢量与字形'],'Ma Shan Zheng':['vector','矢量与字形'],'CSS Easing Functions':['motion','时间与分镜'],
  svgpath:['vector','矢量与字形'],'SVG Strokes':['vector','矢量与字形'],'Perfect Freehand':['vector','矢量与字形'],
  'resvg-js':['vector','矢量与字形'],pngjs:['review','画质验收'],'FFmpeg / FFprobe':['video','声音与字幕'],
  Pixel2Motion:['motion','矢量与字形'],'Line Art Animation':['vector','矢量与字形'],'Motion Canvas':['storyboard','时间与分镜'],
  Mediabunny:['video','制作编排'],SVGO:['vector','矢量与字形']
};
export function sourceIndex(data=catalog,lock=json(join(root,'skills/melo-director/references/upstreams.json'))){
  const valid=x=>typeof x==='string'&&x.trim().length>0;
  const ids=new Set(data.skills.map(x=>x.id));const keys=new Set();
  const rows=data.picks.map(p=>{
    const key=p.repo+'/'+p.file,ref=lock.entries[key];
    if(!/^[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+$/.test(p.repo)||!/^[a-zA-Z0-9._/-]+$/.test(p.file)||p.file.includes('..')||keys.has(key))throw Error('非法或重复来源：'+key);
    keys.add(key);
    if(!ref||![ref.commit,ref.blob].every(x=>/^[a-f0-9]{40}$/.test(x))||!valid(ref.licenseHint)||!Object.hasOwn(modes,p.mode)||![p.name,p.area,p.limit,p.scope].every(valid)||!ids.has('melo-'+p.skill))throw Error('来源信息或锁不完整：'+key);
    if(['trial','installed'].includes(p.mode)&&(ref.archived||['UNKNOWN','NOASSERTION'].includes(ref.licenseHint)))throw Error('授权未确认或已归档，仅可作为参考：'+key);
    if(p.ref?.length===40&&p.ref!==ref.commit)throw Error('指定提交与锁不符：'+key);
    return {...p,...ref,url:`https://github.com/${p.repo}/blob/${ref.commit}/${p.file}`,use:p.mode==='installed'?'local-dependency':'research-only'};
  });
  if(lock.schema!==1||Object.keys(lock.entries).length!==keys.size)throw Error('来源清单和上游指纹版本不一致');
  const prior=data.references.map(p=>{
    if(!/^https:\/\//.test(p.url))throw Error('仅接收 HTTPS 资料链接');
    const [skill,area]=labels[p.name]??['director','制作编排'];
    return {...p,area,skill,mode:p.use==='local-dependency'?'installed':'method',limit:'原有目录条目，未列入本批上游指纹。实际依赖按套件锁文件核对。'};
  });
  return [...rows,...prior];
}
// Also serialized into the offline player. Search acts on local metadata only.
export function matchSources(rows,{query='',skill='',mode='',area='',pinned=false}={}){
  const normalize=s=>String(s).toLowerCase().replace(/[\s._-]/gu,'');
  const owner=/^org:([a-z0-9-]+)$/i.exec(query.trim())?.[1]?.toLowerCase();
  const terms=query.trim().split(/\s+/).filter(Boolean).map(normalize);
  return rows.filter(row=>{
    if((mode&&row.mode!==mode)||(area&&row.area!==area)||(skill&&row.skill!==skill.replace(/^melo-/,''))||(pinned&&!row.commit))return false;
    if(owner)return row.repo?.split('/')[0].toLowerCase()===owner;
    const words=normalize([row.name,row.repo,row.file,row.skill,row.area,row.scope,row.limit,row.licenseHint,row.url].join(' '));
    return terms.every(s=>words.includes(s));
  });
}
export function querySources(argv){
  const str={type:'string'};
  const {values,positionals}=parseArgs({args:argv,allowPositionals:true,options:{mode:str,skill:str,area:str,pinned:{type:'boolean'}}});
  if(values.mode!==undefined&&!Object.hasOwn(modes,values.mode))throw Error('未知使用策略');
  if(values.skill!==undefined&&!catalog.skills.some(r=>r.id==='melo-'+values.skill.replace(/^melo-/,'')))throw Error('未知技能');
  return matchSources(sourceIndex(),{...values,query:positionals.join(' ')});
}
export const sourcePanel=`<section id="sources" hidden>
  <div class="s-intro"><div><small>MELO STUDIO　/　SOURCE LIBRARY</small><h1>创作参考库</h1><p>从一个具体问题出发，查适用方法、原始实现和复用边界。</p></div>
  <button id="refs-save" class="dark">导出筛选结果</button></div>
  <div class="s-filters"><input id="refs-q" type="search" aria-label="搜索来源或创作目标" placeholder="搜 粒子、曲线、Vibe Motion…">
    <select id="refs-area" aria-label="领域"><option value="">全部领域</option></select>
    <select id="refs-skill" aria-label="技能"><option value="">全部技能</option></select>
    <select id="refs-mode" aria-label="使用策略"><option value="">全部策略</option></select></div>
  <div class="s-actions"><button id="refs-vibe">Vibe Motion</button><button id="refs-quality">画质验收</button><button id="refs-particles">粒子与空间</button><button id="refs-reset">清除筛选</button><label><input id="refs-lock" type="checkbox">只看已固定提交</label></div>
  <p id="refs-status" role="status"></p><div id="ref-grid"></div>
  <p class="note">检索与导出离线完成。点击外链才会访问上游；许可标识来自仓库索引，不代表单个文件、媒体或音轨已获授权。请在实际复用前检查对应版本的声明。</p></section>`;
export const fadePanel=`<div id="reveal" hidden><div class="fade-controls"><label><input type="checkbox" id="reveal-on"> 渐入彩色</label><label>起始帧 <input id="reveal-a" type="number" min="0" step="1"></label><label>原色帧 <input id="reveal-b" type="number" min="1" step="1"></label><button id="reveal-view">对照中间帧</button><button id="reveal-play">从头播放</button><small id="reveal-state" role="status"></small></div></div>`;
export const sourceStyle=`
  .s-intro,.s-actions,.fade-controls{display:flex;align-items:center;flex-wrap:wrap;gap:10px}.s-intro{justify-content:space-between;gap:14px;margin:8px 0 18px}.s-intro h1{margin-top:5px}.s-intro p{margin:0;color:#5f6966}.s-intro small{letter-spacing:.1em;color:#376859}.s-filters{display:grid;grid-template-columns:2.2fr 1fr 1fr 1fr;gap:10px;padding:13px;background:#e7ebe4;border-radius:12px}.s-filters input,.s-filters select,.fade-controls input[type=number]{width:100%;min-width:0;background:#fff;border:1px solid #d7dfd4;border-radius:7px;color:#202c27;font:inherit;padding:9px}.s-filters input{cursor:text}.s-actions{margin-top:12px;gap:6px}.s-actions button,.fade-controls button{background:#fff;border:1px solid #d9dfd6;font-size:12px}.s-actions label{margin-left:auto;font-size:12px}.s-actions label,.fade-controls label{display:flex;align-items:center;gap:5px;white-space:nowrap}.s-actions input,.fade-controls input{accent-color:#12634e}.s-actions button:hover,.fade-controls button:hover{background:#dfe9e0}#refs-status{font-size:13px;color:#4c5c56}#ref-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(308px,100%),1fr));gap:14px}#ref-grid article{display:flex;flex-direction:column;background:#fff;border:1px solid #dce0d8;border-radius:12px;padding:18px;overflow-wrap:anywhere;min-width:0}#ref-grid article header{margin:0;padding:0;border:0;width:100%;font-size:12px;color:#53675e;justify-content:space-between}#ref-grid strong{font-size:18px;margin-top:9px}#ref-grid p{font-size:13px;margin:6px 0 10px}#ref-grid .limit{color:#6b594e;background:#f8f4ed;padding:9px 11px;border-radius:6px;font-size:12px}#ref-grid .status{color:#165440;background:#e4f0e6;border-radius:5px;padding:2px 7px}#ref-grid .status[data-policy=restricted],#ref-grid .status[data-policy=method]{background:#f7ecdf;color:#874224}#ref-grid a{color:#1b6554;font-size:13px;text-underline-offset:3px}#ref-grid small{margin-top:auto;font-size:11px;padding:8px 0}#ref-grid .try{align-self:flex-start;margin:2px 0 10px;font-size:12px}#ref-grid .ref-footer{border-top:1px solid #e7e8df;display:flex;gap:9px;flex-wrap:wrap;align-items:center;justify-content:space-between;padding-top:10px}#ref-grid .ref-footer span{font-size:11px;color:#5f675f}.fade-controls{font-size:12px;border-top:1px solid #d4ddd6;padding:10px 0}.fade-controls input[type=number]{padding:5px;width:72px}#reveal-state{font-size:11px}.s-filters :focus-visible,.fade-controls :focus-visible,#ref-grid a:focus-visible{outline:2px solid #c45633;outline-offset:3px}header nav{flex-wrap:wrap}button:disabled{opacity:.55;cursor:default}
  @media(max-width:800px){.s-filters{grid-template-columns:1fr 1fr}.s-actions label{margin-left:0}.s-filters input{grid-column:1/-1}.s-filters select:last-child{grid-column:1/-1}header{flex-wrap:wrap}.s-intro{align-items:flex-start}.fade-controls{gap:6px}}`;
export function mountSources({rows,modes,skills,match,save,tryFade}){
  const $=id=>document.getElementById('refs-'+id),add=(tag,text,cls='')=>{const el=document.createElement(tag);el.textContent=text;el.className=cls;return el;};
  for(const area of new Set(rows.map(x=>x.area)))$('area').add(new Option(area,area));
  for(const s of skills)$('skill').add(new Option(s.name,s.id.slice(5)));
  for(const [key,title] of Object.entries(modes))$('mode').add(new Option(title,key));
  const selected=()=>match(rows,{query:$('q').value,skill:$('skill').value,area:$('area').value,mode:$('mode').value,pinned:$('lock').checked});
  function refresh(){
    const items=selected(),grid=document.getElementById('ref-grid');
    $('status').textContent=`${items.length} / ${rows.length} 条　·　${items.filter(x=>x.commit).length} 个文件已固定版本　·　来自 ${new Set(items.filter(x=>x.repo).map(x=>x.repo)).size} 个已核对仓库`;
    $('save').disabled=!items.length;
    grid.replaceChildren(...items.map(item=>{
      const card=document.createElement('article'),head=document.createElement('header');
      const status=add('span',modes[item.mode],'status');status.dataset.policy=item.mode;
      head.append(add('span',item.area+'　/　'+skills.find(x=>x.id==='melo-'+item.skill)?.name),status);
      card.append(head,add('strong',item.name),add('p',item.scope),add('p',item.limit,'limit'));
      if(tryFade&&item.repo==='vibe-motion/colorize'){
        const b=add('button','在放映室试色','dark try');b.onclick=tryFade;card.append(b);
      }
      const a=add('a',item.commit?'查看固定版本 ↗':'查看来源 ↗');a.href=item.url;a.target='_blank';a.rel='noopener noreferrer';
      const hint=['NOASSERTION','UNKNOWN'].includes(item.licenseHint)?'需逐项核权':item.licenseHint;
      const tail=add('div','','ref-footer');tail.append(a,add('span',item.commit?hint+' · '+item.commit.slice(0,9):'原有来源'));
      const source=add('small',item.repo?item.repo+' / '+item.file:new URL(item.url).hostname);
      card.append(source,tail);return card;
    }));
    if(!items.length)grid.append(add('p','没有匹配的参考，请换关键词或清除筛选。'));
  }
  const clear=()=>{for(const key of ['q','area','skill','mode'])$(key).value='';$('lock').checked=false;};
  for(const key of ['q','skill','area','mode','lock'])$(key).oninput=refresh;
  $('reset').onclick=()=>{clear();refresh();};
  for(const [id,key,value] of [['vibe','q','org:vibe-motion'],['quality','area','画质验收'],['particles','area','粒子与空间']])$(id).onclick=()=>{clear();$(key).value=value;refresh();};
  $('save').onclick=()=>save(new Blob([JSON.stringify(selected(),null,2)],{type:'application/json'}),'Melo-sources.json');
  refresh();
}
