// Data-only editing shared with the offline workbench. A path is a lookup
// key in a finite list, never an arbitrary address supplied by a journal.
export function createTakes({doc,shots,range,base,ledger,issues}){
  const check=(ok,msg)=>{if(!ok)throw Error(msg);};
  const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const validId=id=>typeof id==='string'&&/^[a-z][a-z0-9-]{0,31}$/.test(id);
  const fields=[];
  const numeric=[['pen.weight','笔宽',.3,2.5],['pen.noise','纸纹',0,4],['particles.size','粒径',.25,4],
    ['particles.depth','纵深',0,1],['particles.turns','旋转圈数',-2,2],['particles.radius','球面半径',.08,.44],
    ['lens.light.glow','聚光',0,1],['lens.light.aperture','离焦',0,1],['lens.light.spread','光域',.04,.5],
    ['environment.aurora','极光',0,1],['environment.snow','雪量',0,1],['environment.mist','薄雾',0,1],
    ['environment.water','水波',0,1],['environment.wind','风向',-1,1]];
  const visible=shots.filter(s=>s.start<range.from+range.count&&s.end>range.from);
  for(const c of visible){
    const s=doc.sources[c.source];
    const field=(key,label,value,min=null,max=null)=>fields.push({key:c.id+'.'+key,clip:c.id,path:key.split('.'),label,value,min,max});
    if(c.hasAudio&&range.mode==='synth')field('gain','镜头增益',c.gain,0,1);
    for(const [k,label,a,b] of numeric){const v=k.split('.').reduce((x,p)=>x?.[p],s);if(Number.isFinite(v))field(k,label,v,a,b);}
    s.palette.slice(0,16).forEach((v,i)=>field('palette.'+i,'颜色 '+(i+1),v));
  }
  const index=new Map(fields.map(f=>[f.key,f]));
  const values=Object.fromEntries(fields.map(f=>[f.key,f.value]));
  const points=frame=>visible.filter(c=>frame>=c.start&&frame<c.end).map(c=>({clip:c.id,source:c.source,local:c.in+frame-c.start}));
  function change(key,to){
    const f=index.get(key);check(f,'不能修改字段：'+key);
    check(f.min===null?typeof to==='string'&&/^#[0-9a-fA-F]{6}$/.test(to):Number.isFinite(to)&&to>=f.min&&to<=f.max,'参数格式错误或越界：'+key);
    return f;
  }
  function patch(params){
    const next=structuredClone(doc),forks=new Map();
    for(const f of fields){
      const to=params[f.key];if(f.value===to)continue;
      change(f.key,to);const c=next.clips.find(c=>c.id===f.clip);
      if(f.path[0]==='gain'){c.gain=to;continue;}
      // Always split repeated sources from the original, even if two clips
      // are adjusted in the same edit. Keep their other uses unchanged.
      if(!forks.has(c.id)&&next.clips.some(o=>o!==c&&o.source===c.source)){
        check(Object.keys(next.sources).length<12,'共享素材拆分后超过 12 个素材，请先精简素材库');
        let i=1;while(Object.hasOwn(next.sources,'take-'+i))i++;
        const name='take-'+i;next.sources[name]=structuredClone(next.sources[c.source]);
        c.source=name;forks.set(c.id,name);
      }
      const target=f.path.slice(0,-1).reduce((o,k)=>o[k],next.sources[c.source]);target[f.path.at(-1)]=to;
    }
    return next;
  }
  const empty=()=>({format:'melo-takes/1',base,ledger,events:[]});
  const validFrame=f=>Number.isSafeInteger(f)&&f>=range.from&&f<range.from+range.count;
  function replay(record){
    check(Array.isArray(record?.events)&&record.events.length<=128&&eq(record,{...empty(),events:record.events}),'候选历史与母版或会审不符');
    const versions=new Map([['base',values]]),stack=['base'];
    for(const e of record.events){
      check(typeof e?.reason==='string'&&e.reason.trim()&&e.reason.length<=360,'请填写 1–360 字的修改依据');
      const {op,id,reason}=e;
      if(op==='add'){
        const {parent,changes,links}=e;
        check(validId(id)&&!versions.has(id)&&versions.size<=24&&versions.has(parent),'候选编号重复、无效、超限或父版不存在');
        check(Array.isArray(changes)&&changes.length&&changes.length<=96&&Array.isArray(links)&&links.length<=24,'需 1–96 处改动，最多关联 24 组意见');
        const params={...versions.get(parent)},seen=new Set(),touched=new Set();
        for(const p of changes){
          const f=change(p.key,p.to);check(!seen.has(p.key)&&p.from===params[p.key]&&p.to!==p.from&&eq(p,{key:p.key,from:p.from,to:p.to}),'重复、无变化或原值不符');
          seen.add(p.key);touched.add(f.clip);params[p.key]=p.to;
        }
        check(!eq(params,values),'与原稿相同，请直接选用原稿');patch(params);
        const unique=new Set();
        for(const link of links){
          const expected=anchor(link.group,link.manual?link.frame:null);
          check(!unique.has(link.group)&&eq(link,expected)&&link.sources.some(s=>touched.has(s.clip)),'意见重复、定位不符或改动未触及对应镜头');unique.add(link.group);
        }
        check(eq(e,{op,id,parent,changes,links,reason}),'未知候选数据');versions.set(id,params);
      }else{
        const from=stack.at(-1);check(e.from===from&&eq(e,{op,from,id,reason}),'选择历史不符');
        if(op==='use'){check(versions.has(id)&&id!==from,'目标不存在或已经选用');stack.push(id);}
        else{check(op==='undo'&&stack.length>1&&stack.at(-2)===id,'没有可回退的选择或历史不符');stack.pop();}
      }
    }
    return {versions,selected:stack.at(-1),back:stack.at(-2)??null};
  }
  function anchor(group,manualFrame=null){
    const g=issues.find(q=>q.id===group);check(g&&!g.verified,'待办组不存在或已复核');
    const manual=manualFrame!==null,frame=manual?manualFrame:g.frame;
    check(validFrame(frame)&&(manual?g.frame===null:true),'仅未定位组可手动指定片内参照帧，不能猜测或覆盖已知位置');
    return {group,manual,frame,sources:points(frame),members:g.members};
  }
  function append(record,action){
    const state=replay(record),{op,reason}=action;let event;
    if(op==='add'){
      const {id,parent='base',edits,links=[]}=action,prev=state.versions.get(parent);check(prev,'缺少父候选');
      const changes=edits.map(({key,to})=>({key,from:prev[key],to}));
      event={op,id,parent,changes,links:links.map(l=>anchor(l.group,l.frame)),reason};
    }else event={op,from:state.selected,id:op==='undo'?state.back:action.id,reason};
    const next={...record,events:[...record.events,event]};replay(next);return next;
  }
  return {empty,replay,append,patch,fields,points,visible,anchor};
}
