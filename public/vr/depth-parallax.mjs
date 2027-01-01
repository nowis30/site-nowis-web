// Depth-assisted projection of an original 2D clip using a synchronized,
// normalized inverse-depth MP4 (0 = distant, 1 = near, .42 = screen plane).
// This is a bounded 2.5D reprojection, not a volumetric reconstruction.
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
const PIVOT=.42
const EYE_SHIFT=.012
const HEAD_GAIN=.080
const MAX_HEAD=.25
const MAX_SHIFT=.030

export function eyeIndex(renderer,camera){
  if(!renderer.xr?.isPresenting)return 0
  const eyes=renderer.xr.getCamera()?.cameras||[]
  if(eyes[1]===camera)return 1
  if(eyes[0]===camera)return 0
  if(eyes.length===2&&camera?.viewport&&eyes[0]?.viewport&&eyes[1]?.viewport){
    const a=eyes[0].viewport,b=eyes[1].viewport
    if(a.x!==b.x&&camera.viewport.x===b.x)return 1
  }
  return 0
}

// Pure helper kept testable: inverse sampling coefficient in normalized U.
export function projectionShift(eye,headMeters,enabled=true){
  if(!enabled)return 0
  const head=clamp(Number.isFinite(headMeters)?headMeters:0,-MAX_HEAD,MAX_HEAD)
  return clamp((eye===1?1:-1)*EYE_SHIFT+head*HEAD_GAIN,-MAX_SHIFT,MAX_SHIFT)
}

// Stable, screen-relative head position. Using matrices (rather than
// getWorldPosition) avoids recalculating the WebXR camera's supplied pose.
export function headPositionOnScreen(T,screen,cameras){
  if(cameras.length<2||!screen.matrixWorld)return null
  const l=new T.Vector3().setFromMatrixPosition(cameras[0].matrixWorld)
  const r=new T.Vector3().setFromMatrixPosition(cameras[1].matrixWorld)
  const p=l.add(r).multiplyScalar(.5)
  const center=new T.Vector3().setFromMatrixPosition(screen.matrixWorld)
  const right=new T.Vector3().setFromMatrixColumn(screen.matrixWorld,0).normalize()
  return p.sub(center).dot(right)
}

export function depthScreen(T,map,depthMap){
  const material=new T.ShaderMaterial({
    uniforms:{movie:{value:map},depthMovie:{value:depthMap},shift:{value:0},strength:{value:0}},
    vertexShader:`varying vec2 filmUv;
      void main(){filmUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`uniform sampler2D movie;
      uniform sampler2D depthMovie;
      uniform float shift;
      uniform float strength;
      varying vec2 filmUv;
      float dAt(vec2 p){ return texture2D(depthMovie, clamp(p,0.0,1.0)).r; }
      void main(){
        vec2 p=filmUv;
        if(strength>0.001){
          // Fade the warp near the frame edges. This keeps the cinema frame
          // stable and avoids sampling the opposite edge or black borders.
          float edge=smoothstep(0.0,0.045,p.x)*smoothstep(0.0,0.045,1.0-p.x);
          float s=shift*strength*edge;
          // Two fixed-point steps approximate the inverse depth warp. A
          // depth jump damps the correction at an occlusion/disocclusion;
          // no hidden texture is hallucinated at a newly revealed edge.
          float d0=dAt(p)-${PIVOT.toFixed(2)};
          vec2 q=vec2(p.x+s*d0,p.y);
          float d1=dAt(q)-${PIVOT.toFixed(2)};
          float continuity=1.0-smoothstep(0.12,0.38,abs(d1-d0));
          p.x+=s*mix(d0*.65,mix(d0,d1,.70),continuity);
        }
        gl_FragColor=sRGBTransferEOTF(texture2D(movie,clamp(p,0.0,1.0)));
        #include <colorspace_fragment>
      }`,
    toneMapped:false,
  })
  const mesh=new T.Mesh(new T.PlaneGeometry(1,1),material)
  // Anchor on first actual XR frame rather than the menu's camera pose.
  let anchor=null
  const a=new T.Vector3(),b=new T.Vector3(),center=new T.Vector3(),right=new T.Vector3()
  mesh.userData.setDepthStrength=s=>{material.uniforms.strength.value=clamp(s,0,1)}
  mesh.userData.resetDepthAnchor=()=>{anchor=null}
  mesh.onBeforeRender=(renderer,scene,camera)=>{
    let shift=0
    if(renderer.xr?.isPresenting){
      const eyes=renderer.xr.getCamera()?.cameras||[]
      if(eyes.length>=2){
        a.setFromMatrixPosition(eyes[0].matrixWorld)
        b.setFromMatrixPosition(eyes[1].matrixWorld)
        a.add(b).multiplyScalar(.5)
        center.setFromMatrixPosition(mesh.matrixWorld)
        right.setFromMatrixColumn(mesh.matrixWorld,0).normalize()
        const x=a.sub(center).dot(right)
        if(Number.isFinite(x)){
          if(anchor===null)anchor=x
          shift=projectionShift(eyeIndex(renderer,camera),x-anchor)
        }
      }
    }
    material.uniforms.shift.value=shift
    // Same single material is drawn sequentially for each XR subcamera.
    material.uniformsNeedUpdate=true
  }
  return mesh
}

// The original film is always the clock and only audible element. A muted
// small second video carries depth maps and can degrade harmlessly to 2D.
export function depthVideo(T,film,url,makeVideo=()=>document.createElement('video')){
  const video=makeVideo();video.muted=true;video.defaultMuted=true
  video.playsInline=true;video.preload='auto';video.volume=0
  const map=new T.VideoTexture(video);map.colorSpace=T.NoColorSpace
  let failed=false,closed=false,inFlight=false,lastPlay=-Infinity,lastTick=0,strength=0
  const now=()=>globalThis.performance?.now?.()??Date.now()
  const targetTime=()=>{
    const t=Number(film.currentTime)||0
    return Number.isFinite(video.duration)?Math.min(t,Math.max(0,video.duration-.001)):Math.max(0,t)
  }
  const drift=()=>Math.abs((Number(video.currentTime)||0)-targetTime())
  function align(force=false){
    if(closed||failed||video.readyState<1)return
    if((force||!video.seeking)&&drift()>.055){
      try{video.currentTime=targetTime()}catch{}
    }
  }
  function ensurePlay(force=false){
    if(closed||failed||inFlight||!video.paused||video.ended||(!force&&now()-lastPlay<1200))return
    lastPlay=now();inFlight=true
    try{Promise.resolve(video.play()).catch(()=>{}).finally(()=>{inFlight=false})}
    catch{inFlight=false}
  }
  function start(){align(true);ensurePlay(true)}
  function stop(){try{video.pause()}catch{}}
  function seek(){strength=0;align(true)}
  const onError=()=>{failed=true;strength=0;stop()}
  const onMetadata=()=>align(true)
  video.addEventListener('error',onError)
  video.addEventListener('loadedmetadata',onMetadata)
  film.addEventListener('seeking',seek);film.addEventListener('seeked',seek)
  film.addEventListener('pause',stop);film.addEventListener('ended',stop)
  video.src=url
  function tick(wanted,clock=now()){
    if(closed||failed)return 0
    const delta=lastTick?clamp((clock-lastTick)/1000,0,.10):.016
    lastTick=clock
    const d=drift(), playing=!!wanted&&!film.paused&&!film.ended&&film.readyState>=2
    if(playing){
      // Small rate corrections avoid a seek storm. A larger mismatch
      // triggers a seek; until valid depth returns the warp is disabled.
      if(d>.20)align()
      else if(video.readyState>=2&&!video.seeking){
        const base=Number(film.playbackRate)||1
        const correction=clamp((targetTime()-video.currentTime)*.45,-.06,.06)
        video.playbackRate=clamp(base+correction,.5,2)
      }
      ensurePlay()
    }else if(!video.paused)stop()
    // If video is not yet available, buffering, or at the wrong time,
    // show original pixels; depth comes back smoothly once it catches up.
    const synced=film.readyState>=2&&video.readyState>=2&&!film.seeking&&!video.seeking&&drift()<=.20
    if(!synced){strength=0;return 0}
    strength=Math.min(1,strength+delta*3.5)
    return strength
  }
  function dispose(){
    if(closed)return;closed=true;stop()
    film.removeEventListener('seeking',seek);film.removeEventListener('seeked',seek)
    film.removeEventListener('pause',stop);film.removeEventListener('ended',stop)
    video.removeEventListener('error',onError);video.removeEventListener('loadedmetadata',onMetadata)
    video.removeAttribute('src');video.load();map.dispose()
  }
  return {map,video,start,stop,seek,tick,dispose,get failed(){return failed}}
}
