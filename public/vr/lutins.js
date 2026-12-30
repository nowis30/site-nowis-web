// Les lutins tannants : la nuit de Noël, sur la chanson de Nowis Morin.
// On attrape les lutins, on les lance dans le passage secret du Pôle Nord, et on range leurs farces.
import {pick} from './kit.js'
import {jouets,visage,confettis} from './jouets.js'
import {au,borne,premiere,essaim} from './prises.js'
import {bruit,reglage,contexte,dire} from './sons.js'
import {chanson,caler} from './musique.js'
import {TEMPS,DOUX,FINALE,DUREE} from './lutins-rythme.js'
const Y=-.5,ZT=-.62,PORTE={x:0,y:-.06,z:-1.12}
const HABITS=[[0x2fae5f,0xe5383b],[0xe5383b,0x2fae5f],[0x2f8fe5,0xffc93c],[0x9b5de5,0x3ddc97],[0xff8c42,0x2f8fe5],[0x17b3a6,0xff5b8d]]
const CRIS=['Hé ! Chatouille pas !','Pas déjà le Pôle Nord !','C’est pas moi, c’est lui !','J’ai caché ton sucre !','Encore une petite farce ?','Hi hi, lâche mon chapeau !']

/* Où en est-on dans la mesure ? 1 juste sur le temps, puis ça redescend. */
export function battement(t){
  let a=0,b=TEMPS.length-1;if(t<TEMPS[0]||t>TEMPS[b])return {n:-1,pouls:0}
  while(a<b){const m=a+b+1>>1;if(TEMPS[m]<=t)a=m;else b=m-1}
  return {n:a,pouls:Math.exp(-5*(t-TEMPS[a]))}
}
export const calme=t=>DOUX.some(([a,b])=>t>=a&&t<b)

function lutin(k,i){
  const [habit,garni]=HABITS[i%6],g=k.group(k.props,0,-3,0),c=k.group(g)
  k.body(c,'capsule',habit,0,-.018,0,.034,.022,.03);k.disc(c,0x5a3420,0,-.03,0,.0355,.011);k.box(c,0xffd23f,0,-.03,.034,.014,.013,.006)
  k.orb(c,garni,0,.006,0,1).scale.set(.034,.011,.031)
  k.orb(c,0xffd9b8,0,.036,0,1).scale.set(.034,.031,.031);for(const s of [-1,1]){const o=k.body(c,'cone',0xffc9a0,s*.043,.041,0,.01,.03,.007);o.rotation.z=-s*1.25;k.orb(c,0xff9d9d,s*.022,.026,.024,.0065)}
  k.orb(c,0xff9f80,0,.034,.032,.0062)
  k.disc(c,0xffffff,0,.057,0,.031,.012);const b=k.body(c,'cone',garni,0,.09,-.004,.028,.06,.028);b.rotation.x=-.18;const b2=k.body(c,'cone',garni,.012,.12,-.012,.013,.036,.013);b2.rotation.z=-.9;k.orb(c,0xffffff,.032,.126,-.013,.0105)
  k.fondre(c,'lutin'+i)
  const v=visage(k,g,0,.036,.026,.0125,0x7a2436)
  const membre=(x,y,bras)=>{const m=k.group(g,x,y,0);m.userData.libre=true
    if(bras){k.body(m,'capsule',habit,0,-.016,0,.0085,.011,.0085);k.orb(m,0xffffff,0,-.036,0,.0105)}
    else{for(let q=0;q<3;q++)k.disc(m,q%2?0xffffff:garni,0,-.008-q*.012,0,.009,.012);k.orb(m,garni,0,-.044,.008,1).scale.set(.011,.009,.019);k.orb(m,0xffd23f,0,-.038,.028,.0055)}
    k.fondre(m,(bras?'bras':'jambe')+i);return m}
  const bras=[-1,1].map(s=>membre(s*.034,.004,true)),jambes=[-1,1].map(s=>membre(s*.015,-.045,false))
  const etoile=k.body(g,'gem',0xffd23f,0,.165,-.01,.016,.02,.016);etoile.userData.libre=true;etoile.visible=false
  return {i,g,v,bras,jambes,etoile}
}

// Les cinq cachettes de la table. haut : où la tête dépasse.
function cachettes(k){
  const L=[]
  const poser=(x,z,haut,fn)=>{const g=k.group(k.props,x,Y,z),bouge=k.group(g);bouge.userData.libre=true;fn(g,bouge);L.push({x,z,haut,g,bouge,libre:true,h:0})}
  poser(-.5,-.74,.17,(g)=>{k.disc(g,0xd62839,0,.085,0,.062,.17);k.orb(g,0xd62839,0,.035,.05,1).scale.set(.062,.04,.08);k.disc(g,0x3a2320,0,.006,.03,.07,.014);k.disc(g,0xffffff,0,.17,0,.072,.035);k.orb(g,0x1b1030,0,.171,0,1).scale.set(.054,.019,.054)})
  poser(-.27,-.78,.13,(g,b)=>{k.box(g,0x2f8fe5,0,.06,0,.15,.12,.15);k.box(g,0xffd23f,0,.06,0,.153,.122,.03);k.box(g,0xffd23f,0,.06,0,.03,.122,.153);b.position.set(0,.12,-.08);k.box(b,0x2574c0,0,.014,.08,.164,.028,.164);k.box(b,0xffd23f,0,.015,.08,.166,.03,.032);for(const s of [-1,1])k.orb(b,0xffd23f,s*.026,.04,.08,1).scale.set(.028,.014,.012)})
  poser(0,-.7,.055,(g)=>{k.body(g,'bol',0xffffff,0,.075,0,.1,.09,.1).rotation.x=0;k.disc(g,0xff8fb8,0,.071,0,.096,.008);for(let i=0;i<9;i++){const a=i*2.4,r=.03+i%3*.022;k.disc(g,i%2?0xffffff:0xffd1e3,Math.cos(a)*r,.082,Math.sin(a)*r,.014,.02)}})
  poser(.27,-.78,.15,(g,b)=>{k.disc(g,0xb5532e,0,.07,0,.07,.14);k.disc(g,0xffe0b0,0,.07,0,.0715,.05);k.body(g,'cerceau',0xb5532e,.082,.075,0,.035,.045,.05);b.position.set(0,.142,-.07);k.disc(b,0x8f3f22,0,.008,.07,.074,.016);k.orb(b,0x8f3f22,0,.026,.07,.013)})
  poser(.5,-.74,.2,(g)=>{k.box(g,0xffc93c,0,.095,0,.13,.19,.07);k.box(g,0xe5383b,0,.13,.0355,.1,.05,.002);k.body(g,'cerceau',0xffffff,0,.06,.037,.024,.024,.03);k.body(g,'cerceau',0xff8c42,.02,.045,.039,.018,.018,.03);for(const s of [-1,1]){const r=k.box(g,0xffe08a,0,.2,s*.045,.13,.03,.004);r.rotation.x=s*.9}k.box(g,0x3a2a10,0,.1905,0,.12,.002,.06)})
  for(const c of L){k.fondre(c.bouge);k.fondre(c.g)}
  return L
}
// Les affaires que les lutins mélangent.
const AFFAIRES=[
  ['le bas',0xe5383b,[.03,.055,.03],(k,g)=>{k.disc(g,0xe5383b,0,.012,0,.024,.075);k.orb(g,0xe5383b,.014,-.034,0,1).scale.set(.036,.022,.024);k.disc(g,0xffffff,0,.05,0,.029,.02);k.orb(g,0xffffff,.04,-.034,0,.016)}],
  ['le soulier',0x8a5030,[.055,.03,.028],(k,g)=>{k.orb(g,0x8a5030,.012,-.006,0,1).scale.set(.052,.024,.027);k.disc(g,0x8a5030,-.022,.012,0,.024,.034);k.box(g,0xffe0b0,0,-.026,0,.1,.009,.048);for(const s of [-1,0,1])k.box(g,0xffffff,.012+s*.012,.017,0,.004,.004,.026)}],
  ['l’ourson',0xb9794a,[.04,.045,.032],(k,g)=>{k.orb(g,0xb9794a,0,-.016,0,.031);k.orb(g,0xc78a5b,0,.026,0,.026);for(const s of [-1,1]){k.orb(g,0xb9794a,s*.02,.047,0,.0105);k.orb(g,0xb9794a,s*.031,-.012,.008,.013);k.orb(g,0xb9794a,s*.018,-.04,.014,.014);k.orb(g,0x1b1030,s*.009,.031,.023,.0035)}k.orb(g,0xf0cfa8,0,.02,.021,.0105);k.orb(g,0x1b1030,0,.024,.031,.004)}],
  ['la brosse à dents',0x2f8fe5,[.065,.016,.014],(k,g)=>{k.box(g,0x2f8fe5,0,0,0,.13,.012,.016);k.box(g,0xffffff,.046,.012,0,.034,.016,.015)}],
  ['la cuillère',0xcfd8e3,[.065,.012,.02],(k,g)=>{k.box(g,0xcfd8e3,-.016,0,0,.09,.007,.012);k.orb(g,0xdfe7f0,.045,0,0,1).scale.set(.025,.009,.018)}]
]
function maison(k){
  const {T}=k,m=k.group(k.props)
  // Le mur du salon et le passage secret, par où ils arrivent du Pôle Nord.
  k.box(m,0x8a4f96,0,-.42,-1.2,2.5,2.4,.05);k.box(m,0xffe0b0,0,-1.1,-1.165,2.5,.06,.03);k.box(m,0xffe0b0,0,.8,-1.165,2.54,.07,.05)
  for(let i=0;i<30;i++){const x=(i%10-4.5)*.25+(i/10&1?.12:0),y=.62-(i/10|0)*.5;if(Math.hypot(x,y-PORTE.y)>.36&&(Math.abs(x)<.5||y<-.35))k.body(m,'gem',0xa66bb3,x,y,-1.173,.02,.028,.004)}
  k.disc(m,0x0d1440,PORTE.x,PORTE.y,-1.172,.215,.01).rotation.x=Math.PI/2
  for(let i=0;i<4;i++){const d=k.disc(m,[0x1c2f7c,0x2b4bb0,0x5a86e0,0xbfe3ff][i],PORTE.x,PORTE.y+.006*i,-1.168+.002*i,.18-.045*i,.01);d.rotation.x=Math.PI/2}
  for(let i=0;i<16;i++){const a=i*Math.PI/8,b=k.box(m,i%2?0x9a6236:0x82502b,PORTE.x+Math.cos(a)*.235,PORTE.y+Math.sin(a)*.235,-1.15,.05,.088,.06);b.rotation.z=a}
  // Une fenêtre sur la neige, un portrait de famille et une guirlande.
  const v=k.group(m,.82,.02,-1.17);k.box(v,0xfff3dc,0,0,0,.5,.56,.03);k.box(v,0x22347f,0,0,.01,.43,.49,.02);k.orb(v,0xfff2b8,.11,.14,.015,1).scale.set(.05,.05,.012);k.orb(v,0xeaf4ff,-.05,-.24,.016,1).scale.set(.2,.09,.012);for(let i=0;i<14;i++)k.orb(v,0xffffff,-.18+(i*.137)%.37,-.17+(i*.211)%.38,.021,.007);k.box(v,0xfff3dc,0,0,.02,.02,.5,.02);k.box(v,0xfff3dc,0,0,.02,.44,.02,.02);k.box(v,0xfff3dc,0,-.3,.03,.56,.035,.09)
  const c=k.group(m,-.82,.04,-1.17);k.box(c,0xffd23f,0,0,0,.42,.46,.03);k.box(c,0x3f8f7a,0,0,.008,.35,.39,.026);for(const [x,h,g] of [[-.09,0xe5383b,1],[.09,0x2fae5f,.85],[0,0x2f8fe5,.6]]){k.orb(c,h,x,-.16+.02*g,.02,1).scale.set(.06*g,.08*g,.012);k.orb(c,0xffd9b8,x,-.05*g-.02,.026,1).scale.set(.045*g,.045*g,.012);k.body(c,'cone',h,x,.045*g,.026,.042*g,.1*g,.01);for(const s of [-1,1])k.orb(c,0x1b1030,x+s*.015*g,-.04*g-.02,.038,.006)}
  for(let i=0;i<41;i++){const u=i/40,x=-1.2+u*2.4,y=.72-.14*Math.abs(Math.sin(u*Math.PI*4));k.orb(m,i%2?0x2f9e5b:0x267f48,x,y,-1.15,.034);if(i%4===2)k.orb(m,[0xe5383b,0xffd23f,0x4dd2ff][i%3],x,y-.03,-1.12,.022)}
  k.tag(m,'Pôle Nord',PORTE.x,PORTE.y-.31,-1.14,.27,.06,'#17405f')
  // Le foyer, à droite; le sapin, à gauche.
  const f=k.group(m,1.42,-1.62,-.28);f.rotation.y=-1.35
  k.box(f,0xa8452f,0,.42,0,.72,.84,.26);k.box(f,0x1b1030,0,.3,.115,.44,.46,.06);k.box(f,0xf5e6d0,0,.87,.02,.84,.07,.34);for(let i=0;i<14;i++)k.box(f,i%2?0xc05a3e:0x933826,(i%2?.29:-.29),.1+(i>>1)*.11,.132,.11,.08,.012);for(const s of [-1,1])k.disc(f,0x6b4024,0,.1,.13+s*.02,.03,.34).rotation.z=Math.PI/2+s*.2
  for(let i=0;i<3;i++){const b=k.group(f,(i-1)*.22,.74,.2);k.disc(b,[0xe5383b,0x2fae5f,0x2f8fe5][i],0,0,0,.035,.13);k.orb(b,[0xe5383b,0x2fae5f,0x2f8fe5][i],.02,-.07,.01,1).scale.set(.055,.034,.035);k.disc(b,0xffffff,0,.07,0,.042,.03)}
  const flammes=[0,1,2].map(i=>{const b=k.body(f,'cone',[0xff7a1a,0xffc93c,0xff5230][i],(i-1)*.09,.22,.13,.07,.22,.05);b.userData.libre=true;return b})
  const s=k.group(m,-1.15,-1.62,-.95);k.disc(s,0x6b4024,0,.12,0,.05,.24);for(let i=0;i<5;i++)k.body(s,'cone',i%2?0x2f9e5b:0x278a4e,0,.42+i*.27,0,.44-i*.075,.42,.44-i*.075)
  k.body(s,'gem',0xffd23f,0,1.78,0,.07,.09,.03);for(let i=0;i<3;i++){const b=k.group(s,-.2+i*.24,.06,.36-i%2*.08);k.box(b,[0xe5383b,0xffc93c,0x9b5de5][i],0,.04,0,.17,.13,.14);k.box(b,0xffffff,0,.04,0,.03,.134,.144)}
  k.fondre(m)
  const n=26,lumieres=essaim(k,new T.SphereGeometry(1,8,6),n),P=new T.Vector3(),points=Array.from({length:n},(_,i)=>{const u=i/n,a=i*2.4,r=.41*(1-u*.8);return new T.Vector3(-1.15+Math.cos(a)*r,-1.62+.36+u*1.2,-.95+Math.sin(a)*r)})
  return {flammes,allumer(b,douceur){points.forEach((p,i)=>lumieres.mettre(i,P.copy(p),.018+(((i+b)&1)?.012:0)*(1-douceur),[0xff4d6d,0xffd23f,0x4dd2ff,0x7dff8a][(i+b)&3]))}}
}

export function lutins(k){
  const {T}=k,j=jouets(k),f=confettis(k,150)
  j.table({l:1.3,p:.5,y:Y,z:ZT,couleur:0xe9b77a,bord:0xd62839})
  const decor=maison(k),C=cachettes(k),P=new T.Vector3(),Q=new T.Quaternion(),E=new T.Euler()
  let t=0,demarre=false,attente=0,score=0,rendus=0,farces=0,ranges=0,fini=false,encore=null,mot='',motFin=0,dernierTemps=-1,prochain=0,douxAvant=false,marcheurs=0,vite=0
  const pl=(n,mot)=>n+' '+mot+(n>1?'s':''),points=()=>pl(score,'point')
  const dit=(m,d=2)=>{mot=m;motFin=k.time+d}
  caler(()=>demarre?t:0)
  // ---------- Les affaires ----------
  const A=AFFAIRES.map(([nom,couleur,demi,dessin],i)=>{
    const x=(i-2)*.225,z=-.45,rond=k.disc(k.props,couleur,x,Y+.002,z,.066,.004);k.disc(k.props,0xfff3dc,x,Y+.004,z,.056,.004)
    const g=k.group(k.props,x,Y+demi[1]+.004,z);dessin(k,g)
    const o=j.jouet(g,{demi,masse:.12,nom:i>2?'plastique':'mousse',delai:.7,prise(){o.touche=true}});o.i=i;o.nomme=nom;o.chez=o.maison.clone();o.rond=rond;o.farce=false
    return o
  })
  function deranger(o){
    o.farce=true;o.touche=false;farces++;o.maison.set(au(-.45,.45),Y+.12,au(-.66,-.56));o.corps.wakeUp();o.corps.velocity.set(au(-.9,.9),au(1.9,2.5),au(-.35,.25));o.corps.angularVelocity.set(au(-12,12),au(-8,8),au(-12,12));bruit(pick(['boing','zip','pop']),.7,o.g.position.x)
  }
  function ranger(o){
    o.farce=false;o.maison.copy(o.chez);j.poser(o,o.chez,o.pose);if(!o.touche)return // retombé tout seul à sa place
    ranges++;score++;bruit('bravo',.5,o.chez.x);f.eclat(o.chez,{nombre:12,couleur:0xffe08a});dit('Merci ! '+o.nomme[0].toUpperCase()+o.nomme.slice(1)+' est à sa place',1.4)
  }
  // ---------- Les lutins ----------
  const L=HABITS.map((_,i)=>{
    const l=lutin(k,i),o=j.jouet(l.g,{demi:[.036,.072,.034],masse:.16,nom:'mousse',portee:.085,fondre:false,vole:true,exclusif:true,delai:.4,
      prise(){l.libere();l.etat='main';l.v.humeur('rire');bruit(pick(['hihi','couine','rire']),.7,l.g.position.x);dit(pick(CRIS),1.8);l.pris=k.time},
      lache(h,vitesse){
        l.etat='vol';l.depuis=k.time;l.pose=0;o.corps.collisionResponse=true
        // Un petit coup de pouce vers le passage : on lance dans la bonne direction, le lutin fait le reste.
        if(vitesse>.6){j.aider(o,{z:PORTE.z,min:{x:-.09,y:PORTE.y-.08},max:{x:.09,y:PORTE.y+.09},force:.92});bruit('fouet',.5)}
        l.v.humeur('oh')
      }})
    Object.assign(l,{o,etat:'cache',ou:null,h:0,fin:0,or:false,de:new T.Vector3(),vers:new T.Vector3(),u:0,
      libere(){if(l.ou){l.ou.libre=true;l.ou=null}}})
    o.maison.set(0,-3,0);o.actif=false;o.corps.collisionResponse=false;l.g.visible=false;return l
  })
  // Un lutin qui joue la comédie suit le scénario; un lutin attrapé ou lancé suit la physique.
  function tenir(l,x,y,z,ry=0,rz=0){
    const c=l.o.corps;c.type=4;c.collisionResponse=false;c.velocity.setZero();c.angularVelocity.setZero();Q.setFromEuler(E.set(0,ry,rz));c.position.set(x,y,z);c.quaternion.set(Q.x,Q.y,Q.z,Q.w);l.g.position.set(x,y,z);l.g.quaternion.copy(Q)
  }
  function cacher(l){l.libere();l.etat='cache';l.o.actif=false;l.g.visible=false;l.o.vient=null;tenir(l,0,-3,0);l.o.tombe=0}
  const libreLutin=()=>L.find(l=>l.etat==='cache')
  function surgir(duree){
    const l=libreLutin(),c=pick(C.filter(c=>c.libre));if(!l||!c)return
    l.or=Math.random()<.12;l.etoile.visible=l.or;l.ou=c;c.libre=false;l.h=0;l.etat='sort';l.fin=k.time+duree;l.o.actif=true;l.g.visible=true;l.v.humeur('content');bruit('pop',.4,c.x);if(Math.random()<.4)setTimeout(()=>k.alive&&bruit('hihi',.35,c.x),220)
  }
  function bondir(l,etat,x,y,z,duree=.5){l.etat=etat;l.de.copy(l.g.position);l.vers.set(x,y,z);l.u=0;l.duree=duree;bruit('zip',.25,x)}
  function rentrer(l){const c=l.ou||pick(C.filter(c=>c.libre));if(!c)return cacher(l);l.ou=c;c.libre=false;bondir(l,'rentre',c.x,Y+.03,c.z,.45)}
  function rendre(l){
    const chut=l.doux,p=l.or?5:chut?3:2;score+=p;rendus++;bruit(l.or?'fete':'bravo',.8);bruit('zip',.5);f.eclat(PORTE,{nombre:l.or?60:28,couleur:l.or?0xffd23f:0xffffff});dit(l.or?'Le lutin doré ! +5':pick(['Bon retour au Pôle Nord !','Et hop, dans le passage !','Un de moins… ou pas !'])+' +'+p,1.6)
    l.doux=false;cacher(l)
  }
  function recommencer(){
    for(const l of L)cacher(l);for(const o of A){o.farce=false;o.maison.copy(o.chez);j.poser(o,o.chez,o.pose)}
    score=rendus=farces=ranges=0;fini=false;t=0;demarre=false;attente=0;dernierTemps=-1;prochain=0;douxAvant=false;encore?.removeFromParent();encore=null;chanson()?.recommencer()
  }
  dire('Les lutins arrivent !')
  k.tick=dt=>{
    j.tick(dt);f.tick(dt)
    // La montre du jeu, c'est la chanson. Sans musique, il compte tout seul.
    const s=chanson();attente+=dt
    if(!demarre)demarre=s?.joue||attente>3.5||attente>.6&&(!reglage.musique||!contexte())
    else{t+=dt;if(s?.joue&&Math.abs(s.temps-t)>.05)t=Math.abs(s.temps-t)>.6?s.temps:t+(s.temps-t)*.15}
    const b=battement(t),doux=calme(t),finale=t>=FINALE,mains=j.mains.filter(h=>h.vue)
    if(b.n!==dernierTemps){dernierTemps=b.n;decor.allumer(Math.max(0,b.n),doux?1:0)}
    decor.flammes.forEach((m,i)=>{m.scale.y=.2+Math.sin(k.time*(9+i*2.3)+i)*.04+b.pouls*.05;m.position.y=.13+m.scale.y/2})

    // ---------- Qui sort, et quand ----------
    if(doux!==douxAvant){douxAvant=doux;if(doux){dit('Chut… bouge doucement, ils passent sur la pointe des pieds',4);marcheurs=4;prochain=t+.6;for(const l of L)if(l.etat==='sort'||l.etat==='farce')rentrer(l)}else marcheurs=0}
    if(prochain>t+8)prochain=t
    if(demarre&&!finale&&!fini&&t>prochain){
      if(doux){
        const l=marcheurs>0&&libreLutin();prochain=t+.95
        if(l){marcheurs--;l.or=false;l.etoile.visible=false;l.etat='marche';l.x=-.66;l.doux=true;l.o.actif=true;l.g.visible=true;l.v.humeur('oh')}
      }else{
        const dehors=L.filter(l=>l.etat!=='cache').length,max=t<14?1:t<45?2:t<108?3:4
        if(dehors<max)surgir(borne(4-t*.012,2.5,4));prochain=t+(t<14?1.6:au(.5,1.3))
      }
    }
    // Un geste brusque pendant qu'ils passent, et tout le monde se sauve.
    vite=Math.max(0,vite-dt*2);for(const h of mains)if(!h.tient&&h.v.length()>1.7)vite+=dt*8
    if(doux&&vite>.45){vite=0;const w=L.filter(l=>l.etat==='marche');if(w.length){marcheurs=0;bruit('oups',.7);dit('Oh ! Ils t’ont vu !',1.6);w.forEach(l=>{l.doux=false;rentrer(l)})}}
    if(finale&&!fini){
      fini=true;for(const o of A)if(o.farce&&!o.main){o.farce=false;o.maison.copy(o.chez);j.poser(o,o.chez,o.pose)}
      L.forEach((l,i)=>{if(l.o.main)j.lacher(l.o.main,true);l.libere();l.o.actif=false;l.g.visible=true;l.etoile.visible=false;if(l.etat==='cache')tenir(l,0,Y,-.75);bondir(l,'danse',(i-2.5)*.17,Y+.092,-.6,.7);l.v.humeur('rire')});bruit('fete');f.eclat({x:0,y:-.1,z:-.7},{nombre:110})
    }
    if(fini&&t>DUREE&&!encore){encore=k.tag(k.props,'Encore !',0,.0,-.78,.34,.12,'#e0559b',recommencer)}

    // ---------- Chaque lutin ----------
    const regard=premiere(k)
    for(const c of C)c.h+=((c.libre?0:1)-c.h)*Math.min(1,dt*12),c.bouge.rotation.x=-c.h*1.5
    for(const l of L){
      const p=l.g.position,o=l.o;let agite=0,bras=.5
      if(l.etat==='cache')continue
      if(l.etat==='sort'){
        const c=l.ou;l.h+=(1-l.h)*Math.min(1,dt*9);tenir(l,c.x,Y+c.haut-.1+l.h*(.135+b.pouls*.014),c.z,Math.sin(k.time*2+l.i)*.25,Math.sin(k.time*5+l.i)*.07);bras=2.4+Math.sin(k.time*9+l.i)*.5
        if(k.time>l.fin&&!o.vient){
          const cible=pick(A.filter(a=>!a.farce&&!a.main));if(cible&&!doux){l.cible=cible;l.v.humeur('rire');bondir(l,'farce',cible.chez.x,Y+.1,cible.chez.z-.05,.55)}else rentrer(l)
        }
      }else if(['farce','rentre','danse'].includes(l.etat)&&l.u<1){
        l.u=Math.min(1,l.u+dt/l.duree);P.lerpVectors(l.de,l.vers,l.u);P.y+=Math.sin(l.u*Math.PI)*.17;tenir(l,P.x,P.y,P.z,0,l.etat==='rentre'?0:-l.u*6.283);agite=1;bras=2.8
        if(l.u===1){
          if(l.etat==='rentre')cacher(l)
          else if(l.etat==='farce'){if(!l.cible.main&&!l.cible.farce){deranger(l.cible);bruit(pick(['hihi','rire','prout']),.6,p.x);dit('Oh non ! '+l.cible.nomme[0].toUpperCase()+l.cible.nomme.slice(1)+' !',1.6)}l.fin=k.time+.7}
        }
      }else if(l.etat==='farce'){tenir(l,l.vers.x,Y+.092+Math.abs(Math.sin(k.time*11))*.02,l.vers.z,Math.sin(k.time*9)*.5);bras=2.6;if(k.time>l.fin)rentrer(l)}
      else if(l.etat==='danse'){const n=b.n+l.i;tenir(l,l.vers.x,l.vers.y+b.pouls*.045,l.vers.z,(n&1?.45:-.45)*(1-b.pouls*.4),(b.n&1?.12:-.12));bras=(n&2)?2.9:.7;agite=.6}
      else if(l.etat==='marche'){
        l.x+=dt*.17;tenir(l,l.x,Y+.09+Math.abs(Math.sin(l.x*42))*.012,-.57,Math.PI/2,Math.sin(l.x*42)*.12);agite=.5;bras=1.3;if(l.x>.66||!doux){l.doux=false;rentrer(l)}
      }else if(l.etat==='main'){agite=1.6;bras=1.6+Math.sin(k.time*19)*1.1;if(o.main?.v.length()>1.6&&k.time>(l.cri||0)){l.cri=k.time+.9;bruit(pick(['rire','couine','hihi']),.6,p.x)}
        // On peut aussi le glisser directement dans le passage.
        if(p.distanceTo(PORTE)<.24){const h=o.main;j.lacher(h,true);k.mains.sentir(h,.8,70);rendre(l);continue}
      }else if(l.etat==='vol'){
        agite=1.8;bras=2.7
        if(p.z<PORTE.z+.2&&Math.hypot(p.x-PORTE.x,p.y-PORTE.y)<.26){rendre(l);continue}
        if(p.y<-1.15||p.z<-1.35||p.length()>4){bruit('boing',.4,p.x);dit('Raté ! Il court encore…',1.2);l.doux=false;cacher(l);continue}
        l.pose=o.corps.velocity.length()<.25?l.pose+dt:0
        if(l.pose>.35||k.time-l.depuis>3){l.v.humeur('rire',1);bruit('hihi',.4,p.x);l.doux=false;rentrer(l);continue}
      }
      l.bras.forEach((m,i)=>{m.rotation.z=(i?1:-1)*bras;m.rotation.x=Math.sin(k.time*17+i*2)*.4*agite})
      l.jambes.forEach((m,i)=>{m.rotation.x=Math.sin(k.time*21+i*Math.PI)*.65*agite})
      if(l.or)l.etoile.rotation.y+=dt*4
      l.v.tick(dt,regard)
    }
    // ---------- Remettre à sa place ----------
    for(const o of A){
      const d=Math.hypot(o.g.position.x-o.chez.x,o.g.position.z-o.chez.z)
      if(o.farce&&!o.main&&d<.085&&Math.abs(o.g.position.y-o.chez.y)<.05&&o.corps.velocity.length()<.4)ranger(o)
      else if(!o.farce&&!o.main&&d>.1&&o.corps.velocity.length()<.1&&!fini){o.farce=true;o.maison.set(o.g.position.x,Y+.12,borne(o.g.position.z,-.75,-.45))}
      o.rond.scale.setScalar(1);o.rond.scale.set(.066*(1+(o.farce?Math.sin(k.time*7)*.12+.1:0)),.004,.066*(1+(o.farce?Math.sin(k.time*7)*.12+.1:0)))
    }
    const reste=A.filter(o=>o.farce).length
    k.msg(!demarre?'Chut… les lutins arrivent':fini&&t>FINALE+3?(rendus>1?rendus+' lutins rendus':rendus+' lutin rendu')+' · '+(ranges>1?ranges+' farces réparées':ranges+' farce réparée')+' · '+points()+' · Ils reviendront demain !':mot&&k.time<motFin?mot:t<9?'Attrape un lutin et lance-le dans le passage secret':pl(rendus,'lutin')+' · '+(reste?reste+(reste>1?' affaires':' affaire')+' à ranger':'tout est rangé')+' · '+points())
  }
}
