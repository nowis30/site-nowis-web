// Frapper, trancher, attraper, chatouiller : les jeux d'adresse refaits pour les mains.
import {pick,colors} from './kit.js'
import {jouets,visage,confettis} from './jouets.js'
import {tombe} from './prises.js'
import {enFace} from './duo.js'
import {bruit} from './sons.js'
const borne=(n,a,b)=>Math.max(a,Math.min(b,n)),au=(a,b)=>a+Math.random()*(b-a)
export function adresse(k,id){
  return {'fruit-slicer':salade,'whack-a-mole':taupes,'insect-catch':lucioles,'emoji-catcher':grimace,archery:arc,snatcher:pistache,'simon-says':tambours,'rock-paper-scissors':gestes,breakout:gouter,'ping-pong':raquette}[id](k)
}
const main=k=>k.mains?.cotes.find(h=>h.vue)?.p
// Une manche de 60 secondes, puis un bouton pour recommencer. Personne ne perd.
function manche(k,duree,fin){
  let reste=duree,finie=false,b
  return {get finie(){return finie},get reste(){return Math.ceil(reste)},tick(dt){
    if(finie)return
    reste-=dt;if(reste<=0){finie=true;fin();b=k.tag(k.props,'Encore !',0,-.12,-.72,.34,.12,'#e0559b',()=>{b.removeFromParent();reste=duree;finie=false;bruit('bravo')})}
  }}
}

/* Salade volante : deux épées en mousse, des fruits qui râlent. */
function salade(k){
  const {T}=k,j=jouets(k,{gravite:3.4}),f=confettis(k),fruits=[],morceaux=[]
  const SORTES=[['Pastèque',0x3fae49,0xff4d5e,.085],['Orange',0xff9f1c,0xffc15e,.058],['Citron',0xffe14d,0xfff3a3,.05],['Pomme',0xff3b4e,0xfff0d0,.056],['Prune',0x8e44ad,0xd7a6e8,.048],['Kiwi',0x9b7653,0x9be15d,.05]]
  const support=k.group(k.props,0,-.52,-.4);k.box(support,0xffc56b,0,-.03,0,.62,.05,.12);k.disc(support,0xff7f50,0,-.6,0,.04,1.1)
  const epees=[-1,1].map(s=>{
    const g=k.group(k.props,s*.18,-.46,-.4);g.rotation.y=s*.35
    k.disc(g,0x5b3df5,0,0,.0,.017,.13).rotation.x=Math.PI/2;k.body(g,'capsule',0xffd23f,0,0,-.075,.016,.03,.016).rotation.z=Math.PI/2
    const l=k.body(g,'capsule',s<0?0x3fd0ff:0xff7ab8,0,0,-.33,.017,.115,.017);l.rotation.x=Math.PI/2
    const t=visage(k,g,0,.018,-.14,.011);t.v.rotation.x=-Math.PI/2
    const e=j.jouet(g,{demi:[.05,.04,.3],outil:true,nom:'mousse',place:{p:new T.Vector3()},portee:.08,prise(){bruit('fouet')}});e.lame=l;e.t=t
    return e
  })
  let score=0,coupes=0,serie=0,derniere=-9,prochain=1,gelee=0
  const saladier=k.group(k.props,0,-1.02,-1.5);k.body(saladier,'bol',0xffffff,0,.32,0,.5,.34,.5);const feuilles=k.group(saladier)
  const m=manche(k,60,()=>{bruit('fete');f.eclat({x:0,y:0,z:-1},{nombre:70})})
  function lancer(){
    const [nom,c,ch,r]=pick(SORTES),poulet=Math.random()<.09,x=au(-.42,.42),g=k.group(k.props,x,-.95,au(-.72,-.56))
    if(poulet){k.orb(g,0xffd93d,0,0,0,1).scale.set(.05,.07,.045);k.orb(g,0xffd93d,0,.075,.01,.034);k.body(g,'cone',0xff7a1a,0,.07,.05,.011,.03,.011).rotation.x=Math.PI/2;k.orb(g,0xff3b4e,0,.112,.01,.012)}
    else{k.orb(g,c,0,0,0,r);k.disc(g,0x6b4a2f,0,r,0,.005,.025);k.orb(g,0x4cc14c,.016,r+.01,0,1).scale.set(.02,.005,.01);if(r>.08)for(let i=0;i<5;i++)k.body(g,'ring',0x237a35,0,0,0,r*1.003,r*1.003,r*.2).rotation.y=i*.628}
    const t=visage(k,g,0,poulet?.08:0,poulet?.036:r*.93,poulet?.012:r*.27)
    fruits.push({g,r:poulet?.07:r,c:ch,peau:c,poulet,t,v:new T.Vector3(-x*.35+au(-.12,.12),au(2.25,2.65),0),w:au(-1.4,1.4)});bruit('pop',.25,x)
  }
  function couper(o,dir,h){
    const p=o.g.position
    if(o.poulet){if(o.dernier&&k.time-o.dernier<.5)return;o.dernier=k.time;o.v.copy(dir).multiplyScalar(1.6);o.v.y=2;o.w=9;score+=5;bruit('couine',.9,p.x);o.t.humeur('oh');f.eclat(p,{nombre:14,couleur:0xffffff});if(h)k.mains.sentir(h,.8,60);return}
    const n=new T.Vector3().crossVectors(dir,new T.Vector3(0,0,1));if(n.lengthSq()<.01)n.set(1,0,0);n.normalize()
    for(const s of [-1,1]){
      const g=k.group(k.props);g.position.copy(p);const q=k.group(g)
      q.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),n.clone().multiplyScalar(s))
      k.body(q,'demi',o.peau,0,0,0,o.r,o.r,o.r);const a=k.body(q,'rond',o.c,0,0,.001,o.r*.96,o.r*.96,1);a.rotation.y=Math.PI
      if(o.r>.08)for(let i=0;i<5;i++)k.orb(q,0x2b1b17,Math.cos(i*1.25)*o.r*.55,Math.sin(i*1.25)*o.r*.55,-.002,.006)
      const v=visage(k,q,0,0,-.006,o.r*.2);v.v.rotation.y=Math.PI;v.humeur(s>0?'oh':'triste')
      const l=j.jouet(g,{type:'boule',demi:[o.r*.8],masse:.1,nom:'gelatine',retour:false,vole:true,bas:-1.2,delai:.6,portee:.07,prise(){bruit('hihi',.5,g.position.x)}})
      l.moitie=true;l.corps.velocity.set(o.v.x+n.x*s*.75,o.v.y*.35+n.y*s*.75+.5,.12);l.corps.angularVelocity.set(au(-5,5),au(-5,5),au(-5,5));morceaux.push(l)
    }
    serie=k.time-derniere<.8?serie+1:1;derniere=k.time;coupes++;score+=serie
    bruit('splash',.7,p.x);if(coupes%3===0)bruit(pick(['aie','hihi','rire']),.5,p.x)
    f.eclat(p,{nombre:18,couleur:o.c,taille:1.1});if(h)k.mains.sentir(h,.75,50)
    if(serie===3)bruit('bravo');o.g.removeFromParent();fruits.splice(fruits.indexOf(o),1)
  }
  const A=new T.Vector3(),B=new T.Vector3(),C=new T.Vector3(),D=new T.Vector3()
  k.msg('Prends une épée dans chaque main')
  k.tick=dt=>{
    j.tick(dt);f.tick(dt)
    const pret=epees.some(e=>e.main)
    if(pret)m.tick(dt)
    if(pret&&!m.finie&&(prochain-=dt)<0){prochain=au(.5,1.05);lancer();if(Math.random()<.22)lancer()}
    for(const e of epees){
      e.t.tick(dt);const h=e.main
      A.set(0,0,-.09).applyQuaternion(e.g.quaternion).add(e.g.position);B.set(0,0,-.53).applyQuaternion(e.g.quaternion).add(e.g.position)
      e.bout??=B.clone();const v=C.copy(B).sub(e.bout).divideScalar(Math.max(dt,.004)),vite=v.length()
      if(h&&vite>3.2&&k.time-(e.son||0)>.3){e.son=k.time;bruit('fouet',.3,B.x)}
      if(h)for(const o of [...fruits]){
        // Distance entre le fruit et la lame. Il faut un vrai coup, pas un effleurement.
        D.copy(B).sub(A);const u=borne(o.g.position.clone().sub(A).dot(D)/D.lengthSq(),0,1);D.multiplyScalar(u).add(A)
        if(D.distanceTo(o.g.position)>o.r+.024)continue
        if(vite>1){v.z*=.2;couper(o,v.clone().normalize(),h)}
        else if(k.time-(o.touche||0)>.4){o.touche=k.time;bruit('boing',.3,o.g.position.x);o.v.addScaledVector(v,.5);o.v.y+=.35;o.t.humeur('oh',.6);k.mains.sentir(h,.3,30)}
      }
      e.bout.copy(B)
    }
    for(const o of [...fruits]){
      o.v.y-=2.35*dt;o.g.position.addScaledVector(o.v,dt);o.g.rotation.z+=o.w*dt;o.t.tick(dt,main(k))
      if(o.g.position.y<-1.3){o.g.removeFromParent();fruits.splice(fruits.indexOf(o),1)}
    }
    // Lancer une moitié dans le saladier vaut trois points.
    for(const l of [...morceaux]){
      if(!l.actif){morceaux.splice(morceaux.indexOf(l),1);continue}
      const p=l.g.position;if(!l.main&&Math.hypot(p.x,p.z+1.5)<.44&&p.y<-.62&&p.y>-1.05){score+=3;bruit('piece',.5,p.x);f.eclat(p,{nombre:10});j.enlever(l);if(feuilles.children.length<26)k.orb(feuilles,pick([0xff4d5e,0xffc15e,0x9be15d,0xffe14d]),au(-.26,.26),.3+au(0,.08),au(-.26,.26),au(.04,.07))}
    }
    k.msg(m.finie?'Belle salade ! '+coupes+' fruits · '+score+' points':pret?m.reste+' s · '+score+' points'+(serie>2&&k.time-derniere<1?' · série de '+serie:''):'Prends une épée dans chaque main')
  }
}

/* Taupe là : un maillet mou et des taupes qui se moquent. */
function taupes(k){
  const {T}=k,j=jouets(k),f=confettis(k),Y=-.56
  const g=k.group(k.props,0,Y,-.6);k.box(g,0x7ed957,0,-.03,0,1.02,.06,.7);k.box(g,0xa86a3d,0,-.13,0,1,.15,.68);j.mur(0,Y-.05,-.6,1.02,.1,.7)
  const maillets=[-1,1].map(s=>{
    const m=k.group(k.props,s*.62,Y+.06,-.36);m.rotation.x=-.5
    k.disc(m,0xffd23f,0,0,-.1,.014,.32).rotation.x=Math.PI/2
    const tete=k.group(m,0,0,-.27);tete.userData.libre=true;const c=k.disc(tete,s<0?0x3fa9ff:0xff5b8d,0,0,0,.055,.15);for(const q of [-1,1])k.disc(tete,0xffffff,0,q*.076,0,.056,.014)
    const e=j.jouet(m,{demi:[.055,.08,.22],outil:true,nom:'mousse',portee:.09,place:{p:new T.Vector3(0,0,.02)},prise(){bruit('boing',.3,m.position.x)}});e.tete=tete;e.c=c;e.mou=0;return e
  })
  let score=0,tapees=0
  const L=[]
  for(let i=0;i<9;i++){
    const x=(i%3-1)*.29,z=-.8+(i/3|0)*.21,t=k.group(k.props,x,Y-.2,z);k.disc(g,0x4b2e1c,x,.003,z+.6,.078,.008);k.body(g,'cerceau',0x8a5530,x,.006,z+.6,.082,.082,.06).rotation.x=Math.PI/2
    const corps=k.group(t);k.body(corps,'capsule',0x9a6a48,0,0,0,.055,.038,.05);k.orb(corps,0xf4c9a4,0,-.005,.03,1).scale.set(.036,.045,.026)
    k.orb(corps,0xff6f91,0,.032,.057,.012);for(const s of [-1,1]){k.orb(corps,0x9a6a48,s*.045,.075,0,.017);k.orb(corps,0xffd7b8,s*.053,-.01,.035,.015)}
    k.fondre(corps,'taupe');const v=visage(k,corps,0,.052,.043,.017,0x5a1f2b)
    const casque=k.group(corps,0,.07,0);k.orb(casque,0xffc21a,0,0,0,1).scale.set(.058,.042,.056);k.disc(casque,0xffc21a,0,-.006,.02,.064,.007)
    const fleur=k.group(corps,.05,.02,.05);for(let q=0;q<6;q++)k.orb(fleur,0xffffff,Math.cos(q*1.047)*.017,Math.sin(q*1.047)*.017,0,.011);k.orb(fleur,0xffd23f,0,0,.006,.01);k.fondre(fleur,'fleur');k.fondre(casque,'casque')
    L.push({i,t,corps,v,casque,fleur,x,z,h:0,but:0,fin:0,mou:0,etat:'trou',dans:au(.5,3)})
  }
  const m=manche(k,60,()=>{bruit('fete');for(const o of L){o.but=1;o.fin=k.time+99;o.etat='danse';o.casque.visible=false;o.fleur.visible=true;o.v.humeur('rire')}})
  function toucher(o,vite,h,doux){
    if(o.etat!=='haut')return
    if(o.amie){
      o.etat='sonnee';o.fin=k.time+.9
      if(doux){score+=3;o.v.humeur('rire',1.2);bruit('hihi',.6,o.x);f.eclat(o.t.position.clone().add({x:0,y:.15,z:0}),{nombre:14,couleur:0xff8fb8})}
      else{o.v.humeur('triste',1.4);bruit('aie',.5,o.x)}
      return
    }
    if(o.casque.visible){
      o.casque.visible=false;bruit('metal',.9,o.x);if(h)k.mains.sentir(h,.9,70);o.v.humeur('oh',.7);o.mou=.6;o.fin=k.time+1.3
      const c=k.group(k.props);c.position.copy(o.t.position);c.position.y=Y+.2;k.orb(c,0xffc21a,0,0,0,1).scale.set(.058,.042,.056);const q=j.jouet(c,{demi:[.055,.03,.055],masse:.08,nom:'metal',retour:false,delai:.3});q.corps.velocity.set(au(-1.4,1.4),2.6,au(-.3,.9));q.corps.angularVelocity.set(au(-9,9),0,au(-9,9));return
    }
    o.etat='sonnee';o.fin=k.time+.75;o.mou=1;tapees++;score+=2;bruit('mousse',1,o.x);bruit(pick(['pouet','boing','couine','aie']),.7,o.x);o.v.humeur('oh',1)
    if(h)k.mains.sentir(h,.95,80);f.eclat(o.t.position.clone().add({x:0,y:.18,z:0}),{nombre:16})
  }
  const P=new T.Vector3(),H=new T.Vector3()
  k.tick=dt=>{
    j.tick(dt);f.tick(dt);const pret=maillets.some(e=>e.main)
    if(pret)m.tick(dt)
    for(const o of L){
      if(o.etat==='trou'&&!m.finie&&(o.dans-=dt*(pret?1:.35))<0&&L.filter(a=>a.etat==='haut').length<3){
        o.etat='haut';o.but=1;o.fin=k.time+au(1.5,2.6);o.amie=Math.random()<.16;o.casque.visible=!o.amie&&Math.random()<.25;o.fleur.visible=o.amie;o.v.humeur('content');bruit('pop',.3,o.x)
        if(Math.random()<.13)setTimeout(()=>k.alive&&bruit(pick(['ronfle','prout','eternue']),.5,o.x),350)
      }
      if(o.etat==='haut'&&k.time>o.fin-.35&&!o.rit&&!o.amie&&pret){o.rit=true;o.v.humeur('rire',.5);bruit('hihi',.4,o.x)}
      if((o.etat==='haut'||o.etat==='sonnee')&&k.time>o.fin){o.etat='trou';o.but=0;o.rit=false;o.dans=au(.7,2.6)}
      if(m.finie){o.but=.75+Math.sin(k.time*7+o.i)*.25}else if(o.etat==='danse'){o.etat='trou';o.but=0;o.dans=au(.4,2)}
      o.h+=((o.etat==='sonnee'&&!o.amie?.35:o.but)-o.h)*Math.min(1,dt*13);o.mou*=Math.exp(-5*dt)
      o.t.position.y=Y-.12+o.h*.175;o.corps.scale.set(1+o.mou*.5,1-o.mou*.55,1+o.mou*.5);o.corps.rotation.y=o.etat==='sonnee'?Math.sin(k.time*22)*.5:Math.sin(k.time*2+o.i)*.16
      o.v.tick(dt,maillets.find(e=>e.main)?.g.position||main(k))
    }
    const frapper=(p,v,h,e,doux)=>{
      for(const o of L){H.set(o.x,o.t.position.y+.085,o.z);if(Math.hypot(p.x-H.x,p.z-H.z)<.09&&Math.abs(p.y-H.y)<.075){if(doux||v<-.7){if(o.etat==='haut'&&e)e.mou=1;toucher(o,-v,h,doux)}return}}
      if(e&&p.y<Y+.055&&v<-.8&&Math.abs(p.x)<.5&&Math.abs(p.z+.6)<.34&&k.time-(e.son||0)>.2){e.son=k.time;e.mou=.8;bruit('mousse',.5,p.x);k.mains.sentir(h,.4,35)}
    }
    for(const e of maillets){
      P.set(0,-.05,-.27).applyQuaternion(e.g.quaternion).add(e.g.position);e.av??=P.clone();const v=(P.y-e.av.y)/Math.max(.004,dt)
      e.mou*=Math.exp(-7*dt);e.tete.scale.set(1+e.mou*.35,1-e.mou*.45,1+e.mou*.35)
      if(e.main)frapper(P,v,e.main,e,false);e.av.copy(P)
    }
    // Sans maillet, la main caresse les taupes à fleur et tape doucement les autres.
    for(const h of j.mains)if(h.vue&&!h.tient){const v=h.v.y;frapper(h.p,v,h,null,false);if(h.v.length()<.7)for(const o of L)if(o.amie&&o.etat==='haut'&&h.p.distanceTo(P.set(o.x,o.t.position.y+.09,o.z))<.1)toucher(o,0,h,true)}
    k.msg(m.finie?tapees+' taupes tapées · '+score+' points':pret?m.reste+' s · '+score+' points · une taupe à fleur, ça se flatte !':'Prends un maillet')
  }
}

/* Les lucioles : un filet, un bocal, puis on les libère. */
function lucioles(k){
  const {T}=k,j=jouets(k,{gravite:4}),f=confettis(k),Y=-.52
  j.table({l:.9,p:.36,y:Y,z:-.5,couleur:0x9b7bff,bord:0x5a3fb0})
  const fg=k.group(k.props,.34,Y+.06,-.4);fg.rotation.y=.5
  k.disc(fg,0xffc56b,0,0,-.1,.011,.34).rotation.x=Math.PI/2
  const cadre=k.group(fg,0,0,-.38);cadre.userData.libre=true;k.body(cadre,'cerceau',0xff5b8d,0,0,0,.1,.1,.09).rotation.y=0
  const maille=new T.Mesh(new T.ConeGeometry(.1,.2,18,5,true),new T.MeshBasicMaterial({color:0xffffff,wireframe:true,transparent:true,opacity:.42}));maille.rotation.x=Math.PI/2;maille.position.z=.1;cadre.add(maille);cadre.rotation.x=-Math.PI/2
  const filet=j.jouet(fg,{demi:[.05,.04,.26],outil:true,nom:'bois',portee:.09,place:{p:new T.Vector3()},prise(){bruit('zip',.3)}})
  const bocal=k.group(k.props,-.22,Y+.1,-.5),vitre=new T.Mesh(new T.CylinderGeometry(.085,.085,.2,24,1,true),new T.MeshStandardMaterial({color:0xcfefff,transparent:true,opacity:.28,roughness:.1,side:T.DoubleSide,depthWrite:false}))
  bocal.add(vitre);k.disc(bocal,0xbfe3ff,0,-.098,0,.084,.008);k.body(bocal,'cerceau',0xffffff,0,.1,0,.085,.085,.05).rotation.x=Math.PI/2
  const bouton=k.group(k.props,-.22,Y+.03,-.33);k.disc(bouton,0xff5b8d,0,0,0,.045,.03);k.tag(k.props,'Libérer',-.22,Y+.005,-.27,.17,.05,'#5a3fb0',null,true)
  k.jeter=k.jeter||[];k.jeter.push(()=>{for(const m of [maille,vitre]){m.geometry.dispose();m.material.dispose()}})
  const S=[['luciole',0xfff06a],['coccinelle',0xff4d5e],['mouche',0x8ee36b],['abeille',0xffc21a]],bestioles=[]
  function creer(){
    const [nom,c]=pick(S),g=k.group(k.props,au(-.8,.8),au(-.2,.4),au(-1.3,-.5));k.orb(g,c,0,0,0,1).scale.set(.022,.02,.028);k.orb(g,nom==='luciole'?0xffffd0:0x2b1b30,0,.003,.024,.015)
    if(nom==='abeille')for(const z of [-.008,.008])k.body(g,'cerceau',0x2b1b30,0,0,z,.0205,.0195,.02);if(nom==='coccinelle')for(const [x,z] of [[.012,0],[-.012,.006],[0,-.012]])k.orb(g,0x2b1b30,x,.016,z,.005)
    const ailes=[-1,1].map(s=>{const a=k.group(g,0,.014,0);k.orb(a,0xe8fbff,s*.024,.004,0,1).scale.set(.024,.003,.014);return a}),v=visage(k,g,0,.008,.036,.008)
    bestioles.push({g,ailes,v,nom,etat:'vole',a:au(0,9),c:new T.Vector3(au(-.5,.5),au(-.22,.2),au(-.95,-.55)),t:0})
  }
  for(let i=0;i<8;i++)creer()
  let total=0,dedans=0,A=new T.Vector3(),B=new T.Vector3()
  function liberer(){
    if(!dedans){bruit('oups',.4);return}
    bruit('fete');f.eclat(bocal.position.clone().add({x:0,y:.2,z:0}),{nombre:70});dedans=0
    for(const b of bestioles)if(b.etat==='bocal'){b.etat='libre';b.t=0;b.v.humeur('rire',2)}
  }
  bouton.userData.action=liberer
  const ranger=(b,h)=>{b.etat='bocal';total++;dedans++;b.a=au(0,9);bruit('verre',.6,-.2);bruit('piece',.4);if(h)k.mains.sentir(h,.4,35);b.v.humeur('content');if(dedans===8)bruit('bravo')}
  k.tick=dt=>{
    j.tick(dt);f.tick(dt);maille.scale.z=1+Math.sin(k.time*3)*.05
    cadre.getWorldPosition(A);k.rig.worldToLocal(A);const fv=A.clone().sub(filet.av||A).length()/Math.max(.004,dt);filet.av=A.clone()
    B.copy(bocal.position).add({x:0,y:.12,z:0})
    for(const b of [...bestioles]){
      b.t+=dt;const p=b.g.position;b.v.tick(dt,main(k))
      b.ailes.forEach((a,i)=>{a.rotation.z=(i?1:-1)*Math.sin(k.time*(b.etat==='bocal'?16:46)+b.a)*.8})
      if(b.etat==='vole'){
        b.a+=dt*(.7+(b.nom==='mouche'?.7:0));const but=new T.Vector3(b.c.x+Math.sin(b.a*1.3)*.24,b.c.y+Math.sin(b.a*2.1)*.13,b.c.z+Math.cos(b.a)*.17);p.lerp(but,Math.min(1,dt*3));b.g.rotation.y=Math.cos(b.a*1.3)>0?1.2:-1.2
        if(filet.main&&p.distanceTo(A)<.105&&fv>.25){b.etat='filet';b.t=0;bruit(b.nom==='abeille'?'couine':'pop',.5,p.x);b.v.humeur('oh',.8);k.mains.sentir(filet.main,.5,45)}
        // Aussi à la main, en la refermant doucement.
        else for(const h of j.mains)if(h.vue&&!h.tient&&!h.bete&&h.ferme&&h.avantLib===false&&p.distanceTo(h.p)<.08){h.bete=b;b.etat='main';b.h=h;bruit('hihi',.5,p.x);k.mains.sentir(h,.35,120)}
      }else if(b.etat==='filet'){
        p.lerp(A,Math.min(1,dt*20));p.x+=Math.sin(k.time*30+b.a)*.003
        if(A.distanceTo(B)<.15){ranger(b,filet.main)}
        else if(!filet.main){b.etat='vole'}
      }else if(b.etat==='main'){
        p.copy(b.h.p).add({x:0,y:.02,z:0});if(k.time%.3<dt)k.mains.vibrer(b.h,.14,60)
        if(!b.h.ferme||!b.h.vue){b.h.bete=null;if(p.distanceTo(B)<.15)ranger(b,b.h);else{b.etat='vole';b.c.copy(p);b.c.z=Math.min(-.5,b.c.z)}}
      }else if(b.etat==='bocal'){
        b.a+=dt*1.6;A.set(Math.sin(b.a)*.045,-.055+(b.a%1.7)*.04,Math.cos(b.a*1.2)*.045).add(bocal.position);p.lerp(A,Math.min(1,dt*8));b.g.scale.setScalar(.75);cadre.getWorldPosition(A);k.rig.worldToLocal(A)
      }else{
        p.y+=dt*(.5+b.t*.7);p.x+=Math.sin(b.t*7+b.a)*dt*.5;b.g.scale.setScalar(.9)
        if(b.t>2.6){b.g.removeFromParent();bestioles.splice(bestioles.indexOf(b),1)}
      }
    }
    for(const h of j.mains)h.avantLib=h.ferme
    if(bestioles.filter(b=>b.etat==='vole').length<5&&bestioles.length<18&&Math.random()<dt)creer()
    k.msg(!filet.main&&!total?'Prends le filet ou attrape les bestioles à la main':dedans>=8?'Le bocal est plein · appuie sur le bouton rose !':'Au bocal · '+dedans+' · attrapées · '+total)
  }
}

/* Grimace : attraper les émotions et les coller sur un visage géant. */
function grimace(k){
  const {T}=k,j=jouets(k,{gravite:2.6}),f=confettis(k)
  const H=[['content','Souris-moi !',0xffd93d,'bravo'],['rire','Fais-moi rire !',0xff9f43,'rire'],['triste','Raconte-moi un film triste…',0x6cb8ff,'oups'],['oh','Surprends-moi !',0xff7ab8,'boing']]
  const geant=k.group(k.props,0,-.02,-1.75),tete=k.orb(geant,0xffd93d,0,0,0,.44),v=visage(k,geant,0,.02,.41,.15);k.orb(geant,0xff8fa3,-.27,-.09,.31,1).scale.set(.07,.05,.03);k.orb(geant,0xff8fa3,.27,-.09,.31,1).scale.set(.07,.05,.03)
  const cheveu=k.body(geant,'cone',0xff5b5b,0,.5,0,.05,.17,.05);cheveu.rotation.z=.3
  let envie=1,score=0,prochain=0,secoue=0
  const bulle=k.group(k.props,0,-.52,-1.3)
  const voeu=()=>{envie=(envie+1+(Math.random()*3|0))%4;bulle.clear();k.tag(bulle,H[envie][1],0,0,0,.86,.12,'#ffffff',null,false,'#3a1430')}
  voeu()
  function pleuvoir(){
    const i=Math.random()<.4?envie:Math.random()*4|0,g=k.group(k.props,au(-.48,.48),au(.32,.42),au(-.62,-.42));k.orb(g,H[i][2],0,0,0,.052);const t=visage(k,g,0,.004,.047,.019);t.humeur(H[i][0])
    const o=j.jouet(g,{type:'boule',demi:[.052],masse:.07,nom:'gelatine',amorti:.55,portee:.075,vole:true,retour:false,delai:.2,bas:-1,prise(){bruit(H[i][3],.4,g.position.x)}});o.humeur=i;o.t=t
  }
  const m=manche(k,75,()=>{bruit('fete');f.eclat(geant.position,{nombre:80,force:2});v.humeur('rire')})
  k.tick=dt=>{
    j.tick(dt);f.tick(dt);m.tick(dt);v.tick(dt,main(k));secoue*=Math.exp(-4*dt)
    if(!m.finie&&(prochain-=dt)<0){prochain=au(.7,1.2);if(j.liste.length<11)pleuvoir()}
    for(const o of [...j.liste]){
      o.t.tick(dt,main(k));const p=o.g.position
      // Un petit coup d'aimant : viser vers le visage suffit.
      if(!o.main&&o.corps.velocity.z<-1.1&&p.z<-.65){const c=o.corps;c.velocity.x+=(geant.position.x-p.x)*dt*7;c.velocity.y+=(geant.position.y+.05-p.y)*dt*9}
      if(!o.main&&p.distanceTo(geant.position)<.5){
        const [h,,c,s]=H[o.humeur],bon=o.humeur===envie;v.humeur(h,3);tete.material=k.orb(bulle,c,0,0,0,.0001).material;secoue=1;bruit(s,.9,0)
        f.eclat(p,{nombre:bon?40:12,couleur:bon?undefined:c});j.enlever(o)
        if(bon){score+=3;setTimeout(()=>k.alive&&bruit('bravo'),260);voeu()}else score++
      }
    }
    geant.scale.set(1+Math.sin(k.time*20)*secoue*.12,1-Math.sin(k.time*20)*secoue*.12,1);geant.position.x=Math.sin(k.time*.5)*.16;cheveu.rotation.z=.3+Math.sin(k.time*3)*.2
    k.msg(m.finie?'Quel comédien ! '+score+' points':m.reste+' s · attrape la bonne humeur et lance-la · '+score+' points')
  }
}

/* La clairière : un vrai arc, une corde à tirer, des flèches ventouses. */
function arc(k){
  const {T}=k,j=jouets(k),f=confettis(k)
  const support=k.group(k.props,-.3,-.5,-.45);k.disc(support,0x8a5a3c,0,-.55,0,.03,1.05);k.box(support,0xffc56b,0,0,0,.22,.03,.14)
  const g=k.group(k.props,-.3,-.35,-.45);g.rotation.x=-Math.PI/2
  // Dans la main : le pouce vers -Z, la cible vers -Y.
  k.body(g,'capsule',0x7b4a2a,0,0,0,.016,.028,.016).rotation.x=Math.PI/2
  const branches=[];for(const s of [-1,1])for(let i=0;i<5;i++){const b=k.body(g,'capsule',i%2?0xffd23f:0xff6b4a,0,.004+i*i*.0055,s*(.075+i*.062),.012-i*.0012,.022,.012-i*.0012);b.rotation.x=Math.PI/2-s*i*.17;branches.push(b)}
  const cordes=[-1,1].map(()=>k.body(g,'cyl',0xffffff,0,0,0,.0022,1,.0022));cordes.forEach(c=>{c.geometry=new T.CylinderGeometry(1,1,1,5);c.userData.libre=true})
  k.jeter=k.jeter||[];k.jeter.push(()=>cordes.forEach(c=>c.geometry.dispose()))
  const a=j.jouet(g,{demi:[.04,.06,.3],outil:true,exclusif:true,nom:'bois',portee:.09,place:{p:new T.Vector3()},vise:orienter,prise(){bruit('corde',.4)}})
  const SORTES=['ventouse','poulet','coeur'];let sorte=0,tir=0,tireur=null,score=0,tirs=0
  function fleche(p,s){
    const q=k.group(p);k.disc(q,0xffe2b0,0,0,-.2,.006,.4).rotation.x=Math.PI/2
    for(let i=0;i<3;i++){const e=k.box(q,0x3fd0ff,0,0,-.03,.003,.036,.06);e.rotation.z=i*2.094}
    if(s==='ventouse'){k.body(q,'bol',0xff3b5c,0,0,-.4,.026,.022,.026).rotation.x=-Math.PI/2;k.orb(q,0xff3b5c,0,0,-.4,.014)}
    if(s==='poulet'){k.orb(q,0xffd93d,0,0,-.4,1).scale.set(.028,.028,.04);k.orb(q,0xffd93d,0,.012,-.44,.02);k.body(q,'cone',0xff7a1a,0,.01,-.465,.008,.02,.008).rotation.x=-Math.PI/2;k.orb(q,0xff3b4e,0,.034,-.435,.007)}
    if(s==='coeur'){for(const i of [-1,1])k.orb(q,0xff5b9b,i*.013,.008,-.41,.019);k.body(q,'cone',0xff5b9b,0,-.016,-.41,.026,.036,.02).rotation.x=Math.PI}
    return q
  }
  let encoche=fleche(k.props,'ventouse');encoche.visible=false
  const vols=[],A=new T.Vector3(),B=new T.Vector3(),C=new T.Vector3(),M=new T.Matrix4(),X=new T.Vector3(),Yv=new T.Vector3(),Zv=new T.Vector3()
  // Quand la corde est tendue, l'arc pointe de la main qui tire vers la main qui tient.
  function orienter(p,q,h){
    if(!tireur)return
    Yv.copy(tireur.p).sub(p);if(Yv.length()<.03)return
    Yv.normalize();Zv.set(0,0,1).applyQuaternion(h.q);X.crossVectors(Yv,Zv).normalize();Zv.crossVectors(X,Yv);q.setFromRotationMatrix(M.makeBasis(X,Yv,Zv))
  }
  const cibles=[[-.75,-.05,-2.2],[.15,.18,-3.1],[.95,-.1,-2.6],[-.2,-.42,-1.8]].map(([x,y,z],i)=>{
    const c=k.group(k.props,x,y,z),r=.25+i%2*.05;[0xffffff,0x3fa9ff,0xff4d6d,0xffd23f].forEach((col,q)=>{k.disc(c,col,0,0,q*.011,r*(1-q*.25),.022).rotation.x=Math.PI/2})
    const v=visage(k,c,0,.01,.05,r*.2);for(const s of [-1,1])k.body(c,'capsule',0xff9f43,s*r*.5,-r-.05,0,.014,.03,.014);k.fondre(c);return {c,r,v,x,y,z,i,peur:0,colle:[]}
  })
  function decocher(){
    const d=tir,h=a.main;tir=0
    if(d<.07){bruit('boing',.2);return}
    A.set(0,-1,0).applyQuaternion(g.quaternion);const s=SORTES[sorte],q=fleche(k.props,s);q.position.copy(tireurP);q.quaternion.setFromUnitVectors(new T.Vector3(0,0,-1),A)
    vols.push({g:q,s,v:A.clone().multiplyScalar(4.2+d*17),t:0});tirs++;bruit('corde',1,h?.p.x);bruit('fouet',.5);if(h)k.mains.sentir(h,.9,70);sorte=Math.random()<.22?1:Math.random()<.25?2:0;encoche.removeFromParent();encoche=fleche(k.props,SORTES[sorte])
  }
  const tireurP=new T.Vector3()
  k.tick=dt=>{
    j.tick(dt);f.tick(dt);const tient=a.main
    B.set(0,.088,0).applyQuaternion(g.quaternion).add(g.position)
    if(tient){
      const o=j.mains.find(h=>h!==tient&&h.vue&&!h.tient)
      if(!tireur&&o&&o.ferme&&!o.serreArc&&o.p.distanceTo(B)<.13){tireur=o;k.mains.sentir(o,.35,30,'effleure')}
      if(o)o.serreArc=o.ferme
      if(tireur&&(!tireur.ferme||!tireur.vue)){decocher();tireur=null}
    }else if(tireur){tireur=null;tir=0}
    if(tireur){
      const d=borne(tireur.p.distanceTo(g.position)-.088,0,.46);if(Math.floor(d*22)!==Math.floor(tir*22)){k.mains.sentir(tireur,.12+d*.9,22);k.mains.vibrer(tient,.08+d*.5,18);if(d>tir)bruit('effleure',.5)}
      tir=d
    }
    const y=.088+tir;tireurP.set(0,y,0).applyQuaternion(g.quaternion).add(g.position)
    cordes.forEach((c,i)=>{const s=i?1:-1;A.set(0,.1,s*.345);C.set(0,y,0).sub(A);c.position.copy(A).addScaledVector(C,.5);c.scale.set(.0022,C.length(),.0022);c.quaternion.setFromUnitVectors(X.set(0,1,0),C.normalize())})
    encoche.visible=!!tient;if(tient){encoche.position.copy(tireurP);A.set(0,-1,0).applyQuaternion(g.quaternion);encoche.quaternion.setFromUnitVectors(X.set(0,0,-1),A)}
    for(const o of cibles){
      o.peur=Math.max(0,o.peur-dt);o.c.position.set(o.x+Math.sin(k.time*(.45+o.i*.13)+o.i)*.3,o.y+Math.sin(k.time*1.7+o.i)*.05+Math.abs(Math.sin(k.time*13))*.05*Math.min(1,o.peur),o.z);o.c.rotation.z=Math.sin(k.time*14)*.12*Math.min(1,o.peur);o.v.tick(dt,tient?.p||main(k))
      if(tir>.2){A.set(0,-1,0).applyQuaternion(g.quaternion);C.copy(o.c.position).sub(tireurP).normalize();if(A.dot(C)>.985&&!o.peur)o.v.humeur('oh',.2)}
    }
    for(const w of [...vols]){
      w.t+=dt;const avant=w.g.position.clone();w.v.y-=3.4*dt;w.g.position.addScaledVector(w.v,dt);A.copy(w.v).normalize();w.g.quaternion.setFromUnitVectors(X.set(0,0,-1),A)
      const p=C.copy(w.g.position).addScaledVector(A,.4),p0=avant.addScaledVector(A,.4)
      let touche=null
      for(const o of cibles){const z=o.c.position.z+.04;if(p0.z>z&&p.z<=z){const u=(p0.z-z)/(p0.z-p.z||1),x=p0.x+(p.x-p0.x)*u,yy=p0.y+(p.y-p0.y)*u,d=Math.hypot(x-o.c.position.x,yy-o.c.position.y);if(d<o.r+.02){touche=[o,d,x,yy];break}}}
      if(touche){
        const [o,d,x,yy]=touche,pts=d<o.r*.25?10:d<o.r*.5?6:d<o.r*.75?4:2;score+=pts;w.g.position.set(x,yy,o.c.position.z+.04).addScaledVector(A,-.4);o.c.attach(w.g);o.colle.push(w.g);if(o.colle.length>4)o.colle.shift().removeFromParent()
        vols.splice(vols.indexOf(w),1);o.peur=1.6;o.v.humeur(w.s==='coeur'?'rire':pts>5?'rire':'oh',1.4);bruit(w.s==='poulet'?'cocorico':w.s==='coeur'?'hihi':'pop',.9,x);bruit(pts===10?'fete':pts>5?'bravo':'piece',.5,x);f.eclat({x,y:yy,z:o.c.position.z+.1},{nombre:pts*4,taille:1.6})
      }else if(w.g.position.y<-1.6||w.t>4){if(w.s==='poulet')bruit('couac',.4);w.g.removeFromParent();vols.splice(vols.indexOf(w),1)}
    }
    k.msg(!tient?'Prends l’arc d’une main':!tirs?'De l’autre main, pince la corde, tire vers toi et lâche':score+' points · '+tirs+' flèches')
  }
}

/* Pistache : une marionnette-serpent qui chatouille les golems. */
function pistache(k){
  const {T}=k,j=jouets(k,{gravite:3}),f=confettis(k),Y=-.5
  j.table({l:.5,p:.24,y:Y,z:-.4,couleur:0x9be15d,bord:0x4fae4b,x:.0})
  const g=k.group(k.props,0,Y+.09,-.4);k.orb(g,0x45d6a4,0,0,0,1).scale.set(.072,.062,.07);k.orb(g,0xffe9b8,0,-.022,.035,1).scale.set(.048,.032,.042)
  for(const s of [-1,1]){k.body(g,'cone',0xffb52e,s*.04,.062,0,.014,.045,.014).rotation.z=-s*.35;k.orb(g,0x2fb98a,s*.075,.012,-.01,1).scale.set(.024,.018,.012);k.orb(g,0xff8fa3,s*.045,-.006,.054,1).scale.set(.012,.008,.006)}
  const v=visage(k,g,0,.012,.062,.026)
  const tete=j.jouet(g,{demi:[.07,.06,.07],outil:true,nom:'gelatine',portee:.09,place:{p:new T.Vector3(0,-.05,0),q:new T.Quaternion().setFromEuler(new T.Euler(Math.PI/2,0,Math.PI))},prise(){bruit('hihi',.7);v.humeur('rire',1)}})
  const anneaux=Array.from({length:11},(_,i)=>{const a=k.orb(k.props,i%2?0x5fe3b6:0x45d6a4,0,Y+.05,-.4,.044-i*.0024);a.position.set(Math.sin(i*.9)*.07,Y+.04+i*.003,-.4+Math.cos(i*.9)*.05);return a})
  const golems=[],bulles=[],fleurs=k.group(k.props);let ris=0,prochain=.4,boss=0
  const COUL=[0xff8f6b,0x7bb8ff,0xc79bff,0xffd166,0x8be0a4]
  function golem(roi){
    // Sur des échasses : à la hauteur des mains, et ça marche tout croche.
    const s=roi?1.75:1.25,x=au(-.62,.62),q=k.group(k.props,x,-1.62,-1.9),c=pick(COUL),haut=.95,co=k.group(q,0,.17*s+haut,0);co.scale.setScalar(s)
    const ech=[-1,1].map(i=>{const e=k.group(q,i*.07*s,haut,.02);k.disc(e,i<0?0xffffff:0xff6b8a,0,-haut/2,0,.014,haut);return e})
    k.box(co,c,0,0,0,.2,.2,.17);k.box(co,c,0,.115,0,.14,.04,.13)
    const pieds=[-1,1].map(i=>k.box(co,c,i*.055,-.125,.02,.06,.06,.1)),bras=[-1,1].map(i=>{const b=k.group(co,i*.12,.03,0);k.body(b,'capsule',c,0,-.045,0,.024,.03,.024);return b})
    for(let i=0;i<4;i++)k.orb(co,0x6fce5a,(i-1.5)*.045,.135,au(-.03,.03),.024)
    if(roi){for(let i=0;i<5;i++)k.body(co,'cone',0xffd23f,Math.cos(i*1.257)*.05,.165,Math.sin(i*1.257)*.05,.016,.05,.016)}
    const t=visage(k,co,0,.015,.088,.036);t.humeur('triste');golems.push({q,co,ech,haut,t,pieds,bras,roi,s,rire:0,besoin:roi?2.6:1,but:new T.Vector3(x*.75,0,au(-.82,-.68)),etat:'marche',a:au(0,9),souffle:au(2,4),son:0})
  }
  const A=new T.Vector3(),B=new T.Vector3()
  k.tick=dt=>{
    j.tick(dt);f.tick(dt);v.tick(dt,golems.find(o=>o.etat==='grogne')?.q.position||main(k))
    // Chaque anneau suit celui d'avant avec un peu de retard.
    let av=g.position;for(const [i,a] of anneaux.entries()){A.subVectors(a.position,av);const l=.058-i*.0022;if(A.length()>l)a.position.copy(av).addScaledVector(A.normalize(),l);if(tete.main){a.position.y-=dt*.14;a.position.x+=Math.sin(k.time*5-i*.7)*dt*.05}a.position.y=Math.max(a.position.y,Math.abs(a.position.x)<.25&&Math.abs(a.position.z+.4)<.12?Y+.035:-1.55);av=a.position}
    if(tete.main&&k.time%2.4<dt)k.mains.vibrer(tete.main,.12,260)
    if((prochain-=dt)<0&&golems.filter(o=>o.etat!=='joie').length<3){prochain=au(1.8,3.4);const r=ris>0&&ris%8===0&&boss!==ris;if(r){boss=ris;bruit('trompette')}golem(r)}
    for(const o of [...golems]){
      const p=o.q.position;o.t.tick(dt,tete.main?g.position:main(k));o.a+=dt
      if(o.etat==='marche'){A.set(o.but.x,p.y,o.but.z);p.x+=(o.but.x-p.x)*Math.min(1,dt*.9);p.z+=(o.but.z-p.z)*Math.min(1,dt*.9);o.co.rotation.z=Math.sin(o.a*7)*.1;o.pieds.forEach((q,i)=>{q.position.y=-.125+Math.max(0,Math.sin(o.a*7+i*3.14))*.025;o.ech[i].rotation.x=Math.sin(o.a*7+i*3.14)*.16});if(p.distanceTo(A)<.08)o.etat='grogne'}
      if(o.etat==='grogne'||o.etat==='marche'){
        // Chatouiller : la tête de Pistache ou les doigts, en bougeant.
        o.co.getWorldPosition(B);k.rig.worldToLocal(B);let gui=0,par=null
        if(tete.main&&g.position.distanceTo(B)<.19*o.s){gui=tete.main.v.length();par=tete.main}
        for(const h of j.mains)if(h.vue&&!h.tient&&h.pointe.distanceTo(B)<.15*o.s){gui=Math.max(gui,h.v.length()*1.1+.05);par=h}
        if(gui>.12){
          o.rire+=dt*Math.min(2.2,.5+gui*1.5);o.t.humeur(o.rire>o.besoin*.55?'rire':'oh',.35);o.co.rotation.z=Math.sin(k.time*32)*.09;o.co.scale.set(o.s*(1+Math.sin(k.time*26)*.05),o.s*(1-Math.sin(k.time*26)*.05),o.s);o.bras.forEach((b,i)=>{b.rotation.z=(i?1:-1)*(1.2+Math.sin(k.time*24)*.4)})
          if(k.time>o.son){o.son=k.time+.55;bruit(o.rire>o.besoin*.5?'rire':'hihi',.6,p.x);k.mains.sentir(par,.35,60)}
          if(tete.main)v.humeur('rire',.4)
        }else{o.co.scale.setScalar(o.s);o.bras.forEach(b=>{b.rotation.z*=.9});if(o.etat==='grogne'){o.co.rotation.z=Math.sin(o.a*1.5)*.04;if((o.souffle-=dt)<0){o.souffle=au(3.5,6);const b=k.orb(k.props,0xff9fd2,B.x,B.y,B.z+.12,.01);bulles.push({b,t:0,r:au(.04,.06),x:au(-.1,.1)});bruit('gelatine',.2,p.x)}}}
        if(o.rire>=o.besoin){o.etat='joie';o.fin=k.time+(o.roi?4:2.6);o.t.humeur('rire');ris+=o.roi?3:1;bruit(o.roi?'fete':'bravo',.6,p.x);bruit('rire',.8,p.x);if(o.roi||Math.random()<.3)setTimeout(()=>k.alive&&bruit('prout',.6,p.x),800);f.eclat(B,{nombre:o.roi?80:28})
          const fl=k.group(fleurs,p.x+au(-.1,.1),-1.6,p.z-.25-Math.random()*.5);k.disc(fl,0x4fae4b,0,.2,0,.012,.4);const cl=pick(colors);for(let i=0;i<6;i++)k.orb(fl,cl,Math.cos(i*1.047)*.05,.42+Math.sin(i*1.047)*.05,0,.034);k.orb(fl,0xffd23f,0,.42,.02,.03);k.fondre(fl);fl.scale.setScalar(.01);fl.userData.pousse=true;if(fleurs.children.length>14)fleurs.children[0].removeFromParent()}
      }else if(o.etat==='joie'){o.q.position.y=-1.62+Math.abs(Math.sin(k.time*8))*.16;o.co.rotation.y+=dt*5;o.bras.forEach((b,i)=>{b.rotation.z=(i?1:-1)*2.6});if(k.time>o.fin-1)p.z-=dt*2.4;if(k.time>o.fin){o.q.removeFromParent();golems.splice(golems.indexOf(o),1)}}
    }
    for(const fl of fleurs.children)if(fl.scale.x<1)fl.scale.setScalar(Math.min(1,fl.scale.x+dt*1.4))
    // Les bulles roses : on les fait éclater, elles ne font jamais mal.
    for(const b of [...bulles]){
      b.t+=dt;const q=b.b.position,r=b.r*Math.min(1,b.t*2);b.b.scale.setScalar(r);q.z=Math.min(-.42,q.z+dt*.16);q.y+=dt*(.09+Math.sin(b.t*3)*.05);q.x+=b.x*dt;let h=j.mains.find(h=>h.vue&&(h.pointe.distanceTo(q)<r+.025||h.p.distanceTo(q)<r+.045));if(!h&&tete.main&&g.position.distanceTo(q)<r+.07)h=tete.main
      if(h||b.t>7){bruit('pop',.7,q.x);f.eclat(q,{nombre:10,couleur:0xff9fd2,force:.8});if(h){k.mains.sentir(h,.4,30);if(q.distanceTo(g.position)<.12&&tete.main){v.humeur('oh',.6);if(Math.random()<.3)bruit('eternue',.6,q.x)}}b.b.removeFromParent();bulles.splice(bulles.indexOf(b),1)}
    }
    k.msg(!tete.main&&!ris?'Prends Pistache et chatouille les golems !':'Golems hilares · '+ris+(golems.some(o=>o.roi&&o.etat!=='joie')?' · Fais rire le roi !':''))
  }
}

/* Le singe tambour : écouter, puis taper pour vrai. */
function tambours(k){
  const {T}=k,j=jouets(k),f=confettis(k),Y=-.5
  const C=[0xff4d6d,0x3fa9ff,0xffc93c,0x3ddc97],L=C.map((c,i)=>{
    const a=(i-1.5)*.5,g=k.group(k.props,Math.sin(a)*.52,Y,-Math.cos(a)*.52);g.rotation.y=-a;k.disc(g,c,0,-.07,0,.1,.13);k.disc(g,0xfff2d6,0,0,0,.104,.014);k.body(g,'cerceau',0xffffff,0,-.003,0,.104,.104,.07).rotation.x=Math.PI/2;for(let q=0;q<8;q++)k.box(g,0xffffff,Math.cos(q*.785)*.1,-.07,Math.sin(q*.785)*.1,.007,.11,.007).rotation.y=-q*.785
    k.disc(g,c,0,.009,0,.05,.003);k.disc(g,0x8a5a3c,0,-.65,0,.018,1.05);k.fondre(g);const o={g,i,c,lueur:0,creux:0};g.userData.action=()=>taper(o,null,.6);return o
  })
  const singe=k.group(k.props,0,-.2,-1.35);k.orb(singe,0xa8693d,0,-.2,0,1).scale.set(.13,.16,.11);k.orb(singe,0xffdcb3,0,-.2,.06,1).scale.set(.085,.11,.06);k.orb(singe,0xa8693d,0,.06,0,.13);k.orb(singe,0xffdcb3,0,.03,.06,1).scale.set(.095,.085,.075);for(const s of [-1,1]){k.orb(singe,0xa8693d,s*.13,.07,0,.045);k.orb(singe,0xffdcb3,s*.137,.07,.015,.028)}
  const v=visage(k,singe,0,.06,.125,.032),bras=[-1,1].map(s=>{const b=k.group(singe,s*.12,-.11,.03);k.body(b,'capsule',0xa8693d,0,-.07,.02,.026,.038,.026);k.orb(b,0xffdcb3,0,-.15,.03,.032);return b});k.body(singe,'cone',0xff5b8d,0,.21,0,.06,.11,.06);k.orb(singe,0xffffff,0,.27,0,.022)
  let suite=[],pas=0,montre=true,quand=1.4,record=0,mot='Écoute Jacques le singe…'
  const sonner=(o,f1)=>{bruit('tambour'+o.i,f1,o.g.position.x);o.lueur=1;o.creux=1}
  const nouvelle=()=>{let n=Math.random()*4|0;if(n===suite.at(-1)&&n===suite.at(-2))n=(n+1)%4;suite.push(n);pas=0;montre=true;quand=k.time+.9;mot='Écoute Jacques le singe…'}
  nouvelle()
  function taper(o,h,force){
    sonner(o,force);if(h)k.mains.sentir(h,.5+force*.5,55)
    if(montre)return
    if(o.i===suite[pas]){pas++;f.eclat(o.g.position,{nombre:8,couleur:o.c});if(pas===suite.length){record=Math.max(record,suite.length);v.humeur('rire',1.2);bruit(suite.length%4?'bravo':'fete');if(suite.length%4===0)f.eclat({x:0,y:0,z:-.8},{nombre:60});nouvelle();quand+=.5}}
    else{pas=0;montre=true;quand=k.time+1.5;mot='Presque ! Jacques recommence…';v.humeur('oh',1.2);bruit('oups',.6);if(Math.random()<.4)setTimeout(()=>k.alive&&bruit('prout',.4),600);bras.forEach(b=>{b.secoue=1})}
  }
  k.tick=dt=>{
    j.tick(dt);f.tick(dt);v.tick(dt,main(k))
    if(montre&&k.time>quand){if(pas===suite.length){montre=false;pas=0;mot='À toi ! Tape les tambours'}else{const o=L[suite[pas++]];sonner(o,.6);bras[o.i<2?0:1].leve=1;quand=k.time+Math.max(.42,.72-suite.length*.02)}}
    bras.forEach((b,i)=>{b.leve=(b.leve||0)*Math.exp(-6*dt);b.secoue=(b.secoue||0)*Math.exp(-2*dt);b.rotation.x=-1.9*b.leve-.4;b.rotation.z=(i?1:-1)*(.35+Math.sin(k.time*18)*b.secoue)});singe.position.y=-.2+Math.abs(Math.sin(k.time*2.6))*.012;singe.rotation.z=Math.sin(k.time*1.3)*.05
    for(const h of j.mains){
      if(!h.vue){h.haut=null;continue}
      // Paume ou bout du doigt, comme sur un vrai djembé.
      h.haut??=[true,true,true,true]
      L.forEach((o,i)=>{const c=tombe(h,o.g.position.x,o.g.position.z),d=c.d,y=c.y-Y;if(y>.045||d>.16)h.haut[i]=true;else if(y<.018&&y>-.12&&d<.115&&h.haut[i]&&h.v.y<-.18){h.haut[i]=false;taper(o,h,borne(-h.v.y/2.2,.25,1))}})
    }
    for(const o of L){o.lueur*=Math.exp(-5*dt);o.creux*=Math.exp(-14*dt);o.g.scale.set(1+o.lueur*.14,1-o.creux*.12,1+o.lueur*.14);o.g.position.y=Y+o.lueur*.02}
    k.msg(mot+' · record '+record)
  }
}

/* Trois petits gestes : le vrai jeu, avec sa vraie main. */
function gestes(k){
  const {T}=k,j=jouets(k),f=confettis(k),N=['Pierre','Papier','Ciseaux']
  const geant=k.group(k.props,.0,-.12,-1.35),paume=k.orb(geant,0xffe9c9,0,0,0,1);paume.scale.set(.15,.16,.075);k.body(geant,'cerceau',0xff5b8d,0,-.17,0,.1,.1,.35).rotation.x=Math.PI/2
  const doigts=[0,1,2,3].map(i=>{const d=k.group(geant,(i-1.5)*.074,.12,.01);k.body(d,'capsule',0xffe9c9,0,.075,0,.034,.045,.034);return d}),pouce=k.group(geant,-.14,.0,.03);k.body(pouce,'capsule',0xffe9c9,-.03,.05,0,.036,.036,.036).rotation.z=.6
  const v=visage(k,geant,0,-.02,.075,.034)
  const plis=[1,1,1,1],but=[1,1,1,1];let phase='attente',quand=0,coup=0,moi=0,lui=0,mot='Montre ta main au gant géant',choix=-1,sien=0,force=null
  const lire=h=>{const [i,m,a,p]=h.plis,bas=(a+p)/2;if(i>.5&&bas>.45)return 0;if(i<=.5&&bas>.45)return 2;return m<.5?1:0}
  const tenir=g=>{const F=g===0?[1,1,1,1]:g===1?[0,0,0,0]:[0,0,1,1];F.forEach((x,i)=>{but[i]=x})}
  // À deux : on se montre prêts, on compte ensemble, et le gant géant fait le geste de l'ami.
  const D=k.duo;let pretMoi=false,pretLui=false,recu=null,dernierGeste=null,rappel=0
  if(D){
    D.asseoir(enFace(-.95))
    D.sur('pret',()=>{pretLui=true;if(phase==='attente'&&pretMoi)partir();else if(phase==='attente')bruit('pop',.5)})
    D.sur('geste',x=>{recu={c:x===0||x===1||x===2?x:null}})
  }
  const seTenirPret=()=>{if(!pretMoi){pretMoi=true;D.envoyer('pret');bruit('clic',.4);if(pretLui)partir()}}
  function comparer(){
    choix=dernierGeste;sien=recu.c;recu=null;pretMoi=pretLui=false;tenir(sien??1);phase='resultat';quand=k.time+2.6
    if(choix==null||sien==null){mot=choix==null?'Je n’ai pas vu ta main !':D.nom(1-D.moi)+' a caché sa main !';bruit('oups');return}
    const r=(3+choix-sien)%3
    if(r===1){moi++;mot='Bravo ! '+N[choix]+' bat '+N[sien].toLowerCase();v.humeur('triste',2);bruit(moi%3?'bravo':'fete');f.eclat({x:0,y:0,z:-1},{nombre:moi%3?30:80})}
    else if(r===2){lui++;mot=N[sien]+' bat '+N[choix].toLowerCase()+' !';v.humeur('rire',2);bruit('rire')}
    else{mot='Pareil ! '+N[choix]+' partout';v.humeur('oh',1.5);bruit('couine')}
  }
  N.forEach((n,i)=>k.btn(n,(i-1)*.42,-.42,.36,()=>{if(phase==='attente'){force=i;D?seTenirPret():partir()}},['#8a94b8','#e0a13b','#e0559b'][i]))
  function partir(){phase='compte';coup=0;quand=k.time+.1;tenir(0);v.humeur('content')}
  k.tick=dt=>{
    j.tick(dt);f.tick(dt);v.tick(dt,main(k));const h=j.mains.find(h=>h.vue&&h.cote===1)||j.mains.find(h=>h.vue)
    const vue=h?lire(h):null
    if(phase==='attente'&&h&&k.time>quand&&h.p.y>-.5&&h.p.z<-.18)D?seTenirPret():partir()
    if(phase==='devoile'){if(recu)comparer();else if(k.time>quand+6){phase='attente';pretMoi=pretLui=false;tenir(0);quand=k.time;mot='On recommence !'}}
    // Un ami qui vient de revenir n'a pas entendu : on le redit.
    if(D&&phase==='attente'&&pretMoi&&k.time>rappel){rappel=k.time+2;D.envoyer('pret')}
    if(phase==='compte'&&k.time>quand){
      if(coup<3){mot=['Pierre…','papier…','ciseaux…'][coup];bruit('tambour'+coup,.6);coup++;quand=k.time+.62;if(h)k.mains.vibrer(h,.3,40)}
      else if(D){dernierGeste=force??vue;force=null;D.envoyer('geste',dernierGeste);phase='devoile';mot='…'}
      else{
        choix=force??vue;force=null;sien=Math.random()*3|0;tenir(sien);phase='resultat';quand=k.time+2.6
        if(choix==null){mot='Je n’ai pas vu ta main !';v.humeur('oh',1.5);bruit('oups')}
        else{const r=(3+choix-sien)%3;if(r===1){moi++;mot='Bravo ! '+N[choix]+' bat '+N[sien].toLowerCase();v.humeur('triste',2);bruit(moi%3?'bravo':'fete');f.eclat({x:0,y:0,z:-1},{nombre:moi%3?30:80});if(choix===0)setTimeout(()=>k.alive&&bruit('boing'),200)}
          else if(r===2){lui++;mot=N[sien]+' bat '+N[choix].toLowerCase()+', hi hi !';v.humeur('rire',2);bruit('rire')}
          else{mot='Pareil ! '+N[choix]+' partout';v.humeur('oh',1.5);bruit('couine')}}
      }
    }
    if(phase==='resultat'&&k.time>quand){phase='attente';quand=k.time+.5;tenir(0);mot='On recommence ? Montre ta main'}
    if(D&&phase==='attente'&&pretMoi)mot='On attend '+D.nom(1-D.moi)
    but.forEach((b,i)=>{plis[i]+=(b-plis[i])*Math.min(1,dt*16);doigts[i].rotation.x=plis[i]*2.5;doigts[i].position.z=.01+plis[i]*.05});pouce.rotation.y=plis[0]*.9
    geant.position.y=-.12+(phase==='compte'?Math.abs(Math.sin((quand-k.time)*5.07))*.13:Math.sin(k.time*2)*.015);geant.rotation.z=phase==='resultat'&&v.est==='rire'?Math.sin(k.time*16)*.12:Math.sin(k.time)*.04
    k.msg(mot+(phase==='attente'&&vue!=null?' · je vois : '+N[vue].toLowerCase():'')+' · '+(D?'toi '+moi+' · '+D.nom(1-D.moi)+' '+lui:moi+' à '+lui))
  }
}

/* Le goûter des souris : un mur de gâteau et des balles à lancer. */
function gouter(k){
  const j=jouets(k,{gravite:6.5}),f=confettis(k),Z=-1.75,Y=-.72
  k.box(k.props,0xffa5c8,0,Y-.5,Z,1.5,.92,.4);k.box(k.props,0xffffff,0,Y-.02,Z,1.56,.04,.46);j.mur(0,Y-.05,Z,1.56,.1,.46)
  j.table({l:.86,p:.24,y:-.52,z:-.42,couleur:0xfff1cf,bord:0xb76bff})
  for(const x of [-.41,.41]){k.box(k.props,0xb76bff,x,-.49,-.42,.02,.05,.24);j.mur(x,-.47,-.42,.02,.1,.24)}for(const z of [-.53,-.31]){k.box(k.props,0xb76bff,0,-.49,z,.84,.05,.02);j.mur(0,-.47,z,.84,.1,.02)}
  let briques=[],tombees=0,niveau=0,prochain=0,lancers=0;const souris=[]
  function mur(){
    niveau++;for(const b of briques)if(b.actif)j.enlever(b);briques=[]
    for(let r=0;r<4;r++)for(let c=0;c<5;c++){const g=k.group(k.props,(c-2)*.245,Y+.085+r*.152,Z),col=[0xff8fb8,0xffd166,0x9be8c8,0xb99bff][r];k.box(g,col,0,-.01,0,.235,.12,.17);k.box(g,0xffffff,0,.058,0,.24,.028,.176);if((r+c)%2)k.orb(g,0xff3b5c,0,.085,0,.02)
      const b=j.jouet(g,{demi:[.119,.075,.088],masse:.16,nom:'mousse',retour:false,delai:1,bas:Y-.25,appel:false,portee:.05});b.brique=true;b.origine=g.position.clone();briques.push(b)}
  }
  mur()
  function balle(i){const c=colors[i%6],g=k.group(k.props,(i-1.5)*.16,-.42,-.42);k.orb(g,c,0,0,0,.05);const t=visage(k,g,0,.004,.045,.018),o=j.jouet(g,{type:'boule',demi:[.05],masse:.24,nom:'plastique',portee:.075,vole:true,bas:-1.35,delai:.5,prise(){t.humeur('oh',.7);bruit('couine',.3,g.position.x)},lache(h,v){if(v>1){lancers++;t.humeur('rire',1.5);o.vol=true;
    const c=o.corps.velocity;if(c.z<-.7)c.z=Math.min(c.z,-3);j.aider(o,{z:Z+.12,min:{x:-.5,y:Y+.08},max:{x:.5,y:Y+.5}})}}});o.t=t}
  for(let i=0;i<4;i++)balle(i)
  for(let i=0;i<4;i++){const g=k.group(k.props,(i-1.5)*.32,Y,Z-.26);k.orb(g,0xb8bfd6,0,0,0,1).scale.set(.055,.065,.05);for(const s of [-1,1]){k.disc(g,0xb8bfd6,s*.045,.07,0,.034,.012).rotation.x=Math.PI/2;k.disc(g,0xffb3c8,s*.045,.07,.006,.022,.012).rotation.x=Math.PI/2}k.orb(g,0xff7096,0,.0,.052,.01);souris.push({g,v:visage(k,g,0,.02,.046,.016),h:0,but:0,i})}
  k.tick=dt=>{
    j.tick(dt);f.tick(dt)
    for(const b of briques)if(!b.tombe1&&(!b.actif||b.g.position.distanceTo(b.origine)>.17)){b.tombe1=true;tombees++;bruit('piece',.4,b.g.position.x);f.eclat(b.g.position,{nombre:14,couleur:0xffffff,taille:1.3});const s=souris[Math.min(3,Math.max(0,Math.round(b.origine.x/.32+1.5)))];s.but=1;s.fin=k.time+2.2;s.v.humeur('rire',2);if(Math.random()<.5)bruit('hihi',.5,s.g.position.x)}
    for(const o of j.liste)o.t?.tick(dt,main(k))
    const reste=briques.filter(b=>!b.tombe1).length
    if(!reste&&!prochain){prochain=k.time+2.4;bruit('fete');f.eclat({x:0,y:-.4,z:-1.4},{nombre:80,force:2});for(const s of souris){s.but=1.6;s.fin=k.time+2.4;s.v.humeur('rire')}}
    if(prochain&&k.time>prochain){prochain=0;for(const s of souris)s.v.humeur('content');mur()}
    for(const s of souris){if(k.time>(s.fin||0))s.but=0;s.h+=(s.but-s.h)*Math.min(1,dt*7);s.g.position.y=Y+.02+s.h*.62+(s.but?Math.abs(Math.sin(k.time*9+s.i))*.05:0);s.g.position.z=Z-.26+s.h*.0;s.v.tick(dt,main(k))}
    k.msg('Prends une balle et lance-la sur le gâteau · '+tombees+' morceaux · mur '+niveau)
  }
}

/* Le chat à la raquette : petit ping-pong, vraie raquette. */
function raquette(k){
  const {T}=k,j=jouets(k),f=confettis(k),Y=-.42,ZM=-1.15,L=1.7,W=.96
  k.box(k.props,0x1f9d8a,0,Y-.015,ZM,W,.03,L);for(const x of [-W/2,0,W/2])k.box(k.props,0xffffff,x,Y+.001,ZM,.012,.003,L);for(const z of [ZM-L/2,ZM+L/2])k.box(k.props,0xffffff,0,Y+.001,z,W,.003,.012);k.box(k.props,0xff7ab8,0,Y+.05,ZM,W+.08,.1,.008);for(const x of [-1,1])k.disc(k.props,0x176f63,x*.35,Y-.6,ZM,.04,1.15)
  const support=k.group(k.props,.52,-.5,-.34);k.box(support,0xffc56b,0,0,0,.2,.03,.16);k.disc(support,0x8a5a3c,0,-.55,0,.025,1.1)
  const g=k.group(k.props,.52,-.44,-.34);g.rotation.x=-.2;const disque=k.disc(g,0xff4d6d,0,0,-.14,.082,.012);disque.rotation.z=Math.PI/2;const dos=k.disc(g,0x3a2a78,.007,0,-.14,.081,.006);dos.rotation.z=Math.PI/2;k.body(g,'capsule',0xffc56b,0,0,-.015,.014,.026,.012).rotation.x=Math.PI/2
  const r=j.jouet(g,{demi:[.03,.085,.13],outil:true,nom:'bois',portee:.1,place:{p:new T.Vector3()},prise(){if(phase==='attente'){phase='service';quand=k.time+1}}})
  const chat=k.group(k.props,0,Y+.15,ZM-L/2-.2);k.orb(chat,0xffa94d,0,-.1,0,1).scale.set(.13,.17,.1);k.orb(chat,0xffa94d,0,.12,0,.12);k.orb(chat,0xfff0dc,0,.085,.075,1).scale.set(.06,.045,.05);for(const s of [-1,1]){k.body(chat,'cone',0xffa94d,s*.07,.24,0,.04,.075,.03);k.body(chat,'cone',0xffb3c8,s*.07,.235,.012,.024,.05,.02)}for(const y of [.17,.2])k.box(chat,0xe07b1f,0,y,.108,.05,.009,.01)
  const v=visage(k,chat,0,.12,.112,.03),patte=k.group(chat,.13,-.02,.08);k.body(patte,'capsule',0xffa94d,0,0,.03,.03,.03,.03).rotation.x=Math.PI/2;const pr=k.disc(patte,0x3fa9ff,0,.09,.07,.07,.01);pr.rotation.x=Math.PI/2
  const balle=k.orb(k.props,0xffffff,0,0,0,.022),ombre=k.disc(k.props,0x127263,0,Y+.002,0,.022,.002)
  const p=balle.position,vit=new T.Vector3(),G=4.2;let phase='attente',quand=0,moi=0,lui=0,echange=0,mot='Prends la raquette',vers=1,rebonds=0,raterChat=false
  // Vitesse pour arriver au point voulu dans le temps voulu.
  const viser=(x,z,t)=>vit.set((x-p.x)/t,(Y+.022-p.y+.5*G*t*t)/t,(z-p.z)/t)
  // À deux : celui qui reçoit la balle décide s'il l'a eue. Ce que l'ami voit devant lui, je le vois retourné.
  const D=k.duo,CIBLE=7;let pretLui=false,serveur=D?D.tour%2:0,fini=false,autre=null,rappel=0,nouvelles=0
  const autour=(a,n)=>a.set(-a.x,a.y,n-a.z),envoyerBalle=(x={})=>(nouvelles=k.time,D.envoyer('balle',{p:p.toArray().map(n=>+n.toFixed(4)),v:vit.toArray().map(n=>+n.toFixed(4)),n:echange,...x}))
  if(D){
    D.asseoir(enFace(ZM));chat.visible=false;serveur=(D.tour)%2
    autre=k.group(k.props,0,-3,0);const a=k.disc(autre,0x3fa9ff,0,0,-.14,.082,.012);a.rotation.z=Math.PI/2;const c=k.disc(autre,0x3a2a78,.007,0,-.14,.081,.006);c.rotation.z=Math.PI/2;k.body(autre,'capsule',0xffc56b,0,0,-.015,.014,.026,.012).rotation.x=Math.PI/2;k.fondre(autre)
    D.montrer=()=>r.main?[g]:[]
    D.sur('pret',x=>{pretLui=x})
    D.sur('balle',x=>{if(fini||!Array.isArray(x?.p)||!Array.isArray(x?.v))return;p.fromArray(x.p);vit.fromArray(x.v);autour(p,2*ZM);vit.x*=-1;vit.z*=-1;nouvelles=k.time;phase='jeu';vers=1;rebonds=0;echange=x.n|0;bruit(x.s?'plastique':'bois',.5,p.x)})
    D.sur('point',x=>{if(phase!=='pause')marquer(true,x==='dodo'?D.nom(1-D.moi)+' dormait !':'Bravo ! Raté de l’autre bord')})
    D.etat(()=>({s:D.moi?[lui,moi]:[moi,lui],serveur}),e=>{[moi,lui]=D.moi?[e.s[1],e.s[0]]:e.s;serveur=e.serveur})
  }
  function marquer(m,texte){
    phase='pause';quand=k.time+1.9;if(m){moi++;bruit('bravo');f.eclat(p,{nombre:26})}else{lui++;bruit('oups')}
    mot=texte;if((moi+lui)%2===0)serveur=1-serveur
    if(Math.max(moi,lui)>=CIBLE&&Math.abs(moi-lui)>1){fini=true;quand=k.time+6;mot=moi>lui?'Tu gagnes la partie, bravo !':D.nom(1-D.moi)+' gagne la partie !';bruit(moi>lui?'fete':'rire');if(moi>lui)f.eclat({x:0,y:0,z:-.8},{nombre:90})}
  }
  function servir(){if(D){if(serveur!==D.moi||!pretLui)return;phase='jeu';echange=0;rebonds=0;vers=-1;p.set(au(-.15,.15),Y+.26,ZM+L/2);viser(au(-.2,.2),ZM-.42,.8);envoyerBalle({s:1});bruit('plastique',.6);return}phase='jeu';echange=0;rebonds=0;vers=1;p.set(chat.position.x,Y+.26,ZM-L/2);viser(au(-.2,.24),ZM+.42,.78);patteT=1;bruit('plastique',.6);bruit('miaou',.4)}
  let patteT=0
  function point(m,texte){if(D){if(!m){D.envoyer('point',texte.startsWith('Oups')?'dodo':'rate');marquer(false,texte.startsWith('Oups')?texte:D.nom(1-D.moi)+' marque !')}return}phase='pause';quand=k.time+1.9;if(m){moi++;v.humeur('oh',1.6);bruit(moi%5?'bravo':'fete');f.eclat(p,{nombre:moi%5?26:70})}else{lui++;v.humeur('rire',1.5);bruit('miaou')}mot=texte}
  const n=new T.Vector3(),c=new T.Vector3(),d=new T.Vector3()
  k.tick=dt=>{
    j.tick(dt);f.tick(dt);v.tick(dt,p);patteT*=Math.exp(-7*dt)
    c.set(0,0,-.14).applyQuaternion(g.quaternion).add(g.position);n.set(1,0,0).applyQuaternion(g.quaternion);r.c0??=c.clone();const rv=d.copy(c).sub(r.c0).divideScalar(Math.max(.004,dt)).clone();r.c0.copy(c)
    if(D){
      const tenue=!!r.main;if(tenue!==r.dit||k.time>rappel){r.dit=tenue;rappel=k.time+2;D.envoyer('pret',tenue)}
      // La balle s'est perdue avec le réseau : on la remet au service.
      if(phase==='jeu'&&k.time-nouvelles>7){phase='service';quand=k.time+1;mot='On remet la balle en jeu'}
      if(!D.objet(1-D.moi,0,autre.position,autre.quaternion))autre.position.y=-3
      if(fini&&k.time>quand){fini=false;moi=lui=0;phase='service';quand=k.time+1}
    }
    if((phase==='service'||phase==='pause')&&k.time>quand&&r.main&&!fini)servir()
    if(phase==='jeu'){
      const pas=3;for(let i=0;i<pas&&phase==='jeu';i++){
        const e=dt/pas;vit.y-=G*e;p.addScaledVector(vit,e)
        if(p.y<Y+.022&&Math.abs(p.x)<W/2+.02&&Math.abs(p.z-ZM)<L/2+.02&&vit.y<0){p.y=Y+.022;vit.y*=-.84;rebonds++;bruit('plastique',.35,p.x);if(vers<0&&p.z<ZM&&rebonds===2)point(true,'Le chat dormait !');if(vers>0&&rebonds===3)point(false,'Oups, deux rebonds')}
        // La raquette : indulgente sur la distance, vraie sur la direction.
        if(vers>0&&r.main&&p.distanceTo(c)<.17){
          d.copy(p).sub(c);if(d.length()<.115||Math.abs(d.dot(n))<.06+Math.min(.05,rv.length()*.012)){
            const force=borne(-rv.z/2.4,0,1),x=borne(p.x*.4+rv.x*.24+n.x*Math.sign(-n.z||1)*.12,-.4,.4);viser(x,ZM-.36-force*.3,.74-force*.2);vers=-1;rebonds=0;echange++;if(D)envoyerBalle()
            raterChat=Math.random()<.13+force*.2+Math.abs(x)*.25;bruit('bois',.5+force*.5,p.x);k.mains.sentir(r.main,.4+force*.6,45)}
        }
        if(!D&&vers<0&&p.z<ZM-L/2-.02&&phase==='jeu'){
          if(raterChat){point(true,pick(['Le chat a raté !','Le chat se léchait la patte','Trop fort pour minou !']))}
          else{vers=1;rebonds=0;const t=au(.74,.9);viser(au(-.26,.32),ZM+au(.3,.5),t);patteT=1;bruit('bois',.5,p.x);if(echange%4===0)bruit('miaou',.4)}
        }
        if(vers>0&&p.z>.12||p.y<-1.3)point(vers<0,vers<0?'Bravo !':'Le chat est fier')
      }
    }else if(phase!=='pause'&&D){if(serveur===D.moi)p.set(.2,Y+.26,ZM+L/2-.05);else p.set(-.2,Y+.26,ZM-L/2+.05)}
    else if(phase!=='pause'){p.set(chat.position.x+.13,Y+.32,ZM-L/2+.05)}
    const suit=vers<0&&phase==='jeu'&&!raterChat?p.x-.1:Math.sin(k.time*.8)*.16;chat.position.x+=(borne(suit,-.4,.36)-chat.position.x)*Math.min(1,dt*6);patte.rotation.x=-patteT*1.3;chat.rotation.z=Math.sin(k.time*2)*.03
    ombre.position.set(p.x,Y+.002,p.z);ombre.visible=Math.abs(p.x)<W/2&&Math.abs(p.z-ZM)<L/2&&p.y>Y
    if(D){k.msg((!r.main?'Prends la raquette':phase==='jeu'?(echange>2?'Échange de '+echange:'Renvoie la balle !'):!pretLui?D.nom(1-D.moi)+' prend sa raquette…':mot)+' · toi '+moi+' · '+D.nom(1-D.moi)+' '+lui+' · première à '+CIBLE);return}
    k.msg((phase==='jeu'?(echange>2?'Échange de '+echange:'Renvoie la balle au chat'):mot)+' · toi '+moi+' · minou '+lui)
  }
}
