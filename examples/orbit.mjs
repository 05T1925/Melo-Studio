// Example for a new project: named layers and repeatable, phase-driven paths.
export function draw({width,height,palette,progress,seed}) {
  const [ink,red,peach,paper,teal,plum]=palette;
  const tau=2*Math.PI,t=tau*progress,n=x=>+x.toFixed(2);
  const many=(k,fn)=>Array.from({length:k},(_,i)=>fn(i)).join('');
  const r=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const size=Math.min(width,height)/1000;
  const flare=(x,y,a)=>`<path fill="${paper}" transform="translate(${x} ${y}) scale(${a})" d="M0 -1Q.12 -.09 .7 0 Q.12 .09 0 1 Q-.12 .09 -.7 0 Q-.12 -.09 0 -1"/>`;
  return `<defs><clipPath id="disc"><circle r="380"/></clipPath>
  <linearGradient id="sun" x2="0" y2="1"><stop stop-color="${peach}"/><stop offset="1" stop-color="${red}"/></linearGradient></defs>
  <rect width="${width}" height="${height}" fill="${ink}"/>
  <g transform="translate(${width/2} ${height/2}) scale(${size})">
  <g id="orbit-lines" fill="none" stroke="${teal}"><circle r="420" opacity=".8"/><circle r="428" opacity=".24"/>
  ${many(120,i=>`<path transform="rotate(${3*i})" d="M0 -432V-${i%5===0?449:437}" opacity=".65"/>`)}</g>
  <g id="disc-art" clip-path="url(#disc)"><circle r="380" fill="${plum}"/>
  ${many(84,()=>`<circle cx="${n(r()*780-390)}" cy="${n(-390+r()*430)}" r="${n(r()*2+.6)}" fill="${paper}" opacity="${n(.36+r()*.6)}"/>`)}
  <circle cx="45" cy="${n(-66+21*Math.cos(t))}" r="214" fill="url(#sun)"/>
  <g id="sun-stripes" stroke="${plum}">${many(11,i=>`<path d="M-240 ${8+i*12}h540" stroke-width="${n(1+i*1.05)}"/>`)}</g>
  <g id="tide">${many(34,i=>{
    const pts=many(51,j=>{const x=j*16-400,y=52+i*11+52*Math.sin(.008*x-t+i*.071)+23*Math.sin(x*.015+t*2+i*.19);return `${j?'L':'M'}${x} ${n(y)}`;});
    return `<path d="${pts}V490H-400Z" fill="${ink}" stroke="${i%7===0?peach:i<18?teal:red}" stroke-width="${i%7===0?3.6:1.9}"/>`;
  })}</g>${flare(-203,-162,32)}${flare(220,-252,19)}</g>
  <g id="satellite" transform="rotate(${n(progress*360)})"><circle cy="-420" r="19" fill="${red}"/><circle cy="420" r="10" fill="${teal}"/><circle cy="-420" r="28" stroke="${peach}" fill="none"/></g>
  ${flare(-385,317,22)}${flare(354,-369,27)}<path d="M-448 -448h55m-55 0v55M448 448h-55m55 0v-55" stroke="${teal}" stroke-width="2" fill="none"/></g>`;
}
