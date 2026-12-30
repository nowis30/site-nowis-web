import {reportNowisScore} from './nowisPodium.js'
import * as T from '../../../jeux/mecafab/three.js'
import {createConcert} from './concert.js'
export {performanceMap} from '../lib/concert.mjs'
import {guideState,views,nextView} from '../lib/questGuide.mjs'
import {drawGuide} from './questGuide.js'
import {vrColors as colors,collision,pedals,reach,voices} from '../lib/quest.mjs'
import {acousticKit} from '../lib/acoustic.mjs'
import {finishes,rug} from './kitFinishes.js'
export {questChart} from '../lib/questChart.mjs'
import {scorer} from '../lib/rhythm.mjs'
import {strikeQuest} from './questSound.js'
export {primeVoices} from './questSound.js'
import {soundtrack} from './soundtrack.js'
import {audio} from './music.js'

const axis=new T.Vector3(0,1,0)
function stage(scene,extra,chart,options){
 const root=new T.Group()
 function mesh(parent,geometry,color,x,y,z,lit=false){
  const material=lit?new T.MeshStandardMaterial({color,metalness:.42,roughness:.34}):new T.MeshBasicMaterial({color})
  const m=new T.Mesh(geometry,material)
  m.position.set(x,y,z);parent.add(m);return m
 }
 const spot=new T.DirectionalLight('#fff0e1',2.4)
 spot.position.set(-1,3,1)
 root.add(spot,new T.HemisphereLight('#f5e8ff','#825bf2',1.9))
 const kit=new T.Group()
 kit.position.z=-reach(extra)/100
 root.add(kit)
 rug(kit)
 const stars=[]
 for(let i=0;i<900;i++)stars.push(36*Math.random()-18,Math.random()*12-1,-4-Math.random()*12)
 root.add(new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(stars,3)),new T.PointsMaterial({color:0xb599f2,size:.018})))
 const {faces,beaters}=acousticKit(kit,finishes(scene,colors),false,options.kickMode)
 const sticks={}
 for(const hand of ['left','right']){
  const group=new T.Group()
  const profile=[[.0001,-.083],[.006,-.081],[.008,-.076],[.008,.185],[.007,.235],[.004,.323],[.006,.331],[.006,.339],[.003,.344],[.0001,.345]]
  const shaft=mesh(group,new T.LatheGeometry(profile.map(([r,z])=>new T.Vector2(r,z)),16).rotateX(-Math.PI/2),'#eeb878',0,0,0,true)
  shaft.material.metalness=.02
  shaft.material.roughness=.53
  mesh(group,new T.TorusGeometry(.008,.0016,6,16),hand==='left'?colors[0]:colors[1],0,0,-.126)
  root.add(group)
  sticks[hand]={group,last:null,tip:new T.Vector3(),at:-1000,kicks:0}
 }
 const canvas=document.createElement('canvas')
 canvas.width=1024;canvas.height=416
 const texture=new T.CanvasTexture(canvas)
 texture.generateMipmaps=false;texture.minFilter=T.LinearFilter;texture.colorSpace=T.SRGBColorSpace
 const screen=mesh(root,new T.PlaneGeometry(1.68,.84),'white',0,.026,-1.61)
 screen.material.map=texture
 const ctx=canvas.getContext('2d')
 return {show:createConcert(root,chart,options),root,kit,sticks,faces,ctx,texture,beaters,env:scene.environment,screen,view:options.view||'tiles',kickMode:options.kickMode==='stick'?'stick':'pedal'}
}

function draw(room,chart,now,round,t){
 const {ctx:c,texture,sticks}=room
 if(round?.band){
  const match=room.match
  while(round.upcoming<chart.notes.length&&chart.notes[round.upcoming].t<t)round.upcoming++
  const gap=chart.notes[round.upcoming]?.t-t
  round.rest=gap>round.lead+500?Math.ceil(gap/1000):0
  drawGuide(c,chart,round,t,room.view,match&&now-match.at<100?match.lane:-1)
  texture.needsUpdate=true
  return
 }
 c.save();c.scale(1024/896,416/448);c.textBaseline='alphabetic'
 const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
 function label(str,x,y,size,color='#fff',max=834){
  c.fillStyle=color;c.font='bold '+size+'px sans-serif';c.textAlign='center'
  c.fillText(str,x,y,max)
 }
 rect(0,0,896,448,'#17102e')
 label('RIPOSTE  /  '+chart.track.name,448,41,31,'#ffe299')
 const recent=room.lastHit&&now-room.lastHit.at<720?room.lastHit:null
 label(recent?voices[recent.lane]:round?'Bravo !  '+round.score.result.points+' pts':'8 instruments  ·  +'+Math.round(-room.kit.position.z*100)+' cm',448,139,52,recent?colors[recent.lane]:colors[2])
 label(room.kickMode==='stick'?'Tambour au cercle vert  ·  Kick':'Gâchette gauche ou droite  ·  Kick',448,202,35)
 label(views[room.view]+'   ·   Clique sur un joystick pour changer',448,256,28,'#ffe299')
 label('A / X   '+(round?'Rejouer':'Lancer le morceau')+'       B / Y   '+(room.embedded?'Retour salon':'Quitter'),448,327,32,colors[0])
 for(const [i,s] of [sticks.left,sticks.right].entries()){
  const flash=now-s.at<120
  rect(i*448,395,448,53,flash?colors[2]:'#36285a')
  label((i?'DROITE':'GAUCHE')+'   '+s.kicks,224+i*448,431,27,flash?'#130c26':colors[2])
 }
 c.restore();texture.needsUpdate=true
}

// In the salon the XR session, reference space and renderer belong to the host.
// Do not replace its animation loop, request a new session, or end the headset session.
export async function enterQuest(session,chart,muted,extra,options){
 let renderer,round,room,ended=false,center=true,lastDraw=-Infinity
 const embedded=options.embedded
 let space,visibility,resetSpace,previousFoveation
 const input=pedals()
 function stop(){
  room?.show.stop()
  round?.band?.stop()
  if(round)round.band=null
 }
 function dispose(){
  if(ended)return
  ended=true;stop()
  session.removeEventListener('end',dispose)
  if(visibility)session.removeEventListener('visibilitychange',visibility)
  if(resetSpace)space?.removeEventListener('reset',resetSpace)
  room?.show.dispose()
  if(!embedded)renderer?.setAnimationLoop(null)
  room?.root.traverse(m=>{if(m.isInstancedMesh)m.dispose();m.geometry?.dispose();m.material?.map?.dispose();m.material?.dispose()})
  room?.env?.dispose()
  if(embedded)renderer?.xr.setFoveation?.(previousFoveation??.35)
  else renderer?.dispose()
 }
 session.addEventListener('end',dispose,{once:true})
 try{
  renderer=embedded?.renderer||new T.WebGLRenderer({antialias:false,alpha:false})
  if(!embedded){
   renderer.xr.enabled=true
   renderer.xr.setReferenceSpaceType('local')
   renderer.xr.setFramebufferScaleFactor(.9)
  }
  previousFoveation=renderer.xr.getFoveation?.()
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(70,1,.035,35)
  scene.background=new T.Color(0x100a21)
  room=stage(scene,extra,chart,options)
  room.embedded=!!embedded
  const {root,sticks,faces}=room
  scene.add(root)
  if(!embedded)await renderer.xr.setSession(session)
  if(ended)return
  space=renderer.xr.getReferenceSpace()
  resetSpace=()=>{center=true;input.reset()}
  space.addEventListener('reset',resetSpace)
  visibility=()=>{
   input.reset();center=true
   if(session.visibilityState!=='visible'){stop();round=null}
  }
  session.addEventListener('visibilitychange',visibility)
  // Garder les notes centrales nettes et réduire le coût de la scène en périphérie.
  let quality=.25, previous=0, samples=0, late=0
  renderer.xr.setFoveation?.(quality)
  function render(now,frame){
   if(!frame||ended||session.visibilityState!=='visible')return
   const dt=now-previous
   previous=now
   if(dt>0 && dt<100){
    if(dt>1350/(session.frameRate||72))late++
    if(++samples>=120){
     const next=late>=8?Math.min(.75,quality+.125):late<=1?Math.max(.125,quality-.125):quality
     if(quality!==next)renderer.xr.setFoveation?.(quality=next)
     samples=late=0
    }
   }
   const view=frame.getViewerPose(space)
   if(!view){input.reset();center=true;return}
   if(center){
    const {position:p,orientation:q}=view.transform
    root.position.copy(p)
    root.rotation.y=new T.Euler().setFromQuaternion(new T.Quaternion().copy(q),'YXZ').y
    root.updateMatrixWorld(true)
    center=false
    for(const s of Object.values(sticks))s.last=null
   }
   const elapsed=()=>round?.band?.clock?.()??performance.now()-(round?.base||0)
   if(round?.band){
    const t=elapsed()
    round.band.pump(t);round.score.advance(t)
    if(t>=chart.duration){round.score.advance(t+chart.window+1);if(!embedded)reportNowisScore(round.score.result.points);stop()}
   }
   function hit(lane,hand,pad,velocity=1){
    const part=faces[lane]
    part.at=now;room.lastHit={lane,at:now}
    if(lane===2){const s=sticks[hand];s.kicks++;s.at=now}
    strikeQuest(lane,velocity)
    const t=Math.round(elapsed())
    if(round?.band&&t>=-chart.window&&t<=chart.duration){
     round.score.tap(lane,t)
     if(round.score.matched)room.match={lane,at:now}
    }
    pad?.hapticActuators?.[0]?.pulse?.(.32,24)?.catch?.(()=>{})
   }
   const sources=Array.from(session.inputSources)
   let changed=false
   input.read(sources,(action,hand,pad)=>{
    if(action==='view'&&!changed){
     changed=true;room.view=nextView(room.view)
     options.onView?.(room.view);lastDraw=-Infinity
    }
    if(action==='kick'&&room.kickMode==='pedal')hit(2,hand,pad)
    if(action==='play'&&!round?.band){
     audio(!muted)
     const delay=chart.beat*4+75
     round={base:performance.now()+delay,band:soundtrack(chart,-delay,true,strikeQuest),...guideState(chart,options.beats),upcoming:0,score:scorer(chart)}
     room.match=null;sticks.left.kicks=sticks.right.kicks=0
    }
    if(action==='exit'){
     if(round?.band){stop();round=null}
     else if(embedded)embedded.onExit()
     else session.end().catch(()=>{})
    }
   })
   if(ended)return
   for(const hand of ['left','right']){
    const s=sticks[hand],src=sources.find(item=>item.handedness===hand&&!item.hand)
    const pose=src&&frame.getPose(src.targetRaySpace,space)
    s.group.visible=!!pose
    if(!pose){s.last=null;continue}
    const {position:p,orientation:q}=pose.transform
    root.worldToLocal(s.group.position.copy(p))
    s.group.quaternion.setFromAxisAngle(axis,-root.rotation.y).multiply(new T.Quaternion().copy(q))
    const tip=s.tip.set(0,0,-.345).applyQuaternion(s.group.quaternion).add(s.group.position)
    // Stick models stay with the hands. Convert their tips into kit coordinates.
    tip.sub(room.kit.position)
    if(s.last&&now-s.time<90&&s.last.distanceTo(tip)<.42){
     const lane=collision(s.last,tip,room.kickMode)
     if(lane>=0&&now-(s.struck??-100)>42){
      hit(lane,hand,src.gamepad,Math.min(1,.59+155*(s.last.y-tip.y)/Math.max(1,now-s.time)))
      s.struck=now
     }
    }
    s.last??=new T.Vector3();s.last.copy(tip);s.time=now
   }
   room.beaters.forEach((beater,i)=>{
    const age=now-sticks[i?'right':'left'].at
    // Positive rotation retracts the mallet toward the drummer.
    beater.rotation.x=age<20 ? -.214 : .34-.554*Math.exp(-(age-20)/52)*Math.cos((age-20)/46)
   })
   faces.forEach(({rim,cymbal,head,at},i)=>{
    const age=now-at
    rim.material.color.set(age<88?'white':colors[i])
    if(cymbal)head.rotation.z=(i===0 ? .039 : i===7 ? .068 : .123)*Math.exp(-age/190)*Math.sin(age/24)
   })
   const clock=elapsed()
   const playing=!!round?.band
   room.show.update(now,clock,playing)
   // Keep the upper edge below the film and the hit row above the rack toms.
   if(playing)room.screen.scale.set(.70,.53,1)
   else room.screen.scale.setScalar(.82)
   room.screen.position.set(0,playing ? -.128 : .014,-1.75)
   room.screen.rotation.x=playing ? -.075 : 0
   if(now-lastDraw>=(playing?23:48)){draw(room,chart,now,round,clock);lastDraw=now}
   if(!ended)renderer.render(scene,camera)
  }
  if(embedded)return {frame:render,dispose,suspend(){input.reset();center=true;stop();round=null},scene,room}
  renderer.setAnimationLoop((now,frame)=>{
   try{render(now,frame)}catch(err){console.error(err);session.end().catch(()=>{});renderer.setAnimationLoop(null)}
  })
 }catch(err){
  if(!embedded)await session.end().catch(()=>{})
  if(!ended)dispose()
  throw err
 }
}
