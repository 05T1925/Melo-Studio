// An append-only offline journal. Both the CLI and the player supply a SHA-256
// implementation. No identities are inferred from the machine, file name or clock.
export function createRounds(notes,hash){
  const format='melo-rounds/1';
  const empty=()=>({format,sheets:[],decisions:[]});
  const ensure=(ok,why)=>{if(!ok)throw Error(why);};
  const key=x=>typeof x==='string'&&/^[a-z][a-z0-9-]{0,31}$/.test(x);
  const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
  const number=x=>Number.isSafeInteger(x)&&x>=1&&x<=9999;
  const str=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n&&!/[\u0000-\u001f]/.test(x);
  const record=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
  const cmp=(a,b)=>a<b?-1:a>b?1:0;
  const canonical=o=>Array.isArray(o)?'['+o.map(canonical).join(',')+']':o!==null&&typeof o==='object'?'{'+Object.keys(o).sort().map(k=>JSON.stringify(k)+':'+canonical(o[k])).join(',')+'}':JSON.stringify(o);
  const unique=a=>[...new Set(a)].sort();
  const eq=(a,b)=>canonical(a)===canonical(b);
  const seal=async obj=>({...obj,id:await hash(canonical(obj))});
  const normal=x=>x.normalize('NFC').trim().replace(/\s+/gu,' ');
  const order=(a,b)=>a.round-b.round||cmp(a.reviewer,b.reviewer)||cmp(a.id,b.id);
  const member=(s,n)=>s.id+':'+n.id;
  const identity=m=>m.reviewer+':'+m.item.id;
  const types={single:'独立意见',duplicate:'重复意见',discussion:'同处不同意见',disagreement:'复核状态分歧',fork:'同号历史分叉'};
  const ops={keep:'分别保留',choose:'采纳一条',reopen:'重新讨论'};
  function unpack(journal){
    return journal.sheets.flatMap(s=>s.book.items.map(item=>({ref:member(s,item),reviewer:s.reviewer,name:s.name,round:s.round,item})));
  }
  // Only a later round with an unbroken prefix supersedes a previous opinion.
  // Omission, a rollback or incompatible text is never interpreted as deletion.
  function heads(journal){
    const chains=new Map();
    for(const m of unpack(journal)){
      const id=identity(m),pool=chains.get(id)??[];
      const old=pool.find(q=>q.round===m.round&&eq(q.item,m.item));
      if(old){if(cmp(m.ref,old.ref)<0)pool[pool.indexOf(old)]=m;continue;}
      const next=pool.filter(q=>!(m.round>q.round&&m.item.events.length>=q.item.events.length&&
        eq({...m.item,events:m.item.events.slice(0,q.item.events.length)},q.item)));
      next.push(m);chains.set(id,next);
    }
    return [...chains.values()].flat().sort((a,b)=>cmp(a.ref,b.ref));
  }
  function groupRows(journal,v){
    const rows=heads(journal).map(m=>({...m,...notes.locate(m.item,v)}));
    const parents=rows.map((_,i)=>i),seen=new Map();
    function find(i){while(i!==parents[i]){parents[i]=parents[parents[i]];i=parents[i];}return i;}
    function link(k,i){if(seen.has(k))parents[find(i)]=find(seen.get(k));else seen.set(k,i);}
    rows.forEach((m,i)=>{
      const origin=m.item.events[0].anchor;
      const at=m.frame===null?['origin',origin.digest,origin.frame]:['target',v.digest,m.frame];
      link('where:'+canonical([at,m.item.category,m.item.rect]),i);
      link('who:'+identity(m),i);
    });
    const sets=new Map();rows.forEach((m,i)=>{const k=find(i);if(!sets.has(k))sets.set(k,[]);sets.get(k).push(m);});
    const scoped=new Map();
    for(const d of journal.decisions)if(d.target===v.digest){
      const id=d.members.join('|');if(!scoped.has(id))scoped.set(id,[]);scoped.get(id).push(d);
    }
    return [...sets.values()].map(set=>{
      const members=set.map(m=>m.ref).sort();
      const fork=unique(set.map(identity)).length<set.length;
      const words=unique(set.map(m=>normal(m.item.text))),states=unique(set.map(m=>m.status));
      const kind=set.length===1?'single':fork?'fork':states.length>1?'disagreement':words.length>1?'discussion':'duplicate';
      const conflicts=['fork','discussion','disagreement'].includes(kind);
      const decisions=scoped.get(members.join('|'))??[];
      const prior=new Set(decisions.flatMap(d=>d.parents));
      const tips=decisions.filter(d=>!prior.has(d.id));
      const decision=tips.length===1?tips[0]:null;
      const blocked=tips.length>1||decision?.op==='reopen'||(conflicts&&!decision);
      const retained=decision?.op==='choose'?set.filter(m=>m.ref===decision.pick):set;
      const verified=!blocked&&retained.length>0&&retained.every(m=>m.status==='verified');
      const first=Math.min(...set.map(m=>m.frame??Infinity));
      return {kind,members,first:Number.isFinite(first)?first:null,blocked,verified,conflicts,
        tips:tips.map(d=>d.id).sort(),decision:decision?.id??null,retained:retained.map(m=>m.ref).sort(),
        rows:set.sort((a,b)=>cmp(a.reviewer,b.reviewer)||a.round-b.round||cmp(a.ref,b.ref))};
    }).sort((a,b)=>(a.first??Infinity)-(b.first??Infinity)||cmp(a.members[0],b.members[0])).map((g,i)=>({...g,id:'g'+(i+1)}));
  }
  function summary(journal,v){
    const groups=groupRows(journal,v),all=groups.flatMap(g=>g.rows);
    const versions=journal.sheets.map(s=>({reviewer:s.reviewer,name:s.name,round:s.round,sheet:s.id,submitted:s.book.items.length,
      verified:s.book.items.filter(item=>notes.locate(item,v).status==='verified').length}));
    const people=unique(journal.sheets.map(s=>s.reviewer)).map(reviewer=>{
      const items=all.filter(m=>m.reviewer===reviewer),history=versions.filter(m=>m.reviewer===reviewer);
      return {reviewer,name:history.at(-1).name,rounds:unique(history.map(h=>h.round)).sort((a,b)=>a-b),sheets:history.length,
        active:items.length,verified:items.filter(m=>m.status==='verified').length,
        blocked:groups.filter(g=>g.blocked&&g.rows.some(m=>m.reviewer===reviewer)).length};
    });
    const current=new Set(groups.flatMap(g=>g.tips));
    const conflicts=groups.filter(g=>g.blocked).length,verified=groups.filter(g=>g.verified).length;
    return {digest:v.digest,submitted:versions.reduce((n,r)=>n+r.submitted,0),active:all.length,total:groups.length,
      verified,unresolved:groups.length-verified,conflicts,duplicates:groups.filter(g=>g.kind==='duplicate').length,
      parallel:groups.filter(g=>g.tips.length>1).length,clear:groups.length>0&&verified===groups.length,
      versions,people,historic:journal.decisions.filter(d=>d.target===v.digest&&!current.has(d.id)).map(d=>d.id),groups};
  }
  async function validate(j,views=[],all=false){
    ensure(record(j,['format','sheets','decisions'])&&j.format===format&&Array.isArray(j.sheets)&&j.sheets.length<=48&&Array.isArray(j.decisions)&&j.decisions.length<=300,'会审文件格式无效或超出 48 份投稿、300 次处置');
    ensure(new TextEncoder().encode(JSON.stringify(j)).length<=6*1024*1024,'会审记录超过 6 MiB');
    const ids=new Set(),names=new Map(),refs=new Map();let n=0;
    for(const s of j.sheets){
      ensure(record(s,['id','reviewer','name','round','book'])&&key(s.reviewer)&&str(s.name,40)&&number(s.round)&&hex(s.id)&&!ids.has(s.id),'投稿编号、审阅者或轮次无效');
      ensure(!names.has(s.reviewer)||names.get(s.reviewer)===s.name,'同一审阅者编号对应多个名称，请核实身份');
      names.set(s.reviewer,s.name);ids.add(s.id);notes.validate(s.book,views,all);
      n+=s.book.items.length;ensure(s.book.items.length&&n<=900,'投稿不能为空，总计最多 900 条原始意见');
      const {id,...body}=s;ensure(await hash(canonical(body))===id,'投稿摘要不符');
      for(const item of s.book.items)refs.set(member(s,item),s.round);
    }
    ensure(eq(j.sheets.map(q=>q.id),j.sheets.slice().sort(order).map(q=>q.id)),'投稿排序不一致');
    const known=new Map();
    for(const d of j.decisions){
      ensure(record(d,['id','target','members','op','pick','by','round','reason','parents'])&&hex(d.id)&&!ids.has(d.id)&&hex(d.target)&&key(d.by)&&number(d.round)&&str(d.reason,400)&&Object.hasOwn(ops,d.op)&&typeof d.op==='string','处置记录格式无效');
      if(all)ensure(views.some(v=>v.digest===d.target),'处置目标未包含在交付集中');
      ensure(Array.isArray(d.members)&&d.members.length>1&&eq(unique(d.members),d.members)&&d.members.every(r=>refs.has(r)&&refs.get(r)<=d.round),'处置成员缺失、重复或轮次错误');
      ensure(d.op==='choose'?d.members.includes(d.pick):d.pick===null,'采纳项不属于此分组');
      ensure(Array.isArray(d.parents)&&eq(unique(d.parents),d.parents)&&d.parents.every(k=>{
        const a=known.get(k);return a&&a.target===d.target&&a.round<=d.round&&eq(a.members,d.members);
      }),'处置父记录错误');
      const {id,...body}=d;ensure(await hash(canonical(body))===id,'处置摘要不符');ids.add(id);known.set(id,d);
    }
    ensure(eq(j.decisions.map(d=>d.id),arrange(j.decisions).map(d=>d.id)),'处置历史排序错误');
    return j;
  }
  // Stable topological ordering lets independent reviewers exchange both forks
  // without letting the order of imports choose a winning resolution.
  function arrange(items){
    const map=new Map(items.map(d=>[d.id,d])),seen=new Set(),out=[];
    while(map.size){
      const next=[...map.values()].filter(d=>d.parents.every(k=>seen.has(k))).sort((a,b)=>a.round-b.round||cmp(a.id,b.id));
      ensure(next.length,'处置历史缺少父记录');
      for(const d of next){map.delete(d.id);seen.add(d.id);out.push(d);}
    }
    return out;
  }
  async function merge(inputs,views=[]){
    ensure(Array.isArray(inputs)&&inputs.length>=1&&inputs.length<=48,'每次合并 1–48 份记录');
    const sheets=new Map(),decisions=new Map();
    for(const input of inputs){
      await validate(input,views);
      for(const s of input.sheets)sheets.set(s.id,s);
      for(const d of input.decisions)decisions.set(d.id,d);
    }
    const out={format,sheets:[...sheets.values()].sort(order),decisions:arrange([...decisions.values()])};
    await validate(out,views);return JSON.parse(canonical(out));
  }
  async function submit(book,reviewer,name,round){
    notes.validate(book);
    const ordered={format:book.format,items:book.items.slice().sort((a,b)=>cmp(a.id,b.id))};
    const s=await seal({reviewer,name,round,book:ordered});
    return merge([{format,sheets:[s],decisions:[]}]);
  }
  async function decide(j,v,{group,by,round,reason,op,pick}){
    await validate(j,[v]);const g=groupRows(j,v).find(q=>q.id===group);
    ensure(g&&g.members.length>1,'请选择有多条意见的组');
    ensure(op==='choose'?Number.isInteger(pick)&&pick>=1&&pick<=g.rows.length:pick===undefined,'采纳需给出本组有效序号，其他处置不带序号');
    const d=await seal({target:v.digest,members:g.members,op,pick:op==='choose'?g.rows[pick-1].ref:null,by,round,reason,parents:g.tips});
    return merge([{...j,decisions:arrange([...j.decisions,d])}],[v]);
  }
  function through(j,round){
    ensure(number(round),'回看轮次必须是 1–9999 的整数');
    return {format,sheets:j.sheets.filter(s=>s.round<=round),decisions:j.decisions.filter(d=>d.round<=round)};
  }
  function timeline(j,v){
    const ids=unique([...j.sheets,...j.decisions].map(q=>q.round)).sort((a,b)=>a-b);
    return ids.map(round=>{
      const snap=through(j,round),s=summary(snap,v);
      return {round,posts:snap.sheets.filter(q=>q.round===round).length,people:s.people.length,active:s.active,total:s.total,
        conflicts:s.conflicts,verified:s.verified,unresolved:s.unresolved,clear:s.clear};
    });
  }
  function project(j){
    const items=heads(j).map((m,i)=>({...m.item,id:'review-'+(i+1)}));
    return notes.validate({format:'melo-notes/1',items});
  }
  return {empty,validate,submit,merge,summary,decide,project,heads,canonical,types,ops,through,timeline};
}
