// Original glass-bell triptych. Hits and sound share event frames; all ambient
// motion uses integer harmonics of one turn, including the hanging paper strips.
export function chimeScene({width,height,seed,palette,progress,frame,frames,loop,sound,arrange,_watch}){
  const [night,deep,teal,ice,gold,cream,red,iris]=palette;
  const tau=Math.PI*2,t=tau*progress,n=v=>+v.toFixed(2),pt=(x,y)=>`${n(x)} ${n(y)}`;
  const rand=(i,s)=>{const a=Math.sin((i+17)*42.37+s*71.1+seed%8192)*6543.2;return Math.round((a-Math.floor(a))*1e8)/1e8;};
  const line=(d,c,w=1,o=1)=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${n(w)}" stroke-linejoin="round" stroke-linecap="round" opacity="${n(o)}"/>`;
  const path=(d,c,o=1)=>`<path d="${d}" fill="${c}" opacity="${n(o)}"/>`;
  const dot=(x,y,r,c,o=1)=>`<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${c}" opacity="${n(o)}"/>`;
  const oval=(x,y,rx,ry,c,o=1)=>`<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="${c}" opacity="${n(o)}"/>`;
  const star=(x,y,r,c)=>path(`M${pt(x,y-r*1.6)}q0 ${n(r*1.6)} ${n(r)} ${n(r*1.6)}q${n(-r)} 0 ${n(-r)} ${n(1.6*r)}q0 ${n(-1.6*r)} ${n(-r)} ${n(-1.6*r)}q${n(r)} 0 ${n(r)} ${n(-1.6*r)}Z`,c);
  const stops=xs=>xs.map(([p,c,a])=>`<stop offset="${p}" stop-color="${c}" stop-opacity="${a}"/>`).join('');
  const glow=(id,c)=>`<radialGradient id="${id}">${stops([[0,c,.92],[.39,c,.34],[1,c,0]])}</radialGradient>`;
  const gradient=(id,colors)=>`<linearGradient x1="0" x2="0" y1="0" y2="1" id="${id}">${stops(colors)}</linearGradient>`;
  const bells=[ice,gold,iris],hits=[[],[],[]];
  for(const tr of sound?.tracks??[])for(const e of tr.events){
    if(e.kind!=='bell')continue;
    const age=loop?(frame-e.at+frames)%frames:frame-e.at;
    if(age>=0&&age<Math.min(30,frames))hits[e.pan<-.25?0:e.pan>.25?2:1].push(age);
  }
  const z=Math.min(width/1280,height/720),H=arrange?height/z:720,high=H>721;
  const X=high?788:996,Y=high?H*.185:179,ratio=H/720;
  let svg=`<rect width="${width}" height="${height}" fill="${night}"/><g transform="translate(${pt((width-1280*z)/2,(height-H*z)/2)}) scale(${z})"><defs>`;
  svg+=gradient('midnight',[[0,night,1],[.56,deep,1],[.77,teal,1],[1,night,1]])+gradient('waterline',[[0,teal,.8],[1,night,1]])+glow('moonlight',cream);
  for(const [i,c] of bells.entries())svg+=glow('pulse'+i,c)+gradient('glass'+i,[[0,cream,.68],[.24,c,.29],[.61,deep,.6],[.91,c,.35],[1,cream,.7]]);
  svg+=`</defs><rect width="1280" height="${H}" fill="url(#midnight)"/>`;
  svg+=dot(X,Y,204,'url(#moonlight)',.43)+dot(X,Y,63,cream,.94);
  svg+=line(`M${X-87} ${Y}a87 87 0 1 0 174 0a87 87 0 1 0 -174 0`,gold,.9,.52);
  for(let i=0;i<143;i++){
    const x=rand(i,0)*1280,y=rand(i,1)*458*ratio+6*Math.sin(t+rand(i,2)*tau),r=.45+rand(i,3)*1.35;
    if(Math.hypot(x-X,y-Y)<68)continue;
    svg+=i%16===0?star(x,y,r*(3+.9*Math.sin(t+i)),cream):dot(x,y,r,cream,.56+.24*Math.sin(t+i));
  }
  if(high)svg+=`<g transform="translate(0 ${523*(ratio-1)})">`;
  for(let j=0;j<4;j++){
    let d='M-10 539';for(let i=-1;i<44;i++)d+=`L${pt(i*31,461+j*18-46*rand(i,j+8)-37*Math.cos(i*.32+j))}`;
    svg+=path(d+'V560H-40Z',[ice,teal,deep,night][j],.21+.20*j);
  }
  if(high)svg+=`</g><g transform="scale(1 ${ratio})">`;
  svg+='<rect y="523" width="1280" height="197" fill="url(#waterline)"/>';
  for(let i=0;i<167;i++){
    const v=rand(i,15),y=524+v*196,shine=i%4===0,x=(shine?X+(rand(i,16)-.5)*(60+245*v):rand(i,16)*1280)+9*Math.sin(t*2+i*3.9);
    svg+=line(`M${pt(x,y)}h${n(5+rand(i,17)*(shine?35:61))}`,shine?cream:ice,.6+v*1.1,(shine?.56:.28)*(.78+.21*Math.sin(t+i)));
  }
  if(high)svg+='</g>';
  // Silk borders and layered pine boughs anchor the foreground.
  for(const side of [0,1]){
    svg+=`<g transform="translate(${side?1280:0} ${side?73:0}) scale(${side?-1:1} 1)">`;
    svg+=path('M0 321Q48 179 116 137Q221 71 291 58Q169 70 119 114Q95 77 74 46Q87 89 97 128Q39 162 0 228Z',night);
    for(let i=0;i<24;i++){
      const x=i*10,y=208-166*Math.sin(i*.056)+14*rand(i,27);
      svg+=line(`M${pt(x,y+18)}q5 -25 34 -40`,night,3);
      for(let j=0;j<7;j++){
        const a=(j-3)*.32,len=25+rand(i,j+30)*27;
        svg+=line(`M${pt(x+20,y-10)}l${pt(len*Math.sin(a),-len*Math.cos(a))}`,i%3?night:deep,1.6,.91);
      }
    }
    svg+='</g>';
  }
  svg+=line('M0 17Q623 57 1280 18',gold,1.6,.83);
  for(const [i,c] of bells.entries()){
    const x=(high?[298,620,933]:[336,633,907])[i]+1280*(arrange?.x??0);
    const y=[210,286,252][i],scale=[.79,1.05,.72][i]*(arrange?.zoom??1)*(high?1.28:1);
    const lift=(high?H*[.34,.505,.395][i]-y-32:0)+H*(arrange?.y??0);
    const recent=hits[i],age=recent.length?Math.min(...recent):30;
    // A small on-beat spark leads the glass and paper by two frames. In
    // particular the bell at frame zero must not move its tag discontinuously.
    const rise=dt=>.18+.82*Math.min(1,dt/2);
    const accent=rise(age)*Math.max(0,1-age/30)**2;
    const turn=3.8*Math.sin(t*2+1.4*i)+2.5*Math.cos(t+i)+accent*6*Math.sin(age*.61);
    if(lift)svg+=line(`M${x} 31v${lift+2}`,gold,1.6);
    svg+=`<g id="chime-${i}" transform="translate(${x} ${32+lift}) rotate(${n(turn)})">`;
    if(_watch){
      const a=n(turn)*Math.PI/180,b=n(9*Math.sin(2*t+i)+accent*16*Math.sin(age*.59+.7))*Math.PI/180;
      const sample=(dx,dy)=>_watch('bell-'+i,z*(x+dx*Math.cos(a)-dy*Math.sin(a)),z*(32+lift+dx*Math.sin(a)+dy*Math.cos(a)),2*z);
      for(const dx of [-87,87])for(const dy of [-90,67])sample(dx*scale,y+dy*scale);
      for(const dx of [-28,28])for(const dy of [106,234])sample((dx*Math.cos(b)-dy*Math.sin(b))*scale,y+(34+dx*Math.sin(b)+dy*Math.cos(b))*scale);
    }
    svg+=line(`M0 0V${y-68}`,gold,1.6)+dot(0,1,4,gold)+dot(0,y-108,5,c)+dot(0,y-92,2.6,cream);
    svg+=`<g transform="translate(0 ${y}) scale(${scale})">`;
    svg+=line('M0 -134V-84',gold,2)+dot(0,-83,12,gold)+dot(0,-83,7,night)+dot(0,-83,3,cream);
    svg+=dot(0,13,174,'url(#pulse'+i+')',.16+.68*accent);
    for(const dt of recent){const r=92+dt*3.5;svg+=`<circle cx="0" cy="5" r="${n(r)}" stroke="${c}" fill="none" stroke-width="1.4" opacity="${n(.9*rise(dt)*(1-dt/30)**2)}"/>`;}
    const dome='M-85 50C-86 15 -79 -57 -25 -73Q0 -80 25 -73C79 -57 86 15 85 50Q0 74 -85 50Z';
    svg+=oval(0,50,85,15,night,.8)+path(dome,`url(#glass${i})`)+line(dome,c,2,.9);
    svg+=line('M-68 11Q-62 -39 -27 -56M-68 21L-67 27',cream,5,.75)+line('M52 -35Q75 -9 76 33',cream,1.9,.67);
    svg+=line('M-84 40Q-50 50 -15 40T53 39T84 40 M-84 52Q0 76 84 52',gold,2,.95);
    for(let k=-2;k<=2;k++){
      const x=k*25;svg+=star(x,7+9*Math.cos(k*2),k?4:10,cream)+dot(x,30,1.8,gold);
    }
    svg+=`<g transform="rotate(${n(9*Math.sin(2*t+i)+accent*16*Math.sin(age*.59+.7))} 0 34)">`;
    svg+=line('M0 33V139',gold,1.8)+dot(0,83,11,red)+dot(-3,80,3,cream)+dot(0,122,5,cream);
    const flutter=10*Math.sin(3*t+i*.4),tag=`M-18 140H18L${pt(18+flutter,268)}L${pt(flutter,258)}L${pt(-18+flutter,268)}Z`;
    svg+=path(tag,i===1?red:c,.92)+line(tag,cream,1,.65);
    svg+=`<g transform="translate(${n(flutter*.46)} 193)">`+star(0,0,10,i===1?cream:deep)+line('M0 -37V-22M0 22V45',night,1.2,.7)+'</g></g></g></g>';
  }
  for(let i=0;i<46;i++){
    const x=rand(i,45)*1280+12*Math.cos(t+3*i),y=(286+rand(i,46)*401)*ratio+11*Math.sin(t*2+i);
    svg+=dot(x,y,rand(i,47)*1.65+.7,gold,.6+.35*Math.sin(t*2+i));
  }
  if(high)svg+=`<g transform="translate(0 ${H-720})">`;
  svg+=path('M0 614 Q109 628 221 673 T530 720 H0Z M1280 567 Q1130 677 843 720 H1280Z',night,.95);
  svg+=line('M33 648V683H164 M1116 683H1247V648',gold,1,.78)+star(187,683,4,gold)+star(1093,683,4,gold);
  return svg+(high?'</g></g>':'</g>');
}
