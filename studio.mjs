import {join,resolve} from 'node:path';
import {readFileSync,writeFileSync} from 'node:fs';
import {parseArgs} from 'node:util';
import {root,catalog,check,deploy,descriptions,resultDir} from './lib/registry.mjs';

const [op='help',...argv]=process.argv.slice(2);
const examples=['winter','orbit'].map(n=>join(root,`examples/${n}.json`));
const usage=`Melo Studio · 本地创作库 1.0
首次使用：从包根执行 npm ci --ignore-scripts --no-audit --no-fund --cache .cache/npm
node studio.mjs 命令（作品路径相对于当前工作目录；默认示例为远山有信）
  list | skill 技能名 | sources | check     查技能、来源或环境
  deploy [--update]                        仅在本级项目安装；拒绝覆盖私改
  new 作品名                               在 work/ 下创建独立场景与绘图函数
  plan [场景.json]                         只校验分镜，不执行程序
  preview [场景.json]                      离线预览与时间轴；无参数含两套示例
  still [场景.json] [--frame 0]             可编辑 SVG 和无损 PNG
  board [场景.json]                        九格分镜预览
  frames [场景.json] [--from 0 --count 12]  连号 PNG
  movie [场景.json] [--from N --count N --audio 文件.wav]
  encode 帧目录 --fps 24 [--audio 文件.wav]
  probe 文件.mp4 | sheet 文件.mp4           解码检查 / 实际成片九宫格
源包复用：python3 -B tools/bundle.py，仅打包技能、通用示例、源码、依赖锁与放映室。\n所有作品输出到本库 outputs/ 独立子目录；只对可信的本地脚本执行渲染。`;
async function main(){
  if(['help','--help','-h'].includes(op))return usage;
  const flags={deploy:['update'],movie:['from','count','audio'],frames:['from','count'],encode:['fps','audio'],still:['frame']}[op]??[];
  const {positionals:pos,values:v}=parseArgs({args:argv,allowPositionals:true,options:Object.fromEntries(flags.map(k=>[k,{type:k==='update'?'boolean':'string'}]))});
  if(pos.length>1||(['check','deploy','list','sources'].includes(op)&&pos.length))throw Error('多余位置参数，见 help');
  for(const k of ['fps','from','count','frame']) if(v[k]!==undefined){if(!/^\d+$/.test(v[k])||!Number.isSafeInteger(Number(v[k])))throw Error(`无效选项 ${k}`);v[k]=Number(v[k]);}
  const [arg]=pos;
  if(['new','encode','probe','sheet','skill'].includes(op)&&!arg)throw Error('缺少名称或路径');
  if(op==='check')return check();
  if(op==='deploy')return deploy(v);
  if(op==='list')return catalog.skills;
  if(op==='sources')return catalog.references;
  if(op==='skill'){const item=descriptions().find(x=>x.id===arg);if(!item)throw Error('技能不在目录中');return item.text;}
  if(op==='sheet'||op==='probe')return (await import('./lib/media.mjs'))[op](arg);
  if(op==='encode'){
    const {sequence,encode}=await import('./lib/media.mjs');const rows=sequence(arg);
    return encode({count:rows.length,fps:v.fps,audio:v.audio,source:(function*(){for(const item of rows)yield readFileSync(item.file);})()});
  }
  const {load,plan,scaffold,picture,raster,frameRange,writeFrame,board}=await import('./lib/scene.mjs');
  if(op==='new')return scaffold(arg);
  const src=arg?resolve(arg):examples[0];
  if(op==='plan')return plan(src);
  if(op==='preview')return (await import('./lib/preview.mjs')).preview(await Promise.all((arg?[src]:examples).map(load)));
  if(!['still','board','frames','movie'].includes(op))throw Error(usage);
  const job=await load(src),{s,draw,sourceHash}=job;
  if(op==='board')return board(job,resultDir('board'));
  const ids=op==='still'?frameRange(s,v.frame??0,1):frameRange(s,v.from,v.count);
  if(op==='movie'){
    const {encode}=await import('./lib/media.mjs');
    return encode({count:ids.length,fps:s.fps,audio:v.audio,details:{title:s.title,sourceHash,from:ids[0]},source:(function*(){for(const i of ids)yield raster(picture(s,draw,i));})()});
  }
  const out=resultDir(op),frames=ids.map(i=>writeFrame(job,i,out,op==='still'));
  writeFileSync(join(out,'frames.json'),JSON.stringify({title:s.title,sourceHash,fps:s.fps,frames},null,2)+'\n',{flag:'wx'});
  return {out,count:ids.length,first:ids[0],last:ids.at(-1)};
}
try{const info=await main();console.log(typeof info==='string'?info:JSON.stringify(info,null,2));}
catch(e){console.error(e.message??String(e));process.exitCode=1;}
