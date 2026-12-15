// Winter paper-cut stage; evaluated from the frame number, never wall time.
export function letter({frame,frames,seed,width,height,palette}){
  const [night,water,ice,cream,lamp,snow]=palette;
  const F=frame*168/frames,n=v=>+v.toFixed(2),tau=2*Math.PI;
  const many=(k,fn)=>Array.from({length:k},(_,i)=>fn(i)).join('');
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  function step(a,b){const x=Math.max(0,Math.min(1,(F-a)/(b-a)));return x*x*(3-2*x);}
  function fir(x,y,h,color,back=false){
    const factor=h/120;
    return `<g transform="translate(${n(x)} ${n(y)}) scale(${n(factor)})" fill="${color}"><path d="M-2 0L0 -120L2 0Z"/>${many(8,k=>{
      const w=n(4+k*3.9+rand()*3),y=-120+k*12;
      return `<path d="M0 ${y} Q${n(-.35*w)} ${y+14} ${-w} ${y+26} l6 -1 -4 6 L0 ${y+21} L${w} ${y+29}l-3 -6 6 1Q${n(.35*w)} ${y+12} 0 ${y}Z"/>`+(back?'':`<path d="M0 ${y+2}Q${n(-.55*w)} ${y+19} ${-w} ${y+25}L0 ${y+17}Z" fill="${ice}" opacity=".24"/>`);
    })}</g>`;
  }
  // Same 24 vertex identities interpolate between a stellar disk and a six-ray crystal.
  const morph=step(1,32)-step(138,167),phase=.44*(1-morph);
  const crystal=many(24,i=>{const angle=i*tau/24+phase;const r=8*(1-morph)+morph*([29,6,12,6][i%4]);return `${i?'L':'M'}${n(Math.sin(angle)*r)} ${n(-Math.cos(angle)*r)}`;});
  const stars=many(116,i=>{
    const x=rand()*1280,y=rand()*500,r=.45+rand()*1.2;
    const alpha=.42+.25*Math.sin(F*.039+i);
    return `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" opacity="${n(alpha)}" fill="${cream}"/>`;
  });
  const ridge=many(66,i=>{const x=20*i-16;return fir(x,535+33*Math.sin(x*.008),25+69*rand(),water,true);});
  const forest=many(20,i=>{const x=(i%2?1260:20)+(i%2?-1:1)*(i>>1)*30;return fir(x,629+21*rand(),65+rand()*180+120*Math.exp(-i*.13),night);});
  const snowflakes=many(148,i=>{const w=rand(),x=(rand()*1360+45*Math.sin(F*.016+i)+1360)%1360-40,y=(rand()*780+F*(.49+w*1.25))%780-30;
    const alpha=(.22+w*.56)*(x>207&&x<1073&&y>165&&y<442?.25:1);
    return `<circle fill="${snow}" opacity="${n(alpha)}" cx="${n(x)}" cy="${n(y)}" r="${n(.5+w*w*2.3)}"/>`;});
  const house=(x,y,s)=>`<g transform="translate(${x} ${y}) scale(${s})"><path fill="${night}" d="M-44 4V-38L-8 -72 52 -39V6Z"/><path fill="${ice}" d="M-56 -30L-8 -83 23 -81 66 -34 26 -35 -8 -69Z"/><path d="M-34 -30h18v20h-18ZM-9 -30H3V2H-9ZM20 -26h22v15H20Z" fill="${lamp}"/><path stroke="${night}" stroke-width="1.6" d="M-25 -30v20M-34 -20h18M31 -26v15M20 -18h22"/><ellipse cx="-14" cy="-13" rx="78" ry="54" fill="url(#candle)" opacity="${n(.56+.06*Math.sin(.19*F))}"/></g>`;
  const size=Math.max(width/1280,height/720),ox=(width-size*1280)/2,oy=(height-size*720)/2;
  return `<defs>
    <linearGradient id="blue-hour" x2="0" y2="1"><stop stop-color="${night}"/><stop offset=".48" stop-color="${water}"/><stop offset=".78" stop-color="${ice}"/><stop offset="1" stop-color="${cream}"/></linearGradient>
    <radialGradient id="candle"><stop stop-color="${cream}" stop-opacity=".84"/><stop offset=".28" stop-color="${lamp}" stop-opacity=".52"/><stop offset="1" stop-color="${lamp}" stop-opacity="0"/></radialGradient>
    <linearGradient id="dusk"><stop stop-color="${water}"/><stop offset=".62" stop-color="${snow}"/><stop offset="1" stop-color="${ice}"/></linearGradient>
    <radialGradient id="veil"><stop stop-color="${night}" stop-opacity=".65"/><stop offset="1" stop-color="${night}" stop-opacity="0"/></radialGradient>
  </defs>
  <g transform="translate(${ox} ${oy}) scale(${size})"><rect width="1280" height="720" fill="url(#blue-hour)"/>
  ${stars}<g id="paper-mountains">
  <path fill="${ice}" opacity=".42" d="M0 280 126 364 226 321 393 466 485 419 636 523 816 438 937 464 1054 323 1113 366 1280 247V620H0Z"/>
  <path fill="${snow}" opacity=".51" d="M136 377L226 321 319 403 247 361 235 371 213 343 185 370 189 353ZM959 436L1054 323 1113 366 1060 347 1048 369 1043 351Z"/>
  <path fill="${water}" opacity=".64" d="M0 372 162 430 228 396 417 507 515 469 653 522 856 471 913 501 1070 410 1112 420 1280 307V630H0Z"/>
  ${ridge}<path d="M0 463Q327 494 622 541T1280 449V720H0Z" fill="${water}"/>
  <path d="M0 558Q222 493 501 542T954 534T1280 510V720H0Z" fill="url(#dusk)"/>
  <ellipse cx="640" cy="303" rx="634" ry="234" fill="url(#veil)"/>
  ${house(737,560,1.26)}${house(844,546,.59)}${house(481,551,.49)}
  <path d="M0 535Q263 619 549 571T1075 593T1280 575V720H0Z" fill="${ice}"/>
  <path d="M650 595 Q533 583 665 574T729 560 Q791 578 702 578T696 595Z" fill="${cream}" opacity=".8"/>
  ${forest}<path d="M0 557Q306 605 566 602Q913 611 1280 553V720H0Z" fill="${night}"/>
  <path d="M0 557Q306 605 566 602Q913 611 1280 553" fill="none" stroke="${snow}" stroke-width="3" opacity=".44"/></g>
  <g id="polar-star" transform="translate(640 112)"><circle r="${n(73+6*Math.sin(.05*F))}" fill="url(#candle)" opacity=".59"/>
  <path d="${crystal}Z" fill="${cream}"/><g stroke="${lamp}" opacity=".8"><path d="M-115 0H-45 M45 0H115"/><circle r="35" fill="none" opacity=".46"/></g></g>
  <path d="M506 366H626M654 366H774" stroke="${lamp}" opacity=".78"/><path fill="${lamp}" d="M640 361L645 366L640 371L635 366Z"/>
  ${snowflakes}<rect x="24" y="24" width="1232" height="672" rx="4" fill="none" stroke="${lamp}" stroke-opacity=".47"/>
  ${many(4,j=>`<g transform="translate(${j%2?1256:24} ${j>1?696:24}) scale(${j%2?-1:1} ${j>1?-1:1})" fill="none" stroke="${lamp}"><path d="M0 65Q50 50 65 0M0 49Q33 33 49 0"/><circle cx="14" cy="14" r="2"/></g>`)}</g>`;
}
