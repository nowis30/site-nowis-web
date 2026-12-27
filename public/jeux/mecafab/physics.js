import {constrain} from './circuit.js'
import {V,bounds} from './engine.js'
import {assemble} from './parts.js'
export const clamp=(x,l,h)=>Math.max(l,Math.min(h,x))
const weights={base:155,motor:119,wheel:27,tire:18,small:9,cab:47,window:28,nose:25,roof:19,side:15,hood:37,axle:18,spoiler:12,lamp:8,body:195,wing:69,prop:33,tail:15,bearing:35,spool:40,sling:18,gear12:12,gear24:29,pulley:13,shaft:8,rope:1,ropeBend:1,bar6:12,crank:14,bar9:19,bar7:14,bar5:10,screw:1,pin:1,nut:2,washer:1}
export const rolling=['wheel','small','tire']
const range=a=>a.length?Math.max(...a)-Math.min(...a):0
export function measure(ps,model=assemble(ps)){
 let b=model.children.map(g=>bounds(g).expandByScalar(.124))
 const seed=ps.findIndex(p=>p.t==='base'||p.t==='body'),connected=new Set([Math.max(0,seed)])
 for(let i of connected)for(let j=0;j<ps.length;j++)if(!connected.has(j)&&b[i]?.intersectsBox(b[j]))connected.add(j)
 let mass=0,cg=new V(),area=0,power=0,wingX=0,asym=0,drive=0,tail=0,spoiler=0,wheels=[],loose=ps.length-connected.size,thrustMoment=0
 for(let i of connected){
 const p=ps[i];if(!p)continue
 const m=weights[p.t]||7,g=model.children[i],normal=new V(0,0,1).applyQuaternion(g.quaternion)
 mass+=m;cg.addScaledVector(g.position,m)
 if(rolling.includes(p.t)&&Math.abs(normal.z)>.67)wheels.push({...p,r:p.t==='small'?.66:1.075})
 if(p.t==='motor')drive+=1
 if(p.t==='wing'){
 let a=14*Math.abs(new V(0,1,0).applyQuaternion(g.quaternion).y)*(.24+.76*Math.abs(normal.z))
 area+=a;wingX+=a*p.x;asym+=p.z*a
 }
 if(p.t==='prop'){power+=Math.abs(normal.x);thrustMoment+=p.z*Math.abs(normal.x)}
 if(p.t==='tail')tail+=Math.abs(normal.z)
 if(p.t==='spoiler')spoiler++
 }
 cg.divideScalar(mass||1)
 let floor=Math.min(...wheels.map(p=>p.y-p.r),Infinity)
 wheels=wheels.filter(w=>w.y-w.r-floor<.33)
 let track=range(wheels.map(w=>w.z)),base=range(wheels.map(w=>w.x)),height=Math.max(.22,cg.y-floor)
 let mid=wheels.reduce((t,w)=>t+w.z,0)/Math.max(1,wheels.length),offset=cg.z-mid
 let air=ps.some(p=>['prop','wing','body'].includes(p.t))
 let warnings=[],problems=[]
 if(loose)problems.push(loose+' pièce'+(loose>1?'s détachées':' détachée')+' à rapprocher du montage.')
 if(air){
 if(area<1)problems.push('Ajoute une aile horizontale.')
 if(power<.15)problems.push('Installe une hélice tournée vers l’avant ou l’arrière.')
 if(!tail)warnings.push('Sans dérive, la direction est moins stable.')
 if(Math.abs(wingX/area-cg.x)>1.45)warnings.push('Aile décentrée. Rapproche-la du centre de gravité.')
 }else{
 if(!drive)problems.push('Ajoute un moteur pour entraîner les roues.')
 if(wheels.length<3||base<.6||track<.65)problems.push('Place au moins trois roues verticales au sol, des deux côtés et à l’avant et à l’arrière.')
 if(Math.abs(offset)>.32)warnings.push('Le poids est décentré. La voiture va tirer de côté.')
 if(height>track*.61)warnings.push('Centre de gravité haut. Ralentis avant les virages.')
 }
 let radius=wheels.reduce((t,w)=>t+w.r,0)/(wheels.length||1)
 let grip=wheels.reduce((t,w)=>t+(w.t==='tire'?1.19:w.t==='wheel'?1:.83),0)/(wheels.length||1)
 let stall=air?Math.sqrt(2*mass*9.81/(1.225*area*1.22)):0
 let balance=air?wingX/area-cg.x:0
 return {mass,cg,area,power,drive,air,track,base,height,offset,wheels,grip,radius,tail,spoiler,stall,balance,thrustMoment,side:asym/(area||1)-cg.z,problems,warnings}
}
export const R=67,L=135,C=2*L+2*Math.PI*R
export function route(s){
 s=((s%C)+C)%C
 if(s<L)return [0,s,0]
 s-=L
 if(s<Math.PI*R)return [R*(1-Math.cos(s/R)),L+R*Math.sin(s/R),s/R]
 s-=Math.PI*R
 if(s<L)return [2*R,L-s,Math.PI]
 let a=(s-L)/R;return [R*(1+Math.cos(a)),-R*Math.sin(a),Math.PI+a]
}
export const routeDist=(x,z)=>Math.abs(Math.hypot(x-R,z-clamp(z,0,L))-R)
export function gates(air){
 return air?[[0,156,0,9],[0,283,0,21],[26,425,0,33],[59,584,0,31],[43,743,0,22],[-8,918,0,39],[-27,1084,0,31],[0,1256,0,17]]:Array.from({length:12},(_,i)=>[...route((i+1)*C/12),0])
}
export function initial(v){
 return {x:0,z:0,y:0,heading:0,speed:0,vy:0,yaw:0,bank:0,pitch:0,slip:0,time:0,gate:0,passed:0,course:gates(v.air),off:false,ended:'',spin:0,roll:0,stall:false}
}
export function step(v,s,input,dt,map=null){
 const oldX=s.x,oldZ=s.z
 if(s.ended)return
 const {gas,brake,turn,pull}=input, g=9.81,air=v.air
 if(!s.time&&!gas&&!brake)return
 s.time+=dt
 const speed=Math.abs(s.speed)
 if(air){
 const q=.6125*speed*speed
 let climb=clamp(s.vy/Math.max(5,speed),-.38,.38)
 const trim=clamp((v.balance+.4)*.019,-.17,.17)
 // Compensateur de profondeur : relâcher le manche stabilise le vol.
 const neutral=clamp((v.mass*g/Math.max(1,q*v.area)-.58)/3.88,-.13,.105)
 const target=neutral+.30*pull+trim+climb*.44+(s.y<2&&gas>.25?.046:0)
 s.pitch+=(target-s.pitch)*dt*2.55
 let aoa=s.pitch-climb,cl=clamp(.58+3.88*aoa,-.83,1.5)
 if(aoa>.395)cl*=Math.max(.29,1-(aoa-.395)*4.2)
 s.stall=s.y>1.2&&(speed<v.stall*.88||aoa>.42)
 let lift=q*v.area*cl
 let thrust=gas*3280*v.power*(1+v.drive*.23)
 let drag=q*(.61+v.area*(.052+.048*cl*cl)+v.tail*.072)
 s.speed=clamp(s.speed+dt*((thrust-drag)/v.mass-g*Math.sin(s.pitch)*.66-brake*8),0,100)
 s.bank+=dt*(turn*.81+clamp(v.side*.12,-.4,.4)-s.bank)*2.55
 s.yaw+=dt*((g*Math.tan(s.bank)/Math.max(speed,11)+turn*.067+gas*v.thrustMoment*.028)*(v.tail?1:1.34)-s.yaw)*(v.tail?3:1.6)
 s.vy+=dt*(lift*Math.cos(s.bank)/v.mass-g-s.vy*.63)
 s.vy=clamp(s.vy,-31,21);s.y+=s.vy*dt
 if(s.y<0){
 if(s.vy< -6.2||Math.abs(s.bank)>.62&&s.speed>16||!v.wheels.length&&s.vy< -2.5)s.ended='Atterrissage difficile'
 s.y=0;s.vy=0
 }
 if(s.y>190){s.y=190;s.vy=Math.min(0,s.vy)}
 if(!map&&(Math.abs(s.x)>450||s.z< -150||s.z>1510))s.ended='Hors de la zone de vol'
 }else{
 let dirt=map?!map.street(Math.round(s.x/map.size),Math.round(-s.z/map.size)):routeDist(s.x,s.z)>8.5;s.off=dirt
 const friction=v.grip*(dirt?.58:1)*(1+v.spoiler*speed*speed*.00016)
 let drive=gas*Math.min(6700*v.drive/(.48+v.radius*.55),118000*v.drive/Math.max(speed,1))
 let stopping=brake?(s.speed>0?11:3.8):0
 let loss=(.14+speed*speed*(.41+v.height*.25)/v.mass+(dirt?speed*.32:0))*Math.sign(s.speed)
 let next=s.speed+dt*(Math.min(drive/v.mass,g*friction)-stopping-loss)
 s.speed=clamp(!gas&&!brake&&s.speed*next<0?0:next,-7,60)
 const wheelbase=Math.max(1.1,v.base*.58)
 let desired=(turn*.46/(1+speed*.044)+v.offset*.014)*s.speed/wheelbase
 let lat=Math.abs(desired*s.speed),limit=g*friction
 let tip=g*Math.max(.1,v.track*.5-Math.abs(v.offset))/v.height
 s.roll=lat>tip&&tip<limit?s.roll+dt:Math.max(0,s.roll-dt)
 if(s.roll>.39)s.ended='Renversement'
 s.yaw+=(clamp(desired,-limit/Math.max(speed,1),limit/Math.max(speed,1))-s.yaw)*dt*5
 s.slip+=(clamp((lat-limit)*.108,0,3.6)*Math.sign(desired)-s.slip)*dt*4
 s.bank+=(-s.yaw*s.speed*.012*v.height-s.bank)*dt*6
 if(!map&&routeDist(s.x,s.z)>90)s.ended='Hors du circuit'
 }
 s.heading+=s.yaw*dt
 s.x+=dt*(Math.sin(s.heading)*s.speed-Math.cos(s.heading)*s.slip)
 s.z+=dt*(Math.cos(s.heading)*s.speed+Math.sin(s.heading)*s.slip)
 s.spin+=s.speed*dt/(v.radius*.55||.4)
 if(map)constrain(s,map,oldX,oldZ)
 let gate=s.course[s.gate]
 if(gate){
 let d=Math.hypot(s.x-gate[0],s.z-gate[1],s.y-gate[3])
 if(d<(map&&air?42:air?11:10)){s.gate++;s.passed++}
 else if(!map&&air&&s.z>gate[1]+11)s.gate++
 if(s.gate===s.course.length)s.ended=air?'Vol terminé':'Tour terminé'
 }
}
