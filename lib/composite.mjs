// Compose two already validated SVG frames without duplicating their document roots.
// Local paint servers, glyph masks and element IDs must stay in their source namespace.
export function composite(edit,frame,cut,paint){
  const {timeline,bank}=edit,{width:w,height:h}=timeline;
  // Draw one global cue after all transitions, never once per source clip.
  if(edit.subtitle){
    const svg=composite({timeline,bank},frame,cut,paint);
    const {pages,colors}=edit.subtitle,p=pages.find(c=>frame>=c.from&&frame<c.to);
    if(!p)return svg;
    const [x,y,width,height]=p.box,rad=+(p.size*.32).toFixed(2);
    const [bg,fg,active]=colors;
    const cursor=p.starts.findLastIndex(t=>t<=frame);
    let markup=`<g id="melo-caption"><rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${rad}" fill="${bg}" opacity="0.91"/>`;
    for(const q of p.glyphs){
      const focused=p.mode!=='line'&&q.beat===cursor;
      markup+=`<path d="${q.d}" transform="translate(${q.x} ${q.y}) scale(${p.size/1000})" fill="${focused?active:fg}"/>`;
    }
    return svg.slice(0,-6)+markup+'</g></svg>';
  }
  const {sources,transition,mix,visibility}=cut.at(timeline,frame);
  const render=q=>paint(bank[q.source],q.frame);
  const prefix=(svg,id)=>svg.slice(svg.indexOf('>')+1,svg.lastIndexOf('</svg>'))
    .replace(/\bid="([^"]+)"/g,(_,key)=>`id="${id}-${key}"`)
    .replace(/url\(#([^)]+)\)/g,(_,key)=>`url(#${id}-${key})`)
    .replace(/\bhref="#([^"]+)"/g,(_,key)=>`href="#${id}-${key}"`);
  const fmt=x=>+x.toFixed(6);
  const full=d=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${d}</svg>`;
  const black=alpha=>`<rect width="${w}" height="${h}" fill="#000000" opacity="${fmt(alpha)}"/>`;
  if(!visibility)return full(black(1));
  if(sources.length===1||mix===0||mix===1){
    const svg=render(sources[mix===1?1:0]);
    return visibility===1?svg:full(prefix(svg,'single')+black(1-visibility));
  }
  let out='';
  if(transition==='dip'){
    out=prefix(render(sources[mix<.5?0:1]),'dip')+black(1-Math.abs(1-2*mix));
  }else{
    // An opaque lower frame plus an alpha-over upper frame, not two independent
    // half-transparent layers: the latter leaves a hole in the middle.
    const a=prefix(render(sources[0]),'out'),b=prefix(render(sources[1]),'in');
    if(transition==='dissolve')out=a+`<g opacity="${fmt(mix)}">${b}</g>`;
    else{
      const shape=transition==='wipe'?`<rect width="${fmt(w*mix)}" height="${h}"/>`:
        `<circle cx="${w/2}" cy="${h/2}" r="${fmt(Math.hypot(w,h)*mix*.5)}"/>`;
      out=`<defs><clipPath id="edit-matte">${shape}</clipPath></defs>${a}<g clip-path="url(#edit-matte)">${b}</g>`;
    }
  }
  return full(out+(visibility<1?black(1-visibility):''));
}
