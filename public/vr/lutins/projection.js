// Le repère du salon suit le recentrage du casque. On réutilise sa session,
// sa caméra stéréo et sa boucle de rendu. Le son donne le temps du film.
export function projeter(k,retour,salon,eclairages,film='lutins') {
  const ramasse=film==='ramasse'
  const decor=k.group(k.rig,0,ramasse?0:-1.22,0)
  const audio=new Audio(ramasse?'/vr/ramasse/chanson.mp3':'/vr/lutins/chanson.mp3')
  // Garder les commandes sous la table et devant les personnages.
  if(ramasse){k.ui.scale.setScalar(.58);k.ui.position.y=-.29}
  const attente=k.tag(k.ui,'Préparation du film…',0,0,-1.8,1.36,.13)
  const invitation=k.tag(k.ui,'Sélectionne Lecture pour démarrer.',0,-.63,-1.33,1.5,.106)
  invitation.visible=false
  const etat=eclairages.map(l=>l.visible)
  let animer,lecture=true,erreur=false,sequence=0
  const bas=(titre,x,w,action)=>k.tag(k.ui,titre,x,-.89,-1.33,w,.105,'#192c46',action)
  const pause=()=>{lecture=false;sequence++;audio.pause()}
  function panne(){
    if(!k.alive)return
    pause();erreur=true;attente.visible=false
    k.msg('Film indisponible. Reviens à la vidéothèque pour réessayer.')
  }
  function jouer(){
    if(!k.alive||erreur||!animer)return
    lecture=true
    const n=++sequence
    audio.play().catch(()=>{
      if(!k.alive||n!==sequence)return
      pause();attente.visible=false
      invitation.visible=true
    })
  }
  function sauter(delta){
    if(Number.isFinite(audio.duration))audio.currentTime=Math.min(audio.duration,Math.max(0,audio.currentTime+delta))
  }
  bas('Vidéothèque',-.87,.42,retour)
  bas('− 15 s',-.491,.28,()=>sauter(-15))
  bas('Lecture / Pause',0,.61,()=>lecture?pause():jouer())
  bas('+ 15 s',.491,.28,()=>sauter(15))
  bas('Salon 3D',.87,.42,salon)
  const progression=k.box(k.ui,0xffd17a,0,-.815,-1.33,.01,.008,.01)
  audio.onerror=panne
  audio.onplaying=()=>{attente.visible=false;invitation.visible=false}
  audio.onended=()=>{if(k.alive)retour()}
  k.suspend=pause
  k.tick=()=>{
    if(!animer)return
    animer(audio.currentTime)
    progression.scale.x=Math.max(.001,2*(audio.currentTime/audio.duration||0))
    progression.position.x=-1+progression.scale.x/2
  }
  k.dispose=()=>{
    audio.onended=audio.onerror=audio.onplaying=null
    pause();audio.removeAttribute('src');audio.load()
    eclairages.forEach((l,i)=>l.visible=etat[i])
    decor.removeFromParent()
    const resources=new Set()
    decor.traverse(o=>{
      if(o.geometry&&!o.isSprite)resources.add(o.geometry)
      if(o.material)resources.add(o.material)
      if(o.material?.map)resources.add(o.material.map)
    })
    for(const resource of resources)resource.dispose()
    decor.clear();animer=null
  }
  async function charger(){
    if(ramasse){
      const image=new Image()
      image.src='/vr/ramasse/appartement.png'
      const [{createScene}]=await Promise.all([import('../ramasse/scene.js'),image.decode()])
      if(!k.alive||erreur)return
      const scene=createScene(image)
      decor.add(scene.group)
      animer=scene.animate
    }else{
      const {world}=await import('./scene.js')
      if(!k.alive||erreur)return
      animer=world(decor)
    }
    for(const l of eclairages)l.visible=false
    k.tick()
    if(lecture)jouer()
    else attente.visible=false
  }
  charger().catch(e=>{console.warn('Film 360',film,e);panne()})
}
