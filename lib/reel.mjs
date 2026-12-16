import {readFileSync,realpathSync} from 'node:fs';
import {join,dirname,resolve} from 'node:path';
import {root} from './registry.mjs';
import {prepare} from './scene.mjs';
import {optics} from './lens.mjs';
import {cut} from './cut.mjs';
import {types} from './timeline.mjs';
import {createCaptions} from './captions.mjs';

// Only bundled data recipes, embedded recipes or an explicitly named sibling JSON.
// No nested reels, external art modules, folders or source script execution.
export function openReel(file,rawDoc){
  const path=realpathSync(resolve(file)),doc=rawDoc??JSON.parse(readFileSync(path,'utf8'));
  if(doc?.art!=='@reel'||!doc.sources||typeof doc.sources!=='object'||Array.isArray(doc.sources))throw Error('需要 @reel 和素材字典');
  const items=Object.entries(doc.sources),bank=Object.create(null);
  if(!items.length||items.length>12)throw Error('素材数量需为 1–12');
  for(const [key,value] of items){
    if(!/^[a-z][a-z0-9-]{0,31}$/.test(key))throw Error('素材名称无效');
    let raw=value;
    if(typeof value==='string'){
      if(!['flight','fjord','chimes','halo','nova','letter','mark'].includes(value))throw Error('未知内置素材，请用内置数据模板名或同目录 JSON');
      raw=JSON.parse(readFileSync(join(root,'examples',value+'.json'),'utf8'));
    }else if(value&&Object.hasOwn(value,'file')){
      if(Object.keys(value).length!==1||typeof value.file!=='string'||!/^[-_a-zA-Z0-9\u4e00-\u9fff]{1,92}\.json$/.test(value.file))throw Error('只接受同目录的 JSON 素材文件名');
      const target=join(dirname(path),value.file);
      if(realpathSync(target)!==target||target===path)throw Error('素材不允许链接或自引用');
      raw=JSON.parse(readFileSync(target,'utf8'));
    }
    if(!['@ink','@particles','@letter','@chimes'].includes(raw?.art))throw Error('剪辑素材只接受内置数据母版，不执行模块或嵌套时间轴');
    const s=prepare(raw);bank[key]={s,...optics.canvas(s)};doc.sources[key]=raw;
  }
  const timeline=cut.layout(doc,bank);
  const edit={doc,bank,timeline};
  if(doc.subtitles!==undefined)edit.subtitle=createCaptions(types.glyph).prepare(doc.subtitles,timeline);
  return edit;
}
