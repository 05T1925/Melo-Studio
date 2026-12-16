import {writeFileSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {load,picture,raster} from './scene.mjs';
import {encode as movie,sheet} from './media.mjs';
import {cut} from './cut.mjs';
import {saveTake,encode} from './take-cli.mjs';
import {verify,deliver} from './delivery.mjs';
import {view} from './evidence-view.mjs';
import {sha} from './registry.mjs';
import {screen} from './suite.mjs';

function target(ctx,id){
  const params=ctx.state.versions.get(id);
  if(!params||id==='base')throw Error('请指定候选编号或先选用候选');
  return ctx.api.patch(params);
}
// The timeline is immutable. Cache by absolute frame plus the full visual
// source identities for BOTH sides of a transition; gain is not a picture key.
export async function render(ctx,options){
  const {api,state,spec,record}=ctx,ids=options.id??[state.selected];
  if(!ids.length||ids.length>4||new Set(ids).size!==ids.length)throw Error('一次可渲染 1–4 个不同候选');
  const docs=ids.map(id=>target(ctx,id));
  const {from,count,mode,frame}=spec.range,cache=new Map(),results=[];let bytes=0;
  const hashes=docs.map(doc=>Object.fromEntries(doc.clips.map(c=>[c.id,sha(JSON.stringify(doc.sources[c.source]))])));
  for(const [i,id] of ids.entries()){
    const saved=saveTake(api,record,id),{s,draw,sourceHash}=await load(saved.scene,{dataOnly:true});
    if(sourceHash!==saved.sourceHash)throw Error('渲染前配方发生变化');
    const {timeline,bank}=s._edit;let reused=0;
    function* stream(){
      for(let f=from;f<from+count;f++){
        const active=cut.at(timeline,f).sources,key=h=>f+':'+active.map(a=>h[a.id]).join(':'),k=key(hashes[i]);
        const hit=cache.get(k);if(hit){reused++;yield hit;continue;}
        const data=raster(picture(s,draw,f));
        if(bytes+data.length<=64*1024*1024&&hashes.slice(i+1).some(h=>key(h)===k)){
          cache.set(k,data);bytes+=data.length;
        }
        yield data;
      }
    }
    const mix=mode==='synth'?cut.mix(timeline,bank,from,count):undefined;
    const film=await movie({count,fps:s.fps,mix,details:{title:s.title,sourceHash,from},source:stream()});
    const folder=dirname(film.file),proof=sheet(film.file);
    const check=await deliver(saved.scene,{film:film.file,receipt:join(folder,'render.json'),from,count,frame,mute:mode==='mute',...(mix?{wav:join(folder,'mix.wav')}:{})});
    results.push({id,sourceHash,recipe:saved.scene,film:film.file,proof:proof.file,reused,rendered:count-reused,delivery:check});
  }
  const passed=results.every(r=>r.delivery.passed);
  if(!passed)process.exitCode=2;
  return {passed,base:spec.base,history:sha(encode(record)),results};
}
export async function send(ctx,options){
  const {state,spec,record,dir,journal}=ctx,id=options.id??state.selected,recipe=target(ctx,id);
  if(!options.delivery)throw Error('需要 --delivery 候选验收目录');
  const priors=options.prior??[];if(priors.length>2)throw Error('最多加入两个早期版本');
  const checked=await verify(options.delivery,{deep:!options.pack});
  if(!checked.passed)throw Error('候选未通过技术验收');
  const candidate=view(options.delivery,checked.digest,false),hash=sha(JSON.stringify(recipe));
  if(candidate.manifest.sourceHash!==hash)throw Error('交件不属于此候选');
  if(['from','count','mode'].some(k=>candidate.report.range[k]!==spec.range[k]))throw Error('交件区间或声音模式与原版不符');
  const page=await screen([...priors,dir,options.delivery],!!options.pack,null,false,journal);
  if(!page.passed||page.versions.at(-2).digest!==spec.base||page.versions.at(-1).digest!==checked.digest)throw Error('交接时版本发生变化或验收未通过');
  const ticket={format:'melo-submission/1',base:spec.base,ledger:spec.ledger,history:sha(encode(record)),id,sourceHash:hash,
    delivery:checked.digest,set:page.digest??null,selected:state.selected,review:page.review??null};
  const out=dirname(page.file),file=join(out,'submission.json');
  writeFileSync(file,encode(ticket),{flag:'wx'});writeFileSync(join(out,'takes.json'),encode(record),{flag:'wx'});
  return {...page,ticket:file,id};
}
