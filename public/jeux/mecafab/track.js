import {scenery,groundView} from './scenery.js'
import * as T from './three.js'
import {assemble} from './parts.js'
import {camera,draw,bounds,frame,V} from './engine.js'
import {C,route,rolling,clamp} from './physics.js'
const tau=Math.PI*2
export function course(air){
 let trees=[],road=[],hills=[],buoys=[]
 let rnd=177
 function rand(){rnd=rnd*16807%2147483647;return rnd/2147483647}
 let count=air?172:180
 for(let i=0;i<=count;i++){
 const [x,z,a]=air?[0,i*10-160,0]:route(i*C/count)
 let edge=(u)=>[x+u*Math.cos(a),z-u*Math.sin(a)]
 let w=air?13:8.5
 road.push({x,z,a,w,edge})
 if(i%2===0&&!air||air)for(let j of [-1,1]){
 let [tx,tz]=edge(j*(w+10+rand()*35))
 trees.push([tx,tz,3+rand()*7])
 }
 if(i%13===0){
 const j=i%2?1:-1,[bx,bz]=edge(j*60)
 buoys.push([bx,bz,17+rand()*35])
 }
 }
 for(let i=0;i<52;i++){
 const a=tau*i/52
 hills.push(air?[(i%2?1:-1)*(169+rand()*208),i*38-250,49+rand()*122]:[67+Math.sin(a)*333,66+Math.cos(a)*353,48+rand()*105])
 }
 return {trees,road,hills,buoys}
}
// Vue logicielle pour les appareils sans accélération WebGL.
export function flatView(cv,ps,v,others=[],shared=null){
 let ctx=cv.getContext('2d'),obj=assemble(ps),sprite=document.createElement('canvas'),cx=sprite.getContext('2d'),last=''
 const world=shared?{trees:[],road:[],hills:[],buoys:[]}:course(v.air),cache=new Map()
 const rivals=others.map(player=>{
   const g=assemble(player.parts),img=document.createElement('canvas')
   const c=camera(Math.PI/2,.28),b=frame(g,c)
   img.width=192;img.height=108;c.x=96;c.y=54;c.target=b.c;c.scale=Math.min(184/b.w,101/b.h)
   draw(img.getContext('2d'),g,c,192,108,1.2)
   return {player,img}
 })
 function paint(s){
 const w=cv.width,h=cv.height,F=Math.min(h*.93,w*1.13),ground=h*.395,dist=v.air?14:10
 let a=s.heading,dx=Math.cos(a),dz=Math.sin(a),alt=s.y+(v.air?4.28:3.92)+(w/h<.75?1.3:0)
 function project(x,z,y=0){
 let front=(x-s.x)*dz+(z-s.z)*dx+dist
 if(front<.8)return null
 return [w/2+F*((x-s.x)*dx-(z-s.z)*dz)/front,ground+F*(alt-y)/front,F/front]
 }
 function poly(color,p){
 if(p.some(x=>!x))return
 ctx.fillStyle=color;ctx.beginPath();for(let [x,y] of p)ctx.lineTo(x,y);ctx.closePath();ctx.fill()
 }
 function ellipse(x,y,r,t,c){ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(x,y,r,t,0,0,tau);ctx.fill()}
 let grad=ctx.createLinearGradient(0,0,0,ground);grad.addColorStop(0,'#54b1fb');grad.addColorStop(1,'#d6f6ff');ctx.fillStyle=grad;ctx.fillRect(0,0,w,h)
 for(let i=-1;i<9;i++){
 let x=(((i/8-a/tau)*3%1)+1)%1*w,y=ground*(.16+(i%4)*.145)
 ellipse(x,y,56,12,'#ffffffce');ellipse(x+12,y-10,24,17,'#ffffffbd')
 }
 ctx.fillStyle='#83ca75';ctx.fillRect(0,ground,w,h)
 for(let [x,z,ht] of world.hills){let p=project(x,z,0);if(!p)continue
 let [X,Y,k]=p;poly('#83b4c4',[[X-105*k,Y],[X,Y-ht*k],[X+105*k,Y]])
 poly('#b1d5db',[[X,Y-ht*k],[X+105*k,Y],[X+30*k,Y]])}
 const emit=[]
 if(shared)groundView(ctx,project,poly,emit,shared.map,s)
 for(let i=1;i<world.road.length;i++){
 let a=world.road[i-1],b=world.road[i],w=a.w
 let p=project(a.x,a.z)
 if(!p||p[2]<F/330)continue
 function line(l,r,color){
 let q=[a.edge(l),a.edge(r),b.edge(r),b.edge(l)].map(t=>project(...t))
 poly(color,q)
 }
 line(-w,w,'#506177');if(i%2)line(-.14,.14,'#fffbdc')
 for(let j of [-1,1]){line(j*w,j*(w+.95),i%2&&!v.air?'#f2513c':'#ffffff');line(j*(w-1),j*(w-.83),'#e6f0fe')}
 }
 for(let [x,z,ht] of world.trees){let p=project(x,z);if(!p||p[2]<F/255)continue
 let [X,Y,k]=p,d=ht*k;if(X< -d||X>w+d)continue
 emit.push([k,()=>{
 ellipse(X,Y,d*.44,d*.087,'#469c575c');ctx.fillStyle='#885333';ctx.fillRect(X-d*.053,Y-d*.36,d*.106,d*.36)
 for(let i=0;i<2;i++){let y=Y-d*(.25+.27*i),r=d*(.34-.067*i)
 poly(i?'#15996d':'#12795b',[[X-r,y],[X,y-d*.63],[X+r,y]])
 poly('#42b66b',[[X-r,y],[X,y-d*.63],[X,y]])}
 }])
 }
 for(let [x,z,y] of world.buoys){let p=project(x,z,y);if(!p||p[2]>F/25)continue;let [X,Y,k]=p
 emit.push([k,()=>{ellipse(X,Y,4*k,4.6*k,'#ff6344');ellipse(X,Y,1.85*k,4.6*k,'#ffdb63');ctx.fillStyle='#7a5136';ctx.fillRect(X-k,Y+4.7*k,2*k,1.5*k)}])}
 s.course.forEach(([x,z,a,y],i)=>{
 if(i<s.gate||i>s.gate+2)return
 let p=project(x,z,y);if(!p)return
 let [X,Y,k]=p,col=i===s.gate?'#ffb317':'#d4f5ff'
 emit.push([k,()=>{
 if(v.air){ctx.beginPath();ctx.arc(X,Y,(shared?42:11)*k,0,tau);ctx.lineWidth=k*1.1;ctx.strokeStyle=col;ctx.stroke()}
 else{
 let l=project(x-9*Math.cos(a),z+9*Math.sin(a)),r=project(x+9*Math.cos(a),z-9*Math.sin(a))
 if(!l||!r)return
 for(let [u,b,q] of [l,r]){ctx.fillStyle=col;ctx.fillRect(u-.37*q,b-7*q,.74*q,7*q)}
 let bar=(u,h)=>[u[0],u[1]-h*u[2]]
 poly(col,[bar(l,7),bar(r,7),bar(r,8.25),bar(l,8.25)])
 }
 }])
 })
 for(const {player,img} of rivals){
  const q=player.s;if(!q||q.ended)continue
  const pt=project(q.x,q.z,q.y);if(!pt)continue
  const [X,Y,scale]=pt
  if(scale>F/(dist*.66)||scale<F/220||X< -100||X>w+100)continue
  let size=Math.max(23,scale*(v.air?7.3:5.4))
  emit.push([scale,()=>{
   ctx.save()
   ctx.globalAlpha=Math.hypot(s.x-q.x,s.z-q.z,s.y-q.y)<2?.39:1
   ctx.translate(X,Y);ctx.rotate(q.bank*.75)
   ctx.drawImage(img,-size/2,-size*.49,size,size*.5625)
   ctx.restore()
   const label=player.name
   ctx.font='900 '+Math.round(clamp(w/45,15,23))+'px Round, sans-serif'
   const width=ctx.measureText(label).width+20
   ctx.fillStyle=player.color;ctx.beginPath();ctx.roundRect(X-width/2,Y-size*.52-29,width,29,9);ctx.fill()
   ctx.textAlign='center';ctx.fillStyle='#fff';ctx.fillText(label,X,Y-size*.52-8)
  }])
 }
 emit.sort((a,b)=>a[0]-b[0]);for(let [,f] of emit)f()
 let k=F/dist,px=w*.5,py=ground+F*(alt-s.y)/dist
 ellipse(px,ground+F*alt/dist,2.42*k,.54*k,'#1d364c38')
 let ang=Math.round((s.yaw*.26)*9)/9,pitch=Math.round((.26+s.pitch)*12)/12,bank=Math.round(s.bank*10)/10
 let key=[ang,pitch,bank,Math.round(k),Math.floor(s.spin*1.5)%2,v.air?Math.floor(s.time*9)%2:0].join(':')
 if(cache.has(key)){sprite=cache.get(key);last=key}
 if(key!==last){
 last=key;sprite=document.createElement("canvas");cx=sprite.getContext("2d")
 obj.children.forEach((g,i)=>{let q=ps[i]
 if(rolling.includes(q.t)||q.t==='prop'){g.rotation.set(q.rx,q.ry,q.rz,'ZYX');g.rotateZ(q.t==='prop'?s.time*29:s.spin)}
 })
 obj.rotation.x=-bank
 const c=camera(Math.PI/2+ang,pitch),b=frame(obj,c);k*=v.air?.77:.66
 sprite.width=Math.max(12,Math.ceil(b.w*k*1.16));sprite.height=Math.max(12,Math.ceil(b.h*k*1.16))
 c.target=b.c;c.x=sprite.width/2;c.y=sprite.height/2;c.scale=k
 draw(cx,obj,c,sprite.width,sprite.height,.98);cache.set(key,sprite);if(cache.size>18)cache.delete(cache.keys().next().value)
 }
 ctx.drawImage(sprite,px-sprite.width/2,py-sprite.height*.82)
 }
 return {paint,dispose(){}}
}
// Regroupement des pièces fixes en une seule géométrie pour le casque.
export function batch(root){
 let pos=[],normal=[],colors=[],c=new T.Color(),n=new T.Matrix3(),p=new V()
 root.updateMatrixWorld(true)
 root.traverseVisible(m=>{
 if(!m.isMesh)return
 let g=m.geometry,a=g.attributes.position,b=g.attributes.normal,I=g.index?.array
 n.getNormalMatrix(m.matrixWorld)
 if(m.c!=null)c.setHex(m.c);else c.copy(m.material.color)
 for(let j=0;j<(I?.length||a.count);j++){
 const i=I?I[j]:j
 p.fromBufferAttribute(a,i).applyMatrix4(m.matrixWorld);pos.push(p.x,p.y,p.z)
 p.fromBufferAttribute(b,i).applyMatrix3(n).normalize();normal.push(p.x,p.y,p.z);colors.push(c.r,c.g,c.b)
 }
 })
 let geo=new T.BufferGeometry()
 for(let [key,arr] of [['position',pos],['normal',normal],['color',colors]])geo.setAttribute(key,new T.Float32BufferAttribute(arr,3))
 return new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,flatShading:false}))
}
export function lights(scene){
 scene.background=new T.Color(0x9ddcff)
 scene.add(new T.HemisphereLight(0xffffff,0xbdd5ef,1.97))
 let sun=new T.DirectionalLight(0xfff7df,2.09);sun.position.set(-60,80,26);scene.add(sun)
}
export function clean(g){g.traverse(m=>{if(m.isMesh||m.isLine||m.isSprite){m.geometry.dispose();m.material.map?.dispose();m.material.dispose()}});g.removeFromParent()}
export function track3D(scene,ps,v,s,others=[],interior=null,shared=null){
 const world=shared?{trees:[],road:[],hills:[],buoys:[]}:course(v.air),deco=new T.Group(),root=new T.Group()
 scene.fog=new T.FogExp2(0xbbe1ff,.0038)
 scene.add(root)
 const geo=new Map(),mats=new Map()
 function item(key,make,color,x,y,z,rot=0){
 if(!geo.has(key))geo.set(key,make())
 if(!mats.has(color))mats.set(color,new T.MeshLambertMaterial({color}))
 let m=new T.Mesh(geo.get(key),mats.get(color));deco.add(m);m.position.set(x,y,-z);m.rotation.y=-rot;return m
 }
 const block=(w,h,d,col,x,y,z,rot)=>item('b',()=>new T.BoxGeometry(),col,x,y,z,rot).scale.set(w,h,d)
 function cone(r,h,x,y,z,col){item('c',()=>new T.ConeGeometry(1,1,7),col,x,y,z).scale.set(r,h,r)}
 function ball(r,x,y,z,col){item('s',()=>new T.IcosahedronGeometry(1,1),col,x,y,z).scale.setScalar(r)}
 const town=shared?scenery(root,shared,batch):null
 if(shared){
  scene.fog.density=v.air?.00165:.004
  block(6000,1,6000,0x45acd5,0,-1.21,0)
 }else block(4400,1,4400,0x81c963,0,-.52,500)
 for(let [x,z,h] of world.trees){block(.7,h*.48,.7,0x865435,x,h*.24,z);cone(.36*h,.74*h,x,h*.59,z,0x188350);cone(.265*h,.65*h,x,h*.91,z,0x32ae63)}
 for(let [x,z,h] of world.hills)cone(120,h,x,h/2-1,z,0x6995ab)
 for(let [x,z,y] of world.buoys){ball(4.6,x,y,z,0xff5520);block(2,2,2,0xa36633,x,y-5,z);item('band',()=>new T.CylinderGeometry(4.64,4.64,1.65,16),0xffdc47,x,y,z)}
 world.road.forEach(({x,z,a,w,edge},i)=>{
 let l=v.air?10:C/180
 block(w*2,.06,l*1.19,0x46536a,x,.003+i%2*.002,z,a)
 if(i%2)block(.27,.07,l*.96,0xfff4c8,x,.024,z,a)
 for(let j of [-1,1]){
 let [u,b]=edge(j*w);block(1,.115,l*1.18,i%2&&!v.air?0xf04c33:0xffffff,u,.036+i%2*.008,b,a)
 }
 })
 const fixed=batch(deco);root.add(fixed)
 for(let m of mats.values())m.dispose();for(let g of geo.values())g.dispose()
 let checkpoints=s.course.map(([x,z,a,y])=>{
 let g=new T.Group();g.position.set(x,y,-z);g.rotation.y=-a
 const mat=new T.MeshBasicMaterial({color:0xffb117})
 if(v.air)g.add(new T.Mesh(new T.TorusGeometry(shared?42:11,shared?1.3:.59,8,48),mat))
 else for(let j of [-1,0,1]){
 let b=new T.Mesh(new T.BoxGeometry(j?.76:19,j?7:1.28,.76),mat)
 b.position.set(j*9,j?3.5:7.47,0);g.add(b)}
 root.add(g);return g
 })
 const craft=new T.Group(),body=new T.Group(),original=assemble(ps),box=bounds(original),center=box.getCenter(new V())
 let spin=[],exterior
 const shell=new T.Group()
 for(let [i,g] of original.children.slice().entries()){
 let q=ps[i];if(!rolling.includes(q.t)&&q.t!=='prop'){
  if(interior?.obstructs(q,g))shell.add(g)
  continue
 }
 g.removeFromParent();g.position.set(0,0,0);g.rotation.set(0,0,0)
 let mesh=batch(g);mesh.position.set(q.x,q.y,q.z);body.add(mesh);spin.push([mesh,q])
 }
 if(shell.children.length){exterior=batch(shell);body.add(exterior)}
 if(original.children.length)body.add(batch(original))
 body.position.set(-center.x,-box.min.y,-center.z)
 const axis=new T.Group();axis.add(body);axis.rotation.y=-Math.PI/2;axis.scale.setScalar(.55);craft.add(axis);root.add(craft)
 let shade=new T.Mesh(new T.CircleGeometry(1,24),new T.MeshBasicMaterial({color:0x172b42,transparent:true,opacity:.28}))
 shade.rotation.x=-Math.PI/2;shade.scale.set(1.58,2.36,1);root.add(shade)
 const rivals=others.map(player=>{
  const obj=assemble(player.parts),b=bounds(obj),center=b.getCenter(new V())
  const g=new T.Group(),model=batch(obj)
  model.geometry.translate(-center.x,-b.min.y,-center.z)
  model.rotation.y=-Math.PI/2;model.scale.setScalar(.55);g.add(model)
  const cv=document.createElement('canvas');cv.width=384;cv.height=84
  const c=cv.getContext('2d');c.fillStyle=player.color;c.beginPath();c.roundRect(0,0,384,84,32);c.fill()
  c.textAlign='center';c.fillStyle='white';c.font='900 47px Round, sans-serif';c.fillText(player.name,192,59,352)
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace
  const name=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false}))
  name.position.y=b.getSize(new V()).y*.55+.69;g.add(name);root.add(g)
  return {player,g,model,name}
 })
 function update(s,rig,vr){
 town?.draw()
 for(const {player,g,model,name} of rivals){
  let q=player.s;g.visible=!!q&&!q.ended
  if(!g.visible)continue
  const distance=Math.hypot(q.x-s.x,q.y-s.y,q.z-s.z)
  g.position.set(q.x,q.y+.15,-q.z);g.rotation.y=-q.heading
  model.rotation.set(q.pitch,-Math.PI/2,-q.bank,'XYZ')
  model.material.transparent=true;model.material.opacity=distance<2.3?.3:1
  if(interior?.inside&&distance<3.5){
   model.material.opacity=clamp((distance-1.25)/2.25,0,1)
   name.visible=distance>2.5
  }else name.visible=true
  model.material.depthWrite=model.material.opacity===1
  const f=clamp((distance+9)*.139,1.7,9);name.scale.set(f,f*.22,1)
 }
 checkpoints.forEach((g,i)=>{g.visible=i>=s.gate&&i<s.gate+3;g.children[0].material.color.setHex(i===s.gate?0xffb11c:0xc5faff)})
 craft.position.set(s.x,s.y+.15,-s.z);craft.rotation.set(s.pitch,-s.heading,-s.bank,'YXZ')
 for(let [mesh,q] of spin){mesh.rotation.set(q.rx,q.ry,q.rz,'ZYX');mesh.rotateZ(q.t==='prop'?s.time*33:s.spin)}
 shade.position.set(s.x,.114,-s.z);shade.rotation.z=-s.heading
 let dist=v.air?12.8:9.25
 rig.position.set(s.x-Math.sin(s.heading)*dist,s.y+(v.air?4.45:3.76),-s.z+Math.cos(s.heading)*dist)
 rig.rotation.set(vr?0:-.116,-s.heading,0)
 }
 interior?.install({craft,body,spin,exterior})
 return {update,dispose(){town?.dispose();clean(root);scene.fog=null}}
}
