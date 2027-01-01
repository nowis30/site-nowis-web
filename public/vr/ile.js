// La Terre has its own WebGL engine and global scope. Keep it isolated, but
// supply the salon's live head/hand poses and render both eye views on its clock.
export async function play(k){
  const {T,host}=k
  const frame=document.createElement('iframe')
  frame.title='Moteur 3D de La Terre'
  frame.inert=true
  frame.style.cssText='position:fixed;left:-800px;top:0;width:512px;height:320px;border:0;pointer-events:none'
  const cancel=new AbortController()
  let island,quad,texture,timer
  k.dispose=()=>{
    cancel.abort();clearTimeout(timer)
    try{island?.stop()}finally{
      frame.remove();quad?.material.dispose();quad?.geometry.dispose();texture?.dispose()
    }
  }
  const loaded=new Promise((resolve,reject)=>{
    const fail=()=>reject(Error('La Terre indisponible'))
    timer=setTimeout(fail,30000)
    frame.onerror=fail
    frame.onload=()=>{
      if(!k.alive)return
      try{
        const doc=frame.contentDocument
        const bridge=doc.createElement('script')
        bridge.src='/vr/terre-salon.js?v=27'
        bridge.onload=resolve;bridge.onerror=fail;doc.head.append(bridge)
      }catch{fail()}
    }
    frame.src='/terre'
    document.body.append(frame)
  })
  const [_,floor]=await Promise.all([loaded,host.session.requestReferenceSpace('local-floor').catch(()=>null)])
  clearTimeout(timer)
  if(!k.alive)return
  const local=host.renderer.xr.getReferenceSpace()
  const ref=floor||local.getOffsetReferenceSpace(new XRRigidTransform({y:-1.6}))
  const launch=()=>{
    island=frame.contentWindow.terreSalon(host.session,ref,()=>queueMicrotask(()=>{if(k.alive)k.gallery()}),cancel.signal)
    texture=new T.CanvasTexture(island.canvas)
    texture.minFilter=T.LinearFilter;texture.generateMipmaps=false
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(70,1,.06,1200)
    const material=new T.ShaderMaterial({
      uniforms:{pair:{value:texture},right:{value:0}},
      vertexShader:'varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:'uniform sampler2D pair;uniform float right;varying vec2 st;void main(){gl_FragColor=texture2D(pair,vec2((st.x+right)*0.5,st.y));}',
      depthWrite:false,depthTest:false,toneMapped:false
    })
    quad=new T.Mesh(new T.PlaneGeometry(2,2),material)
    quad.frustumCulled=false
    quad.onBeforeRender=(_r,_s,eye)=>{
      material.uniforms.right.value=eye.viewport?.x>0?1:0
      material.uniformsNeedUpdate=true
    }
    scene.add(quad)
    let size=''
    k.external=(t,f)=>{
      island.draw(t,f)
      // L'île baisse sa netteté quand le casque peine. three.js réserve la texture
      // une seule fois : sans la libérer, l'image plus petite se colle dans un coin.
      const now=island.canvas.width+'x'+island.canvas.height
      if(size&&size!==now)texture.dispose()
      size=now;texture.needsUpdate=true
      host.renderer.render(scene,camera)
    }
  }
  launch()
}
