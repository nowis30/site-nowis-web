// Formes ajoutées pour les jouets : bouches, moitiés de fruits, saucisses, anneaux dodus.
const FORMES={
  capsule:T=>new T.CapsuleGeometry(1,2,4,12),
  sourire:T=>new T.TorusGeometry(1,.17,6,18,Math.PI),
  rond:T=>new T.CircleGeometry(1,28),
  demi:T=>new T.SphereGeometry(1,20,12,0,Math.PI),
  bol:T=>new T.SphereGeometry(1,22,10,0,Math.PI*2,Math.PI/2,Math.PI/2),
  beigne:T=>new T.TorusGeometry(1,.42,10,24),
  cerceau:T=>new T.TorusGeometry(1,.11,8,32),
  grain:T=>new T.IcosahedronGeometry(1,1),
  tube:T=>new T.CylinderGeometry(1,1,1,24,1,true)
}
/* Plusieurs formes colorées en une seule : [forme, matrice, couleur]. */
export function souder(T,pieces){
  let nv=0,ni=0,a=0,b=0
  for(const [g] of pieces){nv+=g.attributes.position.count;ni+=g.index?.count??g.attributes.position.count}
  const P=new Float32Array(nv*3),N=new Float32Array(nv*3),C=new Float32Array(nv*3),I=new Uint32Array(ni),v=new T.Vector3(),nm=new T.Matrix3()
  for(const [g,m,c] of pieces){
    const {position:p,normal:n}=g.attributes,ix=g.index;nm.getNormalMatrix(m)
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i).applyMatrix4(m).toArray(P,(a+i)*3);v.fromBufferAttribute(n,i).applyMatrix3(nm).normalize().toArray(N,(a+i)*3)
      C[(a+i)*3]=c.r;C[(a+i)*3+1]=c.g;C[(a+i)*3+2]=c.b
    }
    const q=ix?.count??p.count;for(let i=0;i<q;i++)I[b+i]=a+(ix?ix.getX(i):i)
    a+=p.count;b+=q
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(P,3));geo.setAttribute('normal',new T.BufferAttribute(N,3));geo.setAttribute('color',new T.BufferAttribute(C,3));geo.setIndex(new T.BufferAttribute(I,1))
  return geo
}
// All dimensions in metres. One geometry and material cache per activity.
export function kit(T,rig,mains) {
  const root=new T.Group(), props=new T.Group(), ui=new T.Group()
  rig.add(root);root.add(props,ui)
  const shapes=new Map(), mats=new Map(), labels=new Map()

  let redraw,clock=0,dead=false,tip,stickReady=true
  const group=(p=props,x=0,y=0,z=0)=>{
    const a=new T.Group();p.add(a);a.position.set(x,y,z);return a
  }
  function body(p,kind,color,x,y,z,w,h,d,action) {
    if(!shapes.has(kind))shapes.set(kind,kind==='orb'?new T.SphereGeometry(1,18,12):kind==='disc'?new T.CylinderGeometry(1,1,1,20):kind==='gem'?new T.OctahedronGeometry(1):kind==='cone'?new T.ConeGeometry(1,1,16):kind==='ring'?new T.TorusGeometry(1,.055,6,36):FORMES[kind]?FORMES[kind](T):new T.BoxGeometry())
    if(!mats.has(color))mats.set(color,new T.MeshStandardMaterial({color,roughness:.5,metalness:.03}))
    const m=new T.Mesh(shapes.get(kind),mats.get(color))
    p.add(m);m.position.set(x,y,z);m.scale.set(w,h,d)
    if(action)m.userData.action=action
    return m
  }
  const box=(p,c,x,y,z,w,h,d,a)=>body(p,'box',c,x,y,z,w,h,d,a)
  const orb=(p,c,x,y,z,r,a)=>body(p,'orb',c,x,y,z,r,r,r,a)
  const disc=(p,c,x,y,z,r,h,a)=>body(p,'disc',c,x,y,z,r,h,r,a)
  function etiquette(str,w,h,bg,fg){
    const key=[str,bg,w,h,fg].join('|')
    if(!labels.has(key)){
      const cv=document.createElement('canvas'),g=cv.getContext('2d')
      const W=Math.max(96,Math.ceil(w/h*120))
      cv.width=Math.min(1024,W);cv.height=120
      // Les longs messages gardent leurs proportions même si l'image est limitée.
      g.scale?.(cv.width/W,1)
      g.fillStyle=bg;g.beginPath();g.roundRect(0,0,W,120,18);g.fill()
      g.textAlign='center';g.textBaseline='middle';g.fillStyle=fg
      const lines=String(str).split('\n')
      g.font='bold '+(lines.length>1?40:68)+'px system-ui'
      lines.forEach((l,i)=>g.fillText(l,W/2,58+(i-(lines.length-1)/2)*49,W-15))
      const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace
      labels.set(key,new T.MeshBasicMaterial({map,transparent:true,alphaTest:.18,side:T.DoubleSide,forceSinglePass:true}))
      labels.get(key).userData.etiquette=[str,w,h,bg,fg]
    }
    return labels.get(key)
  }
  function tag(p,str,x,y,z,w,h,bg='#1c2450',fn,flat=false,fg='#fff'){
    if(!shapes.has('label'))shapes.set('label',new T.PlaneGeometry())
    const m=new T.Mesh(shapes.get('label'),etiquette(str,w,h,bg,fg))
    m.position.set(x,y,z);m.scale.set(w,h,1);if(flat)m.rotation.x=-Math.PI/2
    if(fn)m.userData.action=fn
    p.add(m);return m
  }
  const btn=(title,x,y,width,action,col='#214473')=>tag(props,title,x,y,-1.45,width,.097,col,action)
  function msg(value){
    if(tip?.userData.text===value)return
    tip?.removeFromParent()
    // Une consigne longue passe sur deux lignes, coupée à un point ou une espace près du milieu.
    let lignes=value,mi=value.length/2
    if(value.length>56){
      let c=-1;for(const s of [' · ',' '])for(let i=value.indexOf(s);i>=0&&c<0||i>=0;i=value.indexOf(s,i+1))if(Math.abs(i-mi)<(s===' '?mi:mi*.45)&&(c<0||Math.abs(i-mi)<Math.abs(c-mi))&&!(s===' '&&c>=0&&value.startsWith(' · ',c)))c=i
      if(c>0)lignes=value.slice(0,c)+'\n'+value.slice(c).replace(/^ (· )?/,'')
    }
    tip=tag(ui,lignes,0,lignes===value?.32:.3,-1.51,1.52,lignes===value?.104:.155,'#101831',null,false,'#aaffef')
    tip.userData.text=k.texte=value;trim()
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
      if(!mats.has('ivory'))mats.set('ivory',new T.MeshStandardMaterial({color:0xffffff,roughness:.5,metalness:.03}))
      const mesh=new T.InstancedMesh(shape,mats.get('ivory'),objects.length)
      mesh.userData.targets=objects
      objects.forEach((o,i)=>{
        mesh.setMatrixAt(i,new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld))
        mesh.setColorAt(i,o.material.color);o.visible=false;o.userData.cible=true
        o.raycast=()=>{}
      })
      parent.add(mesh);batches.push(mesh)
    }
  }
  // Fond les morceaux immobiles d'un jouet en un seul maillage coloré : un appel de dessin au lieu de dix.
  // Un groupe ou un maillage marqué « libre » (visage, partie animée) reste à part.
  const fondus=[]
  function fondre(g,cle){
    const pieces=[]
    const voir=(o,m)=>{for(const f of [...o.children]){
      if(f.userData.libre)continue
      f.updateMatrix();const mm=new T.Matrix4().multiplyMatrices(m,f.matrix)
      if(f.isMesh){if(!f.material.map&&!f.material.transparent&&!f.isInstancedMesh)pieces.push([f,mm])}else voir(f,mm)
    }}
    voir(g,new T.Matrix4())
    if(pieces.length<2)return g
    let geo=cle&&shapes.get(cle)
    if(!geo){
      geo=souder(T,pieces.map(([f,m])=>[f.geometry,m,f.material.color]))
      geo.userData.recette=pieces.map(([f,m])=>[f.geometry,f.material.color.getHex(),m.toArray().map(v=>+v.toFixed(5))])
      if(cle)shapes.set(cle,geo);else fondus.push(geo)
    }
    if(!mats.has('fondu'))mats.set('fondu',new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.5,metalness:.03}))
    for(const [f] of pieces)f.removeFromParent()
    const m=new T.Mesh(geo,mats.get('fondu'));g.add(m);return g
  }
  function draw(f=redraw){if(dead||!f)return;redraw=f;clear();f();trim()}
  function table(w=1,d=w){
    const p=group(props,0,-.415,-.825)
    box(p,0xff7a59,0,-.05,0,w+.07,.077,d+.07)
    box(p,0xffd166,0,-.023,0,w+.085,.011,d+.085)
    box(p,0x2fae93,0,-.007,0,w+.03,.014,d+.03)
    return p
  }
  const k={T,rig,props,root,ui,mains,group,body,box,disc,orb,tag,etiquette,btn,msg,draw,table,
    batch,clear,fondre,trim,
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
    close(){dead=true;k.dispose?.();for(const f of k.jeter||[])f();clear();root.removeFromParent()
      for(const m of labels.values()){m.map.dispose();m.dispose()}
      for(const m of [...shapes.values(),...mats.values(),...fondus])m.dispose()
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
