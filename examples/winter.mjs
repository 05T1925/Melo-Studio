// A self-contained illustration. Everything, including the snow, is a function of cycle phase.
export function draw({width,height,progress,seed,palette}) {
  const [night,sky,ice,snow,honey,ink]=palette;
  const pi=Math.PI, tau=2*pi, t=tau*progress, sin=Math.sin, cos=Math.cos;
  const r=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const n=x=>+x.toFixed(2);
  const many=(size,fn)=>Array.from({length:size},(_,i)=>fn(i)).join('');
  const star=(x,y,a,c,o=1)=>`<path transform="translate(${n(x)} ${n(y)}) scale(${n(a)})" fill="${c}" opacity="${n(o)}" d="M0 -1 Q.045 -.1 .68 0 Q.045 .1 0 1 Q-.045 .1 -.68 0 Q-.045 -.1 0 -1"/>`;
  const pine=(x,y,h,c,light)=>{
    const bits=many(8,j=>{
      const a=8+j*10.7,b=4+j*2.6+r()*2,z=r()*3;
      const line=`M0 ${n(a-8)} Q${n(-b*.38)} ${n(a+4)} ${n(-b)} ${n(a+11+z)} l${n(b*.29)} -1 -2 4 L0 ${n(a+9)} L${n(b*.89)} ${n(a+16)} l-2 -4 5 1 Q${n(b*.41)} ${n(a+4)} 0 ${n(a-8)}Z`;
      return `<path fill="${c}" d="${line}"/>`+(light?`<path d="M0 ${n(a-7)} L${n(-b)} ${n(a+11+z)} L${n(-b*.31)} ${n(a+5)}Z" fill="${light}" opacity=".54"/>`:'');
    });
    return `<g transform="translate(${n(x)} ${n(y-h)}) scale(${n(h/100)} ${n(h/100)})"><path d="M0 2L-2 100H2Z" fill="${c}"/>${bits}</g>`;
  };
  const band=(i,dx)=>{
    const u=i/72,x=u*1500-110;
    const y=142+70*sin(u*6.9+t*.0+.4)+33*cos(10*u-.4*sin(t))+18*sin(21*u+t)+dx+34*cos(4*u+t);
    return `${n(x)},${n(y)}`;
  };
  const curtain=many(73,i=>{
    const [x,y]=band(i,0).split(',').map(Number),v=sin(i*1.1+t)*7;
    return `<path d="M${x} ${n(y+v)} q-34 -86 -16 -244" fill="none" stroke="${ice}" opacity="${n(.012+.042*(.5+.5*sin(i*.74-t)))}" stroke-width="${n(3+r()*17)}"/>`;
  });
  const stars=many(165,i=>{
    const x=r()*1280,y=r()*365,a=r()*.75+1, alpha=.47+.33*sin(t*2+i);
    return i%12===0?star(x,y,3+a*3,snow,alpha):`<circle cx="${n(x)}" cy="${n(y)}" r="${n(a*.72)}" fill="${snow}" opacity="${n(alpha)}"/>`;
  });
  const ridge=many(75,i=>{
    const x=i*18-15,y=458+31*sin(x*.009-1)+12*cos(x*.012);
    return pine(x,y,24+r()*61,'#48738A');
  });
  const woods=many(45,i=>{
    const x=i*30-20,y=518+22*sin(x*.011);
    return pine(x,y,48+r()*86,ink);
  });
  const foreground=many(12,i=>{
    const x=[32,154,249,274,1037,965,1170,1232,1118,174,72,1276][i];
    const h=[510,339,228,134,190,142,353,476,275,242,370,382][i];
    return pine(x,590+(i%4)*36,h,i<7?ink:night,'#55829A');
  });
  const flakes=many(114,i=>{
    const a=r(),x=(r()*1310+45*sin(t+i)+1310)%1310-15,y=(r()*830+progress*830)%830-54;
    return `<circle cx="${n(x)}" cy="${n(y)}" r="${n(.5+a**3*2.8)}" fill="${snow}" opacity="${n(.13+.5*a)}"/>`;
  });
  const zoom=Math.max(width/1280,height/720);
  const dx=(width-1280*zoom)/2,dy=(height-720*zoom)/2;
  return `<defs>
    <linearGradient id="sky" x2="0" y2="1"><stop stop-color="${night}"/><stop offset=".42" stop-color="${sky}"/><stop offset=".62" stop-color="#99BAC9"/><stop offset="1" stop-color="${ice}"/></linearGradient>
    <linearGradient id="silk" x2="0" y2="1"><stop stop-color="${ice}" stop-opacity="0"/><stop offset=".55" stop-color="${ice}" stop-opacity=".12"/><stop offset="1" stop-color="${ice}" stop-opacity=".4"/></linearGradient>
    <radialGradient id="moonlight"><stop stop-color="${snow}" stop-opacity=".32"/><stop offset="1" stop-color="${ice}" stop-opacity="0"/></radialGradient>
    <radialGradient id="lamp"><stop stop-color="${honey}" stop-opacity=".95"/><stop offset="1" stop-color="${honey}" stop-opacity="0"/></radialGradient>
    <linearGradient id="land" x2=".2" y2="1"><stop stop-color="#D8EFEF"/><stop offset="1" stop-color="#6C9BB8"/></linearGradient>
  </defs><g transform="translate(${n(dx)} ${n(dy)}) scale(${zoom})">
  <rect width="1280" height="720" fill="url(#sky)"/>
  <g id="northern-lights"><path d="M-100 -180H1400V120 L${many(73,i=>band(72-i,14)+' ')}Z" fill="url(#silk)"/>${curtain}
  ${many(4,i=>`<polyline points="${many(73,j=>band(j,i*3)+' ')}" fill="none" stroke="${ice}" stroke-width="${i*4+1}" opacity="${n(.18-i*.045)}"/>`)}</g>
  <g id="night-sky">${stars}<g transform="translate(854 ${n(159+4*cos(t))})"><circle r="160" fill="url(#moonlight)"/><circle r="47" fill="${snow}"/><path d="M-22 -41A47 47 0 0 0 36 30 Q-19 44 -22 -41" fill="${ice}" opacity=".32"/></g>
    <path d="M320 190 384 147 438 157 467 116 543 96" fill="none" stroke="${ice}" opacity=".36"/>${[[320,190],[384,147],[438,157],[467,116],[543,96]].map(([x,y],i)=>star(x,y,6+sin(t+i)*2,honey)).join('')}</g>
  <g id="summits"><path d="M0 363 178 228 252 315 369 244 492 361 550 322 646 390 757 338 795 369 933 262 1006 330 1111 220 1280 335V520H0Z" fill="#52799B"/>
  <path d="M78 303 178 228 252 315 202 283 193 296 170 257 135 286 145 267ZM285 294 369 244 492 361 398 302 389 312 361 272 350 299 337 281ZM862 317 933 262 1006 330 943 290 921 313 927 287ZM1019 313 1111 220 1195 276 1121 253 1126 276 1098 253 1079 289 1075 271Z" fill="#B1DADC"/>
  <path d="M0 303 166 387 237 351 356 399 486 337 631 428 805 373 870 407 1040 313 1190 395 1280 347V565H0Z" fill="#305676"/>${ridge}<path d="M0 429Q273 398 606 469T1280 411V630H0Z" fill="#628DA4"/>${woods}</g>
  <g id="snowfield"><path fill="url(#land)" d="M0 481 Q202 462 411 506 T815 499 Q1090 443 1280 501 V730H0Z"/>
  <path d="M0 524Q180 474 411 524T802 520Q603 611 0 577Z" fill="#8EB9CD"/><path fill="#E0F0F2" d="M470 720 Q384 658 581 625 T670 564 Q628 541 733 520 Q583 541 619 565 T522 597 Q226 641 280 720Z"/>
  <path d="M690 513 L847 505 993 532 776 542 591 522Z" fill="#497697" opacity=".56"/></g>
  <g id="watch-house" transform="translate(724 509)"><g fill="none" stroke="${snow}" opacity=".39" stroke-linecap="round">${many(4,j=>{let y=(progress+j/4)%1;return `<path d="M24 -74 Q${n(34+13*sin(t+j))} ${n(-81-y*55)} ${n(25+46*y)} ${n(-95-y*65)}" opacity="${n(1-y)}" stroke-width="${n(2+7*y)}"/>`;})}</g>
  <path fill="#412F42" d="M-62 -33 -17 -76 77 -27V11L-62 16Z"/><path fill="#815148" d="M-64 -31 -25 -67 9 -31V13L-64 16Z"/>
  <path d="M-75 -31 -27 -85 39 -80 92 -33 8 -27 -27 -63Z" fill="${ink}"/><path d="M-77 -31 -29 -88 44 -83 94 -35 6 -31 -27 -73Z" fill="${snow}"/>
  <path fill="${ink}" d="M14 -75V-100H31V-67Z"/><path fill="${snow}" d="M11 -97V-104H33V-97Z"/>
  <path d="M-51 -17H-26V4H-51ZM-15 -21H-2V13H-15ZM25 -18H55V-1H25Z" fill="${honey}"/>
  <path stroke="#6E4749" stroke-width="2" d="M-38 -18V4M-51 -7H-26M39 -19V0M24 -9H55"/>
  <ellipse cx="-23" rx="90" ry="47" fill="url(#lamp)" opacity="${n(.52+.06*sin(3*t))}"/><path d="M-49 13 -5 13 -67 48 -149 49Z" fill="${honey}" opacity=".57"/></g>
  <g id="pines">${foreground}<path fill="${night}" d="M0 577Q138 565 403 717L414 730H0ZM1280 540Q1181 606 941 647T705 730H1280Z"/>
  <path fill="${ink}" d="M0 603Q164 588 350 719H0ZM1280 602Q1100 678 825 721H1280Z"/></g>
  <g id="snow">${flakes}</g></g>`;
}
