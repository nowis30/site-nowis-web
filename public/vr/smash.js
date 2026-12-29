// Table du salon. Même moteur de trajectoires, de points et de duels que Smash 50.
import {Match,H,DL,DW} from '../jeux/smash-50/engine.js'
import {JOUEURS} from '../jeux/smash-50/data.js'
import {enFace} from './duo.js?v=18'
const clamp=x=>Math.max(-1,Math.min(1,x))
export function play(k,bruit){
  const {T,props,box,disc,orb,group,tag,duo}=k
  const z=-1.96, y=-1.5
  const court=group(props,0,y,z)
  const mint=0x72ffdc,navy=0x152347
  const table=group(court)
  box(table,0x076d86,0,H-.035,0,2*DW,.07,2*DL)
  for(const s of [-1,1]){
    box(table,mint,s*DW,H,0,.015,.005,2*DL)
    box(table,mint,0,H,s*DL,2*DW,.005,.02)
    box(table,navy,s*(DW+.02),H+.074,0,.026,.18,.026)
    for(const i of [-1,1])box(table,navy,s*.63,H/2,i*1.18,.058,H,.058)
  }
  box(table,0xffffff,0,H,0,.01,.005,DL*2)
  for(let n=0;n<11;n++)box(table,n===10?mint:navy,0,H+.015*n,0,DW*2,.006,.005)
  for(let n=-29;n<=29;n++)box(table,navy,n*.026,H+.075,0,.004,.15,.005)
  k.batch(table)
  const paddle=(color)=>{
    const p=group(court)
    disc(p,0xe9a75b,0,-.145,0,.022,.154)
    disc(p,color,0,0,0,.125,.024).rotation.x=Math.PI/2
    disc(p,0xf5d18e,0,0,0,.127,.008).rotation.x=Math.PI/2
    return p
  }
  const hand=paddle(0xe42461), rival=paddle(0x4228bc),ball=orb(court,0xffa41e,0,0,0,.035)
  const cpu=group(court,0,0,-1.85)
  orb(cpu,0xffc28e,0,1.46,0,.168)
  for(const s of [-1,1])orb(cpu,navy,.067*s,1.49,.152,.019)
  disc(cpu,0x332356,0,1.57,0,.186,.088)
  const shirt=disc(cpu,mint,0,1.067,0,.21,.49)
  let level=0,m,opponent,buttons,elapsed=0
  function score(){
    const finish=m.phase==='fini'
    k.msg([m.score[0],m.score[1]].join('   –   ')+'    ·    '+(finish?(m.gagnant===0?'Victoire !':'Fin du match'):m.phase==='service'?(m.qui?'Service adverse':'Touche Servir ou frappe la balle'):'Premier à 7 · deux points d’écart'))
  }
  function start(n){
    level=(n+50)%50
    const player=JOUEURS[level]
    const online=duo&&duo.n===2
    m=new Match({niveau:level+1,style:player.style,vr:true,premier:online?duo.moi:0,
      duel:online?{x:0,mx:0,my:1,mz:-1.58}:null})
    cpu.visible=!online
    shirt.material.color.set(player.look.maillot||mint)
    opponent?.removeFromParent()
    opponent=tag(props,online?duo.nom(1-duo.moi):'Nº '+(level+1)+'   '+player.nom,0,.095,-2.2,1.18,.122,'#193559')
    m.sur=(e,d)=>{
      if(e==='frappe'){
        bruit('pop')
        if(online&&d.qui===0)duo.envoyer('coup',{p:m.p,v:m.v,w:m.w,score:m.score,service:d.service,force:d.force,smash:d.smash})
      }
      if(e==='rebond')bruit('bois',.45)
      if(e==='point'&&online&&!d.recu)duo.envoyer('point',{...d,score:m.score})
      if(e==='fini')bruit(m.gagnant===0?'bravo':'oups')
      if(e!=='rebond')score()
    }
    buttons?.removeFromParent();buttons=group(props)
    if(!online)for(const i of [-1,1])tag(buttons,i<0?'← Adversaire':'Adversaire →',i*.63,.094,-2.05,.44,.104,'#513887',()=>start(level+i))
    tag(buttons,'Servir',-.55,-.23,-1.43,.36,.103,'#116152',()=>{if(m.phase==='service')m.monCoup({x:0,force:.3,effet:0})})
    score()
  }
  start(0)
  if(duo){
    duo.asseoir(enFace(z))
    const validScore=d=>Array.isArray(d?.score)&&d.score.length===2&&d.score.every(Number.isFinite)
    duo.sur('coup',(d,i)=>{
      if(i===duo.moi||!validScore(d)||![d.p,d.v,d.w].every(v=>v&&[v.x,v.y,v.z].every(Number.isFinite)))return
      m.recevoirFrappe(d)
    })
    duo.sur('point',(d,i)=>{if(i!==duo.moi&&validScore(d)&&[0,1].includes(d.gagne)){m.recevoirPoint(d);score()}})
    duo.sur('raquette',v=>{if(m.duel&&Array.isArray(v)&&v.length===3&&v.every(Number.isFinite))Object.assign(m.duel,{mx:-v[0],my:v[1],mz:-v[2],x:-v[0]})})
  }
  const last=new T.Vector3(),speed=new T.Vector3(),toBall=new T.Vector3(),zero=new T.Vector3()
  const path=new T.Line3()
  hand.position.set(.22,1,1.51)
  let pointer=.2
  k.aim=ray=>{
    const r=ray.clone().applyMatrix4(k.rig.matrixWorld.clone().invert())
    if(r.direction.z<-.2)pointer=clamp(r.origin.x+(-.53-r.origin.z)*r.direction.x/r.direction.z)
  }
  k.tick=dt=>{
    m.pas(dt)
    const p=m.p, h=k.mains.cotes.findLast(h=>h.vue)
    last.copy(hand.position)
    if(h){
      hand.position.copy(h.p);hand.position.y+=.125-y;hand.position.z-=z+.05
    }else hand.position.set(pointer,m.arrivee?.y||1,1.51)
    speed.subVectors(hand.position,last).multiplyScalar(1/Math.max(.004,dt))
    m.moiX=hand.position.x
    if(m.duel&&(elapsed+=dt)>.09){elapsed=0;duo.envoyer('raquette',hand.position.toArray())}
    cpu.position.x=m.lui.x
    rival.position.set(m.lui.mx,m.lui.my,m.lui.mz)
    ball.position.copy(p);ball.visible=p.y>0
    path.set(last,hand.position).closestPointToPoint(ball.position,true,toBall)
    const near=toBall.distanceTo(ball.position)<.177
    if(near&&(m.phase==='jeu'||(m.phase==='service'&&speed.z<-.25&&m.t>.3))){
      if(m.monCoup({x:clamp(-p.x*.72+speed.x*.18),force:Math.min(.95,.24+speed.distanceTo(zero)*.096),effet:clamp(speed.y*.16)}))
        if(h)k.mains.sentir(h,.5,35)
    }
  }
}
