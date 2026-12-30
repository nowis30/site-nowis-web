// Riposte original (source owned by NOWIS, 8b9035c36744f01feb7d49f4826a23189244cff4).
// The gallery is only the song/settings picker; the concert is the actual
// original engine, using the same immersive session as the salon.
import {makeChart,tracks,levels} from './lib/rhythm.mjs'
import {program,performanceInfo} from './lib/program.mjs'
import {viewKey,views,nextView} from './lib/questGuide.mjs'
import {defaultReach,reach} from './lib/quest.mjs'
import {primeKit} from './app/kitSound.js'
import {loadAudio} from './app/records.js'
import {audio} from './app/music.js'
import {enterQuest,primeVoices,questChart,performanceMap} from './app/questStage.js'

const read=(key,fallback)=>{try{return localStorage.getItem(key)??fallback}catch{return fallback}}
const save=(key,value)=>{try{localStorage.setItem(key,String(value))}catch{}}
const sequence=[0,1,2,...program.filter(i=>i>=3)]
const perPage=5

export function play(k){
  const {props,tag}=k
  let song=Number(read('riposte.salon.song',0)),level=Number(read('riposte.salon.level',0))
  if(!Number.isInteger(song)||!tracks[song])song=0
  if(!Number.isInteger(level)||!levels[level])level=0
  let view=read(viewKey,'tiles');if(!Object.hasOwn(views,view))view='tiles'
  // Hand-struck bass drum by default; both original modes remain available.
  let kickMode=read('riposte.vr.kickMode','stick');if(kickMode!=='pedal')kickMode='stick'
  let distance=reach(Number(read('riposte.vr.reach',defaultReach)))
  let page=Math.max(0,Math.floor(sequence.indexOf(song)/perPage)),busy=false,engine=null
  const pages=Math.ceil(sequence.length/perPage)
  const button=(text,x,y,w,fn,bg='#283c61',h=.087)=>tag(props,text,x,y,-1.62,w,h,bg,fn)
  const choose=(i)=>{if(busy)return;song=i;save('riposte.salon.song',song);draw()}
  function draw(){
    if(!k.alive||engine)return
    k.draw(()=>{
      button('RIPOSTE · CONCERT ORIGINAL',0,.21,1.6,null,'#11182c',.12)
      button('‹',-.7,.095,.18,()=>{if(!busy){page=(page+pages-1)%pages;draw()}},'#383064')
      button('Morceaux '+(page+1)+' / '+pages,0,.095,1.05,null,'#1c2541')
      button('›',.7,.095,.18,()=>{if(!busy){page=(page+1)%pages;draw()}},'#383064')
      sequence.slice(page*perPage,(page+1)*perPage).forEach((i,j)=>{
        button(tracks[i].name,0,-.009-j*.099,1.57,()=>choose(i),i===song?'#357c70':'#283c61')
      })
      button(levels[level],-.53,-.52,.49,busy?null:()=>{level=(level+1)%levels.length;save('riposte.salon.level',level);draw()},'#444075')
      button(views[view],0,-.52,.52,busy?null:()=>{view=nextView(view);save(viewKey,view);draw()},'#444075')
      button(kickMode==='stick'?'Kick tambour':'Kick pédales',.55,-.52,.52,busy?null:()=>{kickMode=kickMode==='stick'?'pedal':'stick';save('riposte.vr.kickMode',kickMode);draw()},'#444075')
      button('−',-.68,-.62,.16,busy?null:()=>{distance=reach(distance-1);save('riposte.vr.reach',distance);draw()})
      button('Recul : '+distance+' cm',-.385,-.62,.41,null,'#1c2541')
      button('+',-.09,-.62,.16,busy?null:()=>{distance=reach(distance+1);save('riposte.vr.reach',distance);draw()})
      button(busy?'Chargement…':'Entrer au concert',.42,-.62,.8,busy?null:start,'#16766a',.12)
    })
  }
  async function start(){
    if(busy||!k.alive)return
    busy=true;const selected=song,selectedLevel=level,selectedMode=kickMode,selectedView=view,selectedReach=distance
    // Resume audio from the actual headset click before any network requests.
    audio(true);draw();k.msg('Préparation de la batterie et de la chanson…')
    try{
      const [kit,,data]=await Promise.all([primeKit(),primeVoices(),tracks[selected].src?loadAudio(selected,s=>{if(k.alive)k.msg(s)}):null])
      if(!k.alive)return
      if(!kit)throw Error('Impossible de charger les sons de la batterie.')
      const chart=questChart(makeChart({drums:true,song:selected,level:selectedLevel,grid:data?.grid}),data?.buffer)
      const info=performanceInfo(selected)
      const motion=performanceMap(chart,data?.buffer,data?.grid?.beats,info.style)
      const prepared=await enterQuest(k.host.session,chart,false,selectedReach,{
        view:selectedView,onView:v=>{view=v;save(viewKey,v)},beats:data?.grid?.beats,kickMode:selectedMode,
        motion,singer:info.singer,clip:info.clip,offset:info.offset,
        embedded:{renderer:k.host.renderer,onExit:()=>{if(k.alive)k.gallery()}}
      })
      if(!k.alive){prepared?.dispose();return}
      if(!prepared)throw Error('Le concert ne peut pas démarrer.')
      engine=prepared
      // Transfer frame ownership only, not XR session ownership.
      k.external=(t,frame)=>engine.frame(t,frame)
      k.suspend=()=>engine?.suspend()
    }catch(e){
      if(!k.alive)return
      engine?.dispose();engine=null;busy=false;draw();k.msg(e.message||'Impossible de charger le concert. Réessaie.')
    }
  }
  k.dispose=()=>{engine?.dispose();engine=null}
  k.suspend=()=>engine?.suspend()
  k.riposte={get song(){return song},get level(){return level},get engine(){return engine}}
  k.msg('Choisis ta chanson, ta partition et ton niveau.')
  draw()
}
