// Les mains du salon : gros gants de bande dessinée, à la manette ou à mains nues.
// Tout est en mètres, dans le repère de la salle (rig) : les yeux sont à l'origine.
import {bruit} from './sons.js'
const DOIGTS=['index-finger','middle-finger','ring-finger','pinky-finger']
const borne=(n,a,b)=>Math.max(a,Math.min(b,n))
const L=[[.036,.024,.02],[.041,.027,.022],[.038,.025,.021],[.03,.02,.018]]
export function mains(T,rig,{gant:cGant=0xfff6df,lueur:cLueur=0xffc93c,poignets:cPoignets=[0x2fc4ff,0xff6b4a],fini={}}={}){
  const racine=new T.Group();racine.visible=false;rig.add(racine)
  const capsule=new T.CapsuleGeometry(1,1,3,8),boule=new T.SphereGeometry(1,16,12)
  // Les deux mains tiennent en deux objets dessinés.
  const cuir=new T.MeshStandardMaterial({color:0xffffff,roughness:.55,...fini}),os=new T.InstancedMesh(capsule,cuir,30),boules=new T.InstancedMesh(boule,cuir,4)
  const gant=new T.Color(cGant),lueur=new T.Color(cLueur),poignets=cPoignets.map(x=>new T.Color(x)),zero=new T.Matrix4().makeScale(0,0,0)
  for(const m of [os,boules]){m.frustumCulled=false;racine.add(m);for(let i=0;i<m.count;i++){m.setMatrixAt(i,zero);m.setColorAt(i,gant)}}
  poignets.forEach((c,i)=>boules.setColorAt(i*2+1,c))
  const V=()=>new T.Vector3(),inv=new T.Matrix4(),M=new T.Matrix4(),qr=new T.Quaternion(),haut=new T.Vector3(0,1,0)
  const redresse=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),.42)
  const a=V(),b=V(),c=V()
  function creer(cote){
    return {cote,signe:cote?1:-1,
      p:V(),q:new T.Quaternion(),v:V(),w:V(),pointe:V(),avantPointe:V(),
      ferme:false,force:0,pince:false,nue:false,vue:false,source:null,traces:[],
      joints:Array.from({length:5},()=>[V(),V(),V(),V()]),poignet:V(),plis:[0,0,0,0,0],
      tient:null,pres:null,arme:true,occupe:false}
  }
  const cotes=[creer(0),creer(1)]
  function vibrer(h,force=.3,ms=40){
    try{h.source?.gamepad?.hapticActuators?.[0]?.pulse?.(borne(force,0,1),ms)?.catch?.(()=>{})}catch{/* manette sans moteur */}
  }
  // Même sensation des deux façons : vibration à la manette, petit gonflement du gant à main nue.
  function sentir(h,force=.3,ms=40,son){vibrer(h,force,ms);h.choc=Math.max(h.choc||0,force);if(son)bruit(son,force,h.p.x)}
  const local=(pose,p,q)=>{
    M.fromArray(pose.transform.matrix).premultiply(inv);M.decompose(p,q,c)
  }
  // La poignée WebXR : dos de la main en X, pouce en -Z, poignet en +Y.
  function manette(h,trame,espace,src){
    const pose=src.gripSpace&&trame.getPose(src.gripSpace,espace)
    if(!pose)return false
    local(pose,h.p,h.q)
    const B=src.gamepad?.buttons||[],val=i=>Math.max(B[i]?.value||0,B[i]?.pressed?1:0)
    const gachette=val(0),poignee=val(1)
    h.force=Math.max(gachette,poignee);h.gachette=gachette;h.poignee=poignee
    h.ferme=h.force>(h.ferme?.3:.55)
    const touche=B[0]?.touched||gachette>.02,pouce=[3,4,5].some(i=>B[i]?.touched||B[i]?.pressed)
    const t=h.tient?.8:0
    const but=[Math.max(t,touche?.25+gachette*.75:.05),Math.max(t,.12+poignee*.88),Math.max(t,.16+poignee*.84),Math.max(t,.2+poignee*.8),Math.max(t*.8,pouce||h.ferme?.75:.1)]
    but.forEach((x,i)=>{h.plis[i]+=(x-h.plis[i])*.45})
    // Le poignet est moins cassé que l'axe théorique de la poignée : on redresse un peu le gant.
    const s=h.signe,mettre=(v,x,y,z)=>v.set(x,y,z).applyQuaternion(redresse).applyQuaternion(h.q).add(h.p)
    mettre(h.poignet,s*.022,.075,.008)
    for(let f=0;f<4;f++){
      const j=h.joints[f+1];let x=s*.03,y=-.022,angle=0
      const z=-.033+f*.022
      mettre(j[0],x,y,z)
      for(let k=0;k<3;k++){angle+=h.plis[f]*[1.35,1.5,1][k]+.08;x-=s*Math.sin(angle)*L[f][k];y-=Math.cos(angle)*L[f][k];mettre(j[k+1],x,y,z)}
    }
    const e=h.plis[4],j=h.joints[0]
    mettre(j[0],s*.02,.045,-.028);mettre(j[1],s*.008,.018,-.05)
    mettre(j[2],-s*(.004+.016*e),-.008,-.062+.018*e);mettre(j[3],-s*(.012+.03*e),-.03-.004*e,-.072+.044*e)
    return true
  }
  function mainNue(h,trame,espace,src){
    const os=n=>{const j=src.hand.get(n);return j&&trame.getJointPose?.(j,espace)}
    const lire=(n,v)=>{const p=os(n);if(!p)return false;v.copy(p.transform.position).applyMatrix4(inv);return true}
    const w=os('wrist')
    if(!w)return false
    local(w,h.poignet,qr)
    const s=h.signe
    // Le même repère que la poignée d'une manette.
    a.set(0,s,0).applyQuaternion(qr);b.set(0,0,1).applyQuaternion(qr);c.crossVectors(a,b)
    h.q.setFromRotationMatrix(M.makeBasis(a,b,c))
    if(!['metacarpal','phalanx-proximal','phalanx-distal','tip'].every((n,i)=>lire('thumb-'+n,h.joints[0][i])))return false
    for(let f=0;f<4;f++)if(!['proximal','intermediate','distal'].every((n,i)=>lire(DOIGTS[f]+'-phalanx-'+n,h.joints[f+1][i]))||!lire(DOIGTS[f]+'-tip',h.joints[f+1][3]))return false
    const [pouce,index,majeur,annulaire,petit]=h.joints
    const taille=borne(h.poignet.distanceTo(majeur[0]),.055,.12)
    const pli=d=>{a.copy(d[1]).sub(d[0]).normalize();b.copy(d[3]).sub(d[2]).normalize();return borne((1-a.dot(b))/1.6,0,1)}
    h.plis=[pli(index),pli(majeur),pli(annulaire),pli(petit),.5]
    h.pince=pouce[3].distanceTo(index[3])<(h.pince?.042:.024)
    const poing=(h.plis[1]+h.plis[2]+h.plis[3])/3
    h.ferme=h.pince||poing>(h.poing?.4:.62);h.poing=!h.pince&&h.ferme
    h.force=h.ferme?1:poing;h.gachette=h.pince?1:0;h.poignee=poing
    // Le point de prise glisse de la paume vers le bout des doigts dès que la main s'apprête à pincer.
    h.p.copy(majeur[0]).lerp(h.poignet,.25).add(a.set(-s*taille*.38,0,0).applyQuaternion(h.q))
    const vers=h.pince?1:h.poing?0:borne((.1-pouce[3].distanceTo(index[3]))/.045,0,1)*borne(1-poing*2,0,1)
    h.p.lerp(b.copy(pouce[3]).add(index[3]).multiplyScalar(.5),vers)
    return true
  }
  const D=new T.Matrix4(),dq=new T.Quaternion(),dp=V(),ds=V()
  function cacher(h){for(let i=0;i<15;i++)os.setMatrixAt(h.cote*15+i,zero);boules.setMatrixAt(h.cote*2,zero);boules.setMatrixAt(h.cote*2+1,zero);os.instanceMatrix.needsUpdate=boules.instanceMatrix.needsUpdate=true}
  function dessiner(h){
    const teinte=h.pres&&!h.tient?lueur:gant,neuf=h.teinte!==teinte;h.teinte=teinte
    h.joints.forEach((j,f)=>{
      for(let k=0;k<3;k++){
        const i=h.cote*15+f*3+k,r=(f?.0115:.0135)-k*.0008
        a.copy(j[k+1]).sub(j[k]);const long=Math.max(.004,a.length())
        dp.copy(j[k]).addScaledVector(a,.5)
        os.setMatrixAt(i,D.compose(dp,dq.setFromUnitVectors(haut,a.divideScalar(long)),ds.set(r,long*.62,r)))
        if(k===2&&neuf)os.setColorAt(i,teinte)
      }
    })
    a.copy(h.joints[2][0]).add(h.joints[3][0]).multiplyScalar(.5)
    h.choc=(h.choc||0)*.86
    const gonfle=1+h.choc*.22
    boules.setMatrixAt(h.cote*2,D.compose(dp.copy(a).lerp(h.poignet,.42),h.q,ds.set(.021*gonfle,.047*gonfle,.043*gonfle)))
    boules.setMatrixAt(h.cote*2+1,D.compose(dp.copy(h.poignet).add(b.set(0,.012,0).applyQuaternion(h.q)),h.q,ds.set(.032,.024,.036)))
    os.instanceMatrix.needsUpdate=boules.instanceMatrix.needsUpdate=true
    if(neuf&&os.instanceColor)os.instanceColor.needsUpdate=true
  }
  let temps=0
  return {racine,cotes,vibrer,sentir,
    get presentes(){return cotes.some(h=>h.vue)},
    // Une main occupée par un jouet ou une touche : le rayon laser se tait.
    occupee(cote){const h=cotes[cote];return !!h&&h.vue&&(!!h.tient||!!h.pres||h.occupe)},
    lire(trame,espace,sources,dt){
      temps+=dt;rig.updateMatrixWorld();inv.copy(rig.matrixWorld).invert()
      for(const h of cotes){
        let src=null
        for(const s of sources)if(s.handedness===(h.cote?'right':'left')&&(s.gripSpace||s.hand)&&(!src||!s.hand))src=s
        const avant=h.vue
        h.vue=false;h.source=src;h.avantPointe.copy(h.pointe)
        if(src&&trame&&espace)try{h.nue=!!src.hand;h.vue=h.nue?mainNue(h,trame,espace,src):manette(h,trame,espace,src)}catch{h.vue=false}
        if(!h.vue&&avant)cacher(h)
        // Une main perdue garde son jouet un instant : le suivi décroche souvent sans raison.
        if(!h.vue){h.perdue=(h.perdue||0)+dt;if(h.perdue>.35){h.ferme=false;h.traces.length=0}continue}
        h.perdue=0
        h.pointe.copy(h.joints[1][3])
        if(!avant)h.traces.length=0
        h.traces.push({t:temps,p:h.p.clone(),q:h.q.clone()})
        while(h.traces.length>2&&temps-h.traces[0].t>.1)h.traces.shift()
        const vieux=h.traces[0],d=temps-vieux.t
        if(d>.004){
          h.v.copy(h.p).sub(vieux.p).divideScalar(d)
          qr.copy(vieux.q).invert().premultiply(h.q);if(qr.w<0)qr.set(-qr.x,-qr.y,-qr.z,-qr.w)
          const ang=2*Math.acos(borne(qr.w,-1,1)),sn=Math.sqrt(1-qr.w*qr.w)
          h.w.set(qr.x,qr.y,qr.z).multiplyScalar(sn>.001?ang/sn/d:0)
        }else{h.v.set(0,0,0);h.w.set(0,0,0)}
        dessiner(h)
      }
    },
    fermer(){racine.removeFromParent();os.dispose();boules.dispose();capsule.dispose();boule.dispose();cuir.dispose()}
  }
}
// Toucher du doigt : le plus proche des objets qui ont une action, dans un petit rayon.
export function toucheur(T){
  const p=new T.Vector3(),q=new T.Vector3(),e=new T.Vector3(),inv=new T.Matrix4()
  return function(racine,point,rayon){
    let mieux=null,distance=rayon
    const voir=o=>{
      if(!o.visible&&!o.userData.cible)return
      if(o.isMesh&&!o.isInstancedMesh){
        let n=o;while(n&&n!==racine&&!n.userData.action)n=n.parent
        if(n?.userData.action&&!n.userData.jouet){
          const m=o.matrixWorld.elements
          p.set(m[12],m[13],m[14]);e.setFromMatrixScale(o.matrixWorld)
          const g=o.geometry;g.boundingBox||g.computeBoundingBox()
          const portee=Math.max(e.x,e.y,e.z)*1.8+distance
          if(p.distanceTo(point)<portee){
            inv.copy(o.matrixWorld).invert();q.copy(point).applyMatrix4(inv)
            g.boundingBox.clampPoint(q,p);p.applyMatrix4(o.matrixWorld)
            const d=p.distanceTo(point)
            if(d<distance){distance=d;mieux={objet:n,distance:d,point:p.clone()}}
          }
        }
      }
      for(const f of o.children)voir(f)
    }
    voir(racine)
    return mieux
  }
}
