import {lstatSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {sha} from './registry.mjs';

export function same(path,digest){
  if(!lstatSync(path).isFile())throw Error('禁止使用链接或目录代替交付文件');
  const b=readFileSync(path);if(sha(b)!==digest)throw Error('读取时文件已经改变');return b;
}
// Load only validated frame metadata for annotation commands. The screening
// renderer opts into the heavier embedded media payload separately.
export function view(dir,digest,media=true){
  const m=JSON.parse(same(join(dir,'manifest.json'),digest));
  const read=f=>same(join(dir,f),m.files.find(q=>q.file===f).sha256);
  const doc=JSON.parse(read('recipe.json')),rows=JSON.parse(read('frames.json')),report=JSON.parse(read('report.json'));
  if(rows.length!==report.meta.frames||rows.length!==m.range.count||!rows.every((r,i)=>r.index===i&&r.frame===i+m.range.from))throw Error('帧表与版本区间不符');
  const sources=doc.art==='@reel'?Object.fromEntries(doc.clips.map(c=>[c.id,{label:c.label,hash:sha(JSON.stringify(doc.sources[c.source]))}])):
    {[doc.art]:{label:doc.title,hash:sha(JSON.stringify(doc))}};
  const result={title:doc.title,digest,manifest:m,report,rows,sources};
  if(!media)return result;
  return {...result,film:read('film.mp4').toString('base64'),atlas:read('proof.png').toString('base64')};
}
