// Deterministic display and sidecars share a single, half-open cue timeline.
// Metrics are measured in 1000-unit outline coordinates, not CSS pixels.
export function createCaptions(glyph){
  const themes={night:['#102632','#FFF8E9','#FFC171'],paper:['#FFF3D9','#183B3C','#AC351D'],jade:['#0C1C29','#FEF9EA','#70EAD2']};
  const formats=['wide','square','tall'];
  const ok=(v,msg)=>{if(!v)throw Error(msg);};
  const shape=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
  const integer=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
  const round=x=>+x.toFixed(3),chars=s=>Array.from(s);
  const full=c=>c.beats.map(b=>b[1]).join('');
  const open='（〔［【《〈「『“‘([{',close='、，。！？：；）》〉】〕］」』”’!?,.:;%％)]}';
  const alpha=x=>/[a-zA-Z0-9_]/.test(x);
  function allowed(t,i){
    const a=t[i-1],b=t[i];
    if(!a||!b||open.includes(a)||close.includes(b)||b===' '||alpha(a)&&alpha(b))return false;
    if(a===b&&'…—'.includes(a))return false;
    const pair=(a,b,c)=>/\d/.test(a??'')&&'.,:/'.includes(b)&&/\d/.test(c??'');
    return !pair(t[i-2],a,b)&&!pair(a,b,t[i+1])&&!open.includes(t.slice(0,i).join('').trimEnd().slice(-1));
  }
  function checkCues(cues,frames,resolved=false){
    ok(Array.isArray(cues)&&cues.length>0&&cues.length<=240,'需要 1–240 条字幕');
    const seen=new Set();let end=0,total=0;
    for(const c of cues){
      const keys=['id','from','to','mode','beats'];if(resolved)keys.push('lines','size','x','y');
      ok(shape(c,keys)&&typeof c.id==='string'&&/^[a-z][a-z0-9-]{0,31}$/.test(c.id)&&!seen.has(c.id),'字幕结构或编号重复、无效');seen.add(c.id);
      ok(integer(c.from,end,frames-1)&&integer(c.to,c.from+1,frames),c.id+'：与上一句重叠、倒序或超出剪辑');end=c.to;
      ok(['line','word','glyph'].includes(c.mode)&&Array.isArray(c.beats)&&integer(c.beats.length,1,64),c.id+'：请选择句、词或字模式');
      let last=c.from-1;
      for(const b of c.beats){
        ok(Array.isArray(b)&&b.length===2&&integer(b[0],last+1,c.to-1)&&typeof b[1]==='string'&&b[1].trim()&&b[1].length<=128&&!/[\u0000-\u001f\u007f<>\u2028\u2029]/u.test(b[1]),c.id+'：词文字、帧段或顺序不符');
        if(c.mode==='glyph')ok(chars(b[1]).length===1,c.id+'：逐字模式需要每字独立起帧');last=b[0];
      }
      const text=full(c);total+=chars(text).length;
      ok(c.beats[0][0]===c.from&&text.trim()===text&&chars(text).length<=64&&total<=4800,c.id+'：首词须与句首同帧，首尾不能空白，每句最多 64 字，共 4800 字');
    }
  }
  function validate(track,timeline,clock){
    ok(shape(track,['format','fps','frames','clock','style','maxCps','minSeconds','views','cues'])&&track.format==='melo-captions/1','字幕轨格式无效');
    ok(track.fps===timeline.fps&&track.frames===timeline.frames&&(track.clock===null||track.clock===clock),'字幕轨与镜头时钟不符，先复核帧率、剪辑和时长');
    ok(typeof track.style==='string'&&Object.hasOwn(themes,track.style)&&integer(track.maxCps,1,30)&&Number.isFinite(track.minSeconds)&&track.minSeconds>=.2&&track.minSeconds<=5,'字幕样式或阅读预算无效');
    ok(shape(track.views,formats),'缺少画幅设置');
    for(const v of Object.values(track.views))ok(shape(v,['size','columns','dock'])&&integer(v.size,22,72)&&integer(v.columns,4,32)&&['auto','top','bottom'].includes(v.dock),'字幕字号、列数或停靠位置无效');
    checkCues(track.cues,timeline.frames);return track;
  }
  function inspect(c,size){
    const units=[];let start=0;
    c.beats.forEach(([at,text],beat)=>{
      for(const char of chars(text)){
        const g=char===' '?{d:'',w:350,box:{x1:0,y1:0,x2:0,y2:0}}:glyph(char);
        const {x1,x2,y1,y2}=g.box;
        units.push({char,beat,at,d:g.d,x1,x2,y1,y2,advance:g.w});start++;
      }
    });
    const scale=size/1000;
    function line(i,j){
      const raw=units.slice(i,j);while(raw.length&&raw.at(-1).char===' ')raw.pop();
      const ink=[];let x=0,l=0,r=0,t=Infinity,b=-Infinity;
      for(const g of raw){
        if(g.d){ink.push({...g,x});l=Math.min(l,x+g.x1);r=Math.max(r,x+g.x2);t=Math.min(t,g.y1);b=Math.max(b,g.y2);}
        x+=g.advance+22;
      }
      ok(ink.length,c.id+'：没有可见字形');
      return {ink,width:(r-l)*scale,height:(b-t)*scale,l,t,n:raw.length,text:units.slice(i,j).map(g=>g.char).join('')};
    }
    return {line,units,length:start,scale};
  }
  function block(lines,size){
    const px=size*.48,py=size*.29,gap=size*.27;
    return {w:Math.ceil(Math.max(...lines.map(l=>l.width))+px*2),h:Math.ceil(lines.reduce((sum,l)=>sum+Math.max(size*.88,l.height),0)+py*2+gap*(lines.length-1)),gap,py};
  }
  function wrap(c,size,columns,width){
    const {line,units,length:n}=inspect(c,size),t=units.map(g=>g.char);
    const fits=l=>l.n<=columns&&block([l],size).w<=width;
    const whole=line(0,n);if(fits(whole))return [whole];
    const choices=[];
    for(let i=1;i<n;i++){
      if(!allowed(t,i))continue;
      const a=line(0,i),b=line(i,n);if(!fits(a)||!fits(b))continue;
      const cutWord=c.mode==='word'&&units[i-1].beat===units[i].beat;
      const score=Math.abs(a.width-b.width)/size+(a.width>b.width?.5:0)+(cutWord?5:0)+(Math.min(a.n,b.n)<2?9:0)-('，。；、！？ '.includes(t[i-1])?2.5:0);
      choices.push({score,rows:[a,b]});
    }
    return choices.sort((a,b)=>a.score-b.score)[0]?.rows??null;
  }
  function prepare(track,t){
    ok(shape(track,['format','style','cues'])&&track.format==='melo-overlay/1'&&typeof track.style==='string'&&Object.hasOwn(themes,track.style),'无效字幕合成记录');
    checkCues(track.cues,t.frames,true);
    const pages=track.cues.map(c=>{
      const {size,x,y}=c;ok(integer(size,5,216)&&Number.isFinite(x)&&Number.isFinite(y)&&x>=0&&y>=0,'字幕尺寸或位置无效');
      ok(Array.isArray(c.lines)&&integer(c.lines.length,1,2)&&c.lines.every(q=>typeof q==='string'&&q.trim())&&c.lines.join('')===full(c),'换行与字幕原文不一致');
      const info=inspect(c,size);let offset=0;
      const rows=c.lines.map(str=>{const i=offset;offset+=chars(str).length;return info.line(i,offset);});
      const {w,h,py,gap}=block(rows,size);ok(x+w<=t.width&&y+h<=t.height,c.id+'：字幕超出画布');
      let top=y+py;const glyphs=[];
      for(const row of rows){
        const height=Math.max(size*.88,row.height),base=top+(height-row.height)/2-row.t*info.scale;
        for(const g of row.ink)glyphs.push({beat:g.beat,d:g.d,x:round(x+(w-row.width)/2+(g.x-row.l)*info.scale),y:round(base)});
        top+=height+gap;
      }
      return {from:c.from,to:c.to,starts:c.beats.map(b=>b[0]),mode:c.mode,size,box:[x,y,w,h],glyphs};
    });return {pages,colors:themes[track.style]};
  }
  function position(c,rows,size,zone,obstacles,dock,previous){
    const [l,t,r,b]=zone,{w,h}=block(rows,size),x=round((l+r-w)/2),gap=Math.ceil(size*.16);
    if(h>b-t||w>r-l)return null;
    const ys=[b-h,t];
    if(dock==='auto'){
      const bands=new Map();
      for(let f=c.from;f<c.to;f++)for(const [id,[a,p,z,q]] of Object.entries(obstacles[f]??{})){
        if(z<=x-gap||a>=x+w+gap)continue;
        const span=bands.get(id)??[Infinity,-Infinity];
        span[0]=Math.min(span[0],p);span[1]=Math.max(span[1],q);bands.set(id,span);
      }
      for(const [lo,hi] of bands.values())for(const y of [lo-h-2*gap,hi+2*gap,lo-h-gap-1,hi+gap+1])if(y>=t&&y+h<=b)ys.push(y);
      for(let n=1;n<=8;n++)ys.push(b-h-(b-t-h)*n/9);
    }
    const candidates=(dock==='auto'?ys:[ys[dock==='top'?1:0]]).map((v,i)=>{
      const y=round(v),hits=[];let volume=0;
      for(let f=c.from;f<c.to;f++){
        for(const [layer,[a,p,z,q]] of Object.entries(obstacles[f]??{})){
          const dx=Math.min(x+w+gap,z)-Math.max(x-gap,a),dy=Math.min(y+h+gap,q)-Math.max(y-gap,p);
          if(dx>0&&dy>0){volume+=dx*dy;hits.push({frame:f,layer});}
        }
      }
      const penalty=previous&&c.from-previous.to<12?Math.abs(y+h/2-previous.center)/(b-t):0;
      return {x,y,w,h,hits,volume,rank:(i===0?0:i===1?.45:.5+(b-h-y)/(b-t)+i*.001)+penalty};
    });
    return candidates.sort((a,b)=>a.volume-b.volume||a.rank-b.rank)[0];
  }
  function layout(track,k,timeline,clock,zone,obstacles){
    validate(track,timeline,clock);const v=track.views[k],u=Math.min(timeline.width,timeline.height);
    const size=Math.max(5,Math.round(v.size*u/720)),report=[],cues=[];let previous=null;
    for(const c of track.cues){
      const text=full(c),n=chars(text.replace(/\s/gu,'')).length,seconds=(c.to-c.from)/timeline.fps,cps=n/seconds,issues=[];
      if(seconds<track.minSeconds)issues.push('short');if(cps>track.maxCps)issues.push('speed');
      const rows=wrap(c,size,v.columns,zone[2]-zone[0]);
      const box=rows&&position(c,rows,size,zone,obstacles,v.dock,previous);
      const lines=rows?.map(l=>l.text)??[];
      if(!box)issues.push('overflow');
      else{
        if(box.hits.length)issues.push('collision');
        cues.push({...c,lines,size,x:box.x,y:box.y});previous={to:c.to,center:box.y+box.h/2};
      }
      report.push({id:c.id,from:c.from,to:c.to,text,lines,characters:n,seconds:round(seconds),cps:round(cps),size,box:box?[box.x,box.y,box.w,box.h]:null,issues,hits:box?.hits??[]});
    }
    return {key:k,clear:report.every(r=>!r.issues.length),report,overlay:cues.length===track.cues.length?{format:'melo-overlay/1',style:track.style,cues}:null};
  }
  function sidecar(cues,fps,format){
    ok(['srt','vtt'].includes(format),'仅输出 srt 或 vtt');
    const vtt=format==='vtt';
    const stamp=f=>{const n=Math.round(f*1000/fps),pad=x=>String(Math.floor(x)).padStart(2,'0');return pad(n/3600000)+':'+pad(n/60000%60)+':'+pad(n/1000%60)+(vtt?'.':',')+String(n%1000).padStart(3,'0');};
    return (vtt?'WEBVTT\n\n':'')+cues.map((c,i)=>{
      const text=c.lines.map(s=>s.trimEnd()).join('\n');
      return (vtt?c.id:i+1)+'\n'+stamp(c.from)+' --> '+stamp(c.to)+'\n'+(vtt?text.replaceAll('&','&amp;'):text)+'\n\n';
    }).join('');
  }
  return {validate,prepare,layout,wrap,allowed,sidecar,themes};
}
