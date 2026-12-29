// Only server-confirmed MP4s and the original in-house films are playable.
export function collection(catalog, ids, originals) {
  const available = new Set(ids)
  const published = catalog.filter(v=>available.has(v.id)).map(v=>({
    ...v, immersive:true, video:'/api/vr/cinema?id='+encodeURIComponent(v.id)
  }))
  return [...published, ...originals.map((v,i)=>({...v, id:'nowis-film-'+i,immersive:true}))]
}

// Local sleeve art. No remote images and no video preloading on the gallery.
const covers = new Map()
export function sleeve(item) {
  if(covers.has(item.id))return covers.get(item.id)
  const canvas=document.createElement('canvas')
  canvas.width=576;canvas.height=324
  const ctx=canvas.getContext('2d')
  let seed=Array.from(item.id).reduce((n,c)=>(n*31+c.charCodeAt(0))>>>0,0)
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const hue=seed%360
  const color=(offset,s,l)=>'hsl('+((hue+offset)%360)+' '+s+'% '+l+'%)'
  const fill=ctx.createLinearGradient(0,0,530,324)
  fill.addColorStop(0,color(0,82,17));fill.addColorStop(.55,color(30,84,46));fill.addColorStop(1,color(98,94,66))
  ctx.fillStyle=fill;ctx.fillRect(0,0,576,324)
  ctx.save();ctx.translate(380,161)
  for(let i=0;i<56;i++){
    ctx.rotate(Math.PI/28);ctx.fillStyle='rgba(255,255,255,'+(rnd()*.24)+')'
    ctx.fillRect(-2,105,4,24+rnd()*146)
  }
  const circle=(r,paint)=>{ctx.fillStyle=paint;ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill()}
  ctx.shadowBlur=23;ctx.shadowColor='#090518a8';ctx.shadowOffsetY=15;circle(136,'#080814')
  ctx.shadowBlur=ctx.shadowOffsetY=0
  const gloss=ctx.createLinearGradient(-100,-120,100,120)
  ;['#43405a','#111329','#434260','#080813','#30344a','#0b091d'].forEach((c,i)=>gloss.addColorStop(i/5,c))
  circle(134,gloss)
  for(let r=61;r<135;r+=4){
    ctx.strokeStyle='rgba(255,255,255,.15)';ctx.beginPath();ctx.arc(0,0,r,0,2*Math.PI);ctx.stroke()
  }
  circle(56,color(145,89,63));circle(49,color(120,95,30))
  ctx.beginPath();ctx.moveTo(-11,-21);ctx.lineTo(22,0);ctx.lineTo(-11,21);ctx.closePath()
  ctx.fillStyle='#fff';ctx.fill();ctx.restore()
  ctx.font='900 40px system-ui';ctx.fillStyle='white';ctx.fillText('NOWIS',33,93)
  ctx.font='bold 19px system-ui';ctx.fillText('M O R I N',36,123)
  ctx.fillStyle=color(152,100,82)
  for(let i=0;i<26;i++){const h=7+Math.sin(i*Math.PI/26)*rnd()*88;ctx.fillRect(36+i*7,210-h/2,4,h)}
  const url=canvas.toDataURL('image/webp',.84)
  covers.set(item.id,url)
  return url
}

// The three legacy films carry their own synchronized, separate audio track.
export function mountFilm(host,item) {
  const movie=document.createElement('video')
  movie.controls=true;movie.playsInline=true;movie.preload='metadata'
  movie.setAttribute('aria-label',item.title)
  movie.src=item.video
  host.replaceChildren(movie)
  const audio=item.audio?new Audio(item.audio):null
  let active=true
  const fail=()=>{
    if(!active)return
    movie.pause();audio?.pause()
    host.textContent='Lecture indisponible. Essaie de nouveau dans quelques instants.'
  }
  movie.onerror=fail
  if(audio){
    const sync=()=>{if(audio.readyState)audio.currentTime=movie.currentTime+(item.offset||0)}
    audio.onerror=fail
    movie.onplay=()=>{sync();audio.play().catch(()=>{if(active&&!movie.paused)movie.pause()})}
    movie.onplaying=()=>{sync();if(audio.paused)audio.play().catch(()=>movie.pause())}
    movie.onpause=movie.onwaiting=movie.onseeking=()=>audio.pause()
    movie.onseeked=sync
    movie.onvolumechange=()=>{audio.muted=movie.muted;audio.volume=movie.volume}
    movie.onratechange=()=>{audio.playbackRate=movie.playbackRate}
    movie.ontimeupdate=()=>{if(!movie.paused&&Math.abs(audio.currentTime-movie.currentTime-(item.offset||0))>.3)sync()}
  }
  movie.play().catch(()=>{})
  return ()=>{
    active=false
    for(const el of [movie,audio])if(el){
      el.onerror=el.onplaying=el.onplay=el.ontimeupdate=null
      el.pause();el.removeAttribute('src');el.load()
    }
    host.replaceChildren()
  }
}
