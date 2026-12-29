// Prendre, lancer, empiler : la physique des jouets et la prise en main.
// Un jouet est un groupe 3D relié à un corps physique. Les mètres et les kilos sont vrais.
import {World,Body,Box,Sphere,Cylinder,Vec3,Material,ContactMaterial,SAPBroadphase} from './physique.js'
import {bruit} from './sons.js'
export const PAS=1/90
const SOL=-1.62
const FROTTEMENT={bois:.55,metal:.3,mousse:.9,gelatine:.8,plastique:.45,carton:.6,verre:.3,papier:.6}
const REBOND={bois:.08,metal:.12,mousse:.25,gelatine:.45,plastique:.35,carton:.05,verre:.2,papier:.05}
export function jouets(k,{gravite=9.82}={}){
  const {T}=k,liste=[],mains=k.mains?.cotes||[]
  const monde=new World({gravity:new Vec3(0,-gravite,0),allowSleep:true})
  monde.broadphase=new SAPBroadphase(monde);monde.solver.iterations=14
  monde.defaultContactMaterial.friction=.5;monde.defaultContactMaterial.restitution=.1
  const matieres=new Map()
  const matiere=nom=>{
    if(!matieres.has(nom)){
      const m=new Material(nom)
      for(const [n,o] of [...matieres,[nom,m]])monde.addContactMaterial(new ContactMaterial(m,o,{friction:Math.sqrt(FROTTEMENT[nom]*FROTTEMENT[n]),restitution:Math.max(REBOND[nom],REBOND[n]),contactEquationStiffness:2e7,contactEquationRelaxation:4}))
      matieres.set(nom,m)
    }
    return matieres.get(nom)
  }
  const a=new T.Vector3(),b=new T.Vector3(),q=new T.Quaternion(),qi=new T.Quaternion()
  let temps=0,reste=0
  function forme(f,d){return f==='boule'?new Sphere(d[0]):f==='cylindre'?new Cylinder(d[0],d[0],d[1]*2,14):new Box(new Vec3(...d))}
  // Un meuble : table, sol, bord. Ne bouge jamais.
  function mur(x,y,z,l,h,p,nom='bois',tour=0){
    const c=new Body({type:Body.STATIC,material:matiere(nom),shape:new Box(new Vec3(l/2,h/2,p/2))})
    c.position.set(x,y,z);c.quaternion.setFromEuler(tour,0,0);monde.addBody(c);return c
  }
  mur(0,SOL-.25,0,60,.5,60,'mousse')
  /* g : groupe 3D · demi : demi-tailles [x,y,z] (boule : [rayon], cylindre : [rayon, demi-hauteur])
     outil : reste dans la main sans serrer · place : pose de l'objet dans la main {p,q}
     retour : revient à sa place après une chute · prise/lache/choc : ce qui se passe alors */
  function jouet(g,o={}){
    const {demi=[.05,.05,.05],type='boite',masse=.2,nom='bois',outil=false,fantome=outil,fixe=false,amorti=.05}=o
    const corps=new Body({mass:fixe?0:masse,material:matiere(nom),shape:forme(type,demi),linearDamping:amorti,angularDamping:.12,sleepSpeedLimit:.14,sleepTimeLimit:.35})
    corps.collisionResponse=!fantome
    corps.position.set(...g.position.toArray());corps.quaternion.set(...g.quaternion.toArray());monde.addBody(corps)
    if(o.fondre!==false)k.fondre(g)
    const boite=type==='boule'?[demi[0],demi[0],demi[0]]:type==='cylindre'?[demi[0],demi[1],demi[0]]:demi
    const j={g,corps,boite,nom,outil,fantome,main:null,actif:true,portee:.05,taille:1,maison:g.position.clone(),pose:g.quaternion.clone(),tombe:0,...o}
    corps.jouet=j;g.userData.jouet=true
    if(outil||fixe){corps.type=Body.KINEMATIC;corps.updateMassProperties()}
    corps.addEventListener('collide',e=>{
      const v=Math.abs(e.contact.getImpactVelocityAlongNormal()),autre=e.body.jouet
      if(v<.32||temps-(j.sonne||0)<.09)return
      j.sonne=temps;bruit(nom,Math.min(1,v/3.5),g.position.x)
      if(j.main)k.mains.sentir(j.main,Math.min(.9,.15+v*.25),35)
      j.choc?.(v,autre)
    })
    // Au rayon laser, un jouet lointain vole jusque dans la main.
    if(!fixe&&o.appel!==false)g.userData.action=(ray,c)=>{
      const h=mains.find(m=>m.vue&&m.cote===(c?.userData?.side==='left'?0:1))
      if(!h||h.tient||!j.actif||j.main)return
      j.vient={h,t:temps};corps.wakeUp();bruit('zip',.4,g.position.x)
    }
    liste.push(j);return j
  }
  function distance(j,p){
    a.copy(p).sub(j.g.position).applyQuaternion(q.copy(j.g.quaternion).invert())
    const [x,y,z]=j.boite
    b.set(Math.max(-x,Math.min(x,a.x)),Math.max(-y,Math.min(y,a.y)),Math.max(-z,Math.min(z,a.z)))
    return a.distanceTo(b)
  }
  function proche(p,rayon=.05,filtre=()=>true){
    let mieux=null,d=1e9
    for(const j of liste){
      if(!j.actif||j.fixe||j.main&&j.exclusif||!filtre(j))continue
      const e=distance(j,p)-Math.max(0,j.portee-.05)
      if(e<rayon&&e<d){d=e;mieux=j}
    }
    return mieux
  }
  const reveiller=()=>{for(const l of liste)if(l.corps.sleepState)l.corps.wakeUp()}
  function prendre(j,h){
    if(j.main){const autre=j.main;autre.tient=null;autre.colle=false}
    j.vient=null;j.main=h;h.tient=j;h.colle=j.outil;j.tombe=0;j.depuis=temps
    j.corps.type=Body.DYNAMIC;j.corps.mass=j.masse||.2;j.corps.updateMassProperties();j.corps.wakeUp()
    reveiller()
    // L'objet garde l'angle où on l'a pris, puis se cale dans la paume.
    qi.copy(h.q).invert()
    j.ecart=j.g.position.clone().sub(h.p).applyQuaternion(qi)
    j.tourne=qi.clone().multiply(j.g.quaternion)
    if(!j.place)j.ecart.clampLength(0,Math.max(.02,Math.min(...j.boite)))
    k.mains.sentir(h,.45,45,'prendre');j.prise?.(h)
  }
  function lacher(h,doux=false){
    const j=h.tient;h.tient=null;h.colle=false
    if(!j)return
    j.main=null
    const c=j.corps
    if(j.outil){c.type=Body.KINEMATIC;c.velocity.setZero();c.angularVelocity.setZero();j.range=true}
    else if(!doux){
      a.copy(h.v).multiplyScalar(1.12).clampLength(0,8);c.velocity.set(a.x,a.y,a.z)
      b.copy(h.w).clampLength(0,14);c.angularVelocity.set(b.x,b.y,b.z)
      bruit(a.length()>1.5?'fouet':'lacher',.4,h.p.x)
    }else{c.velocity.setZero();c.angularVelocity.setZero()}
    k.mains.vibrer(h,.15,20);j.lache?.(h,a.length())
  }
  function poser(j,p,tour){
    j.corps.position.set(p.x,p.y,p.z);if(tour)j.corps.quaternion.set(tour.x,tour.y,tour.z,tour.w)
    j.corps.velocity.setZero();j.corps.angularVelocity.setZero();j.corps.wakeUp()
    j.g.position.copy(p);if(tour)j.g.quaternion.copy(tour);j.tombe=0
  }
  function enlever(j){
    if(j.main){j.main.tient=null;j.main.colle=false}
    j.actif=false;monde.removeBody(j.corps);j.g.removeFromParent();reveiller()
    const i=liste.indexOf(j);if(i>=0)liste.splice(i,1)
  }
  // Coup de pouce au lancer : on ramène doucement l'arrivée dans la zone visée, sans que ça paraisse.
  // zone : {z} pour un mur vertical, {y} pour une surface à plat; min et max bornent l'arrivée.
  function aider(j,{z,y,min,max,force=.8}){
    const v=j.corps.velocity,p=j.corps.position,G=gravite
    let t
    if(z!=null){if(v.z>-.7)return;t=(z-p.z)/v.z}
    else{const d=v.y*v.y+2*G*(p.y-y);if(d<0||v.z>-.35)return;t=(v.y+Math.sqrt(d))/G}
    if(!(t>.02)||t>2.5)return
    const mener=(axe,arrivee)=>{const c=Math.max(min[axe],Math.min(max[axe],arrivee));return(c-arrivee)*force/t}
    v.x+=mener('x',p.x+v.x*t)
    if(z!=null)v.y+=mener('y',p.y+v.y*t-G*t*t/2)
    else v.z+=mener('z',p.z+v.z*t)
  }
  const but=new T.Vector3(),butQ=new T.Quaternion(),ident=new T.Quaternion()
  function conduire(j,dt){
    const h=j.main,c=j.corps
    if(j.place){
      const cale=Math.min(1,(temps-j.depuis)/.14)
      but.copy(j.place.p||a.set(0,0,0)).lerp(j.ecart,1-cale)
      butQ.copy(j.tourne).slerp(j.place.q||ident,cale)
    }else{but.copy(j.ecart);butQ.copy(j.tourne)}
    but.applyQuaternion(h.q).add(h.p);butQ.premultiply(h.q)
    j.vise?.(but,butQ,h)
    if(j.fantome){c.position.set(but.x,but.y,but.z);c.quaternion.set(butQ.x,butQ.y,butQ.z,butQ.w);c.velocity.setZero();c.angularVelocity.setZero();return}
    a.set(c.position.x,c.position.y,c.position.z)
    if(a.distanceTo(but)>.3){c.position.set(but.x,but.y,but.z);c.velocity.setZero();return}
    a.subVectors(but,a).multiplyScalar(.55/dt).clampLength(0,9);c.velocity.set(a.x,a.y,a.z)
    q.set(c.quaternion.x,c.quaternion.y,c.quaternion.z,c.quaternion.w).invert().premultiply(butQ)
    if(q.w<0)q.set(-q.x,-q.y,-q.z,-q.w)
    const s=Math.sqrt(Math.max(1e-9,1-q.w*q.w)),ang=2*Math.acos(Math.min(1,q.w))
    a.set(q.x,q.y,q.z).multiplyScalar(ang<.002?0:ang/s*.5/dt).clampLength(0,25);c.angularVelocity.set(a.x,a.y,a.z)
  }
  // Le solveur laisse les piles glisser d'un cheveu à chaque pas : une tour finissait par tomber seule.
  // Un jouet posé et presque immobile est donc freiné; une tour vraiment penchée tombe quand même.
  const poses=new Set()
  function reposer(){
    poses.clear()
    for(const c of monde.contacts){poses.add(c.bi);poses.add(c.bj)}
    for(const j of liste){
      const c=j.corps
      if(j.main||j.fantome||j.type==='boule'||c.sleepState===2||!poses.has(c))continue
      const v=c.velocity,w=c.angularVelocity
      if(v.lengthSquared()<.02&&w.lengthSquared()<.5){
        v.x*=.55;v.z*=.55;w.scale(.72,w)
        j.calme=(j.calme||0)+(v.lengthSquared()<.003&&w.lengthSquared()<.02?PAS:-PAS)
        if(j.calme>.35){j.calme=0;c.sleep()}
      }else j.calme=0
    }
  }
  function tick(dt){
    temps+=dt
    for(const h of mains){
      if(!h.vue&&!(h.perdue<.35)){if(h.tient)lacher(h,true);h.avantFerme=false;h.pres=null;continue}
      const serre=h.ferme&&!h.avantFerme,ouvre=!h.ferme&&h.avantFerme
      if(serre)h.serre=temps
      h.avantFerme=h.ferme
      if(h.tient){
        h.pres=null
        // Un outil se repose en serrant de nouveau, près de son support.
        if(h.colle){if(serre&&distance({...h.tient,g:{position:h.tient.maison,quaternion:h.tient.pose}},h.p)<.12)lacher(h)}
        else if(!h.ferme)lacher(h)
        continue
      }
      let j=proche(h.p,.05)
      if(serre&&!j&&h.nue&&h.pres&&liste.includes(h.pres)&&!h.pres.main)j=h.pres
      if(j!==h.pres){h.pres=j;if(j&&!j.main)k.mains.sentir(h,.1,14)}
      // On peut fermer la main un peu trop tôt et attraper au vol quand même.
      if(j&&h.ferme&&temps-(h.serre??-9)<(j.vole?.4:.14))prendre(j,h)
      if(ouvre)h.serre=-9
    }
    reste=Math.min(.06,reste+dt)
    while(reste>=PAS){
      reste-=PAS
      for(const j of liste){
        if(j.main)conduire(j,PAS)
        else if(j.vient){
          const {h,t}=j.vient,c=j.corps;a.copy(h.p).sub(c.position)
          if(temps-t>1.2||!h.vue){j.vient=null;if(j.outil)j.range=true;continue}
          if(a.length()<.09){if(h.ferme||j.outil)prendre(j,h);else j.vient=null;continue}
          if(j.outil){a.multiplyScalar(.14);c.position.x+=a.x;c.position.y+=a.y;c.position.z+=a.z}
          else{a.multiplyScalar(9).clampLength(1.2,5);c.velocity.set(a.x,a.y,a.z)}
        }
      }
      monde.step(PAS)
      reposer()
    }
    for(const j of [...liste]){
      const c=j.corps
      if(j.range&&!j.main&&!j.vient){
        a.set(c.position.x,c.position.y,c.position.z).lerp(j.maison,Math.min(1,dt*9));c.position.set(a.x,a.y,a.z)
        q.set(c.quaternion.x,c.quaternion.y,c.quaternion.z,c.quaternion.w).slerp(j.pose,Math.min(1,dt*9));c.quaternion.set(q.x,q.y,q.z,q.w)
        if(a.distanceTo(j.maison)<.004)j.range=false
      }
      if(!Number.isFinite(c.position.x))poser(j,j.maison,j.pose)
      if(!j.fixe||j.bouge){j.g.position.set(c.position.x,c.position.y,c.position.z);j.g.quaternion.set(c.quaternion.x,c.quaternion.y,c.quaternion.z,c.quaternion.w)}
      const grossir=j.main?1:mains.some(h=>h.pres===j)?1.07:1
      j.taille+=(grossir-j.taille)*Math.min(1,dt*16);j.g.scale.setScalar(j.taille*(j.echelle||1))
      // Tombé par terre : il revient tout seul.
      if(!j.main&&!j.fixe&&!j.outil&&(j.g.position.y<(j.bas??-1.1)||j.g.position.length()>7)){
        j.tombe+=dt
        if(j.chute&&!j.dit){j.dit=true;j.chute()}
        if(j.tombe>(j.delai??1.1)){j.dit=false;if(j.retour===false)enlever(j);else{poser(j,b.copy(j.maison).add(a.set(0,.1,0)),j.pose);bruit('boing',.3,j.maison.x)}}
      }else if(!j.main)j.tombe=0
    }
  }
  function table({l=1,p=.6,y=-.46,z=-.55,couleur=0xffc56b,bord=0xff7f50,x=0}={}){
    const g=k.group(k.props,x,y,z)
    k.box(g,couleur,0,-.02,0,l,.04,p);k.box(g,bord,0,-.05,0,l+.05,.035,p+.05)
    for(const i of [-1,1])for(const n of [-1,1])k.disc(g,bord,i*(l/2-.06),(SOL-y-.06)/2,n*(p/2-.06),.028,y-SOL-.06)
    mur(x,y-.03,z,l,.06,p);return g
  }
  k.jeter=k.jeter||[];k.jeter.push(()=>{for(const h of mains){h.tient=h.pres=null;h.colle=false};liste.length=0})
  return {monde,liste,jouet,mur,table,tick,prendre,lacher,poser,enlever,aider,proche,distance,mains,get temps(){return temps}}
}
// Des yeux qui suivent la main et une bouche qui change : tout devient un personnage.
export function visage(k,g,x,y,z,s=.03,couleur=0x3a1430){
  const v=k.group(g,x,y,z),yeux=[];v.userData.libre=true
  for(const i of [-1,1]){
    const o=k.group(v,i*s*.85,s*.5,0)
    k.orb(o,0xffffff,0,0,0,1).scale.set(s*.72,s*.82,s*.4)
    const p=k.orb(o,0x1b1030,0,0,s*.3,1);p.scale.set(s*.36,s*.42,s*.2)
    yeux.push({o,p})
  }
  const bouches={
    content:k.body(v,'sourire',couleur,0,-s*.35,s*.12,s*.6,s*.55,s*.5),
    triste:k.body(v,'sourire',couleur,0,-s*.95,s*.12,s*.5,s*.42,s*.5),
    oh:k.orb(v,couleur,0,-s*.7,s*.1,1),
    rire:k.body(v,'bol',couleur,0,-s*.35,s*.05,s*.72,s*.8,s*.3)
  }
  bouches.content.rotation.z=Math.PI;bouches.oh.scale.set(s*.32,s*.42,s*.2)
  let humeur,cligne=1+Math.random()*4,jusque=0,base='content'
  const set=h=>{if(h===humeur)return;humeur=h;for(const n in bouches)bouches[n].visible=n===h}
  set('content')
  const w=new k.T.Vector3(),qq=new k.T.Quaternion()
  return {v,humeur(h,duree=0){if(duree){jusque=duree;set(h)}else{base=h;if(jusque<=0)set(h)}},get est(){return humeur},
    tick(dt,cible){
      if(jusque>0){jusque-=dt;if(jusque<=0)set(base)}
      cligne-=dt;const f=cligne<.1?.12:1;if(cligne<0)cligne=1.5+Math.random()*4
      for(const e of yeux)e.o.scale.y=f
      if(cible){
        v.updateWorldMatrix(true,false);w.setFromMatrixPosition(v.matrixWorld);v.getWorldQuaternion(qq).invert()
        w.subVectors(cible,w).applyQuaternion(qq).normalize()
        for(const e of yeux)e.p.position.set(w.x*s*.3,w.y*s*.36,s*.3)
      }
    }}
}
// Confettis et éclaboussures : un seul objet dessiné, réutilisé.
export function confettis(k,n=110){
  const {T}=k,geo=new T.BoxGeometry(.014,.014,.003),mat=new T.MeshBasicMaterial({color:0xffffff}),m=new T.InstancedMesh(geo,mat,n)
  m.frustumCulled=false;m.userData.sansMiroir=true;k.ui.add(m)
  const zero=new T.Matrix4().makeScale(0,0,0),M=new T.Matrix4(),Q=new T.Quaternion(),E=new T.Euler(),S=new T.Vector3(),C=new T.Color(),l=Array.from({length:n},()=>({p:new T.Vector3(),v:new T.Vector3(),t:0,d:1,r:0,s:1}))
  l.forEach((_,i)=>{m.setMatrixAt(i,zero);m.setColorAt(i,C.setHex(0xffffff))})
  let i=0
  const palette=[0xff4d6d,0xffc93c,0x3ddc97,0x3fa9ff,0xb76bff,0xff8c42]
  k.jeter=k.jeter||[];k.jeter.push(()=>{geo.dispose();mat.dispose();m.dispose()})
  // Les effets vivent dans la salle : on compense l'échelle du panneau d'affichage.
  return {eclat(p,{nombre=26,couleur,force=1.3,taille=1,haut=.8}={}){
    for(let j=0;j<nombre;j++){
      const c=l[i];c.p.copy(p);c.v.set((Math.random()-.5)*force,Math.random()*force*haut+.2,(Math.random()-.5)*force)
      c.t=c.d=.7+Math.random()*.8;c.r=Math.random()*9;c.s=taille*(.6+Math.random()*.8)
      m.setColorAt(i,C.setHex(couleur??palette[j%6]));i=(i+1)%n
    }
    if(m.instanceColor)m.instanceColor.needsUpdate=true
  },tick(dt){
    const e=1/k.ui.scale.x
    l.forEach((c,j)=>{
      if(c.t<=0)return
      c.t-=dt;c.v.y-=2.6*dt;c.v.multiplyScalar(1-dt*.9);c.p.addScaledVector(c.v,dt);c.r+=dt*7
      if(c.t<=0){m.setMatrixAt(j,zero);return}
      const s=c.s*Math.min(1,c.t*4)
      m.setMatrixAt(j,M.compose(S.copy(c.p).multiplyScalar(e),Q.setFromEuler(E.set(c.r,c.r*.7,0)),new T.Vector3(s*e,s*e,s*e)))
    })
    m.instanceMatrix.needsUpdate=true
  }}
}
