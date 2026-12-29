// Riposte en séance continue. Un tambour de grosse caisse, aucune pédale
// obligatoire. Chaque repère demande une seule frappe, avec l'une ou l'autre main.
export function play(k,bruit){
  const {T,props,box,orb,disc,tag,group}=k
  const kit=[
    ['Charleston',-.48,-.26,-.31,0xf6c96d],['Caisse claire',-.25,-.4,-.31,0x72e6fa],
    ['Grosse caisse',0,-.43,-.33,0xff6391],['Tom grave',.27,-.39,-.34,0xbba3ff],
    ['Ride',.49,-.25,-.3,0xffca78],['Tom 1',-.15,-.28,-.57,0x56e0b0],
    ['Tom 2',.14,-.28,-.57,0x6ab9fc],['Crash',-.405,-.15,-.56,0xffdc98]
  ]
  const pads=[],sticks=[],pattern=[2,0,1,0,2,5,1,4,2,0,1,7,2,6,3,1]
  const video=document.createElement('video')
  video.playsInline=true;video.preload='metadata'
  const tex=new T.VideoTexture(video);tex.colorSpace=T.SRGBColorSpace
  const screen=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:tex}))
  props.add(screen);screen.position.set(0,-.105,-2.45)
  box(props,0x110b28,0,-.105,-2.48,1.96,1.02,.04)
  const resize=()=>{
    const aspect=(video.videoWidth||16)/(video.videoHeight||9)
    screen.scale.set(Math.min(1.91,aspect*.986),Math.min(.986,1.91/aspect),1)
  }
  video.onloadedmetadata=resize;resize()
  let audio=video,index=0,offset=0,bpm=100,score=0,last=-1,chain=0,title,stats,source,origin=0,mode='Libre',stopped=true
  const bars=group(props)
  for(let i=0;i<14;i++){
    const x=(i%7-3)*.385
    box(bars,i<7?0x5b29ad:0xf63682,x,i<7?.46:-.674,-2.51,.374,.022,.035)
  }
  function show(){
    stats?.removeFromParent()
    stats=tag(props,mode==='Libre'?'Jeu libre · frappe les tambours':bpm+' BPM   ·   '+score+' points   ·   série de '+chain,0,-.36,-1.45,1.12,.078,'#202151')
    k.trim()
  }
  function pause(){stopped=true;audio.pause();video.pause()}
  function sync(){if(audio!==video&&video.readyState)video.currentTime=Math.max(0,audio.currentTime-offset)}
  function start(){
    if(!source)return
    stopped=false;sync()
    const clip=source
    Promise.all([...new Set([video,audio])].map(a=>a.play())).catch(()=>{
      if(k.alive&&clip===source&&!stopped){pause();k.msg('Lecture interrompue · relance le clip ou choisis-en un autre')}
    })
  }
  function clear(){
    pause()
    for(const a of new Set([video,audio])){
      a.onended=a.onerror=null
      a.removeAttribute('src');a.load()
    }
  }
  function load(i,play=false){
    if(!k.videos.length)return
    clear()
    index=(i+k.videos.length)%k.videos.length
    source=k.videos[index]
    audio=source.audio?new Audio(source.audio):video
    offset=source.offset||0
    video.muted=audio!==video
    video.src=source.video||source.vr360
    audio.onended=()=>{pause();audio.currentTime=0;sync()}
    video.onerror=audio.onerror=()=>{pause();k.msg('Ce clip ne répond pas · choisis le suivant')}
    title?.removeFromParent()
    title=tag(props,source.title,0,.15,-1.51,1.05,.079,'#2f175c')
    score=chain=origin=0;last=-1;show()
    k.msg('Joue à la main ou à la gâchette · choisis ton clip')
    if(play)start()
  }
  const action=(s,x,y,w,f)=>tag(props,s,x,y,-1.45,w,.095,'#163d65',f)
  action('← Clip',-.7,.15,.29,()=>load(index-1,!stopped))
  action('Clip →',.7,.15,.29,()=>load(index+1,!stopped))
  action('Lecture / Pause',0,-.47,.45,()=>stopped?start():pause())
  action('Libre / Défi',-.48,-.47,.405,()=>{
    mode=mode==='Libre'?'Défi':'Libre';origin=audio.currentTime;score=chain=0;last=-1;show()
  })
  for(const i of [-1,1])action(i<0?'− 5':'+ 5',.48+i*.11,-.47,.2,()=>{
    bpm=Math.min(190,Math.max(55,bpm+5*i));origin=audio.currentTime;last=-1;mode='Défi';show()
  })
  const beat=()=>Math.max(0,(audio.currentTime-origin)*bpm/60)
  function hit(i,h){
    const p=pads[i]
    if(k.time-p.last<.085)return
    p.last=k.time
    bruit('tambour'+[3,2,0,1,3,1,2,3][i],.9,p.x)
    if(h)k.mains.sentir(h,.56,42)
    const n=Math.round(beat())
    if(mode==='Défi'&&!stopped&&n!==last){
      if(pattern[n%pattern.length]===i&&Math.abs(beat()-n)<.32){
        chain=n===last+1?chain+1:1;score+=100+Math.min(100,chain*5);last=n
      }else chain=0
      show()
    }
  }
  kit.forEach(([name,x,y,z,color],i)=>{
    const r=i===2?.124:.107,action=()=>hit(i)
    const cym=[0,4,7].includes(i)
    const g=group(props,x,y,z)
    disc(g,0x454866,0,-.57,0,.014,1.09)
    disc(g,color,0,cym?-.009:-.07,0,r,cym?.012:.14,action)
    const skin=disc(g,cym?color:0xe3ddec,0,.003,0,r*.91,.009,action)
    if(cym)orb(g,color,0,.012,0,.021,action)
    const ring=k.body(g,'ring',color,0,.012,0,r,r,r,action)
    ring.rotation.x=-Math.PI/2
    tag(g,name,0,-.055,r,.19,.045,'#17122e',action)
    const note=orb(g,color,0,.1,0,.031)
    pads.push({x,y,z,r,skin,ring,note,last:-1})
  })
  for(const h of k.mains.cotes){
    const stick=group(props)
    box(stick,0xffd6ac,0,0,-.085,.016,.016,.26)
    orb(stick,h.cote?0xf96a9e:0x7affed,0,0,-.22,.02)
    sticks.push({stick,prev:new T.Vector3(),tip:new T.Vector3(),visible:false})
  }
  k.tick=()=>{
    if(!stopped&&audio!==video&&video.readyState>1&&!video.seeking&&Math.abs(video.currentTime-audio.currentTime+offset)>.24)sync()
    const b=beat()
    pads.forEach((p,i)=>{
      p.ring.position.y=.015+Math.max(0,.11-(k.time-p.last))*.34
      const n=Math.ceil(b-.18)
      p.note.visible=mode==='Défi'&&!stopped&&pattern[n%pattern.length]===i&&n!==last
      p.note.position.y=.044+Math.max(0,n-b)*.28
    })
    for(const h of k.mains.cotes){
      const s=sticks[h.cote]
      s.stick.visible=h.vue
      if(!h.vue){s.visible=false;continue}
      s.stick.position.copy(h.p);s.stick.quaternion.copy(h.q)
      s.tip.set(0,0,-.22).applyQuaternion(h.q).add(h.p)
      if(s.visible)for(const [i,p] of pads.entries()){
        const plane=p.y+.03
        if(s.prev.y<=plane||s.tip.y>plane)continue
        const u=(s.prev.y-plane)/(s.prev.y-s.tip.y)
        if(Math.hypot(s.prev.x+u*(s.tip.x-s.prev.x)-p.x,s.prev.z+u*(s.tip.z-s.prev.z)-p.z)<p.r){hit(i,h);break}
      }
      s.visible=true;s.prev.copy(s.tip)
    }
  }
  k.suspend=pause
  k.dispose=()=>{clear();screen.geometry.dispose();screen.material.dispose();tex.dispose()}
  load(0)
}
