// All dimensions in metres. One geometry and material cache per activity.
export function kit(T,rig) {
  const root=new T.Group(), props=new T.Group(), ui=new T.Group()
  rig.add(root);root.add(props,ui)
  const shapes=new Map(), mats=new Map(), labels=new Map()

  let redraw,clock=0,dead=false,tip,stickReady=true
  const group=(p=props,x=0,y=0,z=0)=>{
    const a=new T.Group();p.add(a);a.position.set(x,y,z);return a
  }
  function body(p,kind,color,x,y,z,w,h,d,action) {
    if(!shapes.has(kind))shapes.set(kind,kind==='orb'?new T.SphereGeometry(1,18,12):kind==='disc'?new T.CylinderGeometry(1,1,1,20):kind==='gem'?new T.OctahedronGeometry(1):kind==='cone'?new T.ConeGeometry(1,1,16):kind==='ring'?new T.TorusGeometry(1,.055,6,36):new T.BoxGeometry())
    if(!mats.has(color))mats.set(color,new T.MeshStandardMaterial({color,roughness:.42,metalness:.22}))
    const m=new T.Mesh(shapes.get(kind),mats.get(color))
    p.add(m);m.position.set(x,y,z);m.scale.set(w,h,d)
    if(action)m.userData.action=action
    return m
  }
  const box=(p,c,x,y,z,w,h,d,a)=>body(p,'box',c,x,y,z,w,h,d,a)
  const orb=(p,c,x,y,z,r,a)=>body(p,'orb',c,x,y,z,r,r,r,a)
  const disc=(p,c,x,y,z,r,h,a)=>body(p,'disc',c,x,y,z,r,h,r,a)
  function tag(p,str,x,y,z,w,h,bg='#1c2450',fn,flat=false,fg='#fff'){
    const key=[str,bg,w,h,fg].join('|')
    if(!labels.has(key)){
      const cv=document.createElement('canvas'),g=cv.getContext('2d')
      cv.width=Math.min(1024,Math.max(96,Math.ceil(w/h*120)));cv.height=120
      const W=cv.width
      g.fillStyle=bg;g.beginPath();g.roundRect(0,0,W,120,18);g.fill()
      g.textAlign='center';g.textBaseline='middle';g.fillStyle=fg
      const lines=String(str).split('\n')
      g.font='bold '+(lines.length>1?40:68)+'px system-ui'
      lines.forEach((l,i)=>g.fillText(l,W/2,58+(i-(lines.length-1)/2)*49,W-15))
      const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace
      labels.set(key,new T.MeshBasicMaterial({map,transparent:true,alphaTest:.18,side:T.DoubleSide}))
    }
    if(!shapes.has('label'))shapes.set('label',new T.PlaneGeometry())
    const m=new T.Mesh(shapes.get('label'),labels.get(key))
    m.position.set(x,y,z);m.scale.set(w,h,1);if(flat)m.rotation.x=-Math.PI/2
    if(fn)m.userData.action=fn
    p.add(m);return m
  }
  const btn=(title,x,y,width,action,col='#214473')=>tag(props,title,x,y,-1.45,width,.097,col,action)
  function msg(value){
    if(tip?.userData.text===value)return
    tip?.removeFromParent()
    tip=tag(ui,value,0,.32,-1.51,1.52,.104,'#101831',null,false,'#aaffef')
    tip.userData.text=value;trim()
  }
  function trim(){
    if(labels.size<90)return
    const used=new Set()
    root.traverse(n=>used.add(n.material))
    for(const [id,m] of labels)if(!used.has(m)){m.map.dispose();m.dispose();labels.delete(id)}
  }
  // Batch stationary meshes while keeping the original nodes as hit targets.
  const batches=[]
  function clear(){
    for(const b of batches)b.dispose()
    batches.length=0;props.clear()
  }
  function batch(parent,accept=()=>true){
    const byShape=new Map()
    parent.updateWorldMatrix(true,true)
    const inverse=parent.matrixWorld.clone().invert()
    parent.traverse(o=>{
      if(!o.isMesh||o.isInstancedMesh||o.material.map||!accept(o))return
      if(!byShape.has(o.geometry))byShape.set(o.geometry,[])
      byShape.get(o.geometry).push(o)
    })
    for(const [shape,objects] of byShape){
      if(objects.length<4)continue
      if(!mats.has('ivory'))mats.set('ivory',new T.MeshStandardMaterial({color:0xffffff,roughness:.42,metalness:.22}))
      const mesh=new T.InstancedMesh(shape,mats.get('ivory'),objects.length)
      mesh.userData.targets=objects
      objects.forEach((o,i)=>{
        mesh.setMatrixAt(i,new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld))
        mesh.setColorAt(i,o.material.color);o.visible=false
        o.raycast=()=>{}
      })
      parent.add(mesh);batches.push(mesh)
    }
  }
  function draw(f=redraw){if(dead)return;redraw=f;clear();f();trim()}
  function table(w=1,d=w){
    const p=group(props,0,-.415,-.825)
    box(p,0x1a1535,0,-.05,0,w+.07,.077,d+.07)
    box(p,0xe8ac60,0,-.023,0,w+.085,.011,d+.085)
    box(p,0x176168,0,-.007,0,w+.03,.014,d+.03)
    return p
  }
  const k={T,rig,props,root,ui,group,body,box,disc,orb,tag,btn,msg,draw,table,
    batch,clear,
    get time(){return clock},get alive(){return !dead},
    step(dt,sources){
      clock+=dt
      let x=0,y=0
      for(const s of sources){
        const a=s.gamepad?.axes
        if(a?.length>=2&&Math.hypot(a.at(-2),a.at(-1))>Math.hypot(x,y)){x=a.at(-2);y=a.at(-1)}
      }
      if(Math.max(Math.abs(x),Math.abs(y))<.35)stickReady=true
      if(stickReady&&Math.max(Math.abs(x),Math.abs(y))>.65){stickReady=false;k.dir?.(Math.abs(x)>Math.abs(y)?(x>0?1:3):(y>0?2:0))}
      k.tick?.(dt,x,y)
    },
    close(){dead=true;k.dispose?.();clear();root.removeFromParent()
      for(const m of labels.values()){m.map.dispose();m.dispose()}
      for(const m of [...shapes.values(),...mats.values()])m.dispose()
    }}
  return k
}
export const pick=a=>a[Math.floor(Math.random()*a.length)]
export function mix(a){a=[...a];for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
export const colors=[0x30dac5,0xff5679,0xfeb844,0x9476ff,0x58aeff,0xed69ed]
export function compass(k,fn){
  k.dir=fn
  ;['↑','→','↓','←'].forEach((s,i)=>k.tag(k.ui,s,.62+[0,.11,0,-.11][i],-.14+[-0,0,-.12,0][i]+(i===0?.12:0),-1.32,.1,.1,'#3c326d',()=>fn(i)))
}
