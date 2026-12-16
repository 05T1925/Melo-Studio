import {join,resolve} from 'node:path';
import {readFileSync,writeFileSync} from 'node:fs';
import {parseArgs} from 'node:util';
import {root,catalog,check,deploy,descriptions,resultDir} from './lib/registry.mjs';

const [op='help',...argv]=process.argv.slice(2);
const examples=['seal','mark','winter','orbit','letter'].map(n=>join(root,`examples/${n}.json`));
const nova=join(root,'examples/nova.json');
const halo=join(root,'examples/halo.json');
const fjord=join(root,'examples/fjord.json');
const flight=join(root,'examples/flight.json');
const chimes=join(root,'examples/chimes.json');
const voyage=join(root,'examples/voyage.json');
const usage=`Melo Studio · 本地创作库 1.14
首次使用：从包根执行 npm ci --ignore-scripts --no-audit --no-fund --cache .cache/npm
node studio.mjs 命令（作品路径相对于当前工作目录；默认示例为远山有信）
  list | skill 技能名 | sources | check     查技能、来源或环境
  sources [关键词或 org:vibe-motion] [--skill review] [--area 画质验收] [--pinned]
          [--mode installed|trial|method|spec|restricted]  离线筛选参考库
  diff 基准.png 候选.png [--threshold 0.1] [--include-aa] [--exact|--max-pixels N]
  blink 帧目录 [--swing 30] [--motion 0.03] [--min-pixels N] [--radius 3]  定位低运动窗口中的短时亮度反转
  deploy [--update] [--dry-run|--verify]    预检或核验技能及资源，拒绝覆盖私改
  route list|demo|check|brief 文件.json      只规划；例如 route scene still preview movie
  new 作品名 [--template orbit|mark|seal|winter|letter|nova|halo|fjord|flight|chimes|voyage]  在 work/ 下创建独立场景
  deliver 配方.json --film 成片.mp4 [--receipt render.json] [--from N --count N --frame N]
          [--png 海报.png] [--wav 混音.wav | --mute]  建立本地逐帧验收目录
  caption plan 剪辑.json --track 字幕轨.json [--short 720 | --layout 画幅计划.json] [--strict]  字幕分行、读速和遮挡
  caption edit 剪辑.json --track 字幕轨.json [--short 720 | --layout 画幅计划.json]  三版字幕编辑
  caption render 剪辑.json --track 字幕轨.json [--short 720 | --layout 画幅计划.json] [--pack]  逐版复核并输出
  aspect plan 剪辑.json [--short 720 | --layout 画幅计划.json] [--strict]  三画幅配方和逐镜安全区
  aspect edit 剪辑.json [--short 720 | --layout 画幅计划.json]  离线三联调节、按帧对照
  aspect render 剪辑.json [--short 720 | --layout 画幅计划.json] [--pack]  安全区通过后编码三版并复核
  takes edit 验收目录 [--ledger 会审.json] [--history 候选.json]  离线同帧试调
  takes render 原版目录 --history 候选.json [--ledger 会审.json] [--id 代号 ...]  编码并逐帧验收
  takes send 原版目录 --history 候选.json --delivery 新版目录 [--id 代号] [--ledger 会审.json] [--prior 早期目录] [--pack]
  takes list 验收目录 [--ledger 会审.json]  列出待办、对应源帧和可调参数
  takes add 验收目录 --id 代号 [--parent base] --set 镜头.参数=值 [--link g2] --reason 依据
  takes use|undo|check 验收目录 --history 候选.json [--id 代号] [--reason 依据]
          沿用同一 --ledger；add 可续接 --history，check 可用 --digest 钉住历史
  rounds submit 批注.json --reviewer 编号 --round N [--name 显示名]  独立署名投稿
  rounds merge 投稿或会审.json ...                 合并、去重并保留分支
  rounds check 验收目录 ... --ledger 会审.json [--through N] [--strict]  按版本与轮次汇总
  rounds decide 验收目录 --ledger 会审.json --group g1 --action keep|choose|reopen
          [--pick 1] --by 处置人编号 --round N --reason 依据
  notes add 验收目录 --frame N --text 意见 [--id 名称 --category picture --rect x,y,w,h --notes 旧批注.json]
  notes mark 验收目录 --notes 批注.json --id 名称 --state fixed|verified|reopened --reason 说明
  notes bind 验收目录 --notes 批注.json --id 名称 --frame N --reason 重定位依据
  notes check 验收目录 ... --notes 批注.json [--strict]  按源帧迁移并汇总各版本复核状态
  verify 验收目录 [--digest 清单SHA256] [--deep]  验文件；深验重算源帧和音画
  screen 验收目录 [另一验收目录 ...] [--notes 批注.json | --rounds 会审.json | --meeting]
          [--pack] [--require-reviewed]  离线会审；严格模式检查最后一个输入版本
  verify-set 解包后的目录 [--digest 总清单SHA256] [--deep]  核对整套交付
  cut 剪辑.json [--frame N] [--pack] [--mix]  时间轴、对应源帧、内嵌母版和混音
  sound 场景.json [--preset auto|ink|winter] [--from N --count N]  导出立体声 WAV 与逐帧能量报告
  timeline 场景.json [--frame 48]           查看图层关键帧和文字可读区间
  plan [场景.json]                          校验分镜与路径，不执行绘图模块
  trace 场景.json [--frame 0]               输出每笔长度、完成度、笔尖及变宽来源
  morph 场景.json [--frame N] [--join]       另存形变姿态中心线，可合并为 subject
  outline 场景.json --layer 文字层名 [--join]  另存排版后的完整字形轮廓，可合并为 subject
  anchors 场景.json --stroke 笔画名 [--points 24]  输出可供粒子系统使用的原始设计线坐标
  field 场景.json [--frame N|--scan]        读取种子对应的归一化风场，或检查周期边界
  lens 场景.json [--frame N|--scan]         查看镜头姿态、焦点和全片粒子中心取景余量
  cloud 场景.json [--stroke 笔画名] [--points 256] [--frame 0]  粒子母版默认原参数；其他配方需指定笔画
  particleize 场景.json --stroke 笔画名 [--points 256]  只读取笔迹数据，另存可播放的空间粒子配方
  preview [场景.json] [--sources]            离线放映室、粒子编辑和手绘板；--sources 打开参考库
  still [场景.json] [--frame 0]             可编辑 SVG 和无损 PNG
  board [场景.json]                        九格分镜预览
  frames [场景.json] [--from 0 --count 12]  连号 PNG
  movie [场景.json] [--from N --count N] [--mute | --audio 文件.wav --credit 许可说明]
  encode 帧目录 --fps 24 [--audio 文件.wav --credit 许可说明]
  probe 文件.mp4 [--against 场景.json --from N --mute]  核对实际声轨；剪辑另查画面交接
  sheet 文件.mp4                            从成片解码九宫格
源包复用：python3 -B tools/bundle.py，仅打包技能、通用示例、源码、依赖锁与放映室。\n所有作品输出到本库 outputs/ 独立子目录；只对可信的本地脚本执行渲染。`;
async function main(){
  if(['help','--help','-h'].includes(op))return usage;
  if(op==='notes')return (await import('./lib/notes.mjs')).notesCLI(argv);
  if(op==='caption')return (await import('./lib/caption-cli.mjs')).captionCLI(argv);
  if(op==='aspect')return (await import('./lib/aspect-cli.mjs')).aspectCLI(argv);
  if(op==='takes')return (await import('./lib/take-cli.mjs')).takeCLI(argv);
  if(op==='rounds')return (await import('./lib/round-cli.mjs')).roundCLI(argv);
  if(op==='deliver'||op==='verify')return (await import('./lib/delivery.mjs')).deliveryCLI(op,argv);
  if(op==='screen'||op==='verify-set')return (await import('./lib/suite.mjs')).screenCLI(op,argv);
  if(op==='diff'||op==='blink')return (await import('./lib/review.mjs')).review(op,argv);
  if(op==='sources')return (await import('./lib/sources.mjs')).querySources(argv);
  if(op==='route'){
    const {cli}=await import('./skills/melo-director/scripts/plan.mjs');
    return cli(argv.length===1 && argv[0]==='check'?['check',root]:argv);
  }
  const flags={cut:['frame','pack','mix'],sound:['from','count','preset'],preview:['sources'],deploy:['update','dry-run','verify'],new:['template'],anchors:['stroke','points'],field:['frame','scan'],lens:['frame','scan'],cloud:['stroke','points','frame'],particleize:['stroke','points'],morph:['frame','join'],outline:['layer','join'],trace:['frame'],timeline:['frame'],movie:['from','count','audio','mute','credit'],frames:['from','count'],probe:['against','from','mute'],encode:['fps','audio','credit'],still:['frame']}[op]??[];
  const {positionals:pos,values:v}=parseArgs({args:argv,allowPositionals:true,options:Object.fromEntries(flags.map(k=>[k,{type:['update','dry-run','verify','sources','scan','join','mute','pack','mix'].includes(k)?'boolean':'string'}]))});
  if(pos.length>1||(['check','deploy','list'].includes(op)&&pos.length))throw Error('多余位置参数，见 help');
  for(const k of ['fps','from','count','frame','points']) if(v[k]!==undefined){if(!/^\d+$/.test(v[k])||!Number.isSafeInteger(Number(v[k])))throw Error(`无效选项 ${k}`);v[k]=Number(v[k]);}
  const [arg]=pos;
  if(['new','encode','probe','sheet','skill'].includes(op)&&!arg)throw Error('缺少名称或路径');
  if(op==='check'){
    const rows=(await import('./lib/sources.mjs')).sourceIndex();
    return {...check(),sources:rows.length,pinned:rows.filter(x=>x.commit).length};
  }
  if(op==='deploy'){
    if(v.verify&&(v.update||v['dry-run']))throw Error('--verify 请单独执行，不与更新或预检混用');
    return deploy(v);
  }
  if(op==='list')return catalog.skills;
  if(op==='skill'){const item=descriptions().find(x=>x.id===arg);if(!item)throw Error('技能不在目录中');return item.text;}
  if(op==='sheet'||op==='probe'){
    if((v.from!==undefined||v.mute)&&!v.against)throw Error('--from 或 --mute 需搭配 --against');
    const meta=(await import('./lib/media.mjs'))[op](arg);
    if(v.against!==undefined){
      const {plan,load}=await import('./lib/scene.mjs'),{compareAudio}=await import('./lib/audio-check.mjs');
      const s=plan(v.against),from=v.from??0;
      if(s._edit){
        const {checkCuts}=await import('./lib/cut-check.mjs');
        meta.joins=checkCuts(arg,meta,await load(v.against),from);
        if(!meta.joins.match)process.exitCode=2;
      }
      if(v.mute||s._edit&&!s._edit.timeline.voiced){
        if(meta.fps!==s.fps||from+meta.frames>s.frames)throw Error('静音版本帧率或区间不符');
        meta.sync={match:meta.audio.length===0,expected:'no-audio'};
      }else meta.sync=compareAudio(arg,meta,s,from);
      if(!meta.sync.match)process.exitCode=2;
    }
    return meta;
  }
  if(op==='encode'){
    const {sequence,encode}=await import('./lib/media.mjs');const rows=sequence(arg);
    return encode({count:rows.length,fps:v.fps,audio:v.audio,credit:v.credit,source:(function*(){for(const item of rows)yield readFileSync(item.file);})()});
  }
  const {load,plan,trace,scaffold,picture,raster,frameRange,writeFrame,board}=await import('./lib/scene.mjs');
  if(op==='new')return scaffold(arg,v.template);
  const src=arg?resolve(arg):examples[2];
  if(op==='cut'){
    if(!arg)throw Error('需要剪辑配方');
    const {openReel}=await import('./lib/reel.mjs'),{cut}=await import('./lib/cut.mjs');
    const {doc,bank,timeline}=openReel(src);
    const result={title:doc.title,...timeline};
    if(v.frame!==undefined)result.position=cut.at(timeline,v.frame);
    if(v.pack||v.mix){
      const out=resultDir('cut');
      if(v.pack){result.file=join(out,'reel.json');writeFileSync(result.file,JSON.stringify(doc,null,2)+'\n',{flag:'wx'});}
      if(v.mix){
        const {sound}=await import('./lib/sound.mjs'),{pcm,report}=cut.mix(timeline,bank);
        result.audio=join(out,'mix.wav');result.analysis=join(out,'mix.json');
        writeFileSync(result.audio,sound.wav(pcm),{flag:'wx'});writeFileSync(result.analysis,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
      }
    }
    return result;
  }
  if(op==='plan'){
    const s=plan(src);return s._edit?{title:s.title,art:s.art,...s._edit.timeline}:s;
  }
  if(op==='sound'){
    if(!arg)throw Error('需要场景路径');
    const {sound}=await import('./lib/sound.mjs');
    const s=plan(src);
    if(s._edit&&v.preset!==undefined)throw Error('请在剪辑镜头中选择各自的声音预设');
    if(v.preset!==undefined)s.sound=sound.preset(s,v.preset);
    const {pcm,report}=s._edit?(await import('./lib/cut.mjs')).cut.mix(s._edit.timeline,s._edit.bank,v.from,v.count):sound.render(s,v.from,v.count);
    const out=resultDir('sound'),file=join(out,'mix.wav'),analysis=join(out,'mix.json');
    writeFileSync(file,sound.wav(pcm),{flag:'wx'});writeFileSync(analysis,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
    const {bins,cues,...meta}=report;
    if(s._edit){
      const scene=join(out,'reel.json');writeFileSync(scene,JSON.stringify(s._edit.doc,null,2)+'\n',{flag:'wx'});
      return {file,analysis,scene,...meta,cues:cues.length};
    }
    const score=join(out,'sound.json');writeFileSync(score,JSON.stringify(s.sound,null,2)+'\n',{flag:'wx'});
    let scene;
    if(s.art.startsWith('@')){
      const {seconds,...data}=s;scene=join(out,'scene.json');writeFileSync(scene,JSON.stringify(data,null,2)+'\n',{flag:'wx'});
    }
    return {file,analysis,score,scene,...meta,cues:cues.length};
  }
  if(op==='field'){
    if(!arg)throw Error('需要场景路径');
    if(v.scan&&v.frame!==undefined)throw Error('请选择 --frame 或 --scan 中的一个');
    const {probeField}=await import('./lib/field.mjs');
    return probeField(plan(src),v.frame??0,v.scan);
  }
  if(op==='lens'){
    if(!arg)throw Error('需要含镜头的场景路径');
    const s=plan(src),frame=v.frame??s.poster??0;frameRange(s,frame,1);
    if(!s._rig)throw Error('此母版尚未配置镜头');
    if(v.scan&&v.frame!==undefined)throw Error('请选择 --frame 或 --scan 中的一个');
    const {framing,scanLens}=await import('./lib/lens.mjs');
    const {sampleCloud}=await import('./lib/particles.mjs');
    if(v.scan)return scanLens(s,sampleCloud);
    return framing(s,frame,sampleCloud(s._cloud,s.particles,frame,s.frames).coords);
  }
  if(op==='timeline'){
    const {types}=await import('./lib/timeline.mjs');
    const s=plan(arg?src:examples.at(-1));
    const frame=v.frame??s.poster??0;
    frameRange(s,frame,1);types.validate(s);
    return {title:s.title,frame,fps:s.fps,layers:s.layers.map(l=>({...types.sample(s,l,frame,false).view,keys:l.keys}))};
  }
  if(op==='trace')return trace(arg?src:examples[1],v.frame);
  if(op==='morph'||op==='outline'){
    if(!arg)throw Error('需要场景路径');
    const s=plan(src);let data,frame;
    if(op==='morph'){
      const {bake}=await import('./lib/morph.mjs');
      frame=v.frame??s.morph?.end??0;frameRange(s,frame,1);data=bake(s,frame);
    }else{
      const {types}=await import('./lib/timeline.mjs');
      const {default:svgpath}=await import('svgpath');
      const layer=s.layers?.find(q=>q.id===v.layer);if(!layer)throw Error('需要有效的 --layer 文字层名');
      const {letters,cx,cy,scale,left,right,top,bottom}=types.layout(s,layer);
      const {width,height,frames,seed,fps,palette,shots}=s;
      const strokes=letters.map((g,i)=>({id:'glyph-'+(i+1),width:2,color:layer.color,start:layer.keys[0],end:layer.keys[1],tip:false,
        d:svgpath(g.d).scale(scale).translate(cx+(g.x-(right+left)/2)*scale,cy-(top+bottom)*scale/2).round(4).toString()}));
      data={title:s.title+' · '+layer.id,art:'@ink',width,height,frames,seed,fps,palette,shots,loop:false,strokes};
    }
    if(v.join){
      const parts=data.strokes,d=parts.map(b=>b.d).join(' ');
      if(d.length>32000)throw Error('合并轮廓过长，请去掉 --join 或缩短文字');
      data.strokes=[{id:'subject',d,width:2,color:parts[0].color,tip:false,
        start:Math.min(...parts.map(b=>b.start)),end:Math.max(...parts.map(b=>b.end))}];
    }
    const {compileInk}=await import('./lib/ink.mjs');const geometry=compileInk(data);
    const file=join(resultDir(op),'scene.json');writeFileSync(file,JSON.stringify(data,null,2)+'\n',{flag:'wx'});
    return {file,frame,strokes:data.strokes.map((q,i)=>({id:q.id,parts:geometry[i].parts.length}))};
  }
  if(op==='cloud'||op==='particleize'){
    if(!arg)throw Error('需要场景路径');
    const s=plan(src),frame=v.frame??0;frameRange(s,frame,1);
    const {compileCloud,sampleCloud,defaults}=await import('./lib/particles.mjs');
    const stroke=v.stroke??s.particles?.stroke;
    if(!stroke)throw Error('需要 --stroke 笔画名');
    const config=s.particles?{...s.particles,stroke,count:v.points??s.particles.count}:defaults(stroke,v.points??256,s.frames);
    const cloud=s._cloud&&v.points===undefined&&stroke===s.particles.stroke?s._cloud:compileCloud(s,config);
    if(op==='particleize'){
      const [a,b,c]=config.keys;
      const {width,height,fps,frames,seed}=s;
      const {id,d,points,reverse,width:lineWidth}=s.strokes.find(x=>x.id===stroke);
      const data={title:s.title+' · '+stroke,art:'@particles',width,height,fps,frames,seed,loop:true,poster:Math.floor((b+c)/2),palette:plan(nova).palette,
        particles:config,strokes:[{id,d,points,reverse,width:lineWidth,color:3,start:a,end:b}],
        shots:[{from:0,to:b,label:'聚拢'},{from:b,to:c+1,label:'定格'},{from:c+1,to:frames,label:'散开'}]};
      const file=join(resultDir('particleize'),'scene.json');writeFileSync(file,JSON.stringify(data,null,2)+'\n',{flag:'wx'});
      return {file,points:config.count,parts:cloud.subpaths.length,poster:data.poster};
    }
    const {coords:positions,mix}=sampleCloud(cloud,config,frame,s.frames);
    const data={format:'melo-cloud/1',space:'centered; +Y up; +Z toward viewer; shorter side = 1',canvas:[s.width,s.height],seed:s.seed,fps:s.fps,frames:s.frames,config,frame,mix,positions,subpaths:cloud.subpaths,edges:cloud.edges};
    const file=join(resultDir('cloud'),'cloud.json');writeFileSync(file,JSON.stringify(data)+'\n',{flag:'wx'});
    return {file,frame,mix,points:positions.length,parts:data.subpaths.length,edges:data.edges.length};
  }
  if(op==='anchors'){
    if(!arg||!v.stroke)throw Error('需要配方路径和 --stroke 笔画名');
    const {anchors}=await import('./lib/ink.mjs');
    const data=anchors(plan(src),v.stroke,v.points);
    const file=join(resultDir('anchors'),data.stroke+'.json');
    writeFileSync(file,JSON.stringify(data,null,2)+'\n',{flag:'wx'});
    return {file,points:data.positions.length,parts:data.subpaths.length,space:data.space};
  }
  if(op==='preview')return (await import('./lib/preview.mjs')).preview(await Promise.all((arg?[src]:[voyage,chimes,flight,fjord,halo,nova,examples.at(-1),...examples.slice(0,-1)]).map(load)),v.sources);
  if(!['still','board','frames','movie'].includes(op))throw Error(usage);
  const job=await load(src),{s,draw,sourceHash}=job;
  if(op==='board')return board(job,resultDir('board'));
  const ids=op==='still'?frameRange(s,v.frame??0,1):frameRange(s,v.from,v.count);
  if(op==='movie'){
    const {encode}=await import('./lib/media.mjs');
    if(v.mute&&v.audio!==undefined)throw Error('--mute 和 --audio 不能同时选择');
    let mix;
    if(!v.mute&&v.audio===undefined){
      if(s._edit?.timeline.voiced)mix=(await import('./lib/cut.mjs')).cut.mix(s._edit.timeline,s._edit.bank,ids[0],ids.length);
      else if(s.sound)mix=(await import('./lib/sound.mjs')).sound.render(s,ids[0],ids.length);
    }
    return encode({count:ids.length,fps:s.fps,audio:v.audio,credit:v.credit,mix,details:{title:s.title,sourceHash,from:ids[0]},source:(function*(){for(const i of ids)yield raster(picture(s,draw,i));})()});
  }
  const out=resultDir(op),frames=ids.map(i=>writeFrame(job,i,out,op==='still'));
  writeFileSync(join(out,'frames.json'),JSON.stringify({title:s.title,sourceHash,fps:s.fps,frames},null,2)+'\n',{flag:'wx'});
  return {out,count:ids.length,first:ids[0],last:ids.at(-1)};
}
try{const info=await main();console.log(typeof info==='string'?info:JSON.stringify(info,null,2));}
catch(e){console.error(e.message??String(e));process.exitCode=1;}
