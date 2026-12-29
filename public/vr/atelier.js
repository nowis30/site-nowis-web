// Empiler, ranger, soulever : les jeux de table refaits pour les mains.
import {pick,mix,colors} from './kit.js'
import {jouets,visage,confettis} from './jouets.js'
import {bruit} from './sons.js'
import {enFace} from './duo.js'
const borne=(n,a,b)=>Math.max(a,Math.min(b,n))
export function atelier(k,id){
  return {'tower-blocks':tour,'shape-clicker':glouton,'memory-card':surprises,'connect-four':jetons,'tic-tac-toe':coussins,'dice-roll-simulator':des,'tilting-maze':hamster,'2048':monstres}[id](k)
}
const main=k=>k.mains?.cotes.find(h=>h.vue)?.p

/* La tour du frigo : empiler des objets absurdes jusqu'à l'étoile. */
function tour(k){
  const {T}=k,j=jouets(k),f=confettis(k),Y=-.5
  j.table({l:1.24,p:.56,y:Y,z:-.55,couleur:0xffe08a,bord:0xff7a59})
  const socle=k.group(k.props,0,Y+.02,-.6);k.disc(socle,0xff5b8d,0,0,0,.17,.04);k.disc(socle,0xffffff,0,.021,0,.15,.004)
  j.mur(0,Y+.02,-.6,.29,.04,.29)
  const tetes=[]
  const oeil=(g,x,y,z,s)=>{const v=visage(k,g,x,y,z,s);tetes.push(v);return v}
  const O={
    frigo:[[.055,.095,.05],.5,'metal','boing',g=>{k.box(g,0x7fe0e8,0,0,0,.11,.19,.1);k.box(g,0x2d7f92,0,.032,.051,.108,.004,.003);k.box(g,0xffffff,.038,.06,.054,.008,.035,.01);k.box(g,0xffffff,.038,-.01,.054,.008,.05,.01);oeil(g,-.006,-.035,.052,.022)}],
    vache:[[.095,.05,.05],.45,'mousse','meuh',g=>{k.box(g,0xffffff,0,.004,0,.17,.075,.095);for(const [x,z] of [[-.06,-.03],[.06,-.03],[-.06,.03],[.06,.03]])k.box(g,0x55413a,x,-.041,z,.028,.018,.028);for(const [x,y,z,s] of [[-.03,.02,.049,.03],[.04,-.005,.049,.022],[.01,.043,.01,.035]])k.orb(g,0x3b2b2b,x,y,z,1).scale.set(s,Math.min(s,.012+Math.abs(z)*.3),.006+(y>.04?.03:0));k.box(g,0xffb3c4,.088,0,0,.014,.045,.06);k.body(g,'cone',0xffe9b0,.075,.047,.03,.009,.02,.009);k.body(g,'cone',0xffe9b0,.075,.047,-.03,.009,.02,.009);const v=oeil(g,.093,.012,0,.019);v.v.rotation.y=Math.PI/2}],
    bain:[[.11,.045,.06],.5,'metal','splash',g=>{k.box(g,0xffffff,0,-.036,0,.21,.018,.115);for(const s of [-1,1]){k.box(g,0xffffff,s*.101,.002,0,.018,.085,.12);k.box(g,0xf4f7ff,0,.002,s*.051,.2,.085,.018)}k.box(g,0x69cdf5,0,.027,0,.185,.006,.088);k.orb(g,0xffd23f,.03,.034,0,.018);oeil(g,-.02,0,.061,.02)}],
    gateau:[[.065,.045],.3,'mousse','couine',g=>{k.disc(g,0xffc9dd,0,-.018,0,.065,.054);k.disc(g,0xfff4e2,0,.02,0,.066,.024);k.disc(g,0xe85a83,0,.036,0,.06,.018);for(let i=0;i<6;i++)k.orb(g,0xff3b5c,Math.cos(i*1.047)*.045,.041,Math.sin(i*1.047)*.045,.009);oeil(g,0,-.012,.064,.017)},'cylindre'],
    tele:[[.075,.058,.045],.35,'plastique','trompette',g=>{k.box(g,0xff9f43,0,0,0,.15,.116,.09);k.box(g,0x243b66,-.014,.003,.046,.1,.082,.004);k.orb(g,0xffffff,.055,.025,.046,.01);k.orb(g,0xffffff,.055,-.005,.046,.01);oeil(g,-.014,.004,.05,.022)}],
    livre:[[.085,.018,.06],.2,'carton','hihi',g=>{k.box(g,0x6c5ce7,0,0,0,.17,.036,.12);k.box(g,0xfff8e6,.006,0,.003,.165,.026,.118);oeil(g,0,0,.061,.012)}],
    tambour:[[.06,.05],.25,'bois','tambour1',g=>{k.disc(g,0x35c486,0,0,0,.06,.09);k.disc(g,0xfff2d6,0,.046,0,.061,.008);k.disc(g,0xfff2d6,0,-.046,0,.061,.008);oeil(g,0,0,.059,.018)},'cylindre'],
    brique:[[.08,.032,.045],.4,'bois','pouet',g=>{k.box(g,0xe4572e,0,0,0,.16,.064,.09);for(const x of [-.045,0,.045])k.disc(g,0xb93f1e,x,.033,0,.012,.004);oeil(g,0,0,.046,.016)}],
    coussin:[[.075,.026,.06],.12,'gelatine','prout',g=>{k.orb(g,0xffd93d,0,0,0,1).scale.set(.078,.03,.063);oeil(g,0,.002,.058,.014)}]
  }
  const noms=Object.keys(O),places=[]
  for(const s of [-1,1])for(const x of [.5,.32])for(const z of [-.42,-.66])places.push([s*x,z])
  let n=0,etage=0,record=0,tenu=0
  function sortir(nom){
    const [demi,masse,nomM,cri,fn,type]=O[nom],[x,z]=places[n%places.length],g=k.group(k.props,x,Y+(type==='cylindre'?demi[1]:demi[1])+.012+Math.floor(n/places.length)*.2,z);n++
    fn(g)
    const t=j.jouet(g,{demi,type,masse,nom:nomM,portee:.06,prise(){bruit(cri,.5,g.position.x)},chute(){bruit(pick(['oups','aie','boing','pouet']),.5,g.position.x)}})
    t.objet=nom;return t
  }
  mix(noms).slice(0,7).forEach(sortir)
  sortir('brique')
  const etoile=k.group(k.props,.0,0,-.6),tour5=k.group(etoile)
  for(let i=0;i<5;i++){const b=k.body(tour5,'cone',0xffd42e,Math.sin(i*1.257)*.024,Math.cos(i*1.257)*.024,0,.017,.05,.012);b.rotation.z=-i*1.257}
  k.orb(tour5,0xffd42e,0,0,0,.026)
  const v=visage(k,etoile,0,0,.018,.013),regle=k.body(k.props,'cerceau',0xffffff,0,0,-.6,.19,.19,.02);regle.rotation.x=Math.PI/2
  let cible=.27
  k.msg('Prends les objets et empile-les jusqu’à l’étoile !')
  k.tick=dt=>{
    j.tick(dt);f.tick(dt)
    let haut=0
    for(const t of j.liste){
      const p=t.g.position
      if(t.main||Math.hypot(p.x,p.z+.6)>.21||p.y<Y+.03)continue
      if(t.corps.velocity.length()>.25)continue
      haut=Math.max(haut,p.y-Y-.04+Math.max(...t.boite)*.6)
    }
    const cm=Math.round(haut*100)
    if(cm>record&&haut>.05)record=cm
    etoile.position.y+=(Y+.04+cible-etoile.position.y)*Math.min(1,dt*3);tour5.rotation.z+=dt;etoile.position.x=.23;regle.position.y=etoile.position.y
    v.tick(dt,main(k));for(const o of tetes)o.tick(dt,main(k)||etoile.position)
    tenu=haut>=cible-.015?tenu+dt:0
    if(tenu>.7){
      tenu=0;etage++;cible=Math.min(.95,cible+.11);bruit('fete');f.eclat(etoile.position,{nombre:50})
      for(const o of tetes)o.humeur('rire',2.5)
      if(j.liste.length<15)sortir(pick(noms))
    }
    k.msg('Tour de '+cm+' cm · étoile à '+Math.round(cible*100)+' cm · '+etage+(etage>1?' étoiles':' étoile'))
  }
}

/* Glouton : une boîte à formes affamée. */
function glouton(k){
  const j=jouets(k),f=confettis(k),Y=-.48
  j.table({l:1.1,p:.6,y:Y,z:-.52,couleur:0xbfe9ff,bord:0x7d5fff})
  const g=k.group(k.props,0,Y+.1,-.62)
  k.box(g,0xff8f3f,0,0,0,.56,.2,.26);k.box(g,0xffb066,0,.103,0,.58,.012,.28)
  const v=visage(k,g,0,-.012,.132,.055);j.mur(0,Y+.1,-.62,.56,.2,.26)
  const F=[['box','box',.037,0xff4d6d],['orb','orb',.042,0x33c1ff],['tri','cone',.043,0x35d07f],['gem','gem',.047,0xffd23f]]
  const forme=(p,i,c,x,y,z,s)=>{const m=k.body(p,F[i][1],c,x,y,z,s,s,s);if(i===0)m.scale.setScalar(s*1.85);if(i===2)m.scale.set(s,s*1.9,s);return m}
  const trous=F.map((_,i)=>{
    const x=(i-1.5)*.132,o=k.disc(g,0x3a1430,x,.111,0,.052,.006)
    // Une empreinte plate montre quelle forme entre où.
    const e=forme(g,i,F[i][3],x,.116,0,F[i][2]*.92);e.scale.y=.006
    if(i===2)e.scale.set(.044,.006,.044)
    return {x,o,p:new k.T.Vector3(x,Y+.22,-.62)}
  })
  let score=0,faim=0,refus=0
  function ajouter(){
    const i=Math.random()*4|0,s=F[i][2],x=(Math.random()<.5?-1:1)*(.33+Math.random()*.16),q=k.group(k.props,x,Y+.12+Math.random()*.1,-.36-Math.random()*.1)
    forme(q,i,F[i][3],0,0,0,s);const t=visage(k,q,0,.004,s*.92,.013)
    const o=j.jouet(q,{demi:i===1?[s]:[s,s,s],type:i===1?'boule':'boite',masse:.12,nom:pick(['plastique','bois']),prise(){t.humeur('oh',.6);bruit('hihi',.4,q.position.x)}})
    o.forme=i;o.tete=t
  }
  for(let i=0;i<6;i++)ajouter()
  k.msg('Donne à Glouton la bonne forme, dans le bon trou')
  k.tick=dt=>{
    j.tick(dt);f.tick(dt);v.tick(dt,main(k));refus-=dt;faim+=dt
    for(const o of [...j.liste]){
      o.tete?.tick(dt,main(k))
      const p=o.g.position,i=trous.findIndex(t=>p.distanceTo(t.p)<.062)
      if(i<0||o.forme==null)continue
      if(i===o.forme){
        j.enlever(o);score++;faim=0;bruit('pop',.7,p.x);setTimeout(()=>k.alive&&bruit(score%5?'bravo':'fete',.5,p.x),140)
        f.eclat(trous[i].p,{nombre:score%5?18:60,couleur:score%5?F[i][3]:undefined});v.humeur('rire',1.2);ajouter()
        if(score%5===0)setTimeout(()=>k.alive&&bruit('prout',.6),700)
      }else if(refus<=0){
        refus=.8;v.humeur('triste',.9);bruit('boing',.5,p.x)
        const h=o.main;if(h)j.lacher(h,true)
        o.corps.velocity.set((Math.random()-.5)*1.2,1.5,1.1)
      }
    }
    if(faim>9){faim=0;v.humeur('oh',1.2);bruit('grouik',.5)}
    k.msg('Glouton a mangé '+score+(score>1?' formes':' forme')+(score&&score%5===0?' · Oups, un petit gaz !':''))
  }
}

/* Boîtes à surprises : soulever les couvercles, retrouver les paires. */
function surprises(k){
  const j=jouets(k),f=confettis(k),Y=-.48,E={}
  j.table({l:.96,p:.68,y:Y,z:-.56,couleur:0xffd6ec,bord:0x9b6bff})
  const betes=[['meuh',0xffffff],['beee',0xf7ecd9],['couac',0xffd93d],['cocorico',0xff7f6b],['ouaf',0xc58b5a],['miaou',0xffa94d],['grouik',0xffa6c1],['trompette',0x9fb4c9]]
  let ouvertes=[],trouvees=0,essais=0,t=0
  // À plusieurs : chacun son tour, et une paire trouvée fait rejouer. L'ami d'en face voit les boîtes de son côté.
  const D=k.duo,envers=D&&D.moi===1?-1:1;let tour=0,points=D?Array(D.n).fill(0):[]
  D?.asseoir(enFace(-.565))
  const amoi=()=>!D||tour===D.moi
  const cases=mix([0,1,2,3,4,5,0,1,2,3,4,5]).map((b,i)=>{
    const x=(i%4-1.5)*.215*envers,z=-.565+((i/4|0)-1)*.205*envers,g=k.group(k.props,x,Y+.045,z),c=colors[(i*5)%6]
    k.box(g,c,0,0,0,.15,.09,.14);k.box(g,0xffffff,0,0,.0705,.022,.09,.002)
    const a=k.group(g,0,-.02,0);const col=betes[b][1]
    k.orb(a,col,0,0,0,.047)
    if(b<2||b>3)for(const s of [-1,1])k.orb(a,col,s*.034,.036,0,1).scale.set(b===5?.012:.017,b===7?.03:.022,.008)
    if(b===2||b===3)k.body(a,'cone',0xff8c1a,0,-.004,.053,.012,.03,.012).rotation.x=Math.PI/2
    if(b===3)for(let q=0;q<3;q++)k.orb(a,0xff2f4e,0,.05,-.012+q*.013,.011)
    if(b===6)k.disc(a,0xff7ba6,0,-.006,.047,.017,.012).rotation.x=Math.PI/2
    const v=visage(k,a,0,.008,.041,.013)
    const l=k.group(k.props,x,Y+.1,z);k.box(l,c,0,0,0,.165,.022,.155);k.orb(l,0xffd23f,0,.024,0,.017);k.box(l,0xffffff,0,.0,0,.024,.023,.157)
    k.fondre(g);k.fondre(a);k.fondre(l)
    const o={i,b,g,a,l,v,x,z,ouvre:0,but:0,fini:false,base:Y+.1}
    const go=()=>ouvrir(o);l.userData.action=go;return o
  })
  function ouvrir(o,recu){
    if(o.fini||o.but||ouvertes.length>1||!recu&&!amoi())return
    if(D&&!recu)D.envoyer('ouvre',o.i)
    o.but=1;ouvertes.push(o);bruit(betes[o.b][0],.6,o.x);o.v.humeur('rire',1)
    if(ouvertes.length===2){essais++;t=k.time+1.35}
  }
  D?.sur('ouvre',(i,qui)=>{if(qui===tour&&cases[i]){if(ouvertes.length===2)juger();ouvrir(cases[i],true)}})
  D?.etat(()=>({f:cases.filter(o=>o.fini).map(o=>o.i),tour,points,trouvees}),e=>{for(const i of e.f)Object.assign(cases[i],{fini:true,but:1});tour=e.tour;points=e.points;trouvees=e.trouvees})
  function juger(){
    const [a,b]=ouvertes
    if(a.b===b.b){a.fini=b.fini=true;trouvees++;if(D)points[tour]++;bruit(trouvees===6?'fete':'bravo');for(const o of ouvertes)f.eclat(o.g.position,{nombre:trouvees===6?45:16})}
    else{for(const o of ouvertes)o.but=0;bruit('oups',.4);if(D)do tour=(tour+1)%D.n;while(!D.present(tour))}
    ouvertes=[]
  }
  k.msg('Soulève deux couvercles et trouve les animaux pareils')
  k.tick=dt=>{
    j.tick(dt);f.tick(dt)
    for(const h of j.mains){
      if(!h.vue)continue
      if(h.ferme&&!h.couvercle&&!h.avantCouv&&amoi()){const o=cases.find(o=>!o.but&&!o.fini&&h.p.distanceTo(E.p?.set(o.x,o.base+.02,o.z)||(E.p=new k.T.Vector3(o.x,o.base+.02,o.z)))<.085);if(o&&ouvertes.length<2){h.couvercle={o,y:h.p.y};k.mains.sentir(h,.35,30,'prendre')}}
      h.avantCouv=h.ferme
      if(!h.ferme)h.couvercle=null
      // Le couvercle suit la main; passé cinq centimètres, l'animal bondit.
      if(h.couvercle){const {o,y}=h.couvercle,d=h.p.y-y;if(!o.but)o.ouvre=borne(d/.14,0,1);if(d>.05){ouvrir(o);k.mains.sentir(h,.6,50);h.couvercle=null}}
    }
    if(ouvertes.length===2&&k.time>t)juger()
    for(const o of cases){
      const tenu=j.mains.some(h=>h.couvercle?.o===o)
      if(!tenu||o.but)o.ouvre+=(o.but-o.ouvre)*Math.min(1,dt*9)
      o.l.position.set(o.x,o.base+o.ouvre*.13,o.z-o.ouvre*.06);o.l.rotation.x=-o.ouvre*1.1
      o.a.position.y=-.02+o.ouvre*.115+(o.fini?Math.abs(Math.sin(k.time*5+o.i))*.035:0);o.a.rotation.y=o.fini?Math.sin(k.time*4+o.i)*.6:0
      o.v.tick(dt,main(k))
    }
    if(D){const m=Math.max(...points),g=points.map((p,i)=>p===m?i:-1).filter(i=>i>=0);k.msg((trouvees===6?(g.length>1?'Égalité !':g[0]===D.moi?'Bravo, tu gagnes !':D.nom(g[0])+' gagne !'):amoi()?'À toi ! Soulève deux couvercles':'Au tour de : '+D.nom(tour))+' · '+points.map((p,i)=>D.nom(i)+' '+p).join(' · '));return}
    k.msg(trouvees===6?'Bravo ! Toutes les paires en '+essais+' essais':'Paires trouvées · '+trouvees+' / 6')
  }
}

/* Jetons de lune : glisser son jeton dans la fente, contre Boulon. */
function jetons(k){
  const {T}=k,j=jouets(k),f=confettis(k),Y=-.5,S=.076,Z=-.62,X0=-3*S,BAS=Y+.075
  j.table({l:1.2,p:.56,y:Y,z:-.56,couleur:0xffe7a6,bord:0x2aa7a0})
  const g=k.group(k.props,0,0,Z),grille=Array(42).fill(0),pose=[]
  // La grille est faite de montants et d'anneaux : on voit les jetons tomber.
  for(let c=0;c<=7;c++)k.box(g,0x2d6cdf,(c-3.5)*S,BAS+2.5*S,0,.008,6*S,.04)
  for(let c=0;c<7;c++)for(let r=0;r<6;r++)for(const s of [-1,1])k.body(g,'cerceau',0x3f8bff,(c-3)*S,BAS+r*S,s*.017,.036,.036,.03)
  k.box(g,0x1f4fb0,0,BAS-.55*S,0,7.3*S,.02,.07);k.batch(g)
  const trappe=k.group(k.props,.42,Y+.02,Z+.1);k.box(trappe,0x7b2ff7,0,.01,0,.07,.02,.07);const levier=k.group(trappe,0,.02,0);k.disc(levier,0xdfe6ff,0,.06,0,.009,.12);k.orb(levier,0xff3860,0,.125,0,.024)
  const fleche=k.body(k.props,'cone',0xffe14d,0,BAS+6.5*S,Z,.022,.04,.022);fleche.rotation.x=Math.PI
  const boulon=k.group(k.props,0,BAS+5.2*S,Z-.42),vb=(k.orb(boulon,0xff429a,0,0,0,.12),k.orb(boulon,0x29205b,0,-.17,0,.09),k.orb(boulon,0x5bffef,0,.14,0,.02),visage(k,boulon,0,0,.105,.042))
  let tourMoi=true,quand=0,fini='',victoires=0
  // À deux : chacun d'un côté de la grille, qu'on voit donc à l'envers l'un de l'autre.
  const D=k.duo,moi=D?D.moi+1:1,XC=c=>D&&D.moi?-(X0+c*S):X0+c*S,colonne=x=>Math.round(((D&&D.moi?-x:x)-X0)/S);let partie=0
  if(D){D.asseoir(enFace(Z));boulon.visible=false;tourMoi=D.moi===D.tour%2}
  const commence=()=>!D||D.moi===(D.tour+partie)%2
  const jeton=(p,q)=>{const a=k.group(p);const d=k.disc(a,q===1?0xffcf33:0xff5b7f,0,0,0,.034,.014);d.rotation.x=Math.PI/2;k.body(a,'cerceau',q===1?0xffa400:0xd92b57,0,0,0,.025,.025,.055);return a}
  const pile=()=>{
    const a=jeton(k.props,moi);a.position.set(-.45+Math.random()*.05,Y+.05,-.42+Math.random()*.06)
    const o=j.jouet(a,{demi:[.034,.034,.01],masse:.06,nom:'plastique',portee:.07,place:{p:new T.Vector3(0,-.03,0)},prise(){vb.humeur('oh',.8)}});o.jeton=true
  }
  for(let i=0;i<3;i++)pile()
  const libre=c=>{for(let r=0;r<6;r++)if(!grille[r*7+c])return r;return -1}
  function gagne(q){
    for(let r=0;r<6;r++)for(let c=0;c<7;c++)for(const [x,y] of [[1,0],[0,1],[1,1],[-1,1]]){
      const l=[0,1,2,3].map(i=>[c+x*i,r+y*i])
      if(l.every(([a,b])=>a>=0&&a<7&&b<6&&grille[b*7+a]===q))return l.map(([a,b])=>b*7+a)
    }
  }
  function tomber(c,q){
    const r=libre(c);if(r<0||fini)return false
    grille[r*7+c]=q;const a=jeton(k.props,q);a.position.set(XC(c),BAS+6.2*S,Z);pose.push({a,i:r*7+c,y:BAS+r*S,v:0,q,la:false})
    const l=gagne(q)
    if(l){const g=q===moi;fini=g?'Bravo ! Quatre alignés':D?D.nom(1-D.moi)+' a gagné, coquin !':'Boulon a gagné, coquin !';if(g)victoires++;for(const p of pose)p.gagne=l.includes(p.i);setTimeout(()=>{if(k.alive){bruit(g?'fete':'rire');if(g)f.eclat({x:0,y:BAS+3*S,z:Z+.1},{nombre:60});vb.humeur(g?'triste':'rire',4)}},650)}
    else if(grille.every(Boolean))fini='Égalité !'
    return true
  }
  function robot(){
    const C=[0,1,2,3,4,5,6].filter(c=>libre(c)>=0),essai=q=>C.find(c=>{const i=libre(c)*7+c;grille[i]=q;const w=gagne(q);grille[i]=0;return w})
    let c=essai(2);if(c==null&&Math.random()<.85)c=essai(1);if(c==null)c=pick([...C,...C.filter(c=>c>1&&c<5)])
    tomber(c,2);vb.humeur('content');tourMoi=true
  }
  function vider(recu){
    if(!pose.length)return
    bruit('zip');bruit('pouet')
    for(const p of pose){const o=j.jouet(p.a,{demi:[.034,.034,.01],masse:.06,nom:'plastique',retour:false,delai:.8});o.corps.velocity.set((Math.random()-.5)*1.4,.6,.7+Math.random())}
    pose.length=0;grille.fill(0);fini='';partie++;tourMoi=commence()
    if(D&&recu!==true)D.publier()
  }
  levier.userData.action=()=>vider()
  D?.etat(()=>({grille:[...grille],partie,aqui:tourMoi?D.moi:1-D.moi}),e=>{
    if(e.partie!==partie){vider(true);partie=e.partie}
    e.grille.forEach((q,i)=>{if(q&&!grille[i])tomber(i%7,q)})
    tourMoi=e.aqui===D.moi;if(tourMoi&&!fini)bruit('pop',.4)
  })
  k.tick=dt=>{
    j.tick(dt);f.tick(dt);vb.tick(dt,main(k))
    let vu=false
    for(const o of [...j.liste]){
      if(!o.jeton)continue
      const p=o.g.position,c=colonne(p.x),dessus=c>=0&&c<7&&Math.abs(p.z-Z)<.085&&p.y>BAS+5.3*S&&p.y<BAS+8.6*S
      if(o.main&&dessus&&tourMoi&&!fini){vu=true;fleche.position.x=XC(c);if(o.col!==c){o.col=c;k.mains.sentir(o.main,.2,18,'effleure')}}
      if(!o.main&&dessus&&p.y<BAS+7.4*S||o.main&&dessus&&p.y<BAS+5.75*S){
        if(tourMoi&&!fini&&libre(c)>=0){j.enlever(o);tomber(c,moi);pile();tourMoi=false;quand=k.time+1.3;vb.humeur('oh');D?.publier()}
      }
    }
    fleche.visible=vu;fleche.position.y=BAS+6.35*S+Math.sin(k.time*8)*.008
    for(const p of pose){
      if(!p.la){p.v-=6*dt;p.a.position.y+=p.v*dt;if(p.a.position.y<=p.y){p.a.position.y=p.y;if(p.v<-.5){p.v*=-.28;bruit('plastique',.6,p.a.position.x)}else{p.la=true}}}
      p.a.rotation.z=p.gagne?Math.sin(k.time*7)*.35:0
    }
    if(!D&&!tourMoi&&!fini&&k.time>quand)robot()
    // Le levier se tire vers soi.
    let bras=0
    for(const h of j.mains)if(h.vue&&h.ferme&&!h.tient&&h.p.distanceTo({x:.42,y:Y+.15,z:Z+.12})<.12)bras=borne((h.p.z-(Z+.1))*9,0,1)
    levier.rotation.x+=(bras*.9-levier.rotation.x)*Math.min(1,dt*12)
    if(bras>.65&&!levier.ouvert){levier.ouvert=true;vider()}else if(!bras)levier.ouvert=false
    k.msg(fini?fini+' · tire le levier rouge':tourMoi?(D?'À toi ! ':'')+'Prends un jeton '+(moi===1?'jaune':'rose')+' et lâche-le au-dessus de la grille':D?D.nom(1-D.moi)+' réfléchit…':'Boulon réfléchit…')
  }
}

/* Coussins volants : un morpion qu'on lance. */
function coussins(k){
  const j=jouets(k,{gravite:6.2}),f=confettis(k),S=.3,Z=-1.42,Y=-.98
  const g=k.group(k.props,0,Y,Z);k.box(g,0xff9f43,0,-.04,0,1.02,.05,1.02)
  for(let i=0;i<9;i++)k.box(g,i%2?0xfff1cf:0xbdf0ff,(i%3-1)*S,-.01,((i/3|0)-1)*S,S*.95,.02,S*.95)
  j.mur(0,Y-.03,Z,1.02,.06,1.02,'mousse')
  j.table({l:.8,p:.26,y:-.5,z:-.42,couleur:0xffe08a,bord:0x35c486})
  const grille=Array(9).fill(null);let moi=true,quand=0,fini='',gagnes=0
  // À deux : grenouilles contre beignes, chacun de son côté du tapis.
  const D=k.duo,mien=D?D.moi+1:1,vu=i=>D&&D.moi?8-i:i;let partie=0
  if(D){D.asseoir(enFace(Z));moi=D.moi===D.tour%2}
  const commence=()=>!D||D.moi===(D.tour+partie)%2
  function grenouille(p){
    k.orb(p,0x55c94a,0,0,0,1).scale.set(.075,.034,.07);k.orb(p,0xd8f5b0,0,-.01,.02,1).scale.set(.055,.027,.05)
    for(const s of [-1,1]){k.orb(p,0x55c94a,s*.034,.034,.03,.021);k.orb(p,0x3fa738,s*.066,-.012,.03,1).scale.set(.028,.014,.022)}
    return visage(k,p,0,.024,.052,.02)
  }
  function beigne(p){const b=k.body(p,'beigne',0xf0b36a,0,0,0,.062,.062,.05);b.rotation.x=Math.PI/2;const c=k.body(p,'beigne',0xff6fae,0,.011,0,.061,.061,.043);c.rotation.x=Math.PI/2;for(let i=0;i<9;i++)k.box(p,colors[i%6],Math.cos(i*.7)*.062,.036,Math.sin(i*.7)*.062,.014,.005,.005).rotation.y=i;return visage(k,p,0,.016,.082,.014)}
  const pile=()=>{const a=k.group(k.props,(Math.random()-.5)*.5,-.44,-.42),t=mien===1?grenouille(a):beigne(a),o=j.jouet(a,{demi:[.07,.032,.062],masse:.16,nom:'mousse',portee:.075,amorti:.12,bas:-1.25,vole:true,prise(){bruit('couac',.5,a.position.x);t.humeur('oh',.7)},lache(h,v){if(v>.7)t.humeur('rire',1.2);j.aider(o,{y:Y+.05,min:{x:-S*1.2,z:Z-S*1.2},max:{x:S*1.2,z:Z+S*1.2},force:.92})},chute(){bruit('couac',.4)}});o.gre=t}
  for(let i=0;i<3;i++)pile()
  const lignes=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]]
  const ligne=q=>lignes.find(l=>l.every(i=>grille[i]?.q===q))
  function verifier(){
    for(const q of [1,2]){const l=ligne(q);if(l){const g=q===mien;fini=D?(g?'Bravo ! Trois en ligne':D.nom(1-D.moi)+' gagne cette fois !'):g?'Bravo ! Trois grenouilles':'Les beignes ont gagné !';l.forEach(i=>{grille[i].gagne=true});if(g)gagnes++;bruit(g?'fete':'rire');if(g)f.eclat({x:0,y:Y+.3,z:Z},{nombre:60});quand=k.time+3.6;return}}
    if(grille.every(Boolean)){fini='Égalité !';quand=k.time+3}
  }
  function robot(){
    const L=[...Array(9).keys()].filter(i=>!grille[i]),e=q=>L.find(i=>{grille[i]={q};const w=ligne(q);grille[i]=null;return w})
    let i=e(2);if(i==null&&Math.random()<.75)i=e(1);if(i==null)i=pick(L)
    poser(i,2);moi=true;verifier()
  }
  function poser(i,q){const n=vu(i),a=k.group(k.props,(n%3-1)*S,1.2,Z+((n/3|0)-1)*S),t=q===1?grenouille(a):beigne(a);grille[i]={q,a,t,v:0,y:Y+.035}}
  function balayer(){for(const c of grille)c?.a?.removeFromParent();grille.fill(null);fini='';partie++;moi=commence()}
  D?.etat(()=>({c:grille.map(x=>x?.q||0),partie,aqui:moi?D.moi:1-D.moi}),e=>{
    while(partie<e.partie)balayer()
    if(partie>e.partie)return
    e.c.forEach((q,i)=>{if(q&&!grille[i]){poser(i,q);bruit(q===1?'couac':'boing',.4)}});moi=e.aqui===D.moi;if(!fini)verifier()
  })
  k.tick=dt=>{
    j.tick(dt);f.tick(dt)
    for(const o of [...j.liste]){
      o.gre?.tick(dt,main(k));if(!o.gre||o.main||fini||!moi)continue
      const p=o.g.position,x=Math.round(p.x/S),z=Math.round((p.z-Z)/S)
      if(Math.abs(x)>1||Math.abs(z)>1||p.y>Y+.11||p.y<Y||o.corps.velocity.length()>.9)continue
      const i=vu((z+1)*3+x+1)
      if(grille[i]){if(grille[i].q!==mien&&!o.rejet){o.rejet=true;bruit('boing',.6,p.x);o.corps.velocity.set((Math.random()-.5),2.6,1.4);setTimeout(()=>{o.rejet=false},900)}continue}
      j.monde.removeBody(o.corps);j.liste.splice(j.liste.indexOf(o),1);o.g.quaternion.identity();o.g.position.set(x*S,Y+.035,Z+z*S);o.g.userData={}
      grille[i]={q:mien,a:o.g,t:o.gre,v:0,y:Y+.035};bruit('bravo',.4,p.x);bruit('couac',.4);f.eclat(o.g.position,{nombre:14,couleur:0x7be36b});pile();moi=false;quand=k.time+1;verifier();D?.publier()
    }
    for(const c of grille){if(!c?.a)continue;c.t.tick(dt,main(k));if(c.a.position.y>c.y){c.v-=5*dt;c.a.position.y=Math.max(c.y,c.a.position.y+c.v*dt);if(c.a.position.y===c.y)bruit('mousse',.6)}
      if(c.gagne){c.a.position.y=c.y+Math.abs(Math.sin(k.time*6))*.09;c.v=0;c.a.rotation.y+=dt*4}}
    if(fini&&k.time>quand)balayer()
    else if(!D&&!fini&&!moi&&k.time>quand)robot()
    k.msg(fini||(D?(moi?'À toi ! Lance '+(mien===1?'une grenouille':'un beigne'):'Au tour de : '+D.nom(1-D.moi))+' · trois en ligne · ':'Lance tes grenouilles et aligne-en trois · ')+gagnes+(gagnes>1?' victoires':' victoire'))
  }
}

/* Dés géants, mous et chatouilleux. */
function des(k){
  const {T}=k,j=jouets(k),f=confettis(k),Y=-.52,Z=-.6
  j.table({l:1.06,p:.72,y:Y,z:Z,couleur:0x36b37e,bord:0xffb547})
  for(const [x,z,l,p] of [[0,Z-.36,1.06,.03],[0,Z+.36,1.06,.03],[-.53,Z,.03,.72],[.53,Z,.03,.72]]){k.box(k.props,0xffb547,x,Y+.035,z,l,.07,p);j.mur(x,Y+.09,z,l,.18,p)}
  const pts={1:[[0,0]],2:[[-1,-1],[1,1]],3:[[-1,-1],[0,0],[1,1]],4:[[-1,-1],[1,1],[-1,1],[1,-1]],5:[[-1,-1],[1,1],[-1,1],[1,-1],[0,0]],6:[[-1,-1],[1,1],[-1,1],[1,-1],[-1,0],[1,0]]}
  const faces=[[1,[0,0,1]],[6,[0,0,-1]],[2,[0,1,0]],[5,[0,-1,0]],[3,[1,0,0]],[4,[-1,0,0]]]
  const FAMILLE=[['bois',0xff4d6d,.042,'clic'],['gelatine',0xb76bff,.05,'boing'],['plastique',0x2fb8ff,.036,'couine'],['mousse',0xffd23f,.066,'ronfle'],['metal',0xf4f7ff,.034,'eternue']]
  const liste=FAMILLE.map(([nom,c,s,cri],i)=>{
    const g=k.group(k.props,(i-2)*.18,Y+s+.01,Z+.12);k.box(g,c,0,0,0,s*2,s*2,s*2)
    for(const [n,d] of faces){const q=k.group(g);q.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),new T.Vector3(...d));for(const [x,y] of pts[n])k.orb(q,c===0xffd23f||c===0xf4f7ff?0x3a1430:0xffffff,x*s*.52,y*s*.52,s*.98,1).scale.set(s*.17,s*.17,s*.05)}
    const o=j.jouet(g,{demi:[s,s,s],masse:.05+s*2,nom,portee:.06,vole:true,bas:-1,prise(){bruit(cri,.6,g.position.x)},choc(v){if(v>1.4){o.ecrase=nom==='gelatine'||nom==='mousse'?.4:0}}})
    o.lu=0;return o
  })
  const normale=new T.Vector3();let total=0,etat='',calme=0,lance=false
  // À plusieurs : cinq manches, chacun son lancer. On voit rouler les dés de l'autre.
  const D=k.duo,MANCHES=5;let tour=0,manche=1,points=D?Array(D.n).fill(0):[],fin=false
  const amoi=()=>!D||!fin&&tour===D.moi
  if(D){
    D.asseoir(enFace(Z));D.montrer=()=>amoi()?liste.map(o=>o.g):[]
    D.etat(()=>({tour,manche,points,etat,fin}),(e,arrive)=>{({tour,manche,points,fin}=e);if(!arrive){etat=e.etat;bruit('piece');if(fin)bruit('fete');liste.forEach((o,i)=>{o.corps.wakeUp();o.corps.velocity.set(0,0,0);o.corps.position.set((i-2)*.18,Y+.09,Z+.12)})}})
  }
  const prime=c=>c>=5?50:c===4?20:c===3?10:0
  const lire=o=>{let m=-2,n=1;for(const [v,d] of faces){const y=normale.set(...d).applyQuaternion(o.g.quaternion).y;if(y>m){m=y;n=v}}return n}
  k.btn('Lancer pour moi',.0,.12,.5,()=>{if(!amoi())return;lance=true;liste.forEach(o=>{if(!o.main){o.corps.wakeUp();o.corps.velocity.set((Math.random()-.5)*2,2.6+Math.random(),(Math.random()-.5)*1.4);o.corps.angularVelocity.set(...[0,0,0].map(()=>(Math.random()-.5)*26))}});bruit('zip')},'#e0559b')
  k.tick=dt=>{
    if(!amoi())for(const h of j.mains)if(h.tient)j.lacher(h,true)
    j.tick(dt);f.tick(dt)
    if(D&&!amoi()){
      lance=false;calme=0
      liste.forEach((o,i)=>{if(D.objet(tour,i,o.g.position,o.g.quaternion)){o.corps.position.copy(o.g.position);o.corps.quaternion.copy(o.g.quaternion);o.corps.velocity.set(0,0,0);o.corps.angularVelocity.set(0,0,0)}})
      const m=Math.max(...points),g=points.indexOf(m)
      k.msg((fin?(points.filter(p=>p===m).length>1?'Égalité !':g===D.moi?'Bravo, tu gagnes !':D.nom(g)+' gagne !')+' · Rejouer pour la revanche':'Au tour de : '+D.nom(tour)+' · manche '+manche+' / '+MANCHES)+' · '+points.map((p,i)=>D.nom(i)+' '+p).join(' · '));return
    }
    const bouge=liste.some(o=>o.main||o.corps.velocity.length()>.06||o.corps.angularVelocity.length()>.2)
    if(bouge){calme=0;if(liste.some(o=>o.corps.velocity.length()>1))lance=true}else calme+=dt
    for(const o of liste)if(o.ecrase>0){o.ecrase-=dt;const e=Math.sin(o.ecrase*28)*o.ecrase*.5;o.g.scale.set(1+e,1-e,1+e)}
    if(lance&&calme>.35){
      lance=false;const n=liste.map(lire);total=n.reduce((a,b)=>a+b)
      const c=Math.max(...n.map(x=>n.filter(y=>y===x).length))
      etat=n.join(' + ')+' = '+total+(c>=5?' · CINQ PAREILS !':c===4?' · Quatre pareils !':c===3?' · Trois pareils !':'')
      bruit(c>=3?'fete':'piece');if(c>=3)f.eclat({x:0,y:Y+.3,z:Z},{nombre:60})
      if(D){points[tour]+=total+prime(c);do{tour++;if(tour>=D.n){tour=0;manche++}}while(!D.present(tour));if(manche>MANCHES){manche=MANCHES;fin=true}D.publier()}
    }
    k.msg(D?'À toi ! Ramasse les dés et lance-les · manche '+manche+' / '+MANCHES+' · '+points.map((p,i)=>D.nom(i)+' '+p).join(' · '):etat||'Ramasse les dés et lance-les sur la table')
  }
}

/* Le hamster rêveur : tenir le labyrinthe à deux mains. */
function hamster(k){
  const {T}=k,j=jouets(k),f=confettis(k),n=6,S=.085,plateau=k.group(k.props,0,-.28,-.5),base=new T.Vector3(0,-.28,-.5)
  const fond=k.group(plateau),W=n*S
  k.box(fond,0xffe1a8,0,-.012,0,W+.03,.02,W+.03)
  for(const s of [-1,1]){k.box(fond,0xff7a59,s*(W/2+.012),.015,0,.022,.05,W+.05);k.box(fond,0xff7a59,0,.015,s*(W/2+.012),W+.03,.05,.022);k.body(fond,'capsule',0x7b5cff,s*(W/2+.055),.004,0,.021,.035,.021).rotation.x=Math.PI/2;k.box(fond,0x7b5cff,s*(W/2+.036),.004,0,.03,.02,.1)}
  const murs=k.group(plateau),boule=k.group(plateau),bete=k.group(boule)
  const verre=new T.Mesh(new T.SphereGeometry(.027,20,14),new T.MeshStandardMaterial({color:0xbfeaff,transparent:true,opacity:.32,roughness:.1,depthWrite:false}));boule.add(verre)
  k.jeter=k.jeter||[];k.jeter.push(()=>{verre.geometry.dispose();verre.material.dispose()})
  k.orb(bete,0xe8a15c,0,-.003,0,.018);k.orb(bete,0xfff0dc,0,-.007,.007,.013);for(const s of [-1,1])k.orb(bete,0xc97f42,s*.011,.013,0,.006)
  const v=visage(k,bete,0,.002,.016,.007)
  const rayures=k.group(boule);k.body(rayures,'ring',0xff5b8d,0,0,0,.027,.027,.027)
  const fromage=k.group(plateau);k.body(fromage,'cone',0xffd23f,0,.018,0,.024,.034,.024);k.orb(fromage,0xffb300,.008,.02,.015,.005)
  let L,x,z,vx=0,vz=0,niveau=1,gagne=0,pris=null,rx=0,rz=0
  const at=i=>(i-(n-1)/2)*S
  function generer(){
    murs.clear()
    L=Array.from({length:n*n},()=>[1,1]) // mur à droite, mur en bas
    const vu=new Set([0]),pile=[0]
    while(pile.length){
      const c=pile.at(-1),cx=c%n,cy=c/n|0,v=[[1,0],[-1,0],[0,1],[0,-1]].map(([a,b])=>[cx+a,cy+b]).filter(([a,b])=>a>=0&&a<n&&b>=0&&b<n&&!vu.has(b*n+a))
      if(!v.length){pile.pop();continue}
      const [a,b]=pick(v),d=b*n+a
      if(a!==cx)L[Math.min(c,d)][0]=0;else L[Math.min(c,d)][1]=0
      vu.add(d);pile.push(d)
    }
    // Quelques passages de plus dans les premiers niveaux : plus facile pour les petits.
    for(let i=0;i<Math.max(0,9-niveau*2);i++){const c=Math.random()*n*n|0;if(c%n<n-1)L[c][0]=0;if(c/n<n-1)L[c][1]=0}
    L.forEach(([d,b],i)=>{
      const cx=i%n,cy=i/n|0
      if(d&&cx<n-1)k.box(murs,0x33b6a6,at(cx)+S/2,.014,at(cy),.01,.032,S+.008)
      if(b&&cy<n-1)k.box(murs,0x33b6a6,at(cx),.014,at(cy)+S/2,S+.008,.032,.01)
    })
    x=at(0);z=at(n-1);vx=vz=0;fromage.position.set(at(n-1),0,at(0))
  }
  generer()
  const R=.027,A=new T.Vector3(),B=new T.Vector3(),C=new T.Vector3(),M=new T.Matrix4(),Q=new T.Quaternion(),E=new T.Euler(),haut=new T.Vector3()
  function butte(px,pz){
    const lim=W/2-R;if(Math.abs(px)>lim||Math.abs(pz)>lim)return true
    const cx=borne(Math.round(px/S+(n-1)/2),0,n-1),cy=borne(Math.round(pz/S+(n-1)/2),0,n-1)
    for(let a=Math.max(0,cx-1);a<=Math.min(n-1,cx+1);a++)for(let b=Math.max(0,cy-1);b<=Math.min(n-1,cy+1);b++){
      const [d,q]=L[b*n+a]
      if(d&&a<n-1&&Math.abs(px-at(a)-S/2)<R+.004&&Math.abs(pz-at(b))<S/2+R*.6)return true
      if(q&&b<n-1&&Math.abs(pz-at(b)-S/2)<R+.004&&Math.abs(px-at(a))<S/2+R*.6)return true
    }
    return false
  }
  k.tick=(dt,dx,dy)=>{
    j.tick(dt);f.tick(dt);v.tick(dt,main(k))
    const T2=j.mains.map((h,i)=>{
      if(!h.vue)return null
      A.set((i?1:-1)*(W/2+.055),0,0);plateau.localToWorld(A);k.rig.worldToLocal(A)
      const d=h.p.distanceTo(A),pres=d<(h.anse?.3:.12)
      if(pres&&!h.anse&&!h.ferme&&!h.senti){h.senti=true;k.mains.sentir(h,.15,18)}else if(!pres)h.senti=false
      if(h.ferme&&pres&&!h.anse){h.anse=true;h.q0=h.q.clone();k.mains.sentir(h,.45,40,'prendre')}
      if(!h.ferme||!pres)h.anse=false
      h.occupe=pres;return h.anse?h:null
    })
    const [g,d]=T2;let bx=0,bz=0,suit=null
    if(g&&d){
      A.subVectors(d.p,g.p);bz=Math.atan2(A.y,Math.hypot(A.x,A.z))
      // L'avant-arrière vient des deux poignets.
      for(const h of [g,d]){Q.copy(h.q0).invert().premultiply(h.q);E.setFromQuaternion(Q,'YXZ');bx+=E.x/2}
      suit=C.addVectors(d.p,g.p).multiplyScalar(.5)
    }else if(g||d){const h=g||d;Q.copy(h.q0).invert().premultiply(h.q);E.setFromQuaternion(Q,'YXZ');bx=E.x;bz=E.z}
    else{bx=dy*.35;bz=-dx*.35}
    rx+=(borne(bx,-.55,.55)-rx)*Math.min(1,dt*14);rz+=(borne(bz,-.55,.55)-rz)*Math.min(1,dt*14)
    plateau.rotation.set(rx,0,rz);plateau.position.lerp(suit||base,Math.min(1,dt*(suit?18:4)))
    if(gagne>0){gagne-=dt;bete.position.y=Math.abs(Math.sin(k.time*9))*.02;if(gagne<=0){niveau++;bete.position.y=0;generer()}}
    else{
      vx=(vx-Math.sin(rz)*3.4*dt)*Math.exp(-.9*dt);vz=(vz+Math.sin(rx)*3.4*dt)*Math.exp(-.9*dt)
      const choc=s=>{if(Math.abs(s)>.16){bruit('plastique',Math.abs(s),x);for(const h of T2)if(h)k.mains.sentir(h,Math.min(.7,Math.abs(s)),30);if(Math.abs(s)>.42){v.humeur('oh',.6);bruit('couine',.3)}}}
      const m=2;for(let i=0;i<m;i++){const e=dt/m;if(butte(x+vx*e,z)){choc(vx);vx*=-.3}else x+=vx*e;if(butte(x,z+vz*e)){choc(vz);vz*=-.3}else z+=vz*e}
      const roule=Math.hypot(vx,vz)
      // On sent la boule rouler dans les mains.
      if(roule>.05&&k.time>(k.grain||0)){k.grain=k.time+.05;for(const h of T2)if(h)k.mains.vibrer(h,Math.min(.22,roule*.35),14)}
      A.set(vz,0,-vx);const l=A.length();if(l>.001){Q.setFromAxisAngle(A.divideScalar(l),l*dt/R);rayures.quaternion.premultiply(Q)}
      if(l>.03)bete.rotation.y+=Math.atan2(Math.sin(Math.atan2(vx,vz)-bete.rotation.y),Math.cos(Math.atan2(vx,vz)-bete.rotation.y))*Math.min(1,dt*6)
      if(Math.hypot(x-fromage.position.x,z-fromage.position.z)<.04){gagne=2.2;v.humeur('rire',2.2);bruit('fete');fromage.getWorldPosition(C);k.rig.worldToLocal(C);f.eclat(C,{nombre:50})}
    }
    boule.position.set(x,R,z);fromage.rotation.y+=dt*2
    k.msg(gagne>0?'Miam ! Le hamster a son fromage':'Prends les deux poignées mauves et penche · niveau '+niveau)
  }
  k.props.userData.vide=true
  plateau.userData.action=()=>{vx+=.1}
}

/* Petits monstres : deux pareils qu'on écrase ensemble en font un plus gros. */
function monstres(k){
  const {T}=k,j=jouets(k),f=confettis(k),Y=-.5,Z=-.58
  j.table({l:1.12,p:.62,y:Y,z:Z,couleur:0xd7f0ff,bord:0x5b8cff})
  for(const [x,z,l,p] of [[0,Z-.32,1.14,.02],[0,Z+.32,1.14,.02],[-.565,Z,.02,.64],[.565,Z,.02,.64]]){k.box(k.props,0x5b8cff,x,Y+.015,z,l,.03,p);j.mur(x,Y+.03,z,l,.06,p)}
  const C=[0x8be0a4,0x5ecbf5,0xffd166,0xff9f5a,0xff7096,0xc77dff,0x7b8cff,0x43d9b8,0xffe14d,0xff5b5b,0xffffff]
  let grand=2,score=0,prochain=0;const fusions=[]
  function monstre(v,p){
    const e=Math.log2(v),s=.03+e*.0032,g=k.group(k.props);g.position.copy(p);const c=C[(e-1)%C.length]
    k.box(g,c,0,0,0,s*2,s*2,s*2)
    for(const i of [-1,1]){if(e%3===0)k.body(g,'cone',0xffffff,i*s*.6,s*1.2,0,s*.22,s*.5,s*.22);else if(e%3===1)k.orb(g,c,i*s*.65,s*1.05,0,s*.32);else{k.disc(g,c,i*s*.4,s*1.25,0,s*.07,s*.6);k.orb(g,0xff5b8d,i*s*.4,s*1.6,0,s*.16)}k.orb(g,c,i*s*.55,-s*.98,s*.35,s*.28)}
    const t=visage(k,g,0,s*.28,s*1.01,s*.38);k.tag(g,v,0,-s*.55,s*1.03,s*1.3,s*.62,'#00000000',null,false,'#3a1430');k.tag(g,v,0,s*1.02,0,s*1.4,s*.9,'#00000000',null,true,'#3a1430')
    const o=j.jouet(g,{demi:[s,s,s],masse:.08+e*.03,nom:'gelatine',portee:.06,prise(){bruit(e%2?'hihi':'couine',.5,g.position.x);t.humeur('oh',.7)},choc(f,autre){if(autre?.valeur===v&&!o.pris&&!autre.pris&&v<4096&&(o.main||autre.main||f>.9)){o.pris=autre.pris=true;fusions.push([o,autre])}}})
    o.valeur=v;o.tete=t;o.gonfle=.01;return o
  }
  const spawn=()=>{const max=Math.max(2,...j.liste.map(o=>o.valeur)),e=Math.max(1,Math.floor(Math.random()*Math.max(1,Math.log2(max)-1.5))+1);monstre(2**Math.min(e,5),new T.Vector3((Math.random()-.5)*.8,Y+.32,Z-.12+(Math.random()-.5)*.3))}
  for(let i=0;i<6;i++)monstre(i<4?2:4,new T.Vector3((i-2.5)*.16,Y+.09,Z+(i%2-.5)*.26))
  k.tick=dt=>{
    j.tick(dt);f.tick(dt)
    for(const [a,b] of fusions.splice(0)){
      if(!a.actif||!b.actif)continue
      const h=a.main||b.main,p=a.g.position.clone().add(b.g.position).multiplyScalar(.5),v=a.valeur*2
      j.enlever(a);j.enlever(b);const m=monstre(v,p);score+=v;bruit('pop',.8,p.x);bruit(v>grand?'bravo':'boing',.6,p.x)
      f.eclat(p,{nombre:v>grand?40:16,couleur:v>grand?undefined:C[(Math.log2(v)-1)%C.length]});m.tete.humeur('rire',1.4)
      if(v>grand)grand=v
      if(h){k.mains.sentir(h,.9,90);j.prendre(m,h)}else m.corps.velocity.set(0,1.1,0)
      prochain=Math.min(prochain,k.time+.8)
    }
    if(j.liste.length<9&&k.time>prochain){prochain=k.time+1.7;spawn();bruit('pop',.3)}
    for(const o of j.liste){o.tete.tick(dt,main(k));o.gonfle+=(1-o.gonfle)*Math.min(1,dt*10);o.echelle=o.gonfle}
    k.msg('Prends deux monstres pareils et cogne-les ensemble · plus gros : '+grand+' · '+score+' points')
  }
}
