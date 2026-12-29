import {enterXR} from '/jeux/mecafab/vr.js?v=18'
import {friends} from '/jeux/mecafab/friends.js?v=18'
import {plans} from '/jeux/mecafab/parts.js'
import {migrateFrames} from '/jeux/mecafab/frames.js'

// Same plans, workbench, settings, worlds and vehicles as MécaFab on its own.
export async function play(k,bruit){
  const {renderer,controllers,session}=k.host
  const db={counts:[],won:[],slots:[[],[],[]],slot:0,mute:false}
  const saved=localStorage.getItem('mecafab1')
  if(saved){
    Object.assign(db,JSON.parse(saved))
    if(!db.sheetEdition){
      if(!localStorage.getItem('mecafab1-before-sheets'))localStorage.setItem('mecafab1-before-sheets',saved)
      migrateFrames(db,plans)
    }
    for(const parts of db.slots)for(const p of parts)if(p.t==='cube')p.t='sling'
  }
  db.sheetEdition=1
  db.counts=plans.map((p,i)=>Math.min(db.counts[i]||0,p[3].length))
  const save=()=>localStorage.setItem('mecafab1',JSON.stringify(db))
  const tone=ok=>{if(!db.mute)bruit(ok?'bois':'clic')}
  const plan=plans.findIndex(p=>p[2]==='structure')
  const network=friends({db,tone,busy(){},host:true,link:k.link})
  const controls=controllers.map(()=>new k.T.Group())
  const host={renderer,controls,session}
  const off=[]
  k.dispose=()=>{
    for(const f of off)f()
    host.dispose?.()
    renderer.xr.setFoveation?.(.35)
  }
  await enterXR({host,db,save,tone,friends:network,preview:true,plan,back:k.gallery,done(){}})
  if(!k.alive)return
  controllers.forEach((c,i)=>{
    const target=controls[i]
    if(c.userData.source)target.dispatchEvent({type:'connected',data:c.userData.source})
    for(const type of ['connected','disconnected','selectstart']){
      const forward=e=>target.dispatchEvent({type,data:e.data})
      c.addEventListener(type,forward)
      off.push(()=>c.removeEventListener(type,forward))
    }
  })
  k.external=(t,frame)=>{
    controls.forEach((target,i)=>{
      const c=controllers[i]
      target.visible=c.visible
      target.position.copy(c.position);target.quaternion.copy(c.quaternion)
    })
    host.frame(t,frame)
  }
  if(k.link?.ensemble){
    // Open the shared workbench directly in the existing friends room.
    host.join?.()
    await network.follow()
  }
}
