// Recreated 360° versions, keyed by the original clip id. The 360 file is
// published through the same cinema storage under its own id; once the server
// confirms it, the song offers a choice: new 360 version or original 2D clip.
// Add one line here (and the matching cinema-imports entry) per new song.
export const vr360Versions = {
  'n8LPysVfMog': 'nowis360001', // Un plaster sur l’âme
  'XSieRmVdeIw': 'nowis360002', // J'ai cru à nous
  'BJeLpZptHlU': 'nowis360003', // Les farces des lutins du Pôle Nord
  'nowisVR0051': 'nowis360004', // Le party qui dérape
}

import {stereoVersions,stereoUrl,isStereoSource} from './stereoscopic.mjs'
export {stereoVersions} from './stereoscopic.mjs'

// A depth sidecar is metadata for its original, never a standalone title.
export function reliefHref(id){
  return '/vr?film=relief&clip='+encodeURIComponent(id)+'&v=30'
}

// Only server-confirmed MP4s and the original in-house films are playable.
export function collection(catalog, ids, originals, depths={}) {
  const available = new Set(ids)
  const variants = new Set([...Object.values(vr360Versions),...Object.values(stereoVersions)])
  const withDepth=item=>{
    const {depth:ignored,...original}=item
    const id='depth-'+original.id
    return original.video&&depths?.[original.id]===id
      ? {...original,depth:'/api/vr/cinema?id='+encodeURIComponent(id)+'&layout=depth'}
      : original
  }
  // Only offer media actually available in the NOWIS cinema.
  const published = catalog.filter(v=>!v.id.startsWith('depth-')&&!variants.has(v.id) &&
    (available.has(v.id) || (vr360Versions[v.id] && available.has(vr360Versions[v.id])) ||
      (stereoVersions[v.id] && available.has(stereoVersions[v.id])))).map(v=>({
    ...v, immersive:true,
    video:available.has(v.id) ? '/api/vr/cinema?id='+encodeURIComponent(v.id) : '',
    ...(vr360Versions[v.id] && available.has(vr360Versions[v.id])
      ? {vr360:'/api/vr/cinema?id='+encodeURIComponent(vr360Versions[v.id])} : {}),
    ...(stereoVersions[v.id] && available.has(stereoVersions[v.id])
      ? {stereo:stereoUrl(stereoVersions[v.id])} : {})
  }))
  return [...published.filter(v=>v.id.startsWith("auto-")), ...published.filter(v=>!v.id.startsWith("auto-")), ...originals.map((v,i)=>({...v, id:'nowis-film-'+i,immersive:true}))].map(withDepth)
}

// Both galleries use the same small still, keyed by clip rather than list order.
export function sleeve(item) {
  if (item.id.startsWith('auto-')) return '/api/vr/cinema?poster=1&id='+encodeURIComponent(item.id)
  return '/vr/posters/' + encodeURIComponent(item.id) + '.webp'
}

// The three legacy films carry their own synchronized, separate audio track.
// mode '360' plays the recreated equirectangular version when one exists;
// the spherical metadata lets headset browsers offer their 360 player.
export function mountFilm(host,item,mode='2d') {
  const movie=document.createElement('video')
  movie.controls=true;movie.playsInline=true;movie.preload='metadata'
  movie.setAttribute('aria-label',item.title)
  // Never play the raw SBS file in a standard HTML video element.
  if(isStereoSource(item)){
    const link=document.createElement('a')
    link.href='/vr?film=party-3d';link.textContent='Ouvrir le lecteur 3D dans ton casque VR'
    host.replaceChildren(link)
    return ()=>host.replaceChildren()
  }
  movie.src=(mode==='360'||!item.video)&&item.vr360?item.vr360:item.video
  host.replaceChildren(movie)
  const audio=item.audio&&mode!=='360'?new Audio(item.audio):null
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

