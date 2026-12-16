// Shared by the local CLI and the standalone player. An anchor describes a
// particular output frame AND the source frame(s) visible at that instant.
export function createAnnotations(){
  const kinds={picture:'画面',sound:'声音',timing:'节奏',transition:'转场',text:'文字',other:'其他'};
  const states={open:'待处理',pending:'待复看',fixed:'已修订 · 待复核',verified:'已复核',reopened:'已退回',
    replaced:'素材已替换',removed:'源帧已剪掉',ambiguous:'多处匹配',partial:'转场仅部分对应',missing:'未找到素材'};
  const transitions={open:['fixed'],pending:['fixed'],reopened:['fixed'],fixed:['verified','reopened'],verified:['reopened']};
  const format='melo-notes/1',empty=()=>({format,items:[]});
  const require=(ok,msg)=>{if(!ok)throw Error(msg);};
  const text=(s,n)=>typeof s==='string'&&s.trim().length>0&&s.length<=n&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(s);
  const key=s=>typeof s==='string'&&/^[a-z][a-z0-9-]{0,47}$/.test(s);
  const hex=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
  const frame=n=>Number.isSafeInteger(n)&&n>=0&&n<36000;
  const record=(o,fields)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===fields.length&&fields.every(f=>Object.hasOwn(o,f));
  function rectangle(a){
    if(a===null)return true;
    return Array.isArray(a)&&a.length===4&&a.every(x=>Number.isFinite(x)&&x>=0&&x<=1)&&a[2]>0&&a[3]>0&&a[0]+a[2]<=1+1e-10&&a[1]+a[3]<=1+1e-10;
  }
  function point(view,f){
    const row=view.rows[f-view.report.range.from];
    require(frame(f)&&row?.frame===f,'帧号不在当前输出区间');
    return {digest:view.digest,frame:f,refs:row.source.map(([clip,local])=>({clip,local,hash:view.sources[clip].hash}))};
  }
  const tokens=refs=>refs.map(q=>q.hash+':'+q.local).sort();
  const same=(a,b)=>a.frame===b.frame&&a.digest===b.digest&&a.refs.length===b.refs.length&&a.refs.every((q,i)=>q.clip===b.refs[i].clip&&q.local===b.refs[i].local&&q.hash===b.refs[i].hash);
  const indexes=new WeakMap();
  function index(v){
    if(indexes.has(v))return indexes.get(v);
    const exact=new Map(),part=new Map();
    const push=(map,k,f)=>{if(!map.has(k))map.set(k,[]);map.get(k).push(f);};
    for(const row of v.rows){
      const keys=tokens(point(v,row.frame).refs);push(exact,keys.join('|'),row.frame);
      for(const k of new Set(keys))push(part,k,row.frame);
    }
    const result={exact,part};indexes.set(v,result);return result;
  }
  function project(origin,v){
    if(origin.digest===v.digest){
      require(same(origin,point(v,origin.frame)),'原始帧锚点和版本证据不一致');
      return {match:'original',frame:origin.frame};
    }
    const keys=tokens(origin.refs),maps=index(v),hits=maps.exact.get(keys.join('|'))??[];
    if(hits.length===1)return {match:'exact',frame:hits[0]};
    if(hits.length>1)return {match:'ambiguous',frame:null,candidates:hits};
    const partial=[...new Set(keys.flatMap(k=>maps.part.get(k)??[]))];
    if(partial.length)return {match:'partial',frame:null,candidates:partial};
    const hashes=new Set(Object.values(v.sources).map(q=>q.hash));
    const swapped=origin.refs.some(q=>!hashes.has(q.hash)&&Object.hasOwn(v.sources,q.clip)&&v.sources[q.clip].hash!==q.hash);
    const removed=origin.refs.every(q=>hashes.has(q.hash));
    return {match:swapped?'replaced':removed?'removed':'missing',frame:null};
  }
  function locate(item,v){
    const entry=item.events.findLast(e=>e.anchor.digest===v.digest);
    const origin=item.events[0].anchor;
    if(!entry){
      const q=project(origin,v);
      return {...q,status:q.frame===null?q.match:'pending'};
    }
    const own=item.events.filter(e=>e.anchor.digest===v.digest);
    const manual=own.some(e=>e.op==='bind');
    const q=manual?{frame:entry.anchor.frame,match:'manual'}:project(origin,v);
    require(q.frame===entry.anchor.frame&&same(entry.anchor,point(v,q.frame)),'批注记录与目标画面不一致');
    return {...q,status:entry.op==='bind'?'pending':entry.op};
  }
  function validate(book,views=[],all=false){
    require(record(book,['format','items'])&&book.format===format&&Array.isArray(book.items)&&book.items.length<=300,'批注集格式不正确或超过 300 条');
    const ids=new Set(),byVersion=new Map(views.map(v=>[v.digest,v]));let count=0;
    for(const item of book.items){
      require(record(item,['id','category','text','rect','events'])&&key(item.id)&&!ids.has(item.id),'批注编号缺失、重复或非法');ids.add(item.id);
      require(Object.hasOwn(kinds,item.category)&&typeof item.category==='string'&&text(item.text,600)&&rectangle(item.rect),'请检查分类、1–600 字意见和画面区域');
      require(Array.isArray(item.events)&&item.events.length>=1&&item.events.length<=60,'每条批注需要 1–60 条历史');
      const prior=new Map();
      for(const [i,e] of item.events.entries()){
        require(++count<=2000&&record(e,['op','anchor','reason'])&&record(e.anchor,['digest','frame','refs']),'历史格式错误或总记录超过 2000');
        const a=e.anchor;require(hex(a.digest)&&frame(a.frame)&&Array.isArray(a.refs)&&[1,2].includes(a.refs.length)&&a.refs.every(q=>record(q,['clip','local','hash'])&&typeof q.clip==='string'&&/^@?[a-z][a-z0-9-]{0,47}$/.test(q.clip)&&frame(q.local)&&hex(q.hash)),'版本摘要或源帧锚点无效');
        const prev=prior.get(a.digest),v=byVersion.get(a.digest);
        if(all)require(v,'归档需包含所有批注记录涉及的版本');
        if(v)require(same(a,point(v,a.frame)),'批注中的源帧与版本证据冲突');
        if(i===0)require(e.op==='open'&&e.reason==='','历史必须从新建开始');
        else{
          require(text(e.reason,400),'请填写 1–400 字的操作依据');
          if(e.op==='bind')require(a.digest!==item.events[0].anchor.digest,'不能移动原始锚点');
          else{
            const old=prev?.op==='bind'?'pending':prev?.op??'pending';
            require(transitions[old]?.includes(e.op),'状态不允许跳过修订或直接通过');
            if(prev)require(same(a,prev.anchor),'改变锚点须显式重新定位');
            else if(v)require(project(item.events[0].anchor,v).frame===a.frame,'非唯一源帧需要先人工定位');
          }
        }
        prior.set(a.digest,e);
      }
      for(const v of views)locate(item,v);
    }
    require(new TextEncoder().encode(JSON.stringify(book)).length<=2*1024*1024,'批注内容总量超过限制');
    return book;
  }
  function add(book,v,{id,frame:f,category='picture',text:comment,rect=null}){
    if(id===undefined){let i=1;while(book.items.some(q=>q.id==='note-'+i))i++;id='note-'+i;}
    const item={id,category,text:comment,rect,events:[{op:'open',anchor:point(v,f),reason:''}]};
    return validate({format,items:[...book.items,item]},[v]);
  }
  function update(book,v,id,op,reason,f){
    const item=book.items.find(q=>q.id===id);require(item,'找不到批注');
    require(['bind','fixed','verified','reopened'].includes(op),'未知复核操作');
    const at=op==='bind'?f:locate(item,v).frame;require(at!==null,'必须先确认目标帧');
    const event={op,reason,anchor:point(v,at)};
    return validate({format,items:book.items.map(q=>q===item?{...q,events:[...q.events,event]}:q)},[v]);
  }
  function summarize(book,views){
    validate(book,views);
    return views.map(v=>{
      const counts={};
      const rows=book.items.map(item=>{
        const a=item.events[0].anchor,q=locate(item,v);
        counts[q.status]=(counts[q.status]??0)+1;
        const origin=views.find(s=>s.digest===a.digest),at=(s,f)=>s.rows[f-s.report.range.from];
        const before=origin&&at(origin,a.frame),after=q.frame!==null&&at(v,q.frame);
        const delta=before&&after?{frames:q.frame-a.frame,luma:+(after.light-before.light).toFixed(5),
          rms:before.audio&&after.audio?+(after.audio.rms-before.audio.rms).toFixed(6):null}:null;
        return {id:item.id,category:item.category,origin:a.frame,originDigest:a.digest,...q,delta};
      });
      return {digest:v.digest,total:rows.length,counts,unresolved:rows.length-(counts.verified??0),rows};
    });
  }
  return {empty,validate,point,locate,add,update,summarize,kinds,states,transitions};
}
export const notes=createAnnotations();
