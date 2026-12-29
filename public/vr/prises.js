// Prendre et ranger : cartes, lettres, bonbons. Sans physique : la pièce suit la main, puis va à sa place.
import {bruit} from './sons.js'
export const borne=(n,a,b)=>Math.max(a,Math.min(b,n))
export const au=(a,b)=>a+Math.random()*(b-a)
export const premiere=k=>k.mains?.cotes.find(h=>h.vue)?.p
/* r : distance de prise · place : où la pièce retourne · droit : reste debout dans la main
   colle : reste en main sans serrer · tape : ce que fait un simple coup de doigt (ou le rayon)
   dispo : peut-on la prendre maintenant · prise, bouge, depose : ce qui se passe alors */
export function pions(k){
  const {T}=k,liste=[],mains=k.mains?.cotes||[],a=new T.Vector3(),q=new T.Quaternion()
  let temps=0
  function pion(g,o={}){
    const p={g,r:.055,place:g.position.clone(),pose:g.quaternion.clone(),vite:12,taille:1,echelle:1,main:null,actif:true,...o}
    if(!p.tape)g.userData.jouet=true
    g.userData.action=(ray,c)=>{
      if(p.tape)return p.tape(p)
      const h=mains.find(m=>m.vue&&m.cote===(c?.userData?.side==='left'?0:1))
      if(h&&!h.tient&&peut(p)){p.vient=h;p.debut=temps;bruit('zip',.4,g.position.x)}
    }
    liste.push(p);return p
  }
  const peut=p=>p.actif&&!p.main&&p.fixe!==true&&(!p.dispo||p.dispo(p))
  function prendre(p,h){
    p.vient=null;p.main=h;h.tient=p;h.colle=!!p.colle;p.depuis=temps
    q.copy(h.q).invert();p.ecart=p.g.position.clone().sub(h.p).applyQuaternion(q).clampLength(0,p.ecartMax??.03);p.tourne=q.clone().multiply(p.g.quaternion)
    k.mains.sentir(h,.45,40,'prendre');p.prise?.(p,h)
  }
  function lacher(h){
    const p=h.tient;h.tient=null;h.colle=false;if(!p)return
    p.main=null;k.mains.vibrer(h,.15,20);p.depose?.(p,h)
  }
  function enlever(p){
    if(p.main){p.main.tient=null;p.main.colle=false;p.main=null}
    p.actif=false;p.g.removeFromParent();const i=liste.indexOf(p);if(i>=0)liste.splice(i,1)
  }
  function tick(dt){
    temps+=dt
    for(const h of mains){
      if(!h.vue&&!(h.perdue<.35)){if(h.tient)lacher(h);h.avantFerme=false;h.pres=null;continue}
      const serre=h.ferme&&!h.avantFerme;h.avantFerme=h.ferme;if(serre)h.serre=temps
      if(h.tient){h.pres=null;if(!h.colle&&!h.ferme)lacher(h);continue}
      let mieux=null,d=1e9
      for(const p of liste){if(!peut(p))continue;const e=p.g.position.distanceTo(h.p)-p.r;if(e<.015&&e<d){d=e;mieux=p}}
      // À mains nues, on prend toujours ce qui était allumé juste avant de fermer les doigts.
      if(serre&&!mieux&&h.nue&&h.pres&&peut(h.pres)&&liste.includes(h.pres))mieux=h.pres
      if(mieux!==h.pres){h.pres=mieux;if(mieux)k.mains.sentir(h,.1,14)}
      if(mieux&&h.ferme&&temps-(h.serre??-9)<.14)prendre(mieux,h)
      if(!h.ferme)h.serre=-9
    }
    for(const p of [...liste]){
      const g=p.g
      if(p.main){
        const h=p.main;a.copy(p.ecart).applyQuaternion(h.q).add(h.p);p.borner?.(a);g.position.lerp(a,1-Math.exp(-(p.lourd||34)*dt))
        if(p.droit)g.quaternion.slerp(p.pose,Math.min(1,dt*14));else g.quaternion.slerp(q.copy(h.q).multiply(p.tourne),1-Math.exp(-34*dt))
        p.bouge?.(p,h,dt)
      }else if(p.vient){
        const h=p.vient;g.position.lerp(h.p,Math.min(1,dt*13))
        if(!h.vue||temps-p.debut>1.2)p.vient=null
        else if(g.position.distanceTo(h.p)<.05){if(h.ferme||p.colle)prendre(p,h);else p.vient=null}
      }else if(p.place){
        g.position.lerp(p.place,1-Math.exp(-p.vite*dt));g.quaternion.slerp(p.pose,1-Math.exp(-p.vite*dt))
      }
      const s=p.main?1.05:mains.some(h=>h.pres===p)?1.12:1;p.taille+=(s-p.taille)*Math.min(1,dt*16);g.scale.setScalar(p.taille*p.echelle)
    }
  }
  k.jeter=k.jeter||[];k.jeter.push(()=>{for(const h of mains){h.tient=h.pres=null;h.colle=false};liste.length=0})
  return {liste,pion,prendre,lacher,enlever,tick,mains,get temps(){return temps}}
}
export function meuble(k,{l=1,p=.6,x=0,y=-.46,z=-.55,couleur=0xffc56b,bord=0xff7f50}={}){
  const g=k.group(k.props,x,y,z),h=y+1.56
  k.box(g,couleur,0,-.02,0,l,.04,p);k.box(g,bord,0,-.05,0,l+.05,.035,p+.05)
  for(const i of [-1,1])for(const n of [-1,1])k.disc(g,bord,i*(l/2-.06),-.06-h/2,n*(p/2-.06),.028,h)
  k.fondre(g);return g
}
// Une main ouverte qui tombe à plat : la paume compte autant que le bout du doigt.
export function tombe(h,x,z){return {d:Math.min(Math.hypot(h.pointe.x-x,h.pointe.z-z),Math.hypot(h.p.x-x,h.p.z-z)),y:Math.min(h.pointe.y,h.p.y)}}
// Beaucoup de petites choses pareilles en un seul objet dessiné.
export function essaim(k,geo,n,parent=k.props){
  const {T}=k,mat=new T.MeshStandardMaterial({color:0xffffff,roughness:.5}),m=new T.InstancedMesh(geo,mat,n),M=new T.Matrix4(),Q=new T.Quaternion(),S=new T.Vector3(),C=new T.Color(),zero=new T.Matrix4().makeScale(0,0,0)
  m.frustumCulled=false;m.raycast=()=>{};m.userData.libre=true;parent.add(m)
  for(let i=0;i<n;i++){m.setMatrixAt(i,zero);m.setColorAt(i,C.setHex(0xffffff))}
  k.jeter=k.jeter||[];k.jeter.push(()=>{geo.dispose();mat.dispose();m.dispose()})
  return {m,mettre(i,p,s,c){m.setMatrixAt(i,M.compose(p,Q,typeof s==='number'?S.setScalar(s):S.copy(s)));m.instanceMatrix.needsUpdate=true;if(c!=null){m.setColorAt(i,C.setHex(c));m.instanceColor.needsUpdate=true}},cacher(i){m.setMatrixAt(i,zero);m.instanceMatrix.needsUpdate=true}}
}
// Des yeux fixes, fondus avec la pièce : un personnage sans coût de plus.
export function yeux(k,g,x,y,z,s,couleur=0x1b1030){
  for(const i of [-1,1]){k.orb(g,0xffffff,x+i*s*.85,y,z,1).scale.set(s*.72,s*.82,s*.4);k.orb(g,couleur,x+i*s*.85,y-s*.05,z+s*.3,1).scale.set(s*.36,s*.42,s*.2)}
}
// Têtes d'animaux, regard vers +Z. Le cri va avec.
export const BETES={
  vache:['meuh',0xffffff],cochon:['grouik',0xffa6c1],canard:['couac',0xffd93d],grenouille:['couac',0x55c94a],chat:['miaou',0xffa94d],chien:['ouaf',0xc58b5a],
  souris:['couine',0xb8bfd6],lapin:['hihi',0xf4ecff],ours:['ronfle',0x9a6a48],mouton:['beee',0xfff7ea],coq:['cocorico',0xff7f6b],renard:['hihi',0xff8a3d],lion:['trompette',0xffc14d],poule:['cocorico',0xfff2dc]
}
export function bete(k,g,nom,s=.05,vif=false){
  const c=BETES[nom][1],o=(col,x,y,z,a,b,d)=>k.orb(g,col,x*s,y*s,z*s,1).scale.set(a*s,(b??a)*s,(d??a)*s)
  if(nom==='lion')for(let i=0;i<10;i++)o(0xc9702b,Math.cos(i*.628)*.85,Math.sin(i*.628)*.85,-.15,.42)
  if(nom==='mouton')for(let i=0;i<9;i++)o(0xfff7ea,Math.cos(i*.4)*.8,.25+Math.sin(i*.4)*.75,-.1,.42)
  o(nom==='mouton'?0x5b4b52:c,0,0,0,1,nom==='grenouille'?.78:1,.9)
  for(const i of [-1,1]){
    if(nom==='vache'){o(c,i*1.05,.35,-.1,.4,.2,.15);k.body(g,'cone',0xffe9b0,i*.45*s,1.05*s,0,.13*s,.35*s,.13*s)}
    if(['cochon','chat','renard'].includes(nom))k.body(g,'cone',c,i*.6*s,.95*s,0,.33*s,.62*s,.2*s)
    if(nom==='grenouille')o(c,i*.5,.72,.2,.38)
    if(nom==='lapin')o(c,i*.4,1.45,-.1,.22,.75,.14)
    if(nom==='chien')o(0x8a5a3c,i*.98,-.05,0,.26,.62,.3)
    if(nom==='souris'){o(c,i*.8,.8,-.1,.52,.52,.16);o(0xffb3c8,i*.8,.8,.02,.32,.32,.12)}
    if(['ours','lion'].includes(nom))o(c,i*.68,.78,0,.32)
    if(nom==='mouton')o(0x5b4b52,i*1,.1,0,.36,.16,.14)
  }
  if(nom==='vache'||nom==='cochon')o(nom==='vache'?0xffb3c4:0xff7ba6,0,-.32,.8,.5,.34,.28)
  if(nom==='vache')o(0x3b2b2b,.5,.45,.62,.34,.3,.2)
  if(['canard','coq','poule'].includes(nom))k.body(g,'cone',0xff8c1a,0,-.12*s,1.05*s,.24*s,.5*s,.24*s).rotation.x=Math.PI/2
  if(['coq','poule'].includes(nom))for(let i=0;i<3;i++)o(0xff2f4e,0,1.05,.3-i*.3,.24)
  if(['chat','chien','ours','lion','renard','lapin'].includes(nom)){o(0xfff0dc,0,-.32,.68,.42,.3,.32);o(0x3a2430,0,-.16,1,.14,.11,.1)}
  if(nom==='souris')o(0xff7096,0,-.2,.95,.15)
  if(!vif){yeux(k,g,0,(nom==='grenouille'?.72:.22)*s,(nom==='grenouille'?.52:.8)*s,.36*s);k.fondre(g,'bete-'+nom+s)}
  return g
}
