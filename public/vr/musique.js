// Une petite musique originale par jeu : douce, joyeuse, enfantine, sans fichier audio.
// Changer un air : modifie sa ligne dans AIRS. Tout le reste est calculé.
import {contexte,busMusique,reglage} from './sons.js'

// titre · tempo · tonalité (note MIDI) · mode · temps par mesure · instrument · accompagnement · accords · graine
export const AIRS={
  'tower-blocks':['La valse du frigo',104,60,'majeur',3,'marimba','valse',0,11],
  tetris:['Les briques dansent',96,62,'majeur',4,'jouet','pompe',1,23],
  'fruit-slicer':['Salade tropicale',112,65,'majeur',4,'marimba','bossa',2,37],
  'whack-a-mole':['Taupe là',108,67,'mixo',4,'clarinette','pompe',3,41],
  'insect-catch':['Sieste des lucioles',76,64,'penta',4,'kalimba','arpege',4,53],
  'emoji-catcher':['Grimaces et sourires',100,69,'majeur',4,'siffleur','ukulele',5,67],
  archery:['La clairière',84,62,'lydien',4,'flute','harpe',6,71],
  'shape-clicker':['Rond, carré, étoile',92,60,'majeur',4,'boite','arpege',7,83],
  snatcher:['Pistache fait la sieste',88,66,'lydien',3,'boite','berceuse',8,97],
  'simon-says':['Le singe tambour',98,57,'penta',4,'kalimba','reggae',9,101],
  'rock-paper-scissors':['Trois petits gestes',106,63,'majeur',3,'jouet','valse',1,113],
  'dice-roll-simulator':['Roule, roule',94,65,'mixo',4,'ukulele','bossa',0,127],
  'tilting-maze':['Le hamster rêveur',80,67,'majeur',4,'harpe','berceuse',2,131],
  'connect-four':['Jetons de lune',86,58,'lydien',4,'kalimba','reggae',3,149],
  'tic-tac-toe':['Coussins volants',102,64,'majeur',4,'flute','pompe',4,157],
  'memory-card':['Boîtes à surprises',90,69,'majeur',3,'boite','harpe',5,163],
  breakout:['Le goûter des souris',110,61,'majeur',4,'jouet','ukulele',6,173],
  'ping-pong':['Le chat à la raquette',104,59,'mixo',4,'marimba','reggae',7,181],
  '2048':['Petits monstres doux',82,63,'penta',4,'clarinette','arpege',8,191],
  'candy-crush':['Berlingot',98,67,'majeur',3,'glock','valse',9,199],
  'sliding-puzzle':['Tout glisse',78,60,'lydien',4,'harpe','arpege',3,211],
  chess:['Le cavalier trotte',88,62,'dorien',4,'clarinette','marche',4,223],
  parchesi:['Le petit château',92,65,'dorien',3,'flute','harpe',7,227],
  'lutins-tannants':['Pas de lutin',92,64,'majeur',4,'glock','pompe',2,257],
  solitaire:['Thé au jardin',74,66,'majeur',3,'jouet','berceuse',6,233],
  sudoku:['Neuf nuages',70,64,'penta',4,'boite','berceuse',1,239],
  minesweeper:['La mouffette dort',80,57,'dorien',4,'marimba','bossa',5,251],
  quiz:['La bonne idée',100,60,'mixo',4,'siffleur','marche',2,257],
  'combien-de-oui':['Oui, non, peut-être',104,68,'majeur',4,'ukulele','reggae',8,263],
  heritier:['La tirelire',90,58,'majeur',4,'glock','pompe',9,269],
  poker:['Le renard rougit',84,59,'dorien',4,'kalimba','bossa',7,277],
  'pac-man':['Tour de planète',94,69,'lydien',4,'glock','arpege',0,281],
  snake:['Serpentin',96,62,'penta',3,'siffleur','ukulele',3,293],
  'crossy-road':['La poule voyage',108,64,'mixo',4,'jouet','marche',5,307],
  'doodle-jump':['De nuage en nuage',86,67,'lydien',3,'glock','valse',4,311],
  'flappy-bird':['Lunettes d’aviateur',98,65,'majeur',4,'flute','ukulele',1,331],
  wordle:['Cinq lettres',76,61,'majeur',4,'harpe','reggae',6,337],
  hangman:['Montgolfière',72,68,'lydien',3,'clarinette','berceuse',2,347],
  'speed-typing':['Champignons chanteurs',112,60,'penta',4,'marimba','marche',8,353],
  typing:['L’alphabet en pyjama',90,63,'majeur',4,'boite','ukulele',9,367],
  'typing-challenge':['Le tapis roulant',106,66,'mixo',4,'glock','bossa',3,379],
  'type-number-guessing':['Chaud, froid',84,58,'dorien',3,'kalimba','valse',0,389],
  'speak-number-guessing':['Le perroquet distrait',94,61,'mixo',3,'siffleur','harpe',4,397],
  // Les jeux qui ont leur propre page.
  'smash-50':['Sous-sol en fête',100,65,'majeur',4,'ukulele','pompe',5,401],
  mecafab:['L’atelier du dimanche',88,60,'lydien',4,'jouet','ukulele',7,409]
}
const MODES={majeur:[0,2,4,5,7,9,11],lydien:[0,2,4,6,7,9,11],mixo:[0,2,4,5,7,9,10],dorien:[0,2,3,5,7,9,10],penta:[0,2,4,5,7,9,11]}
// Degrés des accords, une mesure chacun : couplet puis refrain.
const ACCORDS=[
  ['0504 0540','3042 3044'],['0345 0340','5340 5344'],['0530 0540','3451 3404'],['0304 0540','4350 4354'],['0524 0540','3050 3154'],
  ['0353 0340','5043 5044'],['0143 0140','3514 3544'],['0205 3040','5234 5244'],['0405 3140','3405 3454'],['0350 3440','1450 1444']
].map(p=>p.map(s=>[...s.replace(' ','')].map(Number)))
// Figures rythmiques d'une mesure, en croches. Négatif : silence.
const RYTHMES={
  4:[[2,2,4],[3,1,2,2],[2,1,1,4],[4,2,2],[2,2,2,2],[1,1,2,4],[3,3,2],[2,-2,2,2],[1,2,1,4],[4,-1,1,2]],
  3:[[2,2,2],[4,2],[3,1,2],[2,1,1,2],[1,1,2,2],[2,4],[4,1,1],[2,-2,2]]
}
const hasard=n=>()=>{n|=0;n=n+0x6D2B79F5|0;let t=Math.imul(n^n>>>15,1|n);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
// Compose 32 mesures : couplet, couplet varié, refrain, couplet. Même jeu, même air, toujours.
export function composer(id){
  const [titre,tempo,base,mode,temps,instrument,style,suite,graine]=AIRS[id]
  const r=hasard(graine*7919),un=a=>a[Math.floor(r()*a.length)],gamme=MODES[mode],croches=temps*2
  const hauteur=d=>base+gamme[((d%7)+7)%7]+12*Math.floor(d/7)
  const permis=d=>mode!=='penta'||![3,6].includes(((d%7)+7)%7)
  function phrase(accords,haut){
    // Un motif de deux mesures revient sur d'autres accords : c'est ce qui se retient.
    const rythmes=[un(RYTHMES[temps]),un(RYTHMES[temps]),un(RYTHMES[temps])]
    const pas=Array.from({length:12},()=>un([-2,-1,-1,1,1,2,0,3,-3]))
    const notes=[];let d=haut
    accords.forEach((accord,m)=>{
      const fin=m%4===3,ry=m===7?[croches>6?4:2,croches>6?-4:4]:fin?rythmes[2]:rythmes[m%2]
      let t=0
      ry.forEach((duree,i)=>{
        if(duree<0){t-=duree;return}
        const temoin=t%(temps===4?4:6)===0
        if(m===7){d=[0,7].sort((a,b)=>Math.abs(a-d)-Math.abs(b-d))[0]}
        else if(temoin){
          // Temps fort : la note de l'accord la plus proche.
          const cible=d+pas[(m%2)*5+i]
          let mieux=99
          for(let q=-1;q<=8;q++)if([0,2,4].includes((((q-accord)%7)+7)%7)&&permis(q)&&Math.abs(q-cible)<Math.abs(mieux-cible))mieux=q
          d=mieux
        }else{
          d+=pas[(m%2)*5+i]>0?1:-1
          if(d>8)d-=3
          if(d<-1)d+=3
          while(!permis(d))d--
        }
        if(m<7||i===0)notes.push([m*croches+t,duree,hauteur(d)+12,temoin?1:.78])
        t+=duree
      })
    })
    return notes
  }
  const [couplet,refrain]=ACCORDS[suite]
  const a=phrase(couplet,2),b=phrase(refrain,5)
  const decale=(n,m,oct=0)=>n.map(([t,d,h,v])=>[t+m*croches,d,h+oct,v])
  // Au deuxième couplet, quelques notes sont ornées à la tierce.
  const orne=a.flatMap(([t,d,h,v])=>d>=4&&r()<.7?[[t,d,h,v],[t+d/2,d/2,h+(h%2?3:4),v*.5]]:[[t,d,h,v]])
  const melodie=[...a,...decale(orne,8),...decale(b,16),...decale(a,24)]
  // Rester dans un registre doux : jamais strident au casque.
  const milieu=melodie.map(n=>n[2]).sort((x,y)=>x-y)[melodie.length>>1]
  if(milieu>81||Math.max(...melodie.map(n=>n[2]))>92)for(const n of melodie)n[2]-=12
  const accords=[...couplet,...couplet,...refrain,...couplet]
  const fond=[]
  accords.forEach((c,m)=>{
    const t=m*croches,n=[c,c+2,c+4].map(d=>hauteur(d)-(c>3?12:0)),basse=n[0]-12,quinte=n[2]-12
    const mettre=(q,h,d,v)=>fond.push([t+q,d,h,v])
    if(style==='valse'){mettre(0,basse,3,.9);for(const q of [2,4])n.slice(1).forEach(h=>mettre(q,h,1.2,.4))}
    if(style==='pompe')for(const q of [0,4]){mettre(q,q?quinte:basse,1.6,.85);n.forEach(h=>mettre(q+2,h,.9,.32))}
    if(style==='marche')for(const q of [0,2,4,6])if(q%4)n.slice(1).forEach(h=>mettre(q,h,.8,.34));else mettre(q,q?quinte:basse,1.4,.8)
    if(style==='bossa'){mettre(0,basse,2.6,.85);mettre(3,quinte,1,.5);mettre(4,quinte,2.6,.7);for(const q of [0,3,6])n.forEach(h=>mettre(q,h,1.1,.28))}
    if(style==='reggae'){mettre(0,basse,2.4,.9);mettre(3,quinte,1,.55);for(const q of [2,6])n.forEach(h=>mettre(q,h,.7,.36))}
    if(style==='ukulele'){for(let q=0;q<croches;q+=temps===4?(q%4?1:2):2)n.forEach((h,i)=>mettre(q+i*.06,h,1.2,q%4?.24:.36));mettre(0,basse,3,.6)}
    if(style==='arpege'){[0,1,2,1,0,1,2,1].slice(0,croches).forEach((i,q)=>mettre(q,n[i],2,.42));mettre(0,basse,croches,.6)}
    if(style==='harpe'){[basse,quinte,n[0],n[1],n[2],n[1],n[0],quinte].slice(0,croches).forEach((h,q)=>mettre(q,h,3,.46))}
    if(style==='berceuse'){mettre(0,basse,croches,.75);n.forEach((h,i)=>mettre(croches/2+i*.08,h,croches/2,.36))}
  })
  const total=32*croches
  // Un grelot très léger garde le pas, sauf dans les airs les plus calmes.
  const grelot=['berceuse','harpe'].includes(style)?[]:Array.from({length:total/2},(_,i)=>[i*2+1,i%2?.5:.8]).filter(([t])=>t>=8*croches)
  return {titre,tempo,croche:30/tempo,instrument,style,total,melodie:melodie.sort((x,y)=>x[0]-y[0]),fond:fond.sort((x,y)=>x[0]-y[0]),grelot}
}
const hz=m=>440*2**((m-69)/12)
// partiels [rapport, volume, durée], attaque, longueur minimale, douceur (filtre)
const TIMBRES={
  boite:{p:[[1,1,1],[4,.16,.3],[6.3,.05,.12]],a:.003,l:1.5,f:5200},
  glock:{p:[[1,1,1],[2.76,.2,.35],[5.4,.07,.12]],a:.002,l:1.2,f:6000,o:0},
  marimba:{p:[[1,1,1],[3.9,.2,.16]],a:.004,l:.6,f:2600,o:-12},
  kalimba:{p:[[1,1,1],[2,.12,.6],[5.8,.08,.07]],a:.003,l:1,f:3200,o:-12},
  jouet:{p:[[1,1,1],[2,.35,.5],[3.02,.2,.3]],a:.003,l:.8,f:3000},
  harpe:{p:[[1,1,1],[2,.4,.6],[3,.14,.3]],a:.004,l:1.6,f:2600,o:-12},
  ukulele:{p:[[1,1,1],[2,.5,.5],[3,.24,.28],[4,.1,.2]],a:.003,l:.7,f:2400,o:-12},
  flute:{p:[[1,1,1],[2,.1,1]],a:.06,l:0,f:2600,tenue:1,vib:5},
  siffleur:{p:[[1,1,1]],a:.05,l:0,f:4000,tenue:1,vib:6},
  clarinette:{p:[[1,1,1],[3,.26,1],[5,.07,1]],a:.04,l:0,f:1800,tenue:1,vib:4.5,o:-12}
}
const FOND={valse:'jouet',pompe:'marimba',marche:'ukulele',bossa:'ukulele',reggae:'kalimba',ukulele:'ukulele',arpege:'harpe',harpe:'harpe',berceuse:'harpe'}
function jouerNote(A,vers,nom,h,t,d,v,grave){
  const s=TIMBRES[nom],f=hz(h+(grave?0:s.o??0)),long=Math.max(s.l,s.tenue?d:0)
  const g=A.createGain(),b=A.createBiquadFilter()
  b.type='lowpass';b.frequency.value=s.f;b.connect(g).connect(vers);g.gain.value=1
  for(const [k,vol,dur] of s.p){
    const o=A.createOscillator(),e=A.createGain(),fin=t+Math.max(.09,long*dur)
    o.frequency.value=f*k
    if(s.vib&&k===1&&d>.3){const l=A.createOscillator(),lg=A.createGain();l.frequency.value=s.vib;lg.gain.setValueAtTime(0,t);lg.gain.linearRampToValueAtTime(f*.007,t+.3);l.connect(lg).connect(o.frequency);l.start(t);l.stop(fin)}
    e.gain.setValueAtTime(0,t);e.gain.linearRampToValueAtTime(v*vol,t+s.a)
    if(s.tenue){e.gain.setValueAtTime(v*vol*.85,Math.max(t+s.a,fin-.09));e.gain.linearRampToValueAtTime(0,fin)}
    else e.gain.exponentialRampToValueAtTime(.0005,fin)
    o.connect(e).connect(b);o.start(t);o.stop(fin+.02)
  }
}
function secouer(A,vers,t,v){
  const o=A.createOscillator(),f=A.createBiquadFilter(),g=A.createGain()
  o.type='square';o.frequency.value=6200+Math.random()*900;f.type='highpass';f.frequency.value=6000
  g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0004,t+.05)
  o.connect(f).connect(g).connect(vers);o.start(t);o.stop(t+.06)
}
// Programme un morceau d'avance. avancer() est appelé à chaque image : le casque suspend parfois les minuteries.
export function lecteur(A,sortie,id){
  const air=composer(id),g=A.createGain()
  g.gain.setValueAtTime(0,A.currentTime);g.gain.linearRampToValueAtTime(1,A.currentTime+1.4);g.connect(sortie)
  let zero=A.currentTime+.25,im=0,jf=0,kg=0,fini=false
  const suite=(liste,i,limite,fn)=>{while(i<liste.length&&zero+liste[i][0]*air.croche<limite){fn(liste[i],zero+liste[i][0]*air.croche);i++}return i}
  return {air,avancer(marge=.45){
    if(fini)return
    // Après une pause du casque, on reprend maintenant au lieu de rattraper toutes les notes.
    const retard=A.currentTime-.05-(zero+Math.min(air.melodie[im]?.[0]??air.total,air.fond[jf]?.[0]??air.total)*air.croche)
    if(retard>.3)zero+=retard+.1
    const limite=A.currentTime+marge
    im=suite(air.melodie,im,limite,([,d,h,v],t)=>jouerNote(A,g,air.instrument,h,t,d*air.croche,.2*v))
    jf=suite(air.fond,jf,limite,([,d,h,v],t)=>jouerNote(A,g,FOND[air.style],h,t,d*air.croche,.1*v,true))
    kg=suite(air.grelot,kg,limite,([,v],t)=>secouer(A,g,t,.012*v))
    if(im===air.melodie.length&&jf===air.fond.length&&zero+air.total*air.croche<limite){zero+=air.total*air.croche;im=jf=kg=0}
  },arreter(){
    fini=true;const n=A.currentTime
    g.gain.cancelScheduledValues(n);g.gain.setValueAtTime(g.gain.value,n);g.gain.linearRampToValueAtTime(0,n+.6)
    setTimeout(()=>g.disconnect(),2500)
  }}
}
// ---------- Les vraies chansons de Nowis ----------
// Un jeu peut jouer une chanson enregistrée au lieu d'un petit air. Si elle ne charge pas, l'air du jeu prend le relais.
export const CHANSONS={'lutins-tannants':{url:'/vr/chansons/lutins.mp3',volume:.85}}
const ratees=new Set();let calage=null
function disque(A,sortie,id){
  if(!globalThis.Audio||!A.createMediaElementSource)return null
  const el=new Audio(CHANSONS[id].url),g=A.createGain();el.preload='auto';g.gain.value=CHANSONS[id].volume
  A.createMediaElementSource(el).connect(g).connect(sortie)
  let fini=false
  const rate=()=>{if(fini)return;ratees.add(id);if(en===moi){moi.arreter();en=null}}
  el.addEventListener('error',rate)
  // Musique coupée puis remise : la chanson reprend où le jeu est rendu.
  const debut=calage?.()||0;if(debut>.5)el.currentTime=debut
  el.play().catch(e=>{if(e?.name!=='AbortError')rate()})
  const moi={chanson:true,avancer(){},get temps(){return el.currentTime},get joue(){return !el.paused&&!el.ended&&el.currentTime>0},
    recommencer(){el.currentTime=0;el.play().catch(()=>{})},
    arreter(){fini=true;const n=A.currentTime;g.gain.cancelScheduledValues(n);g.gain.setValueAtTime(g.gain.value,n);g.gain.linearRampToValueAtTime(0,n+.5);setTimeout(()=>{el.pause();el.removeAttribute('src');el.load();g.disconnect()},700)}}
  return moi
}
/* La chanson en cours, pour qu'un jeu suive son rythme. */
export const chanson=()=>en?.chanson?en:null
/* Le jeu dit où il est rendu, en secondes. */
export const caler=f=>{calage=f}
let en,voulu
export const titreDe=id=>AIRS[id]?.[0]||''
export function mettre(id){if(voulu===id&&en)return;const c=calage;couper();calage=c;voulu=id;battre()}
export function couper(){calage=null;en?.arreter();en=null;voulu=null}
export function battre(){
  const A=contexte()
  if(en&&!reglage.musique){en.arreter();en=null}
  if(!A||A.state!=='running'||!reglage.musique||!AIRS[voulu])return
  en??=CHANSONS[voulu]&&!ratees.has(voulu)&&disque(A,busMusique(),voulu)||lecteur(A,busMusique(),voulu)
  en.avancer()
}
// Boulon parle ou un film joue : la musique se fait toute petite.
export function baisser(oui){
  const A=contexte(),b=busMusique()
  if(b)b.gain.setTargetAtTime(oui?.12:.5,A.currentTime,.25)
}
