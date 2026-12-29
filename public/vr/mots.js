// Lettres en bois, champignons, coffre-fort et grosses sonnettes : les jeux de mots et de questions refaits pour les mains.
import {enRang} from './duo.js'
import {pick,mix,colors} from './kit.js'
import {jouets,visage,confettis} from './jouets.js'
import {pions,meuble,yeux,bete,BETES,borne,au,premiere,tombe} from './prises.js'
import {bruit,dire} from './sons.js'
import {QUESTIONS} from './questions.js'
import {ENFANTS,DROLES,MOTS5,BALLON} from './mots-liste.js'
export function mots(k,id){return {wordle:cinq,hangman:montgolfiere,'speed-typing':champignons,typing:pyjama,'typing-challenge':tapis,'type-number-guessing':coffre,'speak-number-guessing':perroquet,quiz:sonnettes,'combien-de-oui':machine}[id](k)}

function bloc(k,p,ch,s=.036,couleur){
  const g=k.group(p),c=couleur??colors[ch.charCodeAt(0)%6];k.box(g,c,0,0,0,s*1.9,s*1.9,s*1.1);k.box(g,0xffffff,0,0,s*.555,s*1.62,s*1.62,s*.02);k.fondre(g,'lettre'+c+s)
  k.tag(g,ch,0,0,s*.585,s*1.5,s*1.5,'#00000000',null,false,'#2a1b4d');return g
}
// Un alphabet en bois sur un présentoir. Un coup de doigt suffit; on peut aussi prendre la lettre.
function alphabet(k,P,lettres,{y=-.42,z=-.42,par=9,s=.034,tape,depose,dispo}){
  const l=[...lettres],rangs=Math.ceil(l.length/par)
  meuble(k,{l:par*s*2.25+.06,p:.3,y:y-.05,z:z-.03,couleur:0xffe08a,bord:0xff7f50})
  return l.map((ch,i)=>{
    const r=i/par|0,n=Math.min(par,l.length-r*par),g=bloc(k,k.props,ch,s);g.position.set((i%par-(n-1)/2)*s*2.25,y+(rangs-1-r)*s*1.5,z-(rangs-1-r)*s*1.9);g.rotation.x=-.75
    const p=P.pion(g,{r:.036,ecartMax:.015,tape:()=>{if(!dispo||dispo(p))tape(ch,g)},depose:(p,h)=>{if(!depose||depose(ch,g.position,h)===false)return;g.position.copy(p.place).add({x:0,y:-.05,z:0})},dispo,prise(){bruit('bois',.5,g.position.x)}});p.ch=ch;return p
  })
}
function fentes(k,n,y,z,s=.04){
  const g=k.group(k.props,0,y,z);k.box(g,0xff9f6b,0,-s*1.15,-.005,n*s*2.3+.03,s*.3,s*1.9);k.fondre(g)
  return Array.from({length:n},(_,i)=>{const x=(i-(n-1)/2)*s*2.3,b=k.box(g,0xfff1cf,x,0,-.02,s*2,s*2,.006);return {x,g:null,b,p:new k.T.Vector3(x,y,z)}})
}

/* Cinq lettres : trouver le mot; les blocs se retournent quand on tire le levier. */
function cinq(k){
  const P=pions(k),f=confettis(k),Y=-.12,Z=-.62,s=.04;let mot=pick(MOTS5),jeu=[],essais=[],fini=0,bras=0
  const F=fentes(k,5,Y,Z,s),mur=k.group(k.props,0,0,0),etats={}
  const L=alphabet(k,P,'ABCDEFGHIJKLMNOPQRSTUVWXYZ',{tape:ajouter,depose:(ch,p)=>p.y>Y-.13&&p.z<Z+.17?ajouter(ch):false})
  const lev=k.group(k.props,.36,Y-.05,Z);k.box(lev,0x7b2ff7,0,-.03,0,.06,.05,.06);const tige=k.group(lev);k.disc(tige,0xdfe6ff,0,.06,0,.008,.12);k.orb(tige,0xff3860,0,.125,0,.025);lev.userData.action=valider
  k.tag(k.props,'Effacer',-.36,Y,Z,.14,.055,'#8a5a3c',()=>{const c=jeu.pop();if(c){c.g.removeFromParent();bruit('pop',.3)}})
  const hote=k.group(k.props,.62,.02,-.95);bete(k,hote,'renard',.11,true);k.fondre(hote);const v=visage(k,hote,0,.03,.095,.035)
  function ajouter(ch){if(fini||jeu.length===5)return;const o=F[jeu.length],g=bloc(k,k.props,ch,s);g.position.copy(o.p);jeu.push({ch,g});bruit('bois',.6,o.x);if(jeu.length===5)v.humeur('oh',1)}
  function valider(){
    bras=1;if(fini)return neuf()
    if(jeu.length<5){bruit('boing',.4);return}
    const m=jeu.map(o=>o.ch).join(''),reste=[...mot],etat=[...m].map((c,i)=>c===mot[i]?(reste[i]='',2):0);[...m].forEach((c,i)=>{const j=reste.indexOf(c);if(!etat[i]&&j>=0){etat[i]=1;reste[j]=''}})
    const n=essais.length;essais.push(m);jeu.forEach((o,i)=>{const C=[0xaab0c8,0xffb52e,0x35c46f][etat[i]];o.g.removeFromParent();const g=bloc(k,mur,o.ch,.026,C);g.position.copy(o.g.position);g.userData.but=[(i-2)*.064-.0,.3-n*.062,-1.02];g.userData.tour=k.time+i*.12;etats[o.ch]=Math.max(etats[o.ch]??-1,etat[i])});jeu=[]
    bruit('zip');if(m===mot){fini=1;bruit('fete');v.humeur('rire');f.eclat({x:0,y:.1,z:-.8},{nombre:90});dire('Bravo ! '+mot.toLowerCase())}
    else if(essais.length===6){fini=2;v.humeur('triste',2);bruit('oups');dire('C’était '+mot.toLowerCase())}
    else{const b=etat.filter(x=>x===2).length;v.humeur(b>2?'rire':b?'content':'oh',1.5);setTimeout(()=>k.alive&&bruit(b>2?'bravo':'hihi',.4),600)}
  }
  function neuf(){mot=pick(MOTS5.filter(m=>m!==mot));essais=[];fini=0;mur.clear();for(const c in etats)delete etats[c];v.humeur('content')}
  k.tick=dt=>{
    P.tick(dt);f.tick(dt);v.tick(dt,premiere(k));bras*=Math.exp(-5*dt);tige.rotation.x=bras*1.1
    for(const h of P.mains){const tire=h.vue&&h.ferme&&!h.tient&&h.p.distanceTo({x:.36,y:Y+.06,z:Z+.04})<.1;if(tire&&!h.levier)h.levier=h.p.clone();if(!tire&&!(h.levier&&h.ferme))h.levier=null;if(h.levier&&h.levier.z!==9&&h.p.z-h.levier.z>.05){h.levier.z=9;k.mains.sentir(h,.7,60);valider()}}
    for(const g of mur.children){const b=g.userData.but;if(k.time>g.userData.tour){g.position.lerp({x:b[0],y:b[1],z:b[2]},Math.min(1,dt*8));g.rotation.x=(1-Math.min(1,(k.time-g.userData.tour)*2))*6.28}}
    // Les lettres déjà essayées s'enfoncent : absentes, elles se font toutes petites.
    for(const p of L)p.echelle=etats[p.ch]===0?.62:etats[p.ch]===2?1.12:1
    k.msg(fini===1?'Bravo en '+essais.length+(essais.length>1?' essais':' essai')+' ! Tire le levier':fini?'C’était '+mot+' · tire le levier':'Un mot de 5 lettres, puis tire le levier · vert : bonne place · jaune : ailleurs')
  }
}

/* Montgolfière : chaque mauvaise lettre rapproche le cochon de la boue. */
function montgolfiere(k){
  const P=pions(k),f=confettis(k);let mot,indice,mises,fautes=0,fini=0,h=0,gagnes=0
  const b=k.group(k.props,-.53,0,-1.05);for(let i=0;i<8;i++)k.orb(b,i%2?0xffffff:0xff5b8d,Math.cos(i*.785)*.045,.2,Math.sin(i*.785)*.045,1).scale.set(.12,.17,.12);k.box(b,0xc98a4b,0,-.06,0,.11,.08,.1);for(const s of [-1,1])k.disc(b,0x8a5a3c,s*.05,.02,.04,.003,.12);k.fondre(b)
  const c=k.group(b,0,.012,.02);bete(k,c,'cochon',.05,true);k.fondre(c);const v=visage(k,c,0,.012,.043,.016)
  const boue=k.group(k.props,-.53,-.62,-1.05);k.disc(boue,0x6b4a2f,0,0,0,.26,.02);k.orb(boue,0x7d583a,.08,.01,.05,.05).scale.y=.012;k.fondre(boue)
  let rang=k.group(k.props);const L=alphabet(k,P,'ABCDEFGHIJKLMNOPQRSTUVWXYZ',{tape:essayer,depose:(ch,p)=>p.z<-.55?(essayer(ch),true):false,dispo:p=>!mises.has(p.ch)&&!fini})
  function ecrire(){rang.removeFromParent();rang=k.group(k.props,.12,-.02,-.95);k.tag(rang,indice,0,.1,0,.5,.07,'#ffffff',null,false,'#3a2a78');[...mot].forEach((ch,i)=>{const x=(i-(mot.length-1)/2)*.088;if(mises.has(ch)||fini){const g=bloc(k,rang,ch,.037,mises.has(ch)?0x7be3a5:0xffc0cb);g.position.x=x}else{k.box(rang,0xffffff,x,-.036,0,.07,.01,.03)}})}
  function neuf(){[mot,indice]=pick(BALLON.filter(m=>m[0]!==mot));mises=new Set();fautes=0;fini=0;v.humeur('content');ecrire()}
  function essayer(ch){
    if(mises.has(ch)||fini)return;mises.add(ch)
    if(mot.includes(ch)){bruit('bravo',.5);v.humeur('rire',.8);f.eclat({x:.1,y:.05,z:-.8},{nombre:10})}else{fautes++;bruit(fautes<6?'grouik':'splash',.8,-.4);v.humeur('oh',1)}
    if([...mot].every(c=>mises.has(c))){fini=k.time+4;gagnes++;bruit('fete');dire('Bravo ! '+mot.toLowerCase());f.eclat({x:-.4,y:.2,z:-1},{nombre:80});v.humeur('rire')}
    else if(fautes===6){fini=k.time+4.5;f.eclat({x:-.42,y:-.55,z:-1},{nombre:50,couleur:0x7d583a,taille:1.8});dire('C’était '+mot.toLowerCase());setTimeout(()=>k.alive&&bruit('rire',.6),700);v.humeur('rire')}
    ecrire()
  }
  neuf()
  k.tick=dt=>{P.tick(dt);f.tick(dt);v.tick(dt,premiere(k));const but=fini&&fautes<6?.45:-.07-fautes*.07;h+=(but-h)*Math.min(1,dt*2.2);b.position.y=h+Math.sin(k.time*1.4)*.014;b.rotation.z=Math.sin(k.time*1.1)*.05
    for(const p of L)p.echelle=mises.has(p.ch)?.55:1
    k.msg(fini?(fautes<6?'Sauvé ! Le cochon s’envole':'Splouch ! Le cochon adore la boue'):'Choisis des lettres pour garder le cochon au sec · '+(6-fautes)+' chances · '+gagnes+(gagnes>1?' mots':' mot'))}
}

/* Champignons chanteurs : taper les lettres du mot, dans l'ordre. */
function champignons(k){
  const {T}=k,j=jouets(k),f=confettis(k),Y=-.5;let mot,pas=0,score=0,reste=60,joue=false,fini=false,enseigne=k.group(k.props)
  const sol=k.group(k.props,0,Y,-.56);k.box(sol,0x7ed957,0,-.03,0,1,.06,.66);k.box(sol,0xa86a3d,0,-.12,0,.98,.13,.64);k.fondre(sol)
  const L=Array.from({length:9},(_,i)=>{const g=k.group(k.props,(i%3-1)*.27,Y,-.77+(i/3|0)*.21),c=k.group(g,0,.05,0);k.disc(c,0xfff2dc,0,0,0,.034,.1);k.orb(c,colors[i%6],0,.055,0,1).scale.set(.09,.055,.09);for(const [x,z] of [[.055,.03],[-.055,.03],[0,-.06]])k.orb(c,0xffffff,x,.09,z,.012);k.fondre(c);const v=visage(k,c,0,.0,.033,.013),o={i,g,c,v,ch:'',haut:0,but:1,mou:0};g.userData.action=()=>taper(o);return o})
  function lettres(){const a='AEIOURSTLNPCM';let l=[mot[pas],...[...mot].slice(pas+1)].slice(0,4);while(l.length<9){const c=pick([...a]);if(c!==mot[pas])l.push(c)}l=mix(l);if(!l.includes(mot[pas]))l[0]=mot[pas];L.forEach((o,i)=>{o.ch=l[i];o.t?.removeFromParent();o.t=k.tag(o.c,o.ch,0,.115,.0,.085,.085,'#00000000',null,true,'#ffffff');o.t.rotation.x=-1.05;o.t.position.set(0,.108,.035);o.haut=.3})}
  function afficher(){enseigne.removeFromParent();enseigne=k.group(k.props,0,.02,-1.0);[...mot].forEach((ch,i)=>{const g=bloc(k,enseigne,ch,.042,i<pas?0x7be3a5:i===pas?0xffe14d:0xffffff);g.position.set((i-(mot.length-1)/2)*.1,i===pas?.02:0,0)})}
  function neuf(){mot=pick(BALLON.filter(m=>m[0].length<7&&m[0]!==mot))[0];pas=0;afficher();lettres();dire(mot.toLowerCase())}
  function taper(o,h){
    if(fini||k.time-(o.der||-1)<.25)return;o.der=k.time;joue=true;o.mou=1;if(h)k.mains.sentir(h,.7,55)
    if(o.ch===mot[pas]){pas++;score+=2;bruit('tambour'+Math.min(3,pas-1),.8,o.g.position.x);o.v.humeur('rire',.8);f.eclat(o.g.position.clone().add({x:0,y:.15,z:0}),{nombre:10});if(pas===mot.length){score+=5;bruit('fete');f.eclat({x:0,y:.05,z:-.9},{nombre:50});for(const x of L)x.v.humeur('rire',1.5);neuf()}else{afficher();lettres()}}
    else{bruit(pick(['pouet','prout','boing']),.6,o.g.position.x);o.v.humeur('oh',.7)}
  }
  neuf();const P=new T.Vector3()
  k.tick=dt=>{
    j.tick(dt);f.tick(dt);if(joue&&!fini){reste-=dt;if(reste<=0){fini=true;bruit('fete');const b=k.tag(k.props,'Encore !',0,-.1,-.75,.34,.12,'#e0559b',()=>{b.removeFromParent();reste=60;score=0;fini=joue=false;neuf()})}}
    for(const o of L){o.haut+=(o.but-o.haut)*Math.min(1,dt*9);o.mou*=Math.exp(-6*dt);o.c.scale.set(o.haut*(1+o.mou*.35),o.haut*(1-o.mou*.5),o.haut*(1+o.mou*.35));o.c.rotation.z=Math.sin(k.time*2.2+o.i)*.07;o.v.tick(dt,premiere(k))
      for(const h of j.mains){if(!h.vue)continue;P.copy(o.g.position).setY(Y+.13);const {d,y}=tombe(h,P.x,P.z);h.champ??={};if(y>P.y+.05||d>.15)h.champ[o.i]=true;else if(y<P.y+.015&&d<.085&&h.champ[o.i]&&h.v.y<-.2){h.champ[o.i]=false;taper(o,h)}}}
    k.msg(fini?'Beau concert ! '+score+' points':'Tape les champignons pour écrire '+mot+' · '+(joue?Math.ceil(reste)+' s · ':'')+score+' points')
  }
}

/* L'alphabet en pyjama : écrire le nom d'un animal pour le réveiller. */
function pyjama(k){
  const P=pions(k),f=confettis(k),NOMS={VACHE:'vache',COCHON:'cochon',CANARD:'canard',GRENOUILLE:'grenouille',CHAT:'chat',CHIEN:'chien',SOURIS:'souris',LAPIN:'lapin',OURS:'ours',MOUTON:'mouton',COQ:'coq',RENARD:'renard',LION:'lion',POULE:'poule'}
  const ordre=mix(Object.keys(NOMS)).sort((a,b)=>Math.min(a.length,7)-Math.min(b.length,7));let n=0,mot,F=[],scene,tete,v,fini=0,rate=0,total=0
  meuble(k,{l:1.1,p:.34,y:-.47,z:-.42,couleur:0xd9ccff,bord:0x7b5cff});k.tag(k.props,'zzz',.22,.05,-.98,.12,.07,'#00000000',null,false,'#ffffff')
  function neuf(){
    while(P.liste.length)P.enlever(P.liste[0]);scene?.removeFromParent();scene=k.group(k.props);mot=ordre[n++%ordre.length];fini=0;rate=0
    const nom=NOMS[mot],lit=k.group(scene,0,-.2,-1.0);k.box(lit,0x7b5cff,0,-.12,0,.42,.1,.3);k.box(lit,0xffffff,0,-.055,0,.38,.05,.28);tete=k.group(scene,0,-.07,-.98);bete(k,tete,nom,.1,true);k.fondre(tete);v=visage(k,tete,0,nom==='grenouille'?.07:.022,nom==='grenouille'?.05:.08,.034);v.humeur('oh');const bon=k.group(tete,.0,.1,0);k.body(bon,'cone',0x5b8cff,0,.06,0,.06,.14,.06);k.orb(bon,0xffffff,0,.135,0,.02);k.fondre(bon)
    const s=Math.min(.04,.42/mot.length/1.15);F=[...mot].map((ch,i)=>{const x=(i-(mot.length-1)/2)*s*2.35,p=new k.T.Vector3(x,-.27,-.68);k.box(scene,0xfff1cf,x,-.27,-.69,s*2.05,s*2.05,.006);k.tag(scene,ch,x,-.27,-.685,s*1.5,s*1.5,'#00000000',null,false,'#d9b98a');return {ch,p,s,plein:false}})
    const l=mix([...mot,...mix([...'AEIOLMSTPR'].filter(c=>!mot.includes(c))).slice(0,3)]);l.forEach((ch,i)=>{const par=Math.ceil(l.length/2),r=i/par|0,g=bloc(k,k.props,ch,.036);g.position.set((i%par-(par-1)/2)*.105+au(-.012,.012),-.415,-.5+r*.115);g.rotation.set(-1.15,0,au(-.25,.25));P.pion(g,{r:.042,ecartMax:.015,tape:p=>placer(p,F.find(x=>!x.plein&&x.ch===ch)),prise(){bruit('hihi',.35,g.position.x)},depose(p){const c=F.find(x=>!x.plein&&p.g.position.distanceTo(x.p)<.085);if(c)placer(p,c.ch===ch?c:null)}}).ch=ch})
    dire('Réveille '+({VACHE:'la vache',GRENOUILLE:'la grenouille',SOURIS:'la souris',POULE:'la poule',OURS:'l’ours'}[mot]||'le '+mot.toLowerCase()))
  }
  function placer(p,c){
    if(fini)return
    if(!c){rate++;bruit('ronfle',.6);v.humeur('triste',.8);return}
    c.plein=true;p.fixe=true;p.vite=14;p.place.copy(c.p).add({x:0,y:0,z:.012});p.pose.identity();p.echelle=c.s/.036;bruit('bois',.7,c.p.x);f.eclat(c.p,{nombre:8})
    if(F.every(x=>x.plein)){fini=k.time+4.2;total++;setTimeout(()=>{if(k.alive){bruit(BETES[NOMS[mot]][0],1);bruit('fete');dire(mot.toLowerCase())}},300);v.humeur('rire');f.eclat({x:0,y:.1,z:-.9},{nombre:70})}
  }
  neuf()
  k.tick=dt=>{P.tick(dt);f.tick(dt);v.tick(dt,premiere(k));tete.position.y=fini?-.05+Math.abs(Math.sin(k.time*7))*.13:-.07+Math.sin(k.time*1.3)*.008;tete.rotation.z=fini?Math.sin(k.time*7)*.2:.12;if(fini&&k.time>fini)neuf()
    k.msg(fini?mot+' est bien réveillé !':'Place les lettres pour réveiller l’animal · '+total+(total>1?' réveillés':' réveillé'))}
}

/* Le tapis roulant : attraper la bonne lettre au passage. */
function tapis(k){
  const P=pions(k),f=confettis(k),Y=-.42,Z=-.5;let mot,pas=0,score=0,mots=0,prochain=0,vies=5,fini=false,chocs=0,ens=k.group(k.props)
  const t=k.group(k.props);k.box(t,0x3c4570,0,Y-.05,Z,1.3,.05,.17);for(const s of [-1,1])k.box(t,0xffc93c,0,Y-.03,Z+s*.095,1.32,.05,.02);k.box(t,0xff7f50,0,Y-.35,Z,1.2,.5,.1);k.fondre(t);const raies=Array.from({length:9},(_,i)=>k.box(k.props,0x58639a,i*.145-.6,Y-.024,Z,.05,.003,.165))
  const bac=k.group(k.props,0,-.17,-.86);k.box(bac,0x5b8cff,0,0,0,.42,.14,.2);k.box(bac,0x2b3f86,0,.071,0,.36,.004,.15);k.fondre(bac);const v=visage(k,bac,0,.005,.103,.034)
  function afficher(){ens.removeFromParent();ens=k.group(k.props,0,.08,-1.0);[...mot].forEach((ch,i)=>{bloc(k,ens,ch,.04,i<pas?0x7be3a5:i===pas?0xffe14d:0xffffff).position.set((i-(mot.length-1)/2)*.096,0,0)})}
  function neuf(){mot=pick(BALLON.filter(m=>m[0].length<8&&m[0]!==mot))[0];pas=0;afficher();dire(mot.toLowerCase())}
  function arriver(){
    const bas=Math.random()<.13,present=P.liste.some(p=>p.ch===mot[pas]&&p.g.position.x<.2),ch=bas?'':!present||Math.random()<.35?mot[pas]:pick([...'AEIOULMNPRSTC']);const g=bas?k.group(k.props):bloc(k,k.props,ch,.038);g.position.set(-.66,Y+.02,Z);g.rotation.x=-.9
    if(bas){k.body(g,'capsule',0xe9e2d0,0,.01,0,.024,.026,.022);k.orb(g,0xe9e2d0,.02,-.03,.014,1).scale.set(.036,.022,.022);k.box(g,0xff5b8d,0,.05,0,.05,.012,.046);k.orb(g,0x9be15d,-.02,0,.02,.01);k.fondre(g,'bas')}
    const p=P.pion(g,{r:.05,ecartMax:.015,place:null,tape:()=>jeter(p),prise(){p.libre=true;bruit(bas?'prout':'bois',.6,g.position.x)},depose(){g.position.z<-.6||g.position.distanceTo(bac.position)<.24?jeter(p):P.enlever(p)}});p.ch=ch;p.bas=bas
  }
  function jeter(p){
    if(p.jete||fini)return;p.jete=k.time+.3;p.fixe=true;p.place=bac.position.clone().add({x:0,y:.06,z:0});p.vite=10
    if(p.ch&&p.ch===mot[pas]){pas++;score+=3;bruit('piece',.6);v.humeur('rire',.8);if(pas===mot.length){mots++;score+=10;bruit('fete');f.eclat({x:0,y:.1,z:-.9},{nombre:50});neuf()}else afficher()}
    else{vies--;chocs=1;bruit(p.bas?'eternue':'oups',.7);v.humeur('triste',1);if(!vies){fini=true;const b=k.tag(k.props,'Encore !',0,-.0,-.75,.34,.12,'#e0559b',()=>{b.removeFromParent();vies=5;score=mots=0;fini=false;neuf()})}}
  }
  neuf()
  k.tick=dt=>{
    P.tick(dt);f.tick(dt);v.tick(dt,premiere(k));const vit=.13+Math.min(.17,mots*.018);chocs*=Math.exp(-5*dt);bac.rotation.z=Math.sin(k.time*40)*chocs*.1
    if(!fini&&(prochain-=dt)<0){prochain=.125/vit*1.05;arriver()}
    for(const r of raies){r.position.x+=vit*dt;if(r.position.x>.64)r.position.x-=1.3}
    for(const p of [...P.liste]){if(p.jete){if(k.time>p.jete)P.enlever(p);continue}if(p.main||p.vient||p.libre)continue;p.g.position.x+=vit*dt;if(p.g.position.x>.68){f.eclat(p.g.position,{nombre:2});P.enlever(p)}}
    k.msg(fini?'Le tapis s’arrête · '+mots+' mots · '+score+' points':'Attrape la lettre '+mot[pas]+' et jette-la dans le bac · '+'♥'.repeat(vies)+' · '+score+' points')
  }
}

/* Chaud, froid : tourner deux roulettes de coffre-fort. */
function coffre(k){
  const {T}=k,f=confettis(k),mains=k.mains?.cotes||[],Z=-.6;let cible=Math.random()*100|0,essais=0,fini=0,ouvre=0,note='Tourne les deux roulettes, puis la poignée',tresors=0
  const c=k.group(k.props,0,-.24,Z-.1);k.box(c,0x5b8cff,0,0,-.1,.64,.6,.2);k.box(c,0x3f6be0,0,-.31,-.1,.6,.04,.18);k.box(c,0x23305e,0,0,.001,.54,.5,.004);k.fondre(c);const dedans=k.group(c,0,-.05,.0);for(let i=0;i<12;i++)k.disc(dedans,0xffd23f,(i%4-1.5)*.08,-.15+(i/4|0)*.02,-.01+i%3*.006,.032,.012).rotation.x=.5;k.fondre(dedans)
  const porte=k.group(c,-.28,0,.02),p=k.group(porte,.28,0,0);const fond=k.group(p);k.box(fond,0x7fb0ff,0,0,0,.56,.52,.04);k.box(fond,0xffffff,0,-.235,.021,.5,.012,.004);k.fondre(fond);const v=visage(k,p,0,.15,.024,.05)
  const R=[-.13,.13].map((x,i)=>{const g=k.group(p,x,-.04,.045),r=k.group(g);k.disc(r,i?0xffc93c:0xff7ab8,0,0,0,.085,.04).rotation.x=Math.PI/2;for(let j=0;j<10;j++)k.box(r,0xffffff,Math.sin(j*.628)*.086,Math.cos(j*.628)*.086,.0,.014,.014,.044).rotation.z=-j*.628;k.fondre(r,'roulette'+i);const o={g,r,n:Math.random()*10|0,a:0,x,i,t:null};g.userData.action=()=>{o.n=(o.n+1)%10;o.a+=.628;ecrire(o)};return o})
  function ecrire(o){o.t?.removeFromParent();o.t=k.tag(o.g,o.n,0,0,.025,.09,.09,'#00000000',null,false,'#2a1b4d');bruit('clic',.5,o.x)}
  R.forEach(ecrire)
  const poignee=k.group(p,0,-.19,.04);k.box(poignee,0xffffff,0,0,.01,.2,.035,.03);for(const s of [-1,1])k.orb(poignee,0xff3860,s*.1,0,.012,.024);k.fondre(poignee);poignee.userData.action=essayer
  function essayer(){
    if(fini)return;const n=R[0].n*10+R[1].n,d=Math.abs(n-cible);essais++;poignee.tour=1
    if(!d){fini=k.time+5;tresors++;bruit('fete');v.humeur('rire');note='Ouvert en '+essais+(essais>1?' essais !':' essai !');dire('Bravo !');f.eclat({x:0,y:-.2,z:-.5},{nombre:90,couleur:0xffd23f});return}
    const t=d<4?'Ça brûle':d<10?'Très chaud':d<22?'Tiède':d<40?'Froid':'Brrr, glacé';note=n+' · '+t+' · '+(n<cible?'plus grand':'plus petit');dire(t+' ! '+(n<cible?'Plus grand':'Plus petit'));v.humeur(d<10?'rire':d<22?'content':d<40?'oh':'triste',2.5);c.froid=d>=22?1.4:0;bruit(d<10?'hihi':d<22?'boing':'eternue',.6)
  }
  const A=new T.Vector3(),q=new T.Quaternion(),E=new T.Euler()
  k.tick=dt=>{
    f.tick(dt);v.tick(dt,premiere(k));c.froid=Math.max(0,(c.froid||0)-dt);c.position.x=c.froid?Math.sin(k.time*46)*.006:0
    for(const h of mains){
      if(!h.vue){h.roue=null;continue}
      if(!h.ferme)h.roue=null
      for(const o of [...R,poignee]){const g=o.g||o;g.getWorldPosition(A);k.rig.worldToLocal(A);const d=h.p.distanceTo(A);if(d<.1){h.occupe=true;if(h.ferme&&!h.roue&&!h.avantRoue){h.roue=o;h.q0=h.q.clone();h.cran=0;k.mains.sentir(h,.4,30,'prendre')}}else if(h.roue===o&&d>.2)h.roue=null}
      h.avantRoue=h.ferme
      if(h.roue&&!fini){
        // Rotation autour de l'axe du coffre : c'est le poignet qui tourne, comme pour vrai.
        E.setFromQuaternion(q.copy(h.q0).invert().premultiply(h.q),'ZYX');const a=-E.z
        if(h.roue===poignee){poignee.tour=borne(Math.abs(a),0,1);if(Math.abs(a)>.7){h.roue=null;k.mains.sentir(h,.8,70);essayer()}}
        else{const cr=Math.trunc(a/.3);if(cr!==h.cran){h.roue.n=(h.roue.n+cr-h.cran+20)%10;h.roue.a+=(cr-h.cran)*.628;h.cran=cr;ecrire(h.roue);k.mains.sentir(h,.35,18)}}
      }
    }
    for(const o of R)o.r.rotation.z+=(-o.a-o.r.rotation.z)*Math.min(1,dt*16);poignee.tour=(poignee.tour||0)*Math.exp(-5*dt);poignee.rotation.z=-poignee.tour*1.2
    ouvre+=((fini?1:0)-ouvre)*Math.min(1,dt*3);porte.rotation.y=-ouvre*1.9
    if(fini&&k.time>fini){fini=0;essais=0;cible=Math.random()*100|0;note='Nouveau coffre !';v.humeur('content')}
    k.msg(note+' · trésors : '+tresors)
  }
}

/* Le perroquet distrait : dire le nombre dans le micro; il répète de travers. */
function perroquet(k){
  const j=jouets(k),f=confettis(k),Y=-.48;let cible=1+(Math.random()*20|0),max=20,essais=0,note='Prends le micro et dis un nombre de 1 à 20',mic=null,fini=0,saisi='',parle=0
  j.table({l:.8,p:.3,y:Y,z:-.46,couleur:0xffe08a,bord:0x35c486})
  const o=k.group(k.props,0,-.02,-1.05);k.orb(o,0x35d07f,0,-.12,0,1).scale.set(.1,.15,.09);k.orb(o,0xff4d6d,0,.07,0,.095);for(const s of [-1,1])k.orb(o,0x3fa9ff,s*.1,-.12,0,1).scale.set(.025,.11,.06);k.body(o,'cone',0xffc93c,0,.05,.105,.03,.07,.03).rotation.x=2;for(let i=-1;i<2;i++)k.body(o,'cone',[0xffc93c,0x3fa9ff,0xb76bff][i+1],i*.03,.18,0,.016,.08,.016).rotation.z=-i*.4;k.disc(o,0x8a5a3c,0,-.28,0,.2,.02);k.fondre(o);const v=visage(k,o,0,.09,.085,.03)
  const mg=k.group(k.props,.2,Y+.05,-.42);k.disc(mg,0x3a2a78,0,0,.02,.016,.13).rotation.x=Math.PI/2;k.orb(mg,0xdfe6ff,0,0,-.06,.032);k.body(mg,'cerceau',0xff5b8d,0,0,-.04,.026,.026,.03);const m=j.jouet(mg,{demi:[.032,.032,.08],masse:.15,nom:'plastique',portee:.08,place:{p:new k.T.Vector3()},prise:ecouter,lache:()=>{try{mic?.stop()}catch{/* déjà arrêté */}}})
  const S=globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition
  function ecouter(){
    if(!S){note='Pas d’écoute ici · appuie sur les chiffres';return}
    if(mic)return
    try{mic=new S();mic.lang='fr-CA';mic.maxAlternatives=4;mic.onresult=e=>{const t=[...e.results[0]].map(x=>x.transcript).join(' '),n=nombre(t);if(n)deviner(n);else{note='Hein ? « '+e.results[0][0].transcript.slice(0,24)+' »';bruit('couac');v.humeur('oh',1.5)}};mic.onend=()=>{mic=null};mic.onerror=()=>{note='Je n’entends rien · les chiffres marchent aussi'};mic.start();note='Je t’écoute…';v.humeur('oh',2)}catch{mic=null;note='Je n’entends rien · les chiffres marchent aussi'}
  }
  const M=['un','deux','trois','quatre','cinq','six','sept','huit','neuf','dix','onze','douze','treize','quatorze','quinze','seize','dix-sept','dix-huit','dix-neuf','vingt'],nombre=t=>{const d=/\d+/.exec(t);if(d)return +d[0];for(let i=19;i>=0;i--)if(t.toLowerCase().replace(/ /g,'-').includes(M[i]))return i+1;return 0}
  function deviner(n){
    if(fini||n<1||n>max)return;essais++;saisi='';parle=1
    const faux=pick(['patate','chaussette','spaghetti','moustache','cornichon','pantoufle'])
    if(n===cible){fini=k.time+4.5;note='Oui ! C’était '+n+', en '+essais+(essais>1?' essais':' essai');bruit('fete');v.humeur('rire');dire('Bravo ! '+n+' !');f.eclat(o.position,{nombre:80})}
    else{note='« '+faux+' » ? Non ! Plus '+(n<cible?'grand':'petit')+' que '+n;dire(faux+' ? Euh, non ! Plus '+(n<cible?'grand':'petit')+' que '+n);bruit('couac',.7);v.humeur('rire',1.4)}
  }
  for(let i=0;i<20;i++){const n=i+1;k.tag(k.props,n,(i%10-4.5)*.074,Y+.012,-.53+(i/10|0)*.074,.066,.066,['#e0559b','#3f6be0','#17956b','#b4650f'][(i+(i/10|0))%4],()=>deviner(n),true)}
  k.dispose=()=>{try{mic?.abort()}catch{/* déjà arrêté */}}
  k.tick=dt=>{j.tick(dt);f.tick(dt);v.tick(dt,m.main?mg.position:premiere(k));parle*=Math.exp(-2*dt);o.rotation.z=Math.sin(k.time*2)*.06+Math.sin(k.time*20)*.1*parle;o.position.y=-.02+Math.abs(Math.sin(k.time*(fini?9:2)))*(fini?.08:.01);if(fini&&k.time>fini){fini=0;essais=0;cible=1+(Math.random()*max|0);note='J’ai un nouveau nombre en tête, de 1 à '+max}k.msg(note)}
}

/* La bonne idée : quatre grosses sonnettes, et une tarte pour Boulon. */
function sonnettes(k){
  const {T}=k,f=confettis(k),mains=k.mains?.cotes||[],Y=-.44;let enfants=true,serie=[],q,ordre=[],n=0,score=0,attente=0,juste=false,panneaux=k.group(k.props)
  meuble(k,{l:1.2,p:.3,y:Y,z:-.5,couleur:0xfff0c2,bord:0x5b8cff});const C=[0xff4d6d,0x3fa9ff,0xffc93c,0x35c46f]
  const B=C.map((c,i)=>{const g=k.group(k.props,(i-1.5)*.29,Y+.012,-.46);k.disc(g,0x3a2a78,0,0,0,.082,.024);const d=k.orb(g,c,0,.012,0,1);d.scale.set(.068,.055,.068);const o={i,g,d,mou:0};g.userData.action=()=>sonner(o);return o})
  const boulon=k.group(k.props,0,.0,-1.15);k.orb(boulon,0xff429a,0,0,0,.14);k.orb(boulon,0x29205b,0,-.19,0,.1);k.orb(boulon,0x5bffef,0,.165,0,.022);k.fondre(boulon);const v=visage(k,boulon,0,.01,.122,.048),tarte=k.group(boulon,0,-.01,.17);for(const [x,y,r] of [[0,0,.09],[.06,.05,.05],[-.06,.04,.05],[.04,-.07,.045],[-.05,-.06,.05]])k.orb(tarte,0xffffff,x,y,0,1).scale.set(r,r,.035);k.orb(tarte,0xff3b5c,0,.03,.035,.018);k.fondre(tarte);tarte.visible=false
  // À plusieurs : la première bonne sonnette gagne le point. L'arbitre reçoit les coups et tranche.
  const D=k.duo;let E=null,points=D?Array(D.n).fill(0):[]
  function afficher(){panneaux.removeFromParent();panneaux=k.group(k.props);tarte.visible=false;if(!q)return;ordre.forEach((a,i)=>k.tag(panneaux,q.answers[a],(i-1.5)*.29,Y+.17,-.56,.27,.085,'#ffffff',null,false,'#2a1b4d'));dire(q.text)}
  function ouvrirManche(){q=serie[n]||null;ordre=q?mix(q.answers.map((_,i)=>i)):[];E={q,ordre,n,points,faux:[],gagnant:-1,montre:false,total:serie.length};attente=0;afficher();D.publier()}
  function trancher(x,qui){
    if(!E||!D.arbitre)return
    if(x?.neuf){neuf();return}
    if(!E.q||E.montre||x?.n!==E.n||E.faux.includes(qui))return
    if(E.ordre[x.i]===E.q.correct){points[qui]++;E={...E,points,gagnant:qui,montre:true}}
    else{const faux=[...E.faux,qui];E={...E,faux,montre:joueursLa().every(i=>faux.includes(i))}}
    reagir();D.publier()
  }
  const joueursLa=()=>Array.from({length:D.n},(_,i)=>i).filter(i=>D.present(i))
  function reagir(){
    if(E.montre&&!attente){attente=k.time+(E.gagnant>=0?2.6:4);juste=E.gagnant===D.moi
      if(E.gagnant>=0){bruit(juste?'bravo':'pop');v.humeur('rire',1.8);if(juste)f.eclat({x:0,y:-.1,z:-.6},{nombre:40})}else{tarte.visible=true;bruit('splash');v.humeur('oh',2)}}
  }
  if(D){
    D.asseoir((i=>s=>enRang(s,i))(D.moi));D.sur('sonne',trancher)
    D.etat(()=>E,(e)=>{const change=!E||e.n!==E.n||!E.q!==!e.q||e.n===0&&E.n===0&&JSON.stringify(e.ordre)!==JSON.stringify(E.ordre);const rate=!change&&e.faux.length>E.faux.length&&e.faux.at(-1)!==D.moi;E=e;q=e.q;ordre=e.ordre;n=e.n;points=e.points;if(change){attente=0;afficher()}else{if(rate)bruit('couine',.4);reagir()}})
  }
  function neuf(){serie=mix(enfants?ENFANTS.map(([text,a,b])=>({text,answers:a,correct:0,note:b})):QUESTIONS.map(x=>Array.isArray(x)?{text:x[2],answers:x[3],correct:x[4]}:x)).slice(0,D?8:12);n=score=0;if(D){points.fill(0);if(D.arbitre)ouvrirManche();return}poser()}
  function poser(){panneaux.removeFromParent();panneaux=k.group(k.props);tarte.visible=false;attente=0;q=serie[n];if(!q)return;ordre=mix(q.answers.map((_,i)=>i));ordre.forEach((a,i)=>k.tag(panneaux,q.answers[a],(i-1.5)*.29,Y+.17,-.56,.27,.085,'#ffffff',null,false,'#2a1b4d'));dire(q.text)}
  function sonner(o,h){
    if(k.time-(o.der||-1)<.35)return;o.der=k.time;o.mou=1;bruit('verre',.9,o.g.position.x);if(h)k.mains.sentir(h,.8,60)
    if(D){if(!E)return;if(!E.q)return D.demander('sonne',{neuf:true});if(E.montre||E.faux.includes(D.moi))return bruit('boing',.3);if(ordre[o.i]!==q.correct){bruit('splash');f.eclat(o.g.position,{nombre:20,couleur:0xffffff});if(!D.arbitre)E={...E,faux:[...E.faux,D.moi]}}D.demander('sonne',{n:E.n,i:o.i});return}
    if(!q){neuf();return}if(attente)return
    juste=ordre[o.i]===q.correct;attente=k.time+(juste?1.9:3.4)
    if(juste){score++;bruit('bravo');v.humeur('rire',1.8);f.eclat(o.g.position,{nombre:30,couleur:C[o.i]})}
    else{tarte.visible=true;bruit('splash');f.eclat({x:0,y:0,z:-.95},{nombre:40,couleur:0xffffff,taille:1.8});v.humeur('oh',2);setTimeout(()=>k.alive&&bruit('rire',.6),500);dire('La réponse : '+q.answers[q.correct])}
  }
  k.tag(k.props,'Enfants / Grands',0,Y+.005,-.33,.28,.045,'#3f6be0',()=>{if(D&&!D.arbitre)return bruit('boing',.3);enfants=!enfants;neuf()},true);if(!D?.repris)neuf()
  k.tick=dt=>{
    f.tick(dt);v.tick(dt,premiere(k));boulon.rotation.z=Math.sin(k.time*1.6)*.05;if(D){if(attente&&k.time>attente&&D.arbitre){n++;ouvrirManche();if(!q){bruit('fete');f.eclat({x:0,y:0,z:-.9},{nombre:90})}}}else if(attente&&k.time>attente){n++;poser();if(!q){bruit('fete');f.eclat({x:0,y:0,z:-.9},{nombre:90});dire('Terminé ! '+score+' bonnes réponses')}}
    for(const o of B){o.mou*=Math.exp(-9*dt);o.d.scale.y=.055*(1-o.mou*.6);const bon=attente&&q&&ordre[o.i]===q.correct;o.g.position.y=Y+.012+(bon?Math.abs(Math.sin(k.time*9))*.03:0)
      for(const h of mains){if(!h.vue)continue;const {d,y}=tombe(h,o.g.position.x,o.g.position.z);h.son??={};if(y>Y+.12||d>.13)h.son[o.i]=true;else if(y<Y+.075&&d<.085&&h.son[o.i]&&h.v.y<-.15){h.son[o.i]=false;sonner(o,h)}}}
    if(D){const t=points.map((p,i)=>D.nom(i)+' '+p).join(' · '),m=Math.max(...points),g=points.indexOf(m);k.msg((!E?'On prépare les questions…':!q?(points.filter(p=>p===m).length>1?'Égalité !':g===D.moi?'Tu gagnes le quiz !':D.nom(g)+' gagne le quiz !')+' Tape une sonnette pour rejouer':E.montre?(E.gagnant>=0?(E.gagnant===D.moi?'Bravo, le plus rapide !':D.nom(E.gagnant)+' a sonné en premier'):'La réponse : '+q.answers[q.correct]):E.faux.includes(D.moi)?'Oups ! Laisse sonner les autres':q.text)+' · '+t);return}
    k.msg(!q?score+' / '+serie.length+' ! Tape une sonnette pour rejouer':attente?(juste?'Bravo ! '+(q.note||''):'Réponse : '+q.answers[q.correct]):q.text)
  }
}

/* Oui, non, peut-être : une machine gourmande avale les votes et rote le total. */
function machine(k){
  const j=jouets(k,{gravite:6}),f=confettis(k),Y=-.48;let gens=3,etape='pari',pari=0,votes=[],n=0,score=0,quest=mix(DROLES),quand=0,tubes=k.group(k.props),nums=k.group(k.props),tire=0
  j.table({l:1,p:.28,y:Y,z:-.4,couleur:0xffd6ec,bord:0x35c486})
  const m=k.group(k.props,0,-.32,-.92);k.box(m,0x9b6bff,0,0,0,.5,.4,.3);k.body(m,'bol',0xffc93c,0,.34,.0,.17,.14,.17);k.body(m,'cerceau',0xffffff,0,.34,0,.17,.17,.12).rotation.x=Math.PI/2;for(const s of [-1,1])k.disc(m,0xffc93c,s*.19,-.24,0,.03,.1);k.fondre(m);const v=visage(k,m,0,.03,.155,.06)
  const lev=k.group(m,.3,0,.02);k.disc(lev,0xdfe6ff,0,.07,0,.01,.16);k.orb(lev,0xff3860,0,.16,0,.032);k.fondre(lev);lev.userData.action=reveler
  function boules(){for(const oui of [1,0])for(let i=j.liste.filter(o=>o.oui===oui).length;i<2;i++){const g=k.group(k.props,(oui?.22:-.22)+i*.1*(oui?1:-1),Y+.06,-.4);k.orb(g,oui?0x35d07f:0xff4d6d,0,0,0,.042);k.tag(g,oui?'OUI':'NON',0,.0,.043,.06,.035,'#00000000');const o=j.jouet(g,{type:'boule',demi:[.042],masse:.1,nom:'plastique',portee:.07,vole:true,fondre:false,prise(){bruit(oui?'hihi':'pouet',.3,g.position.x)},lache(){j.aider(o,{z:-.92,min:{x:-.08,y:.06},max:{x:.08,y:.18},force:.9})}});o.oui=oui}}
  boules()
  // À plusieurs casques : chacun parie et vote en secret. L'arbitre compte; seul le total sort de la machine.
  const D=k.duo;let E=null,secret={},vote=false
  const la=()=>Array.from({length:D.n},(_,i)=>i).filter(i=>D.present(i))
  const partager=e=>{recevoirE(e);D.publier()}
  function nouvelle(m){secret={};partager({quest:quest[m%quest.length],n:m,faits:[],fin:null,points:E?.points||Array(D.n).fill(0)})}
  function compter(x,qui){
    if(!E||!D.arbitre||x?.n!==E.n||E.fin||E.faits.includes(qui))return
    secret[qui]={oui:!!x.oui,pari:x.pari|0};const e={...E,faits:[...E.faits,qui]}
    if(la().every(i=>e.faits.includes(i))){const s=Object.entries(secret),c=s.filter(([,y])=>y.oui).length;e.points=[...e.points];const bons=[];for(const [i,y] of s)if(y.pari===c){e.points[i]++;bons.push(+i)}e.fin={c,n:s.length,bons}}
    partager(e)
  }
  function recevoirE(e){
    const nouveau=!E||e.n!==E.n;E=e
    if(nouveau){n=e.n;etape='pari';vote=false;votes=[];tubes.clear();gens=Math.max(2,la().length);chiffres();dire(e.quest)}
    if(e.fin&&etape!=='fin'){votes=Array.from({length:e.fin.n},(_,i)=>i<e.fin.c);etape='levier';gens=e.fin.n;reveler()}
  }
  if(D){D.asseoir((i=>s=>enRang(s,i))(D.moi));gens=D.n;D.sur('vote',compter);D.etat(()=>E,recevoirE)}
  function chiffres(){nums.removeFromParent();nums=k.group(k.props);if(etape!=='pari')return;for(let i=0;i<=gens;i++)k.tag(nums,i,(i-gens/2)*.12,Y+.012,-.32,.1,.09,'#5b3df5',()=>{pari=i;etape='votes';votes=[];bruit('bravo',.4);v.humeur('oh',1);chiffres();dire(D?'Lance ta boule en secret':'Joueur un, à toi')},true)}
  chiffres()
  if(D){if(D.arbitre&&!D.repris)nouvelle(0)}
  else k.tag(k.props,'Joueurs +',-.4,Y+.012,-.31,.14,.05,'#17756b',()=>{if(etape!=='pari')return;gens=gens%6+1;if(gens<2)gens=2;bruit('clic');chiffres()},true)
  const demander=()=>dire(quest[n%quest.length]);if(!D)demander()
  function voter(oui){if(D){vote=true;etape='attend';bruit('pop');bruit('grouik',.4);v.humeur('rire',.7);D.demander('vote',{n,oui,pari});return}votes.push(oui);bruit('pop');bruit('grouik',.4);v.humeur('rire',.7);if(votes.length===gens){etape='levier';dire('Tire le levier !')}else dire('Merci ! Passe le casque au joueur '+(votes.length+1))}
  function reveler(){
    tire=1;if(etape!=='levier'){bruit('boing',.3);return}
    const c=votes.filter(Boolean).length;etape='fin';quand=k.time+6;tubes.removeFromParent();tubes=k.group(k.props);bruit('prout',1);v.humeur('oh',1.2)
    votes.sort((a,b)=>b-a).forEach((x,i)=>{const o=k.orb(tubes,x?0x35d07f:0xff4d6d,(x?.38:-.38),-.38,-.9,.04);o.userData.y=-.36+(x?i:i-c)*.085;o.userData.t=k.time+.4+i*.35})
    setTimeout(()=>{if(!k.alive)return;if(D?E?.fin?.bons.includes(D.moi):c===pari){score++;bruit('fete');f.eclat({x:0,y:.1,z:-.8},{nombre:80});v.humeur('rire',3)}else{bruit('oups');v.humeur('triste',2)}dire(c+' oui !')},500+gens*350);f.eclat({x:0,y:.1,z:-.8},{nombre:16,couleur:0x9be15d})
  }
  k.tick=dt=>{
    j.tick(dt);f.tick(dt);v.tick(dt,j.liste.find(o=>o.main)?.g.position||premiere(k));tire*=Math.exp(-4*dt);lev.rotation.x=tire*1.1;m.rotation.z=etape==='levier'?Math.sin(k.time*18)*.012:0
    for(const o of [...j.liste]){const p=o.g.position;if(o.oui!=null&&!o.main&&etape==='votes'&&Math.hypot(p.x,p.z+.92)<.17&&p.y<.14&&p.y>-.17){j.enlever(o);voter(o.oui);boules()}}
    for(const o of tubes.children)if(k.time>o.userData.t)o.position.y+=(o.userData.y-o.position.y)*Math.min(1,dt*8);else o.position.y=-.6
    for(const h of j.mains){const pres=h.vue&&h.p.distanceTo({x:.3,y:-.17,z:-.88})<.13;if(pres&&h.ferme&&!h.lev){h.lev=h.p.z;k.mains.sentir(h,.4,30,'prendre')}if(!h.ferme)h.lev=null;if(h.lev!=null&&h.lev!==9&&h.p.z-h.lev>.05){h.lev=9;k.mains.sentir(h,.8,80);reveler()}}
    if(D){if(etape==='fin'&&k.time>quand&&D.arbitre)nouvelle(E.n+1)}
    else if(etape==='fin'&&k.time>quand){etape='pari';n++;tubes.clear();chiffres();demander()}
    if(D){const t=(E?.points||[]).map((p,i)=>D.nom(i)+' '+p).join(' · '),Q=E?.quest||'';k.msg((etape==='pari'?Q+' · combien de oui sur '+gens+' ?':etape==='votes'?'Lance ta boule OUI ou NON en secret · '+Q:etape==='attend'?'On attend les autres · '+(E?.faits.length||0)+' / '+gens:(E?.fin?.c??0)+' oui sur '+gens+' · tu avais dit '+pari)+(etape==='fin'?' · '+t:''));return}
    k.msg(etape==='pari'?quest[n%quest.length]+' · combien diront oui sur '+gens+' ?':etape==='votes'?'Joueur '+(votes.length+1)+' : lance ta boule en secret · '+quest[n%quest.length]:etape==='levier'?'Tire le levier rouge !':votes.filter(Boolean).length+' oui · tu avais dit '+pari+' · '+score+(score>1?' points':' point'))
  }
}
