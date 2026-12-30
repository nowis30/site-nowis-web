import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from '../public/jeux/mecafab/three.js'
import {studio,supports} from '../public/vr/studio.js'
import * as C from '../public/vr/chess.js'
import {Engine as P} from '../public/vr/parchesi.js'
globalThis.document={createElement:()=>({getContext:()=>({beginPath(){},roundRect(){},fill(){},fillText(){}})})}
globalThis.window={}
const games=JSON.parse(readFileSync('public/vr/games.json'))
const own=['vertige','smash-50','riposte','terre','mecafab','village']
for(const game of games){
 if(own.includes(game.id))continue
 test(game.id+' · scène 3D, actions, manche, sortie',()=>{
  assert.ok(supports(game.id))
  const rig=new T.Group(),app=studio(T,rig,{local:[],videos:[]},()=>{},()=>{},()=>{},{})
  app.launch(game)
  const activity=rig.children.at(-1)
  let peak=0
  for(let i=0;i<120;i++){
    app.tick(50*i,[{gamepad:{axes:i%2?[0,0]:[Math.sin(i),Math.cos(i)]}}])
    if(i%10)continue
    rig.updateMatrixWorld()
    const actions=[]
    activity.children[0].traverse(o=>{
      if(o.userData.action)actions.push(o.userData.action)
      if(o.isMesh)assert.ok(o.matrixWorld.elements.every(Number.isFinite))
    })
    activity.children[1].traverse(o=>{if(o.userData.action&&o.position.z===-1.32)actions.push(o.userData.action)})
    peak=Math.max(peak,actions.length)
    if(actions.length)actions[(i*7+3)%actions.length](new T.Ray())
  }
  assert.ok(peak)
  app.close();assert.ok(!activity.parent)
  app.dispose()
 })
}
test('Les pièces jouent uniquement des coups légaux',()=>{
 let s=C.newState()
 assert.equal(C.legalMoves(s).length,20)
 let m=C.legalMoves(s).find(m=>m.from.r===6&&m.from.c===4&&m.to.r===4)
 s=C.applyMove(s,m)
 assert.equal(s.board[4][4].type,'P')
 assert.equal(s.turn,'b')
})
test('Le Parchési sort un pion sur un 5',()=>{
 const s=P.createGame({seats:P.COLORS.map(color=>({color,name:color}))})
 P.roll(s,Math.random,[5,1])
 const legal=P.legalMoves(s)
 assert.ok(legal.length)
 P.applyMove(s,legal[0],Math.random)
 assert.equal(s.players[0].pawns[0].p,0)
})
