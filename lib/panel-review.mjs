import {rounds} from './round-cli.mjs';
import {view} from './evidence-view.mjs';

// Keep full immutable snapshots only in rounds.json. The smaller report points
// into those snapshots; the flat projection never acts as a source of votes.
export async function panelReview(dirs,versions,ledger,all){
  const views=dirs.map((dir,i)=>view(dir,versions[i].digest,false));
  await rounds.validate(ledger,views,all);
  if(all&&!ledger.sheets.length)throw Error('空白会审仅供收集，不能打包');
  const book=rounds.project(ledger),heads=rounds.heads(ledger);
  const refs=heads.map((m,i)=>({id:book.items[i].id,ref:m.ref}));
  const summary=views.map(v=>{
    const s=rounds.summary(ledger,v);
    return {...s,timeline:rounds.timeline(ledger,v),groups:s.groups.map(g=>({...g,rows:g.rows.map(({item,candidates,...other})=>({...other,original:item.id}))}))};
  });
  const progress={format:'melo-progress/1',refs,summary,clear:summary.at(-1).clear};
  return {book,progress};
}
export function panelStatus(progress){
  return {lastVersionClear:progress.clear,groups:progress.summary.map(s=>s.total),unresolved:progress.summary.map(s=>s.unresolved),
    conflicts:progress.summary.map(s=>s.conflicts),active:progress.refs.length,people:progress.summary[0].people.length};
}
