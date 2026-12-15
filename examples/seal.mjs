// Original engraved postcard. Keep the ambient illustration separate from the pen score.
export function draw({width,height,frame,seed,palette,ink}){
  const [dark,sea,jade,white,brass,gold]=palette;
  const pi=Math.PI,t=Math.min(frame,127)/127;
  const round=v=>+v.toFixed(2);
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const many=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
  const fade=(a,b)=>{const f=Math.max(0,Math.min(1,(frame-a)/(b-a)));return round(f*f*(3-2*f));};
  const star=(x,y,r,c)=>`<path fill="${c}" transform="translate(${round(x)} ${round(y)}) scale(${round(r)})" d="M0 -1 Q.06 -.1 .72 0 Q.06 .1 0 1 Q-.06 .1 -.72 0 Q-.06 -.1 0 -1Z"/>`;
  const rings=many(120,i=>`<path transform="rotate(${3*i} 640 358)" stroke-width="${i%5===0?2:1}" d="M640 87V${i%5===0?77:83}"/>`);
  const flares=many(85,i=>{
    const x=40+1200*rand(),y=54+612*rand(),size=2+6*rand();
    if(Math.hypot(x-640,y-358)<310)return '';
    return `<g opacity="${round(.38+.22*Math.cos(i+t*pi*2))}">${i%4?`<circle cx="${round(x)}" cy="${round(y)}" r="1.3" fill="${white}"/>`:star(x,y,size,gold)}</g>`;
  });
  const flecks=many(124,i=>{
    const x=390+rand()*500,y=(rand()*530+t*88+Math.sin(t*pi*3+i)*3)%530+94;
    return `<circle cx="${round(x)}" cy="${round(y)}" r="${round(.35+1.6*rand())}" fill="${white}" opacity="${round(.26+.6*rand())}"/>`;
  });
  function sprig(side){
    const needles=many(28,i=>{
      const u=.08+i*.031, x=72+239*u, y=601-233*u-39*Math.sin(pi*u), a=-62+12*Math.sin(pi*u);
      return `<g transform="translate(${round(x)} ${round(y)}) rotate(${round(a)})"><path d="M0 0Q4 -11 30 ${round(-31-rand()*16)} Q25 -19 0 0M0 0Q16 14 31 ${round(24+rand()*14)} Q12 23 0 0" fill="${i%3?jade:white}" opacity="${round(.46+.25*rand())}"/></g>`;
    });
    return `<g transform="${side?'translate(1280 0) scale(-1 1)':'translate(0 0)'}"><path d="M72 601Q173 432 311 368" stroke="${brass}" stroke-width="2" fill="none"/>${needles}${[[117,550],[125,535],[154,532],[225,442],[238,438],[239,451],[247,362],[259,357],[270,362]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="5" fill="${brass}"/>`).join('')}</g>`;
  }
  const bulbs=[[660,281],[636,308],[612,319],[675,342],[611,362],[580,371],[701,386],[662,400],[601,412],[567,417],[727,431],[687,447],[635,457],[571,464]];
  const lights=bulbs.map(([x,y],j)=>`<g opacity="${fade(74+j*2,82+j*2)}"><circle cx="${x}" cy="${y}" r="13" fill="url(#ember)"/><circle cx="${x}" cy="${y}" r="3.6" fill="${gold}"/></g>`).join('');
  const scale=Math.min(width/1280,height/720);
  return `<defs>
    <radialGradient id="night"><stop stop-color="${sea}"/><stop offset="1" stop-color="${dark}"/></radialGradient>
    <radialGradient id="ember"><stop stop-color="${gold}" stop-opacity=".68"/><stop offset="1" stop-color="${brass}" stop-opacity="0"/></radialGradient>
    <linearGradient id="haze" x2="0" y2="1"><stop stop-color="${dark}"/><stop offset=".76" stop-color="${sea}"/><stop offset="1" stop-color="${jade}" stop-opacity=".35"/></linearGradient>
    <clipPath id="sky-disc"><circle cx="640" cy="358" r="247"/></clipPath>
  </defs><rect width="${width}" height="${height}" fill="${dark}"/>
  <g transform="translate(${(width-1280*scale)/2} ${(height-720*scale)/2}) scale(${scale})">
  <rect width="1280" height="720" fill="url(#night)"/>
  <g id="paper-edge" stroke="${brass}" fill="none"><rect x="29" y="29" width="1222" height="662" rx="3" opacity=".58"/><rect x="36" y="36" width="1208" height="648" rx="2" opacity=".25"/>
  ${many(4,j=>`<path transform="translate(${j%2?1280:0} ${j>1?720:0}) scale(${j%2?-1:1} ${j>1?-1:1})" d="M36 100Q100 100 100 36M36 113Q113 113 113 36"/>`)}</g>
  <g id="fir-sprays">${sprig(false)}${sprig(true)}</g>
  <g id="constellation">${flares}${star(184,215,26,gold)}${star(1096,215,26,gold)}${star(256,147,11,jade)}${star(1024,147,11,jade)}</g>
  <g id="dial" stroke="${brass}" fill="none"><circle cx="640" cy="358" r="290" opacity=".4"/><g opacity="${round(.3+.52*fade(0,46))}">${rings}</g><circle cx="640" cy="358" r="250" stroke-width="1.5"/></g>
  <g id="snow-globe" clip-path="url(#sky-disc)"><rect x="390" y="108" width="500" height="500" fill="url(#haze)"/>
  <path d="M383 412L459 348 495 369 554 300 597 351 627 339 688 374 724 343 750 357 811 312 900 406V626H383Z" opacity="${round(fade(15,52)*.35)}" fill="${jade}"/>
  <path d="M380 417L495 384 559 422 682 386 790 429 900 385V623H380Z" fill="${sea}"/>
  <path d="M384 492Q517 531 647 505T900 498V627H380Z" fill="${dark}" opacity=".75"/>${flecks}
  <g opacity="${fade(24,39)}"><path d="M748 190 A46 46 0 1 0 789 253 Q724 261 748 190Z" fill="${gold}" opacity=".62"/></g>
  ${star(529,239,12,white)}${star(483,295,7,gold)}${star(823,399,12,gold)}${star(481,422,9,white)}${star(573,191,7,white)}</g>
  <g id="engraving">${ink.svg}</g><g id="lamps">${lights}</g>
  <g opacity="${fade(96,116)}"><circle cx="640" cy="202" r="${round(45+26*fade(101,125))}" fill="url(#ember)"/>${star(640,202,35,gold)}</g>
  <g id="finish" opacity="${fade(105,126)}">${[0,1,2,3].map((j)=>`<g transform="rotate(${90*j} 640 358)">${star(640,68,14,gold)}</g>`).join('')}</g></g>`;
}
