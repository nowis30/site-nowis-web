import * as T from '../../../jeux/mecafab/three.js'

// The chart clock remains authoritative. The movie is a silent, optional layer.
export function projection(video){
 let active=false,next=0,failed=false,waiting=false
 function stop(){
  active=false;next=0
  video.pause()
 }
 function tick(now,t,running,offset=0){
  const seconds=t/1000+offset
  if(!running||failed||seconds<0||seconds>=video.duration){
   if(active)stop()
   return false
  }
  if(!active||now>=next){
   active=true;next=now+350
   if(video.readyState>=1&&!video.seeking&&Math.abs(video.currentTime-seconds)>.24){
    try{video.currentTime=seconds}catch{return false}
   }
   if(video.paused&&!waiting){
    waiting=true
    video.play().catch(err=>{if(err.name!=='AbortError')failed=true}).finally(()=>{waiting=false})
   }
  }
  return video.readyState>=2&&!video.paused&&!video.seeking&&Math.abs(video.currentTime-seconds)<.45
 }
 return {tick,stop}
}

export function concertScreen(root,chart,{clip,offset=0}){
 function panel(map,z){
  map.colorSpace=T.SRGBColorSpace
  map.generateMipmaps=false;map.minFilter=T.LinearFilter
  const m=new T.Mesh(new T.PlaneGeometry(8.64,4.86),new T.MeshBasicMaterial({map}))
  m.position.set(0,3.08,z);root.add(m)
  return m
 }
 const canvas=document.createElement('canvas')
 canvas.width=896;canvas.height=504
 const ctx=canvas.getContext('2d'),wall=panel(new T.CanvasTexture(canvas),-10.86)
 let video,film,player,local,controller,last=-Infinity
 function attach(blob){
  video=document.createElement('video')
  video.muted=video.defaultMuted=video.playsInline=true
  video.preload='auto'
  local=URL.createObjectURL(blob)
  video.src=local
  player=projection(video)
  film=panel(new T.VideoTexture(video),-10.83)
  film.visible=false
 }
 // The host may return the entire movie for a byte range. A local URL is
 // seekable even on a late start. Never block the audio or the render loop.
 if(typeof clip==='string'){
  controller=new AbortController()
  fetch(clip,{signal:controller.signal}).then(response=>{
   if(!response.ok||!response.headers.get('content-type')?.startsWith('video/'))throw Error('Clip indisponible')
   return response.blob()
  }).then(blob=>{if(!controller.signal.aborted)attach(blob)}).catch(()=>{})
 }else if(clip)attach(clip)
 function tick(now,t,running,phase,e,pulse){
  if(film){
   film.visible=player.tick(now,t,running,offset)
   if(film.visible){
    const ratio=(video.videoWidth/video.videoHeight)/(16/9)
    film.scale.set(Math.min(1,ratio),Math.min(1,1/ratio),1)
   }
  }
  if(now-last<83)return
  last=now
  const c=ctx,lit=film?.visible
  const bg=c.createRadialGradient(448,272,8,448,264,510)
  bg.addColorStop(0,'#87247e');bg.addColorStop(.59,'#311356');bg.addColorStop(1,'#100924')
  c.fillStyle=bg;c.fillRect(0,0,896,504)
  c.lineWidth=3
  for(let i=0;i<9;i++){
   const r=100+((i*33+phase*12)%297)
   c.strokeStyle='rgba(255,135,190,'+(.34*(1-(r-100)/297))+')'
   c.beginPath();c.arc(448,250,r,0,Math.PI*2);c.stroke()
  }
  for(let i=0;i<56;i++){
   const x=i*16,f=Math.abs(i-27.5)/28
   const wave=.52+.22*Math.sin(i*.47+phase*2)+.22*Math.cos(i*.24-phase)
   const h=18+wave*(.2+.8*f)*(.24+e+.25*pulse)*222
   c.fillStyle=i<28?'#46e4d6':'#ff727f'
   c.fillRect(x+3,502-h,10,h)
   c.fillRect(x+3,494-h,10,4)
  }
  c.textAlign='center'
  function text(str,x,y,size,color,max){
   c.fillStyle=color;c.font='italic 900 '+size+'px sans-serif';c.fillText(str,x,y,max)
  }
  if(!lit){
   text('R I P O S T E   /   E N   S C È N E',448,116,25,'#89fcff',775)
   const name=chart.song<3?'RIPOSTE':'NOWIS'
   text(name,448,292,157,'#c72c64',740)
   text(name,448,282,157,'#ffeaa4',740)
   text(chart.track.name,448,370,44,'#ffffff',744)
  }else if(film.scale.x<.56){
   text('NOWIS',116,247,48,'#fff0b1',188)
   text('RIPOSTE',780,247,43,'#80fff9',192)
  }
  wall.material.map.needsUpdate=true
 }
 return {tick,stop(){player?.stop();if(film)film.visible=false},dispose(){
  controller?.abort()
  if(!video)return
  player.stop();video.removeAttribute('src');video.load()
  if(local)URL.revokeObjectURL(local)
 }}
}
