import {fit,handIndex} from './hand-fit.js'
import {workbench} from './bench.js'
import {worldTable} from './vr-world.js'
import {cockpit} from './cockpit.js'
import {headsetRoom} from './vr-room.js'
import * as T from './three.js'
import {plans,assemble,section} from './parts.js'
import {batch,track3D,lights,clean} from './track.js'
import {measure,initial,clamp} from './physics.js'
import {advance,empty,readout} from './drive.js'
export async function enterXR(api){
 if(!navigator.xr)throw Error('Ouvre MécaFab dans le navigateur du casque pour utiliser la VR.')
 const host=api.host
 const session=host?.session??await navigator.xr.requestSession('immersive-vr',{optionalFeatures:['local-floor','hand-tracking']})
 let renderer,scene,rig,cam,finished=false,world,menu,model,stage='home',inputs=[],last=0,page=0,current=api.plan,vrstate,veh,building=false,delay=0,prevA=false,prevB=false
 let table,handInfo={},cabin,prevX=false,prevY=false,firstPerson=true,view,drawRoom,net=null,quitRace,rank,holdB=0
 const db=api.db,slot=()=>db.slots[db.slot],parts=()=>current<0?slot():plans[current][3]
 let bench,preview=!!api.preview,settings=false,adjusting=false,side=2,angles=false,stepSize=5
 fit.restore(db.controllerFit)
 const dispose=()=>{
 if(finished)return
 finished=true;session.removeEventListener('end',dispose)
 if(!host)renderer?.setAnimationLoop(null)
 if(view)api.friends.detach(view)
 bench?.dispose();table?.dispose();if(scene)clean(scene);if(!host)renderer?.dispose();api.done(current,building)
 }
 session.addEventListener('end',dispose,{once:true})
 try{
 const close=host?api.back:()=>session.end()
 if(host){renderer=host.renderer;host.dispose=dispose}
 else{
 renderer=new T.WebGLRenderer({antialias:true,alpha:false})
 renderer.xr.enabled=true;renderer.xr.setReferenceSpaceType('local')
 renderer.xr.setFramebufferScaleFactor(1)
 }
 const control=i=>host?host.controls[i]:renderer.xr.getController(i)
 // WebXR assigns controller slots by connection order, not handedness.
 for(let i=0;i<2;i++){
  const c=control(i)
  c.userData.handIndex=i
  c.addEventListener('connected',e=>{
   const index=handIndex(e.data)
   c.userData.handIndex=index<0?i:index
  })
 }
 if(!host)await renderer.xr.setSession(session)
 let foveation=.25,framesSampled=0,late=0
 renderer.xr.setFoveation?.(foveation)
 scene=new T.Scene();lights(scene);rig=new T.Group();cam=new T.PerspectiveCamera(70,1,.045,1200);rig.add(cam);scene.add(rig)
 const cv=document.createElement('canvas');cv.width=1600;cv.height=920
 const ctx=cv.getContext('2d'),tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
 menu=new T.Mesh(new T.PlaneGeometry(2.94,1.691),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,toneMapped:false}))
 menu.position.set(0,0,-2.23);rig.add(menu)
 // Upload only a small strip for the dashboard during a race.
 const strip=document.createElement('canvas');strip.width=1152;strip.height=160
 const dashboard=strip.getContext('2d'),map=new T.CanvasTexture(strip)
 map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=false;map.minFilter=T.LinearFilter
 const hudPanel=new T.Mesh(new T.PlaneGeometry(2.16,.30),new T.MeshBasicMaterial({map,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,fog:false}))
 hudPanel.renderOrder=10;hudPanel.position.set(0,.63,-2.25);hudPanel.visible=false;rig.add(hudPanel)
 let boxes=[],yaw=-.62,pitch=.22,notice=''
 const ray=new T.Raycaster(),dir=new T.Vector3(),origin=new T.Vector3()
 function cursor(c,click=false){
 c.getWorldPosition(origin);dir.set(0,0,-1).applyQuaternion(c.getWorldQuaternion(new T.Quaternion()))
 ray.set(origin,dir)
 const hit=ray.intersectObject(menu,false)[0]
 if(table&&(!hit||(1-hit.uv.y)*cv.height>488)){
  const p=table.point(ray.ray,c.userData.handIndex,click)
  if(p)return {p}
  return null
 }
 if(table)table.point(null,c.userData.handIndex)
 if(!hit)return null
 let x=hit.uv.x*cv.width,y=(1-hit.uv.y)*cv.height
 return {p:hit.point,btn:boxes.find(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h)}
 }
 for(let i=0;i<2;i++){
 let c=control(i);rig.add(c)
 let line=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3(0,0,-1)]),new T.LineBasicMaterial({color:0x1960f0}))
 let dot=new T.Mesh(new T.SphereGeometry(.016,12,8),new T.MeshBasicMaterial({color:0xff9b19,depthTest:false}))
 dot.renderOrder=5;scene.add(dot);c.add(line);inputs.push({c,dot,line})
 c.addEventListener('selectstart',e=>{
  const side=handIndex(e.data)
  if(side>=0)c.userData.handIndex=side
  const index=c.userData.handIndex
  if(stage==='test'||performance.now()<delay||table?.touch.near(index)||bench?.active&&(bench.busy||bench.near(index)))return
  const h=cursor(c,true)
  if(table)delay=performance.now()+180
  if(h?.btn){delay=performance.now()+220;notice='';h.btn.fn()}
 })
 }
 function text(str,x,y,size=42,color='#102b54',max=1480){
 ctx.fillStyle=color;ctx.font='900 '+size+'px Round, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(str,x,y,max)
 }
 function rect(x,y,w,h,color){
 ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,25);ctx.fill()
 }
 function button(label,x,y,w,fn,accent=false,h=92){
 rect(x,y,w,h,accent?'#1d63f1':'#f9fcff');text(label,x+w*.5,y+h*.5,37,accent?'white':'#193455',w-20);boxes.push({x,y,w,h,fn})
 }
 function modelView(ps){
  if(model)clean(model)
  if(!ps.length){model=null;return}
  const solid=batch(assemble(ps)),holder=new T.Group();holder.add(solid)
 let bound=new T.Box3().setFromObject(holder),extent=bound.getSize(new T.Vector3())
 holder.position.copy(bound.getCenter(new T.Vector3())).negate()
 model=new T.Group();model.add(holder);model.scale.setScalar(.69/Math.max(extent.x,extent.y*1.25,extent.z,1))
 model.position.set(0,.112,-1.76);rig.add(model)
 }
 bench=workbench(scene,{db,save:api.save,tone:api.tone,redraw:refresh,finish(){
  building=false;preview=false;notice='';refresh()
 }})
 function dock(){
  if(!bench?.active)return
  rig.add(menu);menu.position.set(0,0,-2.23);menu.scale.setScalar(1)
  bench.hide();settings=false
 }
 const groups=[]
 for(let d of [1,2,3]){
  const ids=plans.map((p,i)=>p[1]===d?i:-1).filter(i=>i>=0)
  while(ids.length)groups.push(ids.splice(0,10))
 }
 const panelPage=groups.length
 groups.push(plans.flatMap((p,i)=>p[2]==='structure'?[i]:[]))
 function displayBench(){
  const free=current<0,progress=free?slot().length:db.counts[current]
  const ready=!free&&progress===parts().length
  const mode=free?'free':ready?'complete':preview?'preview':'guide'
  building=mode==='guide'
  bench.load(current,mode)
  bench.frame.add(menu)
  menu.scale.setScalar(.397);menu.position.set(0,-.056,-1.08)
  const title=free?'Bac à sable   /   Atelier '+(db.slot+1):plans[current][0]
  const decor=!free&&plans[current][2]==='decor'
  const structure=!free&&plans[current][2]==='structure'
  const step=bench.pending?'Fixation':free?progress+' pièces':ready?'Terminé':preview?'Aperçu':'Étape '+(progress+1)+' / '+parts().length
  const pending=bench.pending
  rect(9,12,1582,537,'#102b49')
  rect(28,30,300,72,'#ffcb3f')
  if(adjusting){
   const values=fit.snapshot(),unit=angles?'°':' mm'
   const read=i=>values[i].slice(angles?3:0,angles?6:3).join(' / ')
   text('MANETTES',178,67,40,'#122b43',273)
   text(angles?'Inclinaison · Direction · Roulis':'Droite · Haut · Vers toi',805,68,46,'white',865)
   text('Pas de '+stepSize+unit,1409,70,36,'#66ecd2',314)
   text('Gauche  '+read(0)+unit+'       •       Droite  '+read(1)+unit,800,157,41,'#f0f7ff',1510)
  }else{
   text('MÉCAFAB',178,67,43,'#122b43',273)
   text(building&&section(plans[current],progress)?section(plans[current],progress):title,803,68,49,'white',870)
   text(step,1409,70,36,'#66ecd2',314)
   text(notice||bench.message(),800,157,39,notice?'#ffd079':'#f0f7ff',1510)
  }
  const b=(label,i,row,fn,accent=false,total=5)=>{
   const w=1540/total
   button(label,30+i*w,219+105*row,w-12,()=>{notice='';fn();if(stage==='home'&&bench.active)refresh()},accent,86)
  }
  if(adjusting){
   for(const [i,label] of ['Gauche','Droite','Les deux'].entries())b(label,i,0,()=>side=i,side===i)
   b('Position',3,0,()=>angles=false,!angles)
   b('Angles',4,0,()=>angles=true,angles)
   const labels=angles?['Incliner ↓','Incliner ↑','Tourner ←','Tourner →','Roulis ↻','Roulis ↺']:['Gauche ←','Droite →','Bas ↓','Haut ↑','Éloigner','Approcher']
   labels.forEach((label,i)=>{
    const axis=(i>>1)+(angles?3:0)
    const sign=(i%2?1:-1)*(axis===4?-1:1)
    b(label,i,1,()=>fit.change(side,axis,sign*stepSize),false,6)
   })
   b(stepSize===5?'Pas fin':'Pas large',0,2,()=>stepSize=6-stepSize,false,4)
   b('Remise à zéro',1,2,()=>fit.change(side,-1,0),false,4)
   b('Annuler',2,2,()=>{fit.restore(db.controllerFit);adjusting=false},false,4)
   b('Enregistrer',3,2,()=>{
    db.controllerFit=fit.snapshot();api.save();adjusting=false;settings=false
    notice=''
   },true,4)
   return
  }
  if(settings){
   b('Plus haut',0,0,()=>bench.configure(0,.035))
   b('Plus bas',1,0,()=>bench.configure(0,-.035))
   b('Rapprocher',2,0,()=>bench.configure(.035,0))
   b('Éloigner',3,0,()=>bench.configure(-.035,0))
   b('Recentrer',4,0,()=>bench.center(),true)
   b('Régler les mains',0,1,()=>{adjusting=true;side=2;angles=false;stepSize=5},true,3)
   text('Manettes vers l’avant, ajuste chaque gant avec la gâchette.',1050,368,34,'#87e8fc',978)
   b('Zoom −',0,2,()=>bench.zoom(-.125))
   text(bench.size,481,473,40,'white',270)
   b('Zoom +',2,2,()=>bench.zoom(.125))
   b('Tourner',3,2,()=>bench.turn(1))
   b('Retour',4,2,()=>settings=false,true)
   return
  }
  if(bench.busy){
   text(pending?'Le cliquet garde chaque tour. Tu peux relâcher et reprendre le tournevis.':'Relâche la pièce au-dessus du plateau.',800,320,39,'#86efcf')
   return
  }
  function list(){stage='list';page=structure?panelPage:Math.max(0,groups.findIndex(g=>g.includes(current)));refresh()}
  function tryOut(){
   veh=measure(parts())
   if(veh.problems.length){notice=veh.problems[0];return}
   stage='ready';refresh()
  }
  const previous=()=>{bench.undo()}
  if(!pending){
   b('Plans',0,0,list)
   if(free)b('Atelier '+(db.slot+1)+'  ›',1,0,()=>{db.slot=(db.slot+1)%3;api.save()})
   else b('Bac à sable',1,0,()=>{current=-1;preview=false})
   b('Entre amis',2,0,()=>enterFriends())
   b('Mon monde',3,0,()=>visit())
   b(host?'Galerie':'Quitter',4,0,close)
  }else{
   b('Annuler la pose',0,0,previous,false,3)
   b('Table et mains',1,0,()=>settings=true,false,3)
   b(host?'Galerie':'Quitter',2,0,close,false,3)
  }
  if(pending){
   text('Une vis mal serrée reste à faire. Seules les pièces fixées sont sauvegardées.',800,385,35,'white')
   return
  }
  if(free){
   b('‹ Bacs',0,1,()=>bench.change(-1))
   b('Bacs '+(bench.page+1)+'/'+bench.pages+' ›',1,1,()=>bench.change(1),true)
   b(bench.tint,2,1,()=>bench.paint())
   b('Annuler',3,1,previous)
   if(progress&&slot().some(p=>['wheel','small','tire','prop','wing','body','base'].includes(p.t)))b('Essai',4,1,tryOut,true)
   else if(progress)b(bench.motion?'Arrêter':'Animer',4,1,()=>bench.animate())
   b(bench.filtered?'Toutes':'Plaquettes',0,2,()=>bench.plates(),bench.filtered)
   b('Angle '+bench.angle+'°',1,2,()=>bench.rotate())
   b('Trou · '+bench.anchor,2,2,()=>bench.shift())
   b('Rétablir',3,2,()=>bench.redo())
  }else if(ready||preview){
   b(ready?'Reconstruire':progress?'Continuer':'Construire',0,1,()=>{
    if(ready){db.counts[current]=0;api.save()}
    preview=false
   },true)
   if(decor){if(ready)b('Placer',1,1,()=>visit(null,null,plans[current][5]),true)}
   else if(structure)b('Zoom +',1,1,()=>bench.zoom(.125))
   else b(bench.motion?'Arrêter':'Animer',1,1,()=>bench.animate())
   if(['roule','vole'].includes(plans[current][2]))b(ready?'Piloter':'Essai démo',2,1,tryOut,true)
   if(ready&&!decor)b('Copier au bac',3,1,()=>{
    const k=db.slots.findIndex(a=>!a.length)
    if(k<0){notice='Aucun atelier vide';return}
    db.slots[k]=structuredClone(parts());db.slot=k;current=-1;preview=false;api.save()
   })
   b('Tourner',4,1,()=>bench.turn(1))
   text(ready&&decor?'Vise un espace libre dans Mon monde pour installer le décor.':ready&&structure?'Montage vissé. Tourne le plateau pour examiner les deux faces.':ready?'Actionne le mécanisme ou choisis un autre plan.':'Aperçu du modèle complet · ta progression reste enregistrée.',628,473,34,'#8ceadf',1155)
  }else{
   b('Tourner ‹',0,1,()=>bench.turn(-1))
   b('Tourner ›',1,1,()=>bench.turn(1))
   b('Annuler',2,1,previous)
   b('Aperçu',3,1,()=>preview=true)
   b('Aide',4,1,()=>settings=true,true)
   text('Serre le bouton latéral ou pince avec deux doigts. Prends une pièce dans les bacs.',625,473,33,'#88f8dd',1175)
  }
  b('Table et mains',4,2,()=>settings=true)
 }
 view=headsetRoom({
  button,rect,text,preview:ps=>modelView(ps),
  show(draw){if(finished)return;stage='online';drawRoom=draw;refresh()},
  home(){if(finished)return;stage='home';notice='';delay=performance.now()+350;refresh()},
  edit(shared,done){return visit(shared,done)},
  race(ps,round,quit){
   net=round;quitRace=quit;net.stop=resetTrack
   veh=measure(ps);launch(ps)
  }
 })
 function enterFriends(fromWorld=false){
  building=false
  if(!api.friends.attach(view,parts(),!!api.fromLobby,fromWorld)){
   notice='Le salon a fermé. Rejoins tes amis avec leur code.';refresh()
  }
  api.fromLobby=false
 }
 if(host)host.join=()=>enterFriends(true)
 function visit(shared=null,done=null,blueprint=null){
  dock()
  stage='table'
  menu.position.set(0,.012,-1.4);menu.scale.setScalar(.583);menu.material.depthTest=false;menu.renderOrder=3
  function clearTable(){
   table?.dispose();table=null;stage='home'
   menu.position.set(0,0,-2.23);menu.scale.setScalar(1);menu.material.depthTest=true;menu.renderOrder=0
  }
  table=worldTable(scene,{button,text,rect,refresh,shared,blueprint,exit(){clearTable();done?.()},
   invite(){clearTable();enterFriends(true)}
  })
  refresh()
  return clearTable
 }
 function refresh(){
 if(model)clean(model);model=null;boxes=[]
 ctx.clearRect(0,0,1600,920)
 if(stage==='home'){displayBench();tex.needsUpdate=true;return}
 dock()
 if(table){table.toolbar();tex.needsUpdate=true;return}
 rect(0,0,1600,920,'#e4f1ff')
 if(stage==='online'){drawRoom();tex.needsUpdate=true;return}
 function home(){building=false;stage='home';refresh()}

 if(stage==='list'){
 const pages=groups.length
 text('Plans '+(page+1)+' / '+pages,159,65,44)
 button('Plaquettes',318,15,287,()=>{page=panelPage;refresh()},page===panelPage,95)
 button('Moyen · 40–60',625,15,408,()=>{page=groups.findIndex(g=>plans[g[0]][1]===2);refresh()},false,95)
 button('Décors · 100+',1060,15,460,()=>{page=groups.findIndex(g=>plans[g[0]][1]===3);refresh()},true,95)
 for(const [i,j] of groups[page].entries()){
 button((db.won.includes(j)?'★ ':'')+plans[j][0]+' · '+plans[j][3].length+' p.',60+i%2*756,140+Math.floor(i/2)*123,728,()=>{current=j;preview=true;stage='home';refresh()},false,105)
 }
 button('Retour',60,785,448,home);button('‹',540,785,240,()=>{page=(page+pages-1)%pages;refresh()});button('›',800,785,240,()=>{page=(page+1)%pages;refresh()},true)
 button(host?'Retour aux jeux':'Quitter la VR',1090,785,445,close)
 }else if(stage==='ready'){
 text(veh.air?'Vol d’essai':'Essai sur circuit',800,83,58)
 text('Serre les boutons latéraux ou pince les poignées quand les points sont verts.',800,184,35)
 text(veh.air?'Tourne le manche, tire pour monter et pousse pour descendre.':'Tourne le volant à une ou deux mains. Les joysticks restent disponibles.',800,252,35)
 text('Gâchettes droite et gauche pour accélérer et freiner   •   A pour repartir   •   B pour sortir',800,320,32)
 text('Mains nues   •   Deux prises pour accélérer, aucune pour freiner.',800,387,34)
 text('Pince à hauteur des yeux 1 s   •   Gauche pour sortir, droite pour repartir',800,445,31)
 button(firstPerson?(veh.air?'Vue cockpit':'Vue au volant'):'Vue extérieure',68,490,478,()=>{firstPerson=!firstPerson;refresh()},true)
 text('X pour changer de vue   •   Y pour recentrer',1040,535,37,'#14345c',920)
 text(veh.air?'Vitesse de décollage   '+Math.ceil(veh.stall*3.6)+' km/h':'Ralentis avant les virages',800,651,38,'#1065e8')
 button('Retour',130,725,550,home);button('Départ',724,725,735,launch,true)
 }
 tex.needsUpdate=true
 }
 function setCamera(value){
  firstPerson=value;cabin.setView(value)
  if(value){
   cabin.seat.add(hudPanel)
   hudPanel.position.set(0,-.184,-.631);hudPanel.scale.setScalar(.337)
  }else{
   rig.add(hudPanel);hudPanel.position.set(0,.63,-2.25);hudPanel.scale.setScalar(1)
  }
  hudPanel.material.depthTest=value
  hudPanel.material.transparent=!value
  hudPanel.material.needsUpdate=true
 }
 function launch(ps=parts()){
  if(model)clean(model);model=null
  handInfo={};stage='test';boxes=[];vrstate=initial(veh);holdB=0
  rank=net?.sync(vrstate,0)
  cabin=cockpit(ps,veh.air)
  world=track3D(scene,ps,veh,vrstate,net?.others,cabin,net?.shared)
  setCamera(firstPerson)
  delay=performance.now()+500;menu.visible=false;hudPanel.visible=true;hud()
 }
 function resetTrack(){
  rig.add(hudPanel);cabin=null
  world?.dispose();world=null;net=null;rank=null;quitRace=null;holdB=0
  rig.position.set(0,0,0);rig.rotation.set(0,0,0)
  menu.visible=true;hudPanel.visible=false;delay=performance.now()+350
 }
 function back(){
  resetTrack();stage='home';refresh()
 }
 function hud(){
  const s=vrstate,r=readout(veh,s),d=dashboard
  d.clearRect(0,0,1152,160);d.fillStyle='#102b54ed'
  d.beginPath();d.roundRect(0,0,1152,160,30);d.fill()
  d.textAlign='center';d.textBaseline='middle'
  d.font='900 46px Round, sans-serif';d.fillStyle='#ffffff'
  const pos=net?.ride?'Balade  •  ':rank?rank.position+(rank.position===1?'er':'e')+' / '+rank.names.length+'   •   ':''
  d.fillText(pos+r.speed+' km/h   '+(veh.air?r.alt+' m   ':'')+r.score+'   •   '+s.time.toFixed(1)+' s',576,47,1100)
  d.font='900 36px Round, sans-serif';d.fillStyle='#ffdd75'
  const info=net?.ride?'B 1 s pour le salon   •   A pour repartir':r.info+(s.time?'   '+r.dist+' m':'')
  const hint=handInfo.hint|| (holdB?'Quitter dans '+Math.ceil((1-holdB)*10)/10+' s':rank?.note||s.ended||info)
  if(firstPerson){
   d.fillText(hint,576,112,1104)
  }else d.fillText(hint+(net?(rank?.note||holdB?'':'   •   Maintiens B pour quitter'):'   •   A  Repartir    B  Atelier'),576,112,1104)
  map.needsUpdate=true
 }
 let lastHud=0
 if(api.fromLobby)enterFriends()
 else refresh()
 const frame=(t,xrFrame)=>{
 const dt=clamp((t-last)/1000,0,.09);last=t
 // Conserver les petites pièces nettes au centre, en adaptant la périphérie.
 if(dt>0 && dt<.09 && session.visibilityState==='visible'){
  if(dt>1.35/(session.frameRate||72))late++
  if(++framesSampled>=120){
   const next=late>=8?Math.min(.75,foveation+.125):late<=1?Math.max(.125,foveation-.125):foveation
   if(next!==foveation)renderer.xr.setFoveation?.(foveation=next)
   framesSampled=late=0
  }
 }
 let l,r
 const sources=[null,null]
 for(const src of session.inputSources){
  const i=handIndex(src)
  if(i>=0&&(!sources[i]||!src.hand))sources[i]=src
 }
 if(!sources[0]?.hand)l=sources[0]?.gamepad
 if(!sources[1]?.hand)r=sources[1]?.gamepad
 const axis=(p,j)=>{let v=p?.axes[j]||0;return Math.abs(v)>.13?v:0}
 const A=r?.buttons[4]?.pressed,B=r?.buttons[5]?.pressed
 const X=l?.buttons[4]?.pressed,Y=l?.buttons[5]?.pressed
 if(stage==='test'){
 holdB=net&&B?holdB+dt:0
 if(net&&holdB>=1)quitRace()
 else if(!net&&B&&!prevB)back()
 else{
 if(X&&!prevX)setCamera(!firstPerson)
 if(!firstPerson&&sources.some(src=>src?.hand)&&!l&&!r)setCamera(true)
 if(A&&!prevA){if(net?.shared)net.reset();else if(!net)vrstate=initial(veh)}
 const recenter=Y&&!prevY
 const space=renderer.xr.getReferenceSpace?.()
 const pose=firstPerson&&(recenter||cabin.needsOrigin)&&space&&xrFrame?.getViewerPose(space)?.transform
 cabin.calibrate(pose,recenter)
 handInfo={}
 let controls=empty()
 if(performance.now()>delay&&(!session.visibilityState||session.visibilityState==='visible')){
 controls.gas=r?.buttons[0]?.value||0;controls.brake=l?.buttons[0]?.value||0
 controls.turn=axis(l,2);controls.pull=axis(r,3)
 if(firstPerson)handInfo=cabin.hands.read(sources,xrFrame,space,dt,controls,vrstate.speed)
 if(handInfo.fire==='quit'){if(net)quitRace();else back();return}
 if(handInfo.fire==='restart'){if(net?.shared)net.reset();else if(!net)vrstate=initial(veh)}
 }else cabin.hands.reset()
 if(net){
  net.control(controls);rank=net.sync(vrstate,dt)
 }else advance(veh,vrstate,controls,dt)
 world.update(vrstate,rig,true)
 cabin.update(rig,controls,dt,null,false,vrstate.speed,handInfo.n>0)
 if(t-lastHud>90){lastHud=t;hud()}
 }
 }else if(table){
  table.touch.update(sources,xrFrame,renderer.xr.getReferenceSpace?.(),Y&&!prevY,!session.visibilityState||session.visibilityState==='visible')
 }else if(bench.active){
  bench.update(sources,xrFrame,renderer.xr.getReferenceSpace?.(),dt,Y&&!prevY,axis(l,2),!session.visibilityState||session.visibilityState==='visible',settings)
 }else if(model){
 yaw+=axis(l,2)*dt*2;pitch=clamp(pitch+axis(l,3)*dt*1.4,-1,1)
 model.rotation.set(pitch,-yaw,0,'XYZ')
 }
 prevA=A;prevB=B;prevX=X;prevY=Y
 rig.updateMatrixWorld(true)
 if(bench.active)bench.frame.updateMatrixWorld(true)
 for(let {c,line,dot} of inputs){
 line.visible=stage!=='test'&&!table?.touch.near(c.userData.handIndex)&&!(bench.active&&(bench.busy||bench.near(c.userData.handIndex)));dot.visible=false
 if(!c.visible&&table)table.point(null,c.userData.handIndex)
 if(c.visible&&line.visible){let h=cursor(c);if(bench.active&&!h?.btn){line.visible=false;continue}line.scale.z=h?origin.distanceTo(h.p):2.4;if(h){dot.visible=true;dot.position.copy(h.p);dot.material.color.setHex(h.btn?0xff8a00:0x286bf4)}}
 }
 renderer.render(scene,cam)
 }
 if(host)host.frame=frame;else renderer.setAnimationLoop(frame)
 }catch(e){if(!host)await session.end().catch(()=>{});dispose();throw e}
}
