// Full-width side-by-side films, left eye stored before right eye.
export const stereoVersions = Object.freeze({'nowisVR0051':'nowis3DS001'})
export function stereoUrl(id){
  return '/api/vr/cinema?id='+encodeURIComponent(id)+'&layout=sbs'
}
export function stereoPlaybackUrl(source){
  try{
    const url=new URL(source.video,'https://nowis.store')
    const id=url.searchParams.get('id')
    if(url.pathname==='/api/vr/cinema'&&Object.values(stereoVersions).includes(id))return stereoUrl(id)
  }catch{}
  return source.video
}
export function isStereoSource(source){
  if(source.stereoMode)return true
  if(Object.values(stereoVersions).includes(source.id))return true
  try{
    const url=new URL(source.video,'https://nowis.store')
    if(Object.values(stereoVersions).includes(url.searchParams.get('id')))return true
  }catch{}
  return !!source.local&&/(?:^|[\s_-])(?:SBS|side.by.side)(?:\.mp4|$)/i.test(source.title||'')
}
export function stereoEye(renderer,camera){
  if(!renderer.xr?.isPresenting)return 0
  const eyes=renderer.xr.getCamera()?.cameras||[]
  // The sub-camera is the per-eye camera passed to the render callback.
  if(eyes[1]===camera)return 1
  if(eyes[0]===camera)return 0
  // Fallback for implementations that pass a copied camera and split viewport.
  if(eyes.length===2&&camera?.viewport&&eyes[0]?.viewport&&eyes[1]?.viewport){
    const l=eyes[0].viewport, r=eyes[1].viewport, v=camera.viewport
    if(r.x!==l.x&&v.x===r.x)return 1
  }
  return 0
}
export function stereoScreen(T,map){
  // One plane, never two overlapping meshes. Even outside XR only the left
  // image is visible. The fragment shader cannot sample the other half.
  const material=new T.ShaderMaterial({
    uniforms:{movie:{value:map},eye:{value:0},texel:{value:1/3840}},
    vertexShader:`varying vec2 filmUv;
      void main(){filmUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader:`uniform sampler2D movie;
      uniform float eye;
      uniform float texel;
      varying vec2 filmUv;
      void main(){
        float x=eye*0.5+mix(texel*0.5,0.5-texel*0.5,filmUv.x);
        gl_FragColor=sRGBTransferEOTF(texture2D(movie,vec2(x,filmUv.y)));
        #include <colorspace_fragment>
      }`,
    toneMapped:false,
  })
  const mesh=new T.Mesh(new T.PlaneGeometry(1,1),material)
  mesh.onBeforeRender=(renderer,scene,camera)=>{
    material.uniforms.eye.value=stereoEye(renderer,camera)
    material.uniforms.texel.value=1/(map.image?.videoWidth||map.image?.width||3840)
    material.uniformsNeedUpdate=true
  }
  return mesh
}
