import {worldTable} from './vr-world.js'
import {cockpit} from './cockpit.js'
import {headsetRoom} from './vr-room.js'
import * as T from './three.js'
import {plans,defs,assemble,P} from './parts.js'
import {batch,track3D,lights,clean} from './track.js'
import {measure,initial,clamp} from './physics.js'
import {advance,empty,readout} from './drive.js'
export async function enterXR(api){
 if(!navigator.xr)throw Error('Ouvre MécaFab dans le navigateur du casque pour utiliser la VR.')
 const session=await navigator.xr.requestSession('immersive-vr',{optionalFeatures:['local-floor','hand-tracking']})
 let renderer,scene,rig,cam,finished=false,world,menu,model,stage='home',inputs=[],last=0,page=0,partsPage=0,current=api.plan,sel=-1,vrstate,veh,building=false,delay=0,prevA=false,prevB=false
 let table,handInfo={},cabin,prevX=false,prevY=false,firstPerson=true,view,drawRoom,net=null,quitRace,rank,holdB=0
 const db=api.db,slot=()=>db.slots[db.slot],parts=()=>current<0?slot():plans[current][3]
 if(current<0)sel=slot().length-1
 const dispose=()=>{
 if(finished)return
 finished=true;renderer?.setAnimationLoop(null)
 if(view)api.friends.detach(view)
 table?.dispose();if(scene)clean(scene);renderer?.dispose();api.done(current,building)
 }
 session.addEventListener('end',dispose,{once:true})
 try{
 renderer=new T.WebGLRenderer({antialias:true,alpha:false})
 renderer.xr.enabled=true;renderer.xr.setReferenceSpaceType('local')
 renderer.xr.setFramebufferScaleFactor(.88)
 renderer.xr.getController(0);renderer.xr.getController(1)
 await renderer.xr.setSession(session)
 scene=new T.Scene();lights(scene);rig=new T.Group();cam=new T.PerspectiveCamera(70,1,.045,1200);rig.add(cam);scene.add(rig)
 const cv=document.createElement('canvas');cv.width=1600;cv.height=920
 const ctx=cv.getContext('2d'),tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace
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
 let c=renderer.xr.getController(i);c.userData.handIndex=i;rig.add(c)
 let line=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3(0,0,-1)]),new T.LineBasicMaterial({color:0x1960f0}))
 let dot=new T.Mesh(new T.SphereGeometry(.016,12,8),new T.MeshBasicMaterial({color:0xff9b19,depthTest:false}))
 dot.renderOrder=5;scene.add(dot);c.add(line);inputs.push({c,dot,line})
 c.addEventListener('selectstart',()=>{if(stage==='test'||performance.now()<delay)return;let h=cursor(c,true);if(table)delay=performance.now()+180;if(h?.btn){delay=performance.now()+220;notice='';h.btn.fn()}})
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
 function modelView(ps,ghost=-1,selected=-1){
 if(model)clean(model)
 if(!ps.length){model=null;return}
 let src=assemble(ps)
 if(selected>=0&&src.children[selected])src.children[selected].traverse(m=>{if(m.isMesh)m.c=0xffb218})
 let target
 if(ghost>=0){let g=src.children[ghost];g.removeFromParent();target=batch(g);target.material=new T.MeshBasicMaterial({color:0x2781ff,transparent:true,opacity:.46})}
 const solid=batch(src),holder=new T.Group();holder.add(solid);if(target)holder.add(target)
 let bound=new T.Box3().setFromObject(holder),extent=bound.getSize(new T.Vector3())
 holder.position.copy(bound.getCenter(new T.Vector3())).negate()
 model=new T.Group();model.add(holder);model.scale.setScalar(.69/Math.max(extent.x,extent.y*1.25,extent.z,1))
 model.position.set(0,.112,-1.76);rig.add(model)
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
 function visit(shared=null,done=null){
  stage='table'
  menu.position.set(0,.012,-1.4);menu.scale.setScalar(.583);menu.material.depthTest=false;menu.renderOrder=3
  function clearTable(){
   table?.dispose();table=null;stage='home'
   menu.position.set(0,0,-2.23);menu.scale.setScalar(1);menu.material.depthTest=true;menu.renderOrder=0
  }
  table=worldTable(scene,{button,text,rect,refresh,shared,exit(){clearTable();done?.()},
   invite(){clearTable();enterFriends(true)}
  })
  refresh()
  return clearTable
 }
 function refresh(){
 if(model)clean(model);model=null;boxes=[]
 ctx.clearRect(0,0,1600,920)
 if(table){table.toolbar();tex.needsUpdate=true;return}
 rect(0,0,1600,920,'#e4f1ff')
 if(stage==='online'){drawRoom();tex.needsUpdate=true;return}
 const name=current<0?'Atelier '+(db.slot+1):plans[current][0],ps=parts()
 const close=()=>session.end()
 function home(){building=false;stage='home';refresh()}
 function test(){
 veh=measure(ps)
 if(veh.problems.length){notice=veh.problems[0];refresh();return}
 stage='ready';refresh()
 }
 if(stage==='list'){
 text('MécaFab   •   Les 20 plans',800,64,57)
 for(let i=0;i<10;i++){
 let j=page*10+i
 button((db.won.includes(j)?'★ ':'')+plans[j][0],60+i%2*756,140+Math.floor(i/2)*123,728,()=>{current=j;home()},false,105)
 }
 button('Retour',60,785,448,home);button('Page '+(page?1:2),540,785,520,()=>{page=1-page;refresh()},true)
 button('Quitter la VR',1090,785,445,close)
 }else if(stage==='catalog'){
 text('Choisis une pièce',800,67,49)
 Object.keys(defs).slice(12*partsPage,12*partsPage+12).forEach((t,i)=>{
 button(defs[t][0],55+(i%3)*500,160+Math.floor(i/3)*146,478,()=>{
 const q=P(t);q.y=slot().length?Math.max(...slot().map(p=>p.y))+.69:0;slot().push(q);sel=slot().length-1;api.save();home()
 },false,120)
 })
 button('Retour',55,785,474,home);button('Suite  ·  '+(partsPage+1)+' / 3',555,785,480,()=>{partsPage=(partsPage+1)%3;refresh()},true)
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
 }else{
 text(name,800,67,52)
 button('Plans',33,26,225,()=>{stage='list';page=Math.floor(Math.max(0,current)/10);refresh()})
 button('Quitter',1344,26,225,close)
 const progress=current<0?0:db.counts[current]
 modelView(building?ps.slice(0,progress+1):ps,building?progress:-1,current<0?sel:-1)
 if(building){
 const part=ps[progress],want=part.t
 text(notice||'Étape '+(progress+1)+' / '+ps.length+'   •   Trouve la pièce bleue',800,602,38)
 const keys=Object.keys(defs).filter(t=>t!==want)
 const choices=[keys[(progress*5)%keys.length],keys[(progress*5+7)%keys.length]]
 choices.splice((progress*7+current)%3,0,want)
 choices.forEach((t,i)=>button(defs[t][0],55+i*500,674,476,()=>{
 if(t!==want){notice='Essaie encore !';refresh();return}
 db.counts[current]++
 if(db.counts[current]===ps.length){building=false;if(!db.won.includes(current))db.won.push(current);notice='Bravo !'}
 api.save();refresh()
 },true))
 button('Indice',55,788,475,()=>{notice='Cherche « '+defs[want][0]+' »';refresh()});button('Retour',1055,788,475,home)
 }else if(current>=0){
 const ready=progress===ps.length,kind=plans[current][2],vehicle=['roule','vole'].includes(kind)
 text(notice||'Vise et pince ou utilise la gâchette   •   Manche gauche pour tourner',800,606,37)
 button(ready?'Reconstruire':progress?'Continuer':'Construire',44,677,493,()=>{if(ready)db.counts[current]=0;building=true;api.save();refresh()},true)
 button('Bac à sable',550,677,493,()=>{current=-1;sel=slot().length-1;home()})
 if(vehicle)button(ready?'Piloter':'Essai démo',1056,677,493,test,true)
 button('Entre amis',44,795,493,enterFriends,true)
 button('Mon monde',550,795,493,visit,true)
 if(ready)button('Copier au bac',1056,795,493,()=>{let k=db.slots.findIndex(a=>!a.length);if(k<0){notice='Aucun atelier vide';refresh();return}db.slots[k]=structuredClone(ps);db.slot=k;current=-1;sel=0;api.save();home()})
 }else{
 const q=ps[sel]
 text(notice||(q?defs[q.t][0]+'  ·  '+(sel+1)+' / '+ps.length:'Ajoute ta première pièce'),800,564,38,'#102b54',790)
 button('Atelier '+(db.slot+1),30,161,324,()=>{db.slot=(db.slot+1)%3;sel=slot().length-1;api.save();refresh()})
 button('Ajouter',30,279,324,()=>{stage='catalog';refresh()},true)
 button('Entre amis',1240,161,324,enterFriends,true)
 button('Mon monde',30,515,324,visit,true)
 if(q){
 button('Sélection',30,397,324,()=>{sel=(sel+1)%ps.length;refresh()})
 button('Essai',1240,515,324,test,true)
 button('Retirer',1240,279,324,()=>{ps.splice(sel,1);sel=Math.min(ps.length-1,sel);api.save();refresh()})
 button('Couleur',1240,397,324,()=>{let colors=[0xf23927,0x1862e4,0xffb617,0x12b981,0xf2f6ff];q.c=colors[(colors.indexOf(q.c)+1)%colors.length];api.save();refresh()})
 ;['x','y','z'].forEach((k,i)=>[-1,1].forEach((d,j)=>button(k.toUpperCase()+(d===1?' +':' −'),44+(2*i+j)*253,631,232,()=>{q[k]+=d*.345;api.save();refresh()})))
 ;['rx','ry','rz'].forEach((k,i)=>button('Tourner '+k[1].toUpperCase(),44+i*505,759,484,()=>{q[k]+=Math.PI/2;api.save();refresh()}))
 }
 }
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
 renderer.setAnimationLoop((t,xrFrame)=>{
 const dt=clamp((t-last)/1000,0,.09);last=t
 let l,r
 const sources=[null,null]
 for(const src of session.inputSources){
  const i=src.handedness==='left'?0:src.handedness==='right'?1:-1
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
 }else if(model){
 yaw+=axis(l,2)*dt*2;pitch=clamp(pitch+axis(l,3)*dt*1.4,-1,1)
 model.rotation.set(pitch,-yaw,0,'XYZ')
 }
 prevA=A;prevB=B;prevX=X;prevY=Y
 rig.updateMatrixWorld(true)
 for(let {c,line,dot} of inputs){
 line.visible=stage!=='test';dot.visible=false
 if(!c.visible&&table)table.point(null,c.userData.handIndex)
 if(c.visible&&line.visible){let h=cursor(c);line.scale.z=h?origin.distanceTo(h.p):2.4;if(h){dot.visible=true;dot.position.copy(h.p);dot.material.color.setHex(h.btn?0xff8a00:0x286bf4)}}
 }
 renderer.render(scene,cam)
 })
 }catch(e){await session.end().catch(()=>{});dispose();throw e}
}
