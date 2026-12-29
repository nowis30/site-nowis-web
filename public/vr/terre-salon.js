// Companion for the classic script in /terre. The existing simulation owns
// its two view matrices. The parent alone schedules frames and owns WebXR.
window.terreSalon=function(session,space,back,signal){
  const width=1024,height=1080
  const layer={
    framebuffer:null,
    getViewport:v=>({x:v.eye==='right'?width:0,y:0,width,height})
  }
  const original=racineV
  racineV=()=>[{n:'BUTTON',t:'Retour au salon VR',f:back},...original().filter(a=>a.t!=='Sortir du casque')]
  toile.width=width*2;toile.height=height
  xrRef=space
  xr={get inputSources(){return session.inputSources},frameRate:session.frameRate,
      addEventListener:(type,fn)=>session.addEventListener(type,fn,{signal}),renderState:{baseLayer:layer},requestAnimationFrame(){},end:back}
  actif=true;der=0;tourVR=J.cap
  $('accueil').hidden=true
  if(location.hostname==='nowis.store'&&adresse())ensemble()
  debutCasque()
  const taken=new WeakSet()
  session.addEventListener('selectstart',({inputSource:s})=>{if(gacheteV(s))taken.add(s)},{signal})
  session.addEventListener('selectend',({inputSource:s})=>{FLUTE.souffle=false;if(s?.handedness==='left')PINCE.l=false},{signal})
  session.addEventListener('select',({inputSource:s})=>{
    if(taken.delete(s)||menuV)return
    if(cible?.tac&&!JP&&s.handedness==='left')frapperTambour(1)
    else agir()
  },{signal})
  return {
    canvas:toile,
    draw(t,frame){
      // Adapt resolution only in our texture, never resize the salon's XR layer.
      const w=Math.round(width*FLU.q),h=Math.round(height*FLU.q)
      if(w>0&&h>0&&toile.width!==2*w){
        toile.width=w*2;toile.height=h
        layer.getViewport=v=>({x:v.eye==='right'?w:0,y:0,width:w,height:h})
      }
      tourVRf(t,frame)
    },
    stop(){xr=null;finCasque();garder();garderAmis();gl.getExtension('WEBGL_lose_context')?.loseContext()}
  }
}
