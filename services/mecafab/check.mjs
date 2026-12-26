// Start the service on a local port before running this smoke test.
import WebSocket from 'ws'
import assert from 'node:assert/strict'
import {plans} from '../../public/jeux/mecafab/parts.js'
const endpoint='ws://127.0.0.1:'+(process.env.PORT||10000)+'/race'
const all=[]
async function user(){
 const ws=new WebSocket(endpoint,{origin:'https://nowis.store'})
 all.push(ws)
 const queue=[]
 ws.on('message',d=>{queue.push(JSON.parse(d))})
 await new Promise((res,rej)=>{ws.once('open',res);ws.once('error',rej)})
 return {ws,send:(type,m={})=>ws.send(JSON.stringify({type,...m})),async get(type,f=()=>true){
 const deadline=Date.now()+8000
 while(Date.now()<deadline){
 const at=queue.findIndex(m=>m.type===type&&f(m))
 if(at>=0)return queue.splice(at,1)[0]
 await new Promise(r=>setTimeout(r,15))
 }
 throw Error('Délai dépassé '+type)
 }}
}
try{
 const a=await user(),b=await user(),c=await user()
 a.send('create',{name:'Bleu',parts:plans[0][3]})
 const {code}=await a.get('welcome')
 assert(code.length===6)
 b.send('join',{name:'Rose',code,parts:plans[1][3]})
 assert.match((await b.get('error')).message,/auto/)
 b.send('join',{name:'Rose',code,parts:plans[5][3]})
 const hello=await b.get('welcome')
 a.send('start');await a.get('error')
 b.ws.close();await a.get('lobby',m=>m.players.length===2&&!m.players[1].online)
 c.send('resume',{code,token:hello.token})
 assert.equal((await c.get('welcome')).id,hello.id)
 for(let p of [a,c])p.send('ready',{ready:true})
 await a.get('lobby',m=>m.players.length===2&&m.players.every(x=>x.ready))
 a.send('start')
 const go=await a.get('start');assert(go.frame.remaining>3000)
 await c.get('start')
 const timer=setInterval(()=>{for(let p of [a,c])p.send('control',{gas:1,turn:0})},140)
 await a.get('frame',m=>m.time>1)
 let snap=await c.get('frame',m=>m.time>4)
 assert(snap.states.every(x=>x.passed===1))
 assert(snap.states[0].z!==snap.states[1].z)
 assert(snap.states.every(x=>x.time===snap.states[0].time))
 clearInterval(timer)
 console.log('Départ, reprise, véhicules, synchronisation et classement OK',snap.rank.map(x=>x.id))
 for(let p of [a,c])p.send('leave')
}finally{for(let ws of all)ws.close()}
