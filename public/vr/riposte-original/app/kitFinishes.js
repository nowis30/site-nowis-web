import * as T from '../../../jeux/mecafab/three.js'
import {pads,voices} from '../lib/quest.mjs'

function paint(draw,width=512,height=width){
 const canvas=document.createElement('canvas')
 canvas.width=width;canvas.height=height
 draw(canvas.getContext('2d'))
 const tex=new T.CanvasTexture(canvas)
 tex.colorSpace=T.SRGBColorSpace
 return tex
}

function drumHead(kick,label){
 return paint(c=>{
  const shade=c.createRadialGradient(240,245,0,256,256,256)
  shade.addColorStop(0,kick?'#20202a':'#bfb5ac')
  shade.addColorStop(.48,kick?'#1e1e26':'#e2dcd5')
  shade.addColorStop(.91,kick?'#11111a':'#f4eee1')
  shade.addColorStop(1,kick?'#292430':'#938778')
  c.fillStyle=shade;c.fillRect(0,0,512,512)
  for(let j=0;j<2800;j++){
   c.fillStyle=j%2?'#ffffff18':'#2015301e'
   c.fillRect(Math.random()*512,Math.random()*512,1.6,1.6)
  }
  c.textAlign='center';c.fillStyle=kick?'#ffeecc':'#1d1622'
  c.font='italic 900 '+(kick?65:28)+'px sans-serif'
  c.fillText(kick?'RIPOSTE':label,256,kick?152:82)
  if(kick){
   c.font='bold 22px sans-serif';c.fillText('N O W I S',256,185)
   c.fillStyle='#38353d';c.beginPath();c.roundRect(181,218,150,99,42);c.fill()
  }
 })
}
export function finishes(scene,colors){
 // Studio light strips reflected by the brass, hoops and tension rods.
 const env=paint(c=>{
  c.fillStyle='#30263e';c.fillRect(0,0,512,256)
  c.fillStyle='#918699';c.fillRect(0,10,512,64)
  for(const [x,y,w,h,col] of [[10,45,59,95,'#ffeac4'],[78,55,5,120,'#faf5ff'],[112,20,76,70,'#fff'],[210,36,20,129,'#9fb6ff'],[267,31,65,110,'#fff2dd'],[340,50,9,96,'#fff'],[399,18,56,133,'#fee3ef'],[488,25,19,120,'#c5a8fc']]){
   c.fillStyle=col;c.fillRect(x,y,w,h)
  }
 },512,256)
 env.mapping=T.EquirectangularReflectionMapping
 scene.environment=env
 scene.environmentIntensity=1.45
 const brass=label=>paint(c=>{
  c.fillStyle='#edae4d';c.fillRect(0,0,512,512)
  for(let i=4;i<257;i++){
   c.beginPath();c.arc(256,256,i,0,2*Math.PI)
   c.strokeStyle=i%3===0?'#ffecaa69':'#91500c50'
   c.lineWidth=.35+Math.random()*.75;c.stroke()
  }
  c.fillStyle='#392113';c.textAlign='center';c.font='italic 900 35px sans-serif'
  c.fillText(label,256,391)
  c.font='bold 16px sans-serif';c.fillText('S T U D I O',256,414)
 })
 const lacquer=paint(c=>{
  const grad=c.createLinearGradient(0,0,0,512)
  for(const [pos,col] of [[0,'#470d1b'],[.25,'#a21723'],[.5,'#bf3121'],[.9,'#701221'],[1,'#380b13']])grad.addColorStop(pos,col)
  c.fillStyle=grad;c.fillRect(0,0,512,512)
  for(let i=0;i<260;i++){
   c.beginPath();c.moveTo(0,2*i);c.bezierCurveTo(125,i*2+14,322,i*2-8,512,i*2)
   c.strokeStyle=i%4?'#3b0b141e':'#ffae571c';c.stroke()
  }
 })
 const surface=(color,metalness,roughness,map=null)=>new T.MeshStandardMaterial({color,metalness,roughness,map})
 const m={
  chrome:surface(0xe4e7f1,.97,.145),steel:surface(0x777985,.93,.21),
  gold:surface(0xffb446,.88,.25),
  bass:surface(0xffffff,.18,.48,drumHead(true)),
  wood:surface(0x5c1610,.28,.2),rubber:surface(0x17141a,.02,.79),
  lacquer:surface(0xffffff,.24,.21,lacquer),felt:surface(0xfff6db,.01,.82)
 }
 for(const i of [1,3,5,6])m['skin'+i]=surface(0xffffff,.04,.66,drumHead(false,voices[i].toUpperCase()))
 for(const i of [0,4,7])m['brass'+i]=surface(i===7?0xf1cfac:0xffffff,.84,.32,brass(voices[i]))
 colors.forEach((color,i)=>m['cue'+i]=new T.MeshBasicMaterial({color}))
 return m
}

export function rug(root){
 const ground=pads[2][1]-pads[2][3]-.006
 const rug=paint(c=>{
  c.fillStyle='#27182d';c.fillRect(0,0,512,512)
  for(let i=0;i<512;i+=2){
   c.fillStyle=i%4?'#e6adc510':'#05020a38'
   c.fillRect(0,i,512,1);c.fillRect(i,0,1,512)
  }
  c.strokeStyle='#8f5e44';c.lineWidth=2
  for(const d of [5,10,22])c.strokeRect(d,d,512-d*2,512-d*2)
  for(const [x,,z] of pads){
   const px=256+x*300,py=256+(z+.56)*300
   const shadow=c.createRadialGradient(px,py,2,px,py,85)
   shadow.addColorStop(0,'#000000ef');shadow.addColorStop(1,'#00000000')
   c.fillStyle=shadow;c.fillRect(px-85,py-85,170,170)
  }
 })
 const floor=new T.Mesh(new T.PlaneGeometry(1.71,1.71),new T.MeshBasicMaterial({map:rug}))
 floor.rotation.x=-Math.PI/2;floor.position.set(0,ground,-.56);root.add(floor)

}
