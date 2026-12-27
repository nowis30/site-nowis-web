import {initPlot,plotData,editPlot,roam,cruise,resetPilot} from './shared.mjs'
import {place} from '../../public/jeux/mecafab/circuit.js'
import {createServer} from 'node:http'
import {randomInt, randomUUID} from 'node:crypto'
import {WebSocketServer} from 'ws'
import {defs,panelSize} from '../../public/jeux/mecafab/parts.js'
import {measure,initial,step,clamp} from '../../public/jeux/mecafab/physics.js'

const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const rooms=new Map(), clients=new Set(), quotas=new Map()
const makeCode=()=>Array.from({length:6},()=>alphabet[randomInt(alphabet.length)]).join('')
const MAX_TIME=240
const send=(ws,obj)=>{if(ws?.readyState===1&&ws.bufferedAmount<160000)ws.send(JSON.stringify(obj))
 else if(ws?.readyState===1&&obj.type!=='frame')ws.close(1013)}
const broadcast=(room,obj)=>room.players.forEach(p=>send(p.ws,obj))
const fail=(ws,message)=>send(ws,{type:'error',message})
const zeros=()=>({turn:0,pull:0,gas:0,brake:0})
const num=(v,lo=-1)=>Number.isFinite(v)?clamp(v,lo,1):0
function validate(data){
 if(!Array.isArray(data)||!data.length||data.length>80)throw Error('Choisis un véhicule de 1 à 80 pièces.')
 let costly=0
 const parts=data.map(p=>{
  if(p?.t==='cube')p={...p,t:'sling'}
  if(!p||typeof p.t!=='string'||!Object.hasOwn(defs,p.t)||!Number.isInteger(p.c)||p.c<0||p.c>16777215)throw Error('Pièce inconnue.')
  if(['wheel','tire','small'].includes(p.t)&&++costly>10)throw Error('Limite de 10 roues en course.')
  const part={t:p.t,c:p.c}
  if(p.js!=null){
   const grid=panelSize(p.t)
   const hole=(v,n)=>Number.isFinite(v)&&Math.abs(v)<n*.345&&Math.abs(v/.69+(n-1)/2-Math.round(v/.69+(n-1)/2))<.0001
   if(!grid||![1,-1].includes(p.js)||!hole(p.jx,grid[0])||!hole(p.jy,grid[1]))throw Error('Fixation invalide.')
   Object.assign(part,{js:p.js,jx:p.jx,jy:p.jy})
  }
  if(p.t==='rope'&&p.len!=null){
   if(!Number.isFinite(p.len)||p.len<.12||p.len>100)throw Error('Longueur de corde invalide.')
   part.len=p.len
  }
  for(const key of ['x','y','z','rx','ry','rz']){
   if(!Number.isFinite(p[key])||Math.abs(p[key])>(key.length===1?50:1000))throw Error('Recentre les pièces dans ton atelier.')
   part[key]=p[key]
  }
  return part
 })
 const v=measure(parts)
 if(v.problems.length)throw Error(v.problems[0])
 return {parts,v}
}
function roster(r){
 broadcast(r,{type:'lobby',shared:!!r.map,total:r.map?.gates.length,driveFrame:r.map&&traffic(r),code:r.code,air:r.air,host:r.host,players:r.players.map(p=>({id:p.id,name:p.name,parts:p.parts,riding:!!p.riding,ready:p.ready,online:!!p.ws}))})
}
function traffic(r){
 const drivers=r.players.filter(p=>p.riding&&p.ws)
 const states=drivers.map(p=>{
  const {course,...s}=p.s
  return {id:p.id,...s}
 })
 return {type:'frame',ride:true,remaining:0,time:1,states,rank:states.map(s=>({id:s.id,passed:0}))}
}
function standings(r){
 const list=r.players.map(p=>{
  let s=p.s,g=s.course[s.gate]
  let distance=g?Math.hypot(s.x-g[0],s.z-g[1],s.y-g[3]):0
  const done=['Tour terminé','Vol terminé'].includes(s.ended)
  return {id:p.id,passed:s.passed,gate:s.gate,time:s.time,done,reason:s.ended,distance,online:!!p.ws}
 })
 return list.sort((a,b)=>Number(b.done)-Number(a.done)||Number(!!a.reason&&!a.done)-Number(!!b.reason&&!b.done)||b.passed-a.passed||(a.done&&b.done?a.time-b.time:b.gate-a.gate||a.distance-b.distance))
}
function snapshot(r){
 let t=Date.now()
 return {type:'frame',remaining:Math.max(0,r.start-t),time:r.ticks/60,limit:r.limit||MAX_TIME,rank:standings(r),states:r.players.map(p=>{
  let {course,...s}=p.s
  for(let k of Object.keys(s))if(typeof s[k]==='number')s[k]=Math.round(s[k]*1000)/1000
  return {id:p.id,...s}
 })}
}
function finish(r){
 r.phase='results';r.last=Date.now()
 r.result={type:'results',rank:standings(r)}
 broadcast(r,snapshot(r));broadcast(r,r.result)
}
function remove(p){
 const r=p.room
 if(!rooms.has(r.code))return
 p.ws=null;p.lost=0;p.quit=true
 if(r.phase==='race'){
  if(!p.s.ended)p.s.ended='Abandon'
 }else r.players=r.players.filter(x=>x!==p)
 const live=r.players.find(x=>x.ws&&!x.quit)
 if(!r.players.some(x=>!x.quit)){rooms.delete(r.code);return}
 if(r.host===p.id)r.host=live?.id??r.players.find(x=>!x.quit)?.id
 if(r.phase==='lobby')roster(r)
 else if(r.phase==='results')broadcast(r,{type:'host',host:r.host})
}
function welcome(p){
 const r=p.room
 send(p.ws,{type:'welcome',id:p.id,token:p.token,code:r.code})
 if(r.map)send(p.ws,{...plotData(r),undo:!!p.history?.[0].length,redo:!!p.history?.[1].length})
 if(r.phase==='lobby'){roster(r);return}
 send(p.ws,{type:'start',air:r.air,host:r.host,players:r.players.map(x=>({id:x.id,name:x.name,parts:x.parts})),frame:snapshot(r)})
 if(r.phase==='results')send(p.ws,r.result)
}
function entry(ws,m){
 let r=rooms.get(m.code)
 if(m.type==='resume'){
  let p=r?.players.find(p=>!p.quit&&p.token===m.token)
  if(!p)return fail(ws,'Cette place a expiré. Rejoins un nouveau salon.')
  const prev=p.ws;p.ws=ws;ws.player=p;p.lost=0;prev?.close()
  welcome(p);return
 }
 if(!['join','create'].includes(m.type))return
 if(m.type==='create'&&rooms.size>=120)return fail(ws,'Serveur complet. Réessaie bientôt.')
 if(m.type==='join'){
  if(r?.map&&m.protocol!==2)return fail(ws,'Recharge MécaFab pour rejoindre le monde partagé.')
  if(!r)return fail(ws,'Salon introuvable. Vérifie le code à 6 caractères.')
  if(r.phase!=='lobby')return fail(ws,'Course en cours. Attends le retour au salon.')
  if(r.players.length>=4)return fail(ws,'Ce salon est complet.')
 }
 let name=String(m.name||'').normalize('NFC').replace(/[^\p{L}\p{N} _-]/gu,'').trim().slice(0,16)
 if(!name)return fail(ws,'Choisis un pseudo avec des lettres ou des chiffres.')
 const vehicle=validate(m.parts)
 if(m.type==='create'){
  let code=makeCode();while(rooms.has(code))code=makeCode()
  r={code,players:[],phase:'lobby',air:vehicle.v.air,last:Date.now()}
  if(m.protocol===2&&m.plot)initPlot(r,m.plot)
  rooms.set(code,r)
 }
 if(vehicle.v.air!==r.air)return fail(ws,r.air?'Choisis un avion pour ce salon.':'Choisis une auto pour ce salon.')
 let id=[0,1,2,3].find(n=>!r.players.some(p=>p.id===n))
 if(r.players.some(p=>p.name.toLowerCase()===name.toLowerCase()))name=name.slice(0,12)+' '+(id+1)
 const p={...vehicle,id,name,ws,ready:false,room:r,token:randomUUID(),input:zeros()}
 ws.player=p;r.players.push(p);r.host??=id;r.last=Date.now()
 welcome(p)
}
function handle(ws,m){
 const p=ws.player
 if(!p)return entry(ws,m)
 if(p.ws!==ws||p.quit)return
 const r=p.room
 if(m.type==='leave'){remove(p);ws.close();return}
 if(r.map&&m.type==='reset'&&(p.riding||r.phase==='race')&&p.s&&!p.s.ended){
  if(Date.now()-(p.resetAt||0)>1500){p.resetAt=Date.now();resetPilot(p)}
  return
 }
 if(r.map&&r.phase==='lobby'){
  if(m.type==='edit'){
   if(editPlot(p,m,send))roster(r)
   return
  }
  if(m.type==='ride'){roam(p,m.on===true);roster(r);return}
  if(p.riding&&m.type!=='control')return
 }
 if(r.phase==='race'||p.riding){
  if(m.type==='control'){
   p.input={gas:num(m.gas,0),brake:num(m.brake,0),turn:num(m.turn),pull:num(m.pull)}
   p.updated=Date.now()
  }
  return
 }
 if(m.type==='again'&&r.phase==='results'&&r.host===p.id){
  r.players=r.players.filter(q=>!q.quit)
  r.phase='lobby';r.last=Date.now()
  for(const q of r.players)q.ready=false
  roster(r);return
 }
 if(r.phase!=='lobby')return
 if(m.type==='ready'){
  if(r.map&&m.ready&&(r.map.error||m.rev!==r.rev))return fail(ws,r.map.error||'Le tracé a changé. Confirme à nouveau.')
  p.ready=m.ready===true;r.last=Date.now();roster(r)
 }else if(m.type==='car'){
  if(Date.now()-(p.lastEdit||0)<550)return fail(ws,'Attends un instant avant de changer de véhicule.')
  p.lastEdit=Date.now()
  const change=validate(m.parts)
  if(change.v.air!==r.air)return fail(ws,'Véhicule incompatible avec ce parcours.')
  Object.assign(p,change,{ready:false});r.last=Date.now();roster(r)
 }else if(m.type==='start'&&r.host===p.id){
  if(r.players.length<2||!r.players.every(p=>p.ready&&p.ws))return fail(ws,'Il faut au moins 2 pilotes et tout le monde doit être prêt.')
  if(r.map?.error)return fail(ws,r.map.error)
  r.phase='race';r.limit=Math.max(MAX_TIME,(r.map?.gates.length||0)*5);r.start=Date.now()+4400;r.ticks=0
  r.players.forEach((q,i)=>{
   q.input=zeros();q.s=initial(q.v)
   if(r.map){
    q.s.course=r.map.gates;place(q.s,r.map,(i-(r.players.length-1)/2)*(r.air?5:3.6))
   }else q.s.x=(i-(r.players.length-1)/2)*(r.air?5:3.6)
  })
  broadcast(r,{type:'start',air:r.air,host:r.host,players:r.players.map(q=>({id:q.id,name:q.name,parts:q.parts})),frame:snapshot(r)})
 }
}
const server=createServer((req,res)=>{
 res.writeHead(req.url==='/healthz'||req.url==='/'?200:404,{'content-type':'text/plain','cache-control':'no-store'})
 res.end('MécaFab • courses en ligne')
})
const wss=new WebSocketServer({noServer:true,maxPayload:49152,perMessageDeflate:false})
const origins=new Set(['https://nowis.store','https://www.nowis.store'])
server.on('upgrade',(req,socket,head)=>{
 const ip=req.headers['cf-connecting-ip']||req.socket.remoteAddress
 const q=quotas.get(ip)||{n:0,until:Date.now()+60000}
 if(req.url!=='/race'||!origins.has(req.headers.origin)||clients.size>=520||++q.n>100){socket.destroy();return}
 quotas.set(ip,q)
 wss.handleUpgrade(req,socket,head,ws=>{
  ws.on('error',()=>ws.terminate());clients.add(ws)
  ws.alive=true;ws.on('pong',()=>ws.alive=true)
  let count=0,epoch=Date.now(),attempts=0
  ws.on('message',(data,binary)=>{
   if(Date.now()-epoch>=1000){count=0;epoch=Date.now()}
   if(binary||++count>40||(!ws.player&&++attempts>8)||(ws.player&&data.length>400&&count>4)){ws.close(1008);return}
   let m
   try{m=JSON.parse(data)}catch{return ws.close(1007)}
   if(!m||typeof m!=='object'||Array.isArray(m))return
   if(ws.player&&['edit','ride','ready','again','car','start'].includes(m.type)){
    if(Date.now()-(ws.window||0)>=1000){ws.window=Date.now();ws.changes=0}
    if(++ws.changes>12)return fail(ws,'Un instant, tu vas trop vite.')
   }
   try{handle(ws,m)}catch(e){fail(ws,e.message.slice(0,120))}
  })
  ws.on('close',()=>{
   clients.delete(ws);let p=ws.player
   if(!p||p.ws!==ws)return
   p.ws=null;p.lost=Date.now();p.input=zeros()
   if(p.room.phase==='lobby'){p.ready=false;roster(p.room)}
  })
 })
})
setInterval(()=>{
 let now=Date.now()
 for(let r of rooms.values()){
  if(r.phase==='lobby'&&r.map&&r.players.some(p=>p.riding&&p.ws)){
   for(const p of r.players)cruise(p,now,zeros)
   if(now-(r.lastFrame||0)>=75){
    r.lastFrame=now;const state=traffic(r)
    for(const p of r.players)if(p.riding)send(p.ws,state)
   }
  }
  if(r.phase!=='race')continue
  const due=Math.min(Math.floor((now-r.start)*.06),r.ticks+30)
  while(r.ticks<due){
   r.ticks++
   for(let p of r.players){
    if(p.s.ended)continue
    if(now-(p.updated||0)>800)p.input=zeros()
    p.s.time=(r.ticks-1)/60
    step(p.v,p.s,p.input,1/60,r.map)
    p.s.time=r.ticks/60
    if(!p.s.ended&&r.ticks>=(r.limit||MAX_TIME)*60)p.s.ended='Temps écoulé'
   }
  }
  if(r.players.every(p=>p.s.ended))finish(r)
  else if(now-(r.lastFrame||0)>=75){r.lastFrame=now;broadcast(r,snapshot(r))}
 }
},1000/60)
setInterval(()=>{
 let now=Date.now()
 for(let r of rooms.values()){
  if(r.phase!=='race'&&now-r.last>1200000){
   rooms.delete(r.code)
   for(let p of r.players){fail(p.ws,'Salon fermé après 20 minutes d’inactivité.');p.ws?.close()}
   continue
  }
  for(let p of [...r.players])if(!p.quit&&p.lost&&now-p.lost>20000)remove(p)
 }
 for(let [k,v] of quotas)if(now>=v.until)quotas.delete(k)
},1000)
setInterval(()=>{
 for(let ws of clients){
  if(!ws.alive||!ws.player){ws.terminate();continue}
  ws.alive=false;ws.ping()
 }
},20000)
server.listen(Number(process.env.PORT||10000),'0.0.0',()=>console.log('MécaFab en ligne'))
