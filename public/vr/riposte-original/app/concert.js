import * as T from '../../../jeux/mecafab/three.js'
import {concertScreen} from './concertScreen.js'

const {sin,cos,PI}=Math
const ink=0x171124,steel=0x74668a,aqua=0x51ffea,pink=0xff4b97,gold=0xffbe57
const skin=[0xf1a075,0x965236,0xe6ad84,0xbb704d,0xffc6a1,0x663733]
const shirts=[0x763abc,0x188193,0xd44260,0xdaa446,0x3a397d,0x904779,0x318cbe,0x242043]
const hair=[0x291830,0x74304b,0x382036,0x171224,0xb75231,0xefae52]

// Bake all the small parts into four instanced draws. Only matrices move.
function pieces(root){
 const tmp=new T.Object3D(),batches=[],palette=new Map()
 function batch(geo,count,lit=true){
  const m=new T.InstancedMesh(geo,lit?new T.MeshLambertMaterial():new T.MeshBasicMaterial(),count)
  m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage)
  m.count=0;root.add(m);batches.push(m)
  return (color,x,y,z,w,h,d,rz=0,ry=0,rx=0)=>{
   const i=m.count++
   if(!m.userData.frozen){
    if(!palette.has(color))palette.set(color,new T.Color(color))
    m.setColorAt(i,palette.get(color))
   }
   tmp.position.set(x,y,z);tmp.scale.set(w,h,d)
   tmp.rotation.set(rx,ry,rz,'YXZ')
   tmp.updateMatrix();m.setMatrixAt(i,tmp.matrix)
  }
 }
 const box=batch(new T.BoxGeometry(),700),orb=batch(new T.IcosahedronGeometry(.5,1),980)
 const rod=batch(new T.CylinderGeometry(.5,.5,1,7),1400),led=batch(new T.BoxGeometry(),550,false)
 function link(color,x,y,z,X,Y,Z,r){
  const a=X-x,b=Y-y,c=Z-z
  rod(color,(x+X)/2,(y+Y)/2,(z+Z)/2,r,Math.hypot(a,b,c),r,-Math.atan2(Math.hypot(a,c),b),Math.atan2(-c,a))
 }
 function update(){
  for(const m of batches){
   if(!m.userData.frozen&&m.instanceColor)m.instanceColor.needsUpdate=true
   m.userData.frozen=true
   m.instanceMatrix.needsUpdate=true
  }
 }
 return {box,orb,rod,led,link,update,reset(){for(const m of batches)m.count=0}}
}
function rig(root){
 const {box,rod,orb,link,led,update}=pieces(root)
 box(ink,0,-.85,0,2.36,.2,3.25)
 led(aqua,0,-.761,-1.61,2.34,.018,.02)
 for(let i=0;i<27;i++)box(i%2?0x342539:0x2f2237,0,-1.37,1.9-i*.24,14,.12,.236)
 for(const sign of [-1,1]){
  for(const x of [4.54,4.9])rod(steel,sign*x,1.8,-10.7,.085,8.6,.085)
  for(let i=0;i<18;i++)link(steel,sign*4.54,i*.4-1,-10.7,sign*4.9,i*.4-.6,-10.7,.04)
  for(let i=0;i<8;i++){
   const x=sign*(5.3+i*.41)
   led(i%2?aqua:pink,x,.61,-10.8,.07,2.7+1.2*cos(i),.04)
  }
  for(const z of [-3.95,-8.5]){
   for(let i=0;i<3;i++){
    const x=sign*(2.6+i*.96+(z===-8.5?1.6:0))
    rod(ink,x,3.86,z,.36,.42,.36)
    orb(i===1?pink:aqua,x,3.64,z,.3,.08,.3)
   }
  }
  // Wedge monitors, backline cabinets, footlights and cable runs.
  box(ink,sign*2.88,-.75,-2.32,1,1.12,.59,0,-sign*.5)
  for(let i=0;i<2;i++)orb(0x4e365a,sign*2.73,i*.43-1.02,-2.02,.44,.44,.09,0,-sign*.5)
  for(const x of [.94,2.36]){
   box(ink,sign*x,-1.15,-3.85,.75,.29,.48,0,0,-.35)
   led(gold,sign*x,-1.07,-3.57,.5,.023,.022)
  }
  for(let j=0;j<12;j++)led(j%3?pink:gold,sign*(j*.47+.24),-1.3,-4.25,.38,.035,.05)
  for(let j=0;j<26;j++)link(ink,sign*(1.6+.54*sin(j*.27)),-1.292,-2.3-j*.065,sign*(1.6+.54*sin((j+1)*.27)),-1.292,-2.365-j*.065,.018)
 }
 for(const z of [-3.95,-8.5])box(steel,0,4.17,z,12,.11,.13)
 for(let i=0;i<8;i++)box(0x241a33,0,-2.35+.065*i,-4.92-i*.715,20,.48,.72)
 box(ink,0,3.08,-10.98,8.82,5.09,.18)
 for(const s of [-1,1]){
  led(s>0?aqua:pink,4.38*s,3.08,-10.84,.05,5,.04)
  led(s>0?pink:aqua,0,3.08+s*2.49,-10.84,8.8,.045,.04)
 }
 update()
}
function audience(){
 let seed=302
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const pick=arr=>arr[Math.floor(rand()*arr.length)]
 return Array.from({length:144},(_,i)=>{
  const row=Math.floor(i/18)
  return {x:(i%18-8.5)*.67+(rand()-.5)*.27,y:-.56+.065*row+.17*rand(),z:-4.92-.715*row+rand()*.2,
   phase:rand()*6.28,lag:rand()*.9,f:rand(),shirt:pick(shirts),skin:pick(skin),hair:pick(hair)}
 })
}
function fans(p,people,phase,e){
 const {orb,link,led}=p
 for(const h of people){
  const a=phase*PI*2-h.lag,lift=Math.min(1,Math.max(0,(e-.5)*3.5-h.f*.52))
  const swing=sin(a*.25+h.phase),x=h.x+swing*(.045+.06*e)
  const y=h.y+lift*.32*Math.max(0,sin(a))+.025*e*cos(a)
  const z=h.z
  orb(h.shirt,x,y-.34,z,.48,.59,.31,swing*.1)
  orb(h.skin,x,y+.055,z,.26,.31,.25)
  orb(h.hair,x,y+.14,z-.015,.28,.19,.27)
  for(const s of [-1,1]){
   const wave=h.f<.27&&s===1
   const up=wave?.87:Math.min(1,lift*1.6+Math.max(0,e-h.f)*.37)
   const ax=x+s*.19,bx=x+s*(.27+.11*up),by=y-.45+.49*up
   const cx=bx+up*(s*.066+.14*swing),cy=by-.22+.56*up
   link(h.shirt,ax,y-.16,z,bx,by,z+.045,.118)
   link(h.skin,bx,by,z+.045,cx,cy,z+.13,.078)
   orb(h.skin,cx,cy,z+.13,.104,.13,.1)
   if(wave)led(h.f<.135?0xffdf9b:0xc0fbff,cx,cy+.069,z+.165,.062,.124,.024,-swing*.26)
  }
 }
}
function player(p,actor,b,e,pulse){
 const {x,z,yaw,role,tone,coat,hairColor}=actor
 const guitar=role==='guitar'||role==='bass',long=role==='leadF'||role==='bass'
 const beat=b*2*PI+x*.4,wave=sin(beat*.25+x),nod=sin(beat)*e
 const turn=yaw+.13*wave,c=cos(turn),s=sin(turn)
 // Local +Z faces the audience or the other players, with planted feet.
 const X=(u,w)=>x+c*u+s*w,Z=(u,w)=>z-s*u+c*w
 const shape=fn=>(color,u,y,w,width,h,d,r=0)=>fn(color,X(u,w),y,Z(u,w),width,h,d,r,turn)
 const oval=shape(p.orb),box=shape(p.box),light=shape(p.led)
 const limb=(color,u,y,w,U,Y,W,r)=>p.link(color,X(u,w),y,Z(u,w),X(U,W),Y,Z(U,W),r)
 const a=wave*(.04+e*.06),y=-.48+.034*nod,head=y+.686+.012*nod
 for(const k of [-1,1]){
  const foot=k*(guitar?.265:.2)
  oval(ink,foot,-1.253,.033,.18,.126,.31)
  box(0xc5a9aa,foot,-1.29,.035,.163,.032,.267)
  limb(0x27223c,foot,-1.22,0,foot*.8,-.87,.12,.13)
  limb(0x312942,foot*.8,-.87,.12,a+k*.11,y,0,.178)
 }
 oval(0x282039,a,y,0,.433,.28,.28)
 oval(coat,a,y+.269,0,.496,.62,.308,-a)
 box(ink,a,y+.284,.142,.19,.46,.028,-a)
 box(ink,a,y+.04,0,.416,.063,.271)
 box(gold,a,y+.04,.148,.078,.058,.021)
 limb(tone,a,y+.437,0,a,head,0,.133)
 oval(tone,a,head,.024,.294,.354,.305,.1*nod)
 oval(hairColor,a,head+.081,-.026,.337,.292,.326)
 if(long){
  oval(hairColor,a+.045*wave,head-.061,-.122,.36,.475,.213,.11*wave)
  oval(hairColor,a,head+.211,-.11,.184,.19,.183)
 }else{
  for(let i=-2;i<=2;i++)oval(hairColor,a+i*.055,head+.181-.013*i*i,0,.11,.135,.225,-.25)
 }
 for(const k of [-1,1]){
  oval(tone,a+k*.146,head,0,.044,.085,.056)
  oval(ink,a+k*.058,head+.01,.157,.022,.02,.023)
  if(long)oval(gold,a+k*.154,head-.058,0,.024,.066,.024)
 }
 oval(tone,a,head-.024,.173,.041,.048,.039)
 oval(ink,a,head-.066,.158,.064,guitar?.009:.012+pulse*.031,.021)
 // Metallic chevron on the back of the jacket.
 for(const k of [-1,1])light(long?aqua:gold,a+.061*k,y+.33,-.148,.16,.03,.015,.59*k)
 function arm(k,ex,ey,ez,hx,hy,hz){
  limb(coat,a+k*.19,y+.435,0,ex,ey,ez,.142)
  oval(coat,a+k*.189,y+.435,0,.165,.171,.162)
  limb(tone,ex,ey,ez,hx,hy,hz,.094)
  oval(tone,hx,hy,hz,.109,.122,.092)
 }
 if(guitar){
  const color=long?0xe64d52:0x159dba,tilt=.29+.07*wave,len=long?1.02:.86
  const body=a+.126,h=y+.102,dy=u=>h+u*sin(tilt),dx=u=>body-u*cos(tilt)
  limb(ink,a-.172,y+.47,.09,body,h,.211,.046)
  oval(color,body+.067,h,.258,.423,.448,.128,-tilt)
  oval(color,body-.106,h+.045,.258,.34,.347,.124,-tilt)
  oval(0xffdfac,body-.034,h,.32,.24,.263,.022,-tilt)
  box(0x49253a,dx(len/2),dy(len/2),.29,len,.072,.066,-tilt)
  box(gold,dx(len),dy(len),.288,.192,.097,.064,-tilt)
  for(let j=0;j<10;j++)box(steel,dx(.2+j*.057),dy(.2+j*.057),.329,.007,.071,.01,-tilt)
  for(let j=-1;j<=1;j++)box(0xffecd1,dx(len*.45),dy(len*.45)+.015*j,.34,len+.1,.004,.003,-tilt)
  for(const j of [-1,0,1])oval(ink,dx(len+.056*j),dy(len+.056*j)+.056,.29,.029,.032,.034)
  const fret=.56+.097*sin(beat*.5)
  arm(-1,a-.343,y+.14,.14,dx(fret),dy(fret),.34)
  arm(1,a+.355,y+.19,.236,body,h+sin(2*beat)*(.055+.082*e),.379)
 }else{
  arm(1,a+.29,y+.28,.249,a+.036,head-.146,.282)
  limb(ink,a,head-.05,.212,a+.09,head-.26,.371,.046)
  oval(steel,a,head-.05,.212,.087,.087,.092)
  const raise=e*(.53+.47*sin(beat*.125))
  arm(-1,a-.328,y+.19+.39*raise,.07,a-.427,y+.04+raise*.824,.286)
 }
}

export function createConcert(root,chart,options){
 rig(root)
 const crowd=audience(),p=pieces(root)
 const actors=[
  {x:-1.82,z:-2.62,yaw:1.03,role:'guitar',tone:skin[3],coat:0x08aeb4,hairColor:ink},
  {x:1.84,z:-2.7,yaw:-.73,role:'bass',tone:skin[2],coat:0x8246c2,hairColor:0xe67237}
 ]
 const duo=options.singer==='duo'
 for(const role of duo?['leadM','leadF']:options.singer==='none'?[]:[options.singer]){
  const f=role==='leadF',side=f?1:-1
  actors.push({role,x:duo?side*.53:.04,z:-3.43,yaw:PI+side*.58,tone:f?skin[4]:skin[0],coat:f?0xf63772:0xc72740,hairColor:f?0x581035:0x251626})
 }
 const screen=concertScreen(root,chart,options)
 const beams=[]
 for(const sign of [-1,1])for(let i=0;i<3;i++){
  const geometry=new T.ConeGeometry(.81,5.8,10,1,true).translate(0,-2.9,0)
  const beam=new T.Mesh(geometry,new T.MeshBasicMaterial({color:[aqua,pink,gold][i],transparent:true,opacity:.08,depthWrite:false,blending:T.AdditiveBlending}))
  beam.position.set(sign*(2.6+.96*i),3.64,-3.95)
  root.add(beam);beams.push(beam)
 }
 let last=-Infinity
 return {
  update(now,t,running){
   const active=running&&t>=0
   const {phase,energy,pulse}=active?options.motion(t):{phase:now/2200,energy:.04,pulse:0}
   screen.tick(now,t,active,phase,energy,pulse)
   if(now-last<1000/36)return
   last=now
   p.reset()
   fans(p,crowd,phase,energy)
   for(const actor of actors)player(p,actor,phase,energy,pulse)
   p.update()
   beams.forEach((beam,i)=>{
    beam.rotation.z=-Math.sign(beam.position.x)*(.27+.23*sin(phase*.41+i*2))
    beam.rotation.x=.43+.3*sin(phase*.27+i)
    beam.material.opacity=.033+.057*energy+.03*pulse
   })
  },stop:screen.stop,dispose:screen.dispose
 }
}
