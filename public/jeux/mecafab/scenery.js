import * as T from './three.js'
import {directions} from './circuit.js'
import {part,palette,hex} from './world.js'

// One instanced draw per shape and colour, independent of the number of tiles.
export function scenery(root,shared,batch){
 let last,group=new T.Group()
 root.add(group)
 const cache=new Map(),matrix=new T.Matrix4(),yaw=new T.Quaternion(),pos=new T.Vector3(),scale=new T.Vector3()
 const axis=new T.Vector3(0,1,0)
 function draw(){
  if(last===shared.map)return
  last=shared.map
  const {size,items,air,street}=last,h=air?9:5,width=size*29
  const sets=new Map()
  function add(name,make,x,y,z,w,l,d,a=0){
   if(!cache.has(name))cache.set(name,{sample:make()})
   let arr=sets.get(name)
   if(!arr)sets.set(name,arr=[])
   arr.push([x,y,z,w,l,d,a])
  }
  function box(color,...args){add('b'+color,()=>new T.Mesh(new T.BoxGeometry(),new T.MeshLambertMaterial({color})),...args)}
  box(0x84ce6a,0,-.35,0,width,.7,width)
  for(let sign of [-1,1]){
   box(0x24678c,width*.5*sign,.31,0,.55,.62,width)
   box(0x24678c,0,.31,width*.5*sign,width,.62,.55)
  }
  for(const p of items.values()){
   const x=p.x*size,z=p.z*size
   if(p.t===7&&!p.y){
    box(0x485567,x,.02,z,size,.04,size)
    for(const [i,[dx,dz]] of directions.entries()){
     const a=i*Math.PI/2
     if(street(p.x+dx,p.z+dz)){
      for(let j of [.17,.42])box(0xfff6cf,x+dx*size*j,.056,z+dz*size*j,.24,.026,size*.125,a)
     }else{
      box(palette[p.c],x+dx*size*.46,.059,z+dz*size*.46,size,.027,.26,a)
      for(let j=-3;j<=3;j++)box(j%2?0xff5444:0xfffaf0,x+dx*size*.49+dz*j*size/7,.067,z+dz*size*.49+dx*j*size/7,size/7,.032,size*.02,a)
     }
    }
   }else{
    const tree=p.t===10
    add('p'+p.t+','+p.c,()=>batch(part({...p,r:0})),x,h*(p.y+.5),z,size*(tree?.66:1),h,size*(tree?.66:1),p.r*Math.PI/2)
   }
  }
  for(let [name,data] of cache){
   const arr=sets.get(name)||[]
   let m=data.mesh
   if(!arr.length){if(m)m.visible=false;continue}
   if(!m||m.instanceMatrix.count<arr.length){
    if(m){m.removeFromParent();m.dispose()}
    data.mesh=m=new T.InstancedMesh(data.sample.geometry,data.sample.material,Math.max(8,arr.length*2))
    group.add(m)
   }
   m.visible=true;m.count=arr.length
   arr.forEach(([x,y,z,w,l,d,a],i)=>m.setMatrixAt(i,matrix.compose(pos.set(x,y,z),yaw.setFromAxisAngle(axis,a),scale.set(w,l,d))))
   m.instanceMatrix.needsUpdate=true;m.boundingSphere=null
  }
 }
 draw()
 return {draw,dispose(){for(const {mesh} of cache.values())mesh?.dispose()}}
}

// Project the same tiles on machines using the software renderer.
export function groundView(ctx,project,poly,emit,map,s){
 const {size,items,air}=map,h=air?9:5
 for(const p of items.values()){
  const x=p.x*size,z=-p.z*size
  if(p.t===7&&p.y===0){
   const d=size/2
   for(let i=-2;i<2;i++)for(let j=-2;j<2;j++){
    const a=x+i*d/2,b=z+j*d/2
    poly('#485567',[project(a,b),project(a+d/2,b),project(a+d/2,b+d/2),project(a,b+d/2)])
   }
   for(const [dx,dz] of directions)if(map.street(p.x+dx,p.z+dz)){
    const a=x+dx*size*.26,b=z-dz*size*.26
    poly('#fff4bb',[-1,1].flatMap(j=>[j,-j].map(k=>project(a+dx*j*size*.1+dz*k*.14,b-dz*j*size*.1+dx*k*.14))))
   }
   continue
  }
  const at=project(x,z,p.y*h)
  if(!at)continue
  let [X,Y,k]=at
  const w=k*size*(p.t===10?.65:.95),height=k*h
  if(k>ctx.canvas.width/3||X+w<0||X-w>ctx.canvas.width)continue
  emit.push([k,()=>{
   ctx.fillStyle=hex(palette[p.c]);ctx.fillRect(X-w/2,Y-height,w,height)
   ctx.fillStyle='#0002';ctx.fillRect(X-w/2,Y-height,w*.18,height)
   if(p.t===3){ctx.fillStyle='#7de2ff';ctx.fillRect(X-w*.34,Y-height*.83,w*.68,height*.67)}
   ctx.strokeStyle='#17334b55';ctx.lineWidth=1;ctx.strokeRect(X-w/2,Y-height,w,height)
  }])
 }
}
export function radar(c,shared,s,net){
 const {items,size}=shared.map
 const w=c.canvas.width,u=w/31
 c.clearRect(0,0,w,w);c.fillStyle='#163355d9';c.beginPath();c.roundRect(0,0,w,w,26);c.fill()
 c.save();c.translate(w/2,w/2)
 for(const p of items.values())if(!p.y){
  c.fillStyle=p.t===7?'#e9f4fc':'#629f84'
  c.fillRect((p.x-.51)*u,(p.z-.51)*u,1.02*u,1.02*u)
 }
 function dot(x,z,r,col){
  c.fillStyle=col;c.beginPath();c.arc(x*u/size,-z*u/size,r*u,0,Math.PI*2);c.fill()
 }
 const gate=s.course[s.gate]
 if(gate)dot(gate[0],gate[1],1.26,'#ffb515')
 for(const p of net.others)if(p.s&&!p.s.ended)dot(p.s.x,p.s.z,.9,p.color)
 c.translate(s.x*u/size,-s.z*u/size);c.rotate(s.heading)
 c.fillStyle='#49f0ee';c.strokeStyle='#142b4b';c.lineWidth=2
 c.beginPath();c.moveTo(0,-1.85*u);c.lineTo(u,1.2*u);c.lineTo(0,.73*u);c.lineTo(-u,1.2*u);c.closePath();c.fill();c.stroke()
 c.restore()
}
