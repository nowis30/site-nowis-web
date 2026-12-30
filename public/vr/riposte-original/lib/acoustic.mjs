// Acoustic kit. All dimensions in metres. Meshes are batched per
// surface and moving assembly so the small hardware adds no extra draw calls.
import * as T from '../../../jeux/mecafab/three.js'
import {mergeGeometries} from './BufferGeometryUtils.js'
import {pads,questPads} from './quest.mjs'

const up=new T.Vector3(0,1,0)
const TAU=Math.PI*2
export function acousticKit(parent,materials,mobile=false,kickMode='pedal'){
 const faces=[],beaters=[]
 function assembly(owner,x,y,z){
  const part=new T.Group()
  part.position.set(x,y,z);owner.add(part)
  const layers=new Map()
  function add(geo,finish){
   if(!layers.has(finish))layers.set(finish,[])
   layers.get(finish).push(geo)
  }
  function rod(a,b,r,finish='chrome',n=10,rTop=r){
   const v=new T.Vector3(...a),w=new T.Vector3(...b),delta=w.clone().sub(v)
   const shape=new T.CylinderGeometry(rTop,r,delta.length(),n)
   shape.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,delta.normalize()))
   const center=v.lerp(w,.5)
   add(shape.translate(...center.toArray()),finish)
  }
  function disk(y,r,h,finish,rTop=r,n=64){
   rod([0,y-h/2,0],[0,y+h/2,0],r,finish,n,rTop)
  }
  function ring(y,r,wire,finish){
   add(new T.TorusGeometry(r,wire,6,64).rotateX(-Math.PI/2).translate(0,y,0),finish)
  }
  function block(x,y,z,w,h,d,finish){
   add(new T.BoxGeometry(w,h,d).translate(x,y,z),finish)
  }
  function bake(){
   for(const [surface,geos] of layers){
    const g=mergeGeometries(geos)
    const mesh=new T.Mesh(g,materials[surface])
    mesh.name=surface;part.add(mesh)
    for(const geom of geos)geom.dispose()
   }
   return part
  }
  return {part,bake,add,rod,disk,ring,block}
 }
 const coords=mobile?[
  [-.439,.50,-.214,.195],[-.381,.33,.005,.187],
  [0,.222,.09,.216],[.38,.36,-.018,.183],[.430,.539,-.195,.215]
 ]:questPads(kickMode)
 const stickKick=!mobile&&kickMode==='stick'
 const ground=mobile?coords[2][1]-coords[2][3]-.006:pads[2][1]-pads[2][3]-.006
 const hardware=assembly(parent,0,0,0)
 const {rod,block}=hardware
 for(const [i,[x,y,z,r]] of coords.entries()){
  const cymbal=i===0||i===4||i===7
  const {part,bake,add,disk,ring,rod:localRod}=assembly(parent,x,y,z)
  if(!mobile&&(i===3||i===5)){
   // Rack arms fixed over the kick, leaving both pedals clear.
   rod([0,-.35,-.899],[0,-.262,-.899],.014)
   rod([0,-.265,-.899],[x,-.265,-.899],.009)
   rod([x,-.265,-.899],[x,-.265,z],.009)
  }else if(i===6){
   for(let n=0;n<3;n++){
    const a=n*TAU/3+.22,dx=Math.sin(a),dz=Math.cos(a)
    const toe=[x+dx*(r+.037),ground+.018,z+dz*(r+.037)]
    rod([x+dx*r,y-.1,z+dz*r],toe,.006)
    rod(toe,[toe[0],ground,toe[2]],.011,'rubber')
   }
  }else if(i!==2||stickKick){
   const base=ground+.19
   rod([x,ground+.025,z],[x,base,z],.012)
   rod([x,base,z],[x,y-.031,z],.007)
   for(const Y of [base,base+.018,y-.063]){
    rod([x,Y,z],[x,Y+.014,z],.014,'steel')
    rod([x,Y+.007,z],[x+.022,Y+.007,z],.003)
   }
   for(let n=0;n<3;n++){
    const a=TAU*n/3+(.42+i*.66),dx=.154*Math.sin(a),dz=.154*Math.cos(a)
    rod([x,base,z],[x+dx,ground+.016,z+dz],.006)
    rod([x,ground+.057,z],[x+dx*.7,ground+.069,z+dz*.7],.0035)
    rod([x+dx,ground+.003,z+dz],[x+dx*.94,ground+.029,z+dz*.94],.011,'rubber')
   }
  }
  if(cymbal){
   // Spun bell, bow and rolled edge. UV radius runs along the lathe profile.
   function cymbalDisc(offset,mirror){
    const profile=[[.006,.036],[.019,.035],[.029,.029],[.038,.018],[.048,.013],[r*.56,.008],[r*.84,.002],[r,-.003],[r,-.005],[r*.84,0],[r*.56,.006],[.048,.011],[.036,.016],[.027,.027],[.018,.033],[.006,.034]]
    const geo=new T.LatheGeometry(profile.map(([a,b])=>new T.Vector2(a,b)),80)
    const pos=geo.attributes.position,uv=geo.attributes.uv
    for(let k=0;k<pos.count;k++)uv.setXY(k,.5+pos.getX(k)/(2*r),.5-pos.getZ(k)/(2*r))
    if(mirror)geo.rotateX(Math.PI)
    add(geo.translate(0,offset,0),mobile?'brass':'brass'+i)
   }
   cymbalDisc(0,false)
   if(!i)cymbalDisc(-.02,true)
   disk(.023,.005,.11,'chrome',.005,12)
   disk(.041,.016,.009,'rubber',.016,20)
   disk(.048,.013,.004,'chrome',.013,20)
   localRod([-.017,.056,0],[.017,.056,0],.004,'steel')
   ring(-.003,r-.001,.0015,'gold')
  }else{
   const kick=i===2,depth=kick ? (stickKick ? .18 : .315):i===1 ? .126:i===6 ? .254:i===5 ? .118:mobile ? .189:.131
   if(kick&&!stickKick)part.rotation.x=Math.PI/2
   disk(-depth/2,r-.006,depth-.012,'lacquer')
   for(const Y of [-depth+.009,-.009]){
    add(new T.CylinderGeometry(r,r,.016,64,1,true).translate(0,Y,0),kick?'wood':'chrome')
    ring(Y+.008,r-.002,.0035,'chrome')
    ring(Y-.008,r-.002,.002,'steel')
    ring(Y,r,.0012,'gold')
   }
   disk(-.002,r-.006,.002,kick?'bass':mobile?'skin':'skin'+i)
   ring(-.001,r-.009,.0014,'steel')
   ring(-.001,r-.016,.0006,kick?'chrome':'rubber')
   for(let n=0;n<10;n++){
    const a=TAU*(n+.5)/10,s=Math.sin(a),c=Math.cos(a)
    const pt=(Y,radial)=>[s*(r+radial),Y,c*(r+radial)]
    localRod(pt(-depth-.007,.006),pt(.004,.006),.0027,'chrome',8)
    for(const side of [0,1]){
     const Y=side?-depth:0,sign=side?1:-1
     localRod(pt(Y+sign*.027,-.004),pt(Y+sign*.027,.007),.009,'steel',8)
     localRod(pt(Y+sign*.02,.005),pt(Y+sign*.051,.005),.0075,'chrome',8,.004)
     localRod(pt(Y-sign*.006,.006),pt(Y+sign*.01,.006),.0058,'chrome',6)
     localRod(pt(Y,-.005),pt(Y,.007),.006,kick?'gold':'chrome',8)
    }
   }
   if(kick&&!stickKick){
    for(const dir of [-1,1]){
     rod([dir*r*.84,y-.08,z-.13],[dir*(r+.047),ground+.012,z+.023],.008)
     rod([dir*(r+.047),ground,z+.023],[dir*(r+.041),ground+.029,z+.013],.012,'rubber')
     if(mobile)continue
     const px=dir*.032
     block(px,ground+.01,z+.138,.061,.012,.248,'rubber')
     block(px,ground+.021,z+.14,.05,.011,.205,'steel')
     for(let j=0;j<7;j++)block(px,ground+.029,z+.074+.022*j,.04,.003,.005,'rubber')
     rod([px,ground+.024,z+.05],[px,ground+.07,z+.05],.009)
     const beater=assembly(parent,px,ground+.07,z+.05)
     beater.disk(.078,.0036,.156,'chrome',.0036,10)
     beater.rod([0,.151,-.014],[0,.151,.014],.018,'felt',20)
     beater.rod([0,.151,.014],[0,.151,.019],.016,'steel',16)
     beaters.push(beater.bake())
    }
   }
  }
  const rim=new T.Mesh(new T.TorusGeometry(r+.003,.0025,6,64).rotateX(-Math.PI/2),materials['cue'+i])
  rim.name='cue';part.add(rim)
  faces.push({head:bake(),cymbal,at:-1000,rim})
 }
 hardware.bake()
 return {faces,beaters}
}
