// Les amis du salon : une tête d'animal, un petit corps, de vrais gants qui bougent, et une bulle.
// Chaque casque envoie ses positions dans son propre repère; ici on place ce repère dans la pièce.
import {bete} from './prises.js'
import {nomDe} from './lien.js'
const mm=v=>Math.round(v*1000),dix=v=>Math.round(v*10000)
export const COULEURS=[0xffcf33,0xff5b7f,0x3fa9ff,0x35d07f]

/* Ma pose, en nombres courts : tête, puis chaque main avec ses jointures. */
export function lirePose(tete,mains,objets){
  const {x,y,z}=tete.p,q=tete.q,m=mains.cotes.map(h=>!h.vue?0:[mm(h.poignet.x),mm(h.poignet.y),mm(h.poignet.z),dix(h.q.x),dix(h.q.y),dix(h.q.z),dix(h.q.w),...h.joints.flatMap(j=>j.flatMap(v=>[mm(v.x-h.poignet.x),mm(v.y-h.poignet.y),mm(v.z-h.poignet.z)]))])
  const d={t:[mm(x),mm(y),mm(z),dix(q.x),dix(q.y),dix(q.z),dix(q.w)],m}
  if(objets?.length)d.o=objets.map(g=>g&&[mm(g.position.x),mm(g.position.y),mm(g.position.z),dix(g.quaternion.x),dix(g.quaternion.y),dix(g.quaternion.z),dix(g.quaternion.w)])
  return d
}
export const poseValide=d=>Array.isArray(d?.t)&&d.t.length===7&&d.t.every(Number.isFinite)&&Array.isArray(d.m)&&d.m.length===2&&d.m.every(m=>m===0||Array.isArray(m)&&m.length===67&&m.every(Number.isFinite))
  &&(d.o===undefined||Array.isArray(d.o)&&d.o.length<9&&d.o.every(o=>!o||Array.isArray(o)&&o.length===7&&o.every(Number.isFinite)))

export function compagnons(T,rig,k){
  const tous=new Map(),capsule=new T.CapsuleGeometry(1,1,3,8),boule=new T.SphereGeometry(1,14,10),haut=new T.Vector3(0,1,0)
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),D=new T.Matrix4(),q=new T.Quaternion(),zero=new T.Matrix4().makeScale(0,0,0)
  function creer(id,animal,couleur){
    const g=k.group(k.props),tete=k.group(g),crane=k.group(tete,0,-.01,.02);bete(k,crane,animal,.105);crane.rotation.y=Math.PI
    const corps=k.group(g);k.body(corps,'capsule',couleur,0,-.36,0,.125,.115,.095);k.orb(corps,couleur,0,-.62,0,1).scale.set(.15,.1,.12);k.orb(corps,0xffffff,0,-.38,-.075,1).scale.set(.075,.13,.04);k.fondre(corps,'corps'+couleur)
    const cuir=new T.MeshStandardMaterial({color:0xffffff,roughness:.55}),os=new T.InstancedMesh(capsule,cuir,30),boules=new T.InstancedMesh(boule,cuir,4)
    for(const m of [os,boules]){m.frustumCulled=false;g.add(m);for(let i=0;i<m.count;i++){m.setMatrixAt(i,zero);m.setColorAt(i,new T.Color(m===boules&&i%2?couleur:0xfff6df))}}
    const nom=k.group(g);k.tag(nom,nomDe(animal),0,-.225,.14,.24,.05,'#1c2450')
    const v=()=>new T.Vector3()
    const o={id,animal,couleur,g,tete,corps,nom,os,boules,cuir,bulle:null,texte:'',but:{p:v(),q:new T.Quaternion()},mains:[0,1].map(()=>({vue:false,p:v(),q:new T.Quaternion(),bp:v(),bq:new T.Quaternion(),j:Array.from({length:20},v),bj:Array.from({length:20},v)})),objets:[],recu:-9,temps:0,saut:0}
    tous.set(id,o);placer(o,0,-1.4,Math.PI);return o
  }
  function oter(o){o.g.removeFromParent();o.os.dispose();o.boules.dispose();o.cuir.dispose();tous.delete(o.id)}
  function placer(o,x,z,angle,y=0){o.g.position.set(x,y,z);o.g.rotation.y=angle}
  function poser(id,d){
    const o=tous.get(id);if(!o||!poseValide(d))return
    const t=d.t,neuf=o.temps-o.recu>1.5;o.recu=o.temps;o.but.p.set(t[0]/1000,t[1]/1000,t[2]/1000).clampLength(0,3);o.but.q.set(t[3],t[4],t[5],t[6]).normalize()
    if(neuf){o.tete.position.copy(o.but.p);o.tete.quaternion.copy(o.but.q)}
    d.m.forEach((m,i)=>{
      const h=o.mains[i],avant=h.vue;h.vue=!!m;if(!m)return
      h.bp.set(m[0]/1000,m[1]/1000,m[2]/1000).clampLength(0,3);h.bq.set(m[3],m[4],m[5],m[6]).normalize()
      for(let n=0;n<20;n++)h.bj[n].set(m[7+n*3]/1000,m[8+n*3]/1000,m[9+n*3]/1000).clampLength(0,.4)
      if(!avant||neuf){h.p.copy(h.bp);h.q.copy(h.bq);h.j.forEach((v,n)=>v.copy(h.bj[n]))}
    })
    o.objets=(d.o||[]).map(x=>x&&{p:new T.Vector3(x[0]/1000,x[1]/1000,x[2]/1000).clampLength(0,4),q:new T.Quaternion(x[3],x[4],x[5],x[6]).normalize()})
  }
  /* Un point du repère d'un ami, ramené dans le mien. */
  function objet(id,i,p,rot){
    const o=tous.get(id),x=o?.objets[i];if(!x||o.temps-o.recu>1)return false
    p.copy(x.p).applyAxisAngle(haut,o.g.rotation.y).add(o.g.position);if(rot)rot.setFromAxisAngle(haut,o.g.rotation.y).multiply(x.q);return true
  }
  function bulle(id,texte){
    const o=tous.get(id);if(!o||o.texte===texte)return
    o.texte=texte;o.bulle?.removeFromParent();o.bulle=null;if(!texte)return
    let t=String(texte).slice(0,90);if(t.length>30){const m=t.indexOf(' · ',12),i=m>0&&m<46?m:t.lastIndexOf(' ',Math.ceil(t.length/2)+4);if(i>0)t=t.slice(0,i)+'\n'+t.slice(i).replace(/^ (· )?/,'')}
    o.bulle=k.tag(o.nom,t,0,t.includes('\n')?.27:.25,0,.62,t.includes('\n')?.13:.08,'#ffffff',null,false,'#3a2a78')
  }
  function tick(dt,oeil){
    const e=1-Math.exp(-18*dt)
    for(const o of tous.values()){
      o.temps+=dt;const muet=o.temps-o.recu>1.5
      if(muet){o.but.p.set(0,Math.sin(o.temps*1.7)*.012,0);o.but.q.setFromAxisAngle(haut,Math.sin(o.temps*.6)*.25)}
      o.tete.position.lerp(o.but.p,muet?.05:e);o.tete.quaternion.slerp(o.but.q,muet?.05:e)
      // Le corps suit la tête, sans se coucher avec elle.
      o.corps.position.copy(o.tete.position);a.set(0,0,-1).applyQuaternion(o.tete.quaternion);if(Math.hypot(a.x,a.z)>.2){const v=Math.atan2(-a.x,-a.z),d=Math.atan2(Math.sin(v-o.corps.rotation.y),Math.cos(v-o.corps.rotation.y));o.corps.rotation.y+=d*Math.min(1,dt*4)}
      o.nom.position.copy(o.tete.position)
      a.copy(oeil||a.set(0,0,0)).sub(o.g.position);o.nom.rotation.y=Math.atan2(a.x,a.z)-o.g.rotation.y
      o.mains.forEach((h,i)=>{
        if(!h.vue||muet){for(let n=0;n<15;n++)o.os.setMatrixAt(i*15+n,zero);o.boules.setMatrixAt(i*2,zero);o.boules.setMatrixAt(i*2+1,zero);return}
        h.p.lerp(h.bp,e);h.q.slerp(h.bq,e);h.j.forEach((v,n)=>v.lerp(h.bj[n],e))
        for(let f=0;f<5;f++)for(let s=0;s<3;s++){
          const j=h.j[f*4+s],r=(f?.0115:.0135)-s*.0008;a.copy(h.j[f*4+s+1]).sub(j);const l=Math.max(.004,a.length())
          b.copy(j).addScaledVector(a,.5).add(h.p);o.os.setMatrixAt(i*15+f*3+s,D.compose(b,q.setFromUnitVectors(haut,a.divideScalar(l)),c.set(r,l*.62,r)))
        }
        a.copy(h.j[8]).add(h.j[12]).multiplyScalar(.5*.58).add(h.p);o.boules.setMatrixAt(i*2,D.compose(a,h.q,c.set(.021,.047,.043)));o.boules.setMatrixAt(i*2+1,D.compose(b.set(0,.012,0).applyQuaternion(h.q).add(h.p),h.q,c.set(.032,.024,.036)))
      })
      o.os.instanceMatrix.needsUpdate=o.boules.instanceMatrix.needsUpdate=true
    }
  }
  return {tous,poser,placer,bulle,objet,tick,
    maj(membres){
      membres.forEach((m,i)=>{if(m.moi)return;const o=tous.get(m.id);if(o&&o.animal===m.animal&&o.couleur===COULEURS[i%4])return;const x=o&&[o.g.position.x,o.g.position.z,o.g.rotation.y,o.g.position.y];if(o)oter(o);const n=creer(m.id,m.animal,COULEURS[i%4]);if(x)placer(n,...x)})
      for(const o of [...tous.values()])if(!membres.some(m=>m.id===o.id&&!m.moi))oter(o)
    },
    fermer(){for(const o of [...tous.values()])oter(o);capsule.dispose();boule.dispose()}
  }
}
