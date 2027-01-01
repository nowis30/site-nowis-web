// Clips autorisés de Riposte, avec la même piste de la radio et le même décalage.
export const films=[
  [83,'Les feux de l’horloge',0],[84,'Louise du Soleil Levant (Country Pop)',0],[118,'les Morin',.047]
].map(([id,title,offset])=>({title,offset,video:'/vr/film/'+id+'.mp4',audio:'/audio/nowis-radio/'+encodeURIComponent(title)+'.mp3'}))

// The bundled renderer is Three.js r170, where XR layer masks can overlap.
// Select the rendered eye by actual XR sub-camera instead of using layer 1/2.
export function stereoEye(renderer,camera){
  if(!renderer.xr?.isPresenting)return 0
  const cameras=renderer.xr.getCamera()?.cameras||[]
  return cameras.indexOf(camera)===1?1:0
}

export function stereoScreen(T,map){
  const group=new T.Group()
  for(let eye=0;eye<2;eye++){
    const geometry=new T.PlaneGeometry(1,1)
    const uv=geometry.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*.5+eye*.5)
    const material=new T.MeshBasicMaterial({map})
    const mesh=new T.Mesh(geometry,material)
    mesh.onBeforeRender=(renderer,scene,camera)=>{
      const show=stereoEye(renderer,camera)===eye
      material.colorWrite=show;material.depthWrite=show
    }
    // Restore render state after each sub-camera. Never change the shared video texture.
    mesh.onAfterRender=()=>{material.colorWrite=true;material.depthWrite=true}
    group.add(mesh)
  }
  return group
}

export function cinema(k,source,back,change,toggle,home){
  const {T,props,tag,box}=k
  const film=document.createElement('video'),audio=source.audio?new Audio():film
  film.playsInline=true;film.preload='auto';film.muted=film!==audio
  film.src=source.video
  if(audio!==film)audio.src=source.audio
  const map=new T.VideoTexture(film);map.colorSpace=T.SRGBColorSpace
  const immersive=!!source.vr360Mode, stereo=!!source.stereoMode&&!immersive
  let screen
  if(immersive){
    // Equirectangular 360: the viewer stands inside the recreated scene.
    const geometry=new T.SphereGeometry(12,64,32);geometry.scale(-1,1,1)
    screen=new T.Mesh(geometry,new T.MeshBasicMaterial({map}))
    screen.rotation.y=-Math.PI/2
    props.add(screen)
  }else{
    screen=stereo?stereoScreen(T,map):new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map}))
    props.add(screen);screen.position.set(0,.025,-2.25)
    box(props,0x05040e,0,.025,-2.31,3.23,1.62,.085)
    for(const h of [-.79,.84])box(props,0xaf437a,0,h,-2.26,3.26,.018,.027)
    for(const i of [-1,1]){
      box(props,0x311e48,1.78*i,0,-2.4,.25,1.85,.35)
      for(const y of [-.47,0,.47])k.disc(props,0x130b25,1.78*i,y,-2.18,.112,.07).rotation.x=Math.PI/2
    }
    const hall=k.group(props)
    box(hall,0x090619,0,0,-2.78,8,5,.15)
    for(const sign of [-1,1]){
      for(let i=0;i<11;i++)box(hall,i%2?0x4c132e:0x270e2e,(1.98+i*.14)*sign,0,-2.57, .15,4,.13+i%2*.18)
      for(let row=0;row<3;row++){
        const x=sign*(1.38+row*.51),z=.29+row*.41
        box(hall,0x512042,x,-.74,z,.69,.2,.56)
        box(hall,0x37204c,x,-.41,z+.31,.67,.85,.14).rotation.x=.1
        box(hall,0x8f3983,x,-.037,z+.27,.61,.18,.18)
      }
    }
    k.batch(hall)
  }
  const fit=()=>{
    if(immersive)return
    const r=(film.videoWidth&&film.videoHeight?film.videoWidth/film.videoHeight/(stereo?2:1):16/9)
    screen.scale.set(Math.min(3.19,r*1.6),Math.min(1.6,3.19/r),1)
  }
  film.onloadedmetadata=fit;fit()
  const wait=tag(props,'Chargement…',0,.05,-2.21,1,.13)
  const row=(s,i,action)=>tag(props,s,i*.445,-.735,-1.77,.426,.104,'#292858',action)
  const progress=box(props,0x73ffda,0,-.637,-1.77,1,.018,.013)
  let wanted=false,fault=false,seq=0
  function stop(){wanted=false;seq++;film.pause();audio.pause()}
  function error(){fault=true;stop();wait.visible=false;k.msg('Lecture impossible · essaie un autre fichier')}
  const offset=source.offset||0
  const sync=()=>{if(film!==audio&&film.readyState)film.currentTime=Math.max(0,audio.currentTime-offset)}
  function start(){
    if(fault)return
    wanted=true;const n=++seq
    sync()
    const play=film.play()
    Promise.all([play,audio!==film?audio.play():play]).catch(()=>{
      if(n!==seq||!k.alive)return
      stop();wait.visible=false;k.msg('Sélectionne Lecture pour démarrer')
    })
  }
  function skip(n){
    if(!Number.isFinite(audio.duration))return
    audio.currentTime=Math.min(audio.duration,Math.max(0,audio.currentTime+n));sync()
  }
  k.suspend=stop
  const hidden=()=>{if(document.hidden)stop()}
  document.addEventListener('visibilitychange',hidden)
  film.onerror=audio.onerror=error
  film.onplaying=()=>{wait.visible=false}
  audio.onended=()=>{stop();audio.currentTime=0;sync()}
  if(toggle)tag(props,source.nextModeLabel||(immersive?'Version 2D originale':'Version VR 360'),0,-.58,-1.77,.9,.104,'#7a2d5e',toggle)
  if(home)tag(props,'Hall',.91,-.58,-1.77,.42,.104,'#15605e',home)
  row('Vidéothèque',-2,back);row('− 15 s',-1,()=>skip(-15))
  row('Lecture / Pause',0,()=>wanted?stop():start())
  row('+ 15 s',1,()=>skip(15));row('Suivant',2,change)
  tag(props,(stereo?'3D relief · ':'')+source.title,0,.76,-1.78,1.73,.108,'#160e26')
  k.tick=()=>{
    if(wanted&&film!==audio&&film.readyState>1&&Math.abs(film.currentTime-audio.currentTime+offset)>.27&&!film.seeking)sync()
    progress.scale.x=Math.max(.001,(audio.currentTime/audio.duration||0)*2.2)
    progress.position.x=-1.1+progress.scale.x/2
  }
  k.dispose=()=>{
    document.removeEventListener('visibilitychange',hidden)
    stop();for(const el of new Set([film,audio])){el.onerror=el.onended=el.onplaying=el.onloadedmetadata=null;el.removeAttribute('src');el.load()}
    screen.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});map.dispose()
  }
  start()
}
