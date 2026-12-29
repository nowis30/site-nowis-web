// Tous les bruits du salon sont fabriqués ici, sans fichier audio.
// La musique (musique.js) passe par le même contexte, sur son propre volume.
let A,effets,musique,souffleur
const lire=(cle,defaut)=>{try{return localStorage.getItem(cle)??defaut}catch{return defaut}}
const ecrire=(cle,v)=>{try{localStorage.setItem(cle,v)}catch{/* navigation privée */}}
export const reglage={musique:lire('nowis-vr-musique','1')!=='0'}
export const contexte=()=>A
export const busMusique=()=>musique
// À appeler dans un clic : les casques refusent le son autrement.
export function reveiller(){
  if(!A){
    const K=globalThis.AudioContext||globalThis.webkitAudioContext
    if(!K)return
    A=new K()
    const limite=A.createDynamicsCompressor();limite.connect(A.destination)
    effets=A.createGain();effets.gain.value=.62;effets.connect(limite)
    musique=A.createGain();musique.gain.value=.5;musique.connect(limite)
    souffleur=A.createBuffer(1,A.sampleRate,A.sampleRate)
    const d=souffleur.getChannelData(0)
    for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
  }
  if(A.state!=='running')A.resume().catch(()=>{})
}
export function choisirMusique(oui){reglage.musique=oui;ecrire('nowis-vr-musique',oui?'1':'0')}
function sortie(x){
  if(!A.createStereoPanner)return effets
  const p=A.createStereoPanner();p.pan.value=Math.max(-.8,Math.min(.8,x));p.connect(effets);return p
}
function note(o,f,d,{v=.3,t='sine',vers=f,q=0,a=.003}={}){
  const s=A.createOscillator(),g=A.createGain(),n=A.currentTime+q
  s.type=t;s.frequency.setValueAtTime(f,n);s.frequency.exponentialRampToValueAtTime(Math.max(20,vers),n+d)
  g.gain.setValueAtTime(0,n);g.gain.linearRampToValueAtTime(v,n+a);g.gain.exponentialRampToValueAtTime(.0008,n+d)
  s.connect(g).connect(o);s.start(n);s.stop(n+d+.02)
}
function souffle(o,f,d,{v=.3,large=1,q=0,a=.002,vers=f,type='bandpass'}={}){
  const s=A.createBufferSource(),b=A.createBiquadFilter(),g=A.createGain(),n=A.currentTime+q
  s.buffer=souffleur;s.loop=true;b.type=type;b.Q.value=large
  b.frequency.setValueAtTime(f,n);b.frequency.exponentialRampToValueAtTime(vers,n+d)
  g.gain.setValueAtTime(0,n);g.gain.linearRampToValueAtTime(v,n+a);g.gain.exponentialRampToValueAtTime(.0008,n+d)
  s.connect(b).connect(g).connect(o);s.start(n,Math.random()*.8);s.stop(n+d+.02)
}
// Une petite voix de dessin animé : une onde riche passée dans deux formants.
function voix(o,f,d,{v=.3,vers=f,q=0,bouche=[700,1200],tremble=0}={}){
  const s=A.createOscillator(),g=A.createGain(),n=A.currentTime+q
  s.type='sawtooth';s.frequency.setValueAtTime(f,n);s.frequency.exponentialRampToValueAtTime(vers,n+d)
  if(tremble){const l=A.createOscillator(),lg=A.createGain();l.frequency.value=tremble;lg.gain.value=f*.09;l.connect(lg).connect(s.frequency);l.start(n);l.stop(n+d)}
  g.gain.setValueAtTime(0,n);g.gain.linearRampToValueAtTime(v,n+.02);g.gain.setValueAtTime(v,n+d*.6);g.gain.exponentialRampToValueAtTime(.0008,n+d)
  for(const [i,c] of bouche.entries()){const b=A.createBiquadFilter();b.type='bandpass';b.Q.value=6;b.frequency.value=c;s.connect(b).connect(g);b.gain.value=i?.6:1}
  g.connect(o);s.start(n);s.stop(n+d+.03)
}
const au=(a,b)=>a+Math.random()*(b-a)
const B={
  // Les matières. f : force du coup, de 0 à 1.
  bois:(o,f)=>{note(o,au(300,360),.08,{v:.2+f*.4,vers:170,t:'triangle'});souffle(o,650,.04,{v:.15+f*.3})},
  metal:(o,f)=>{for(const h of [520,1243,2110])note(o,h*au(.98,1.02),.45,{v:.05+f*.09});souffle(o,3000,.03,{v:.1+f*.2})},
  mousse:(o,f)=>{note(o,150,.12,{v:.2+f*.3,vers:80});souffle(o,420,.09,{v:.12+f*.2,vers:200})},
  gelatine:(o,f)=>{note(o,140,.3,{v:.25+f*.3,vers:300});note(o,220,.22,{v:.12,vers:120,q:.12})},
  plastique:(o,f)=>{note(o,au(620,700),.05,{v:.14+f*.25,vers:420,t:'triangle'});souffle(o,1800,.025,{v:.1+f*.2})},
  carton:(o,f)=>{souffle(o,500,.08,{v:.2+f*.3,vers:240,large:.7});note(o,120,.06,{v:.15+f*.2})},
  verre:(o,f)=>{for(const h of [1650,2480,3710])note(o,h,.3,{v:.04+f*.06})},
  papier:(o,f)=>souffle(o,2600,.09,{v:.09+f*.12,vers:1500,large:.6}),
  // La main.
  effleure:o=>note(o,1100,.025,{v:.05,t:'triangle'}),
  prendre:o=>{note(o,420,.09,{v:.22,vers:760});souffle(o,1500,.03,{v:.07})},
  lacher:o=>note(o,620,.08,{v:.12,vers:380}),
  clic:o=>note(o,760,.05,{v:.15,vers:980,t:'triangle'}),
  zip:o=>{note(o,300,.16,{v:.14,vers:1400});souffle(o,900,.14,{v:.07,vers:3500})},
  fouet:o=>souffle(o,900,.12,{v:.24,vers:3600}),
  corde:o=>{note(o,170,.32,{v:.3,vers:150,t:'triangle'});souffle(o,1200,.12,{v:.16,vers:3000})},
  // Les réussites et les niaiseries.
  bravo:o=>[523,659,784,1047].forEach((f,i)=>note(o,f,.24,{v:.14,t:'triangle',q:i*.075})),
  fete:o=>{[523,659,784,1047,1319,1047,1568].forEach((f,i)=>note(o,f,.32,{v:.13,t:'triangle',q:i*.1}));souffle(o,4000,.5,{v:.08,q:.1})},
  piece:o=>{note(o,1175,.07,{v:.12,t:'triangle'});note(o,1568,.2,{v:.12,t:'triangle',q:.06})},
  oups:o=>{voix(o,330,.16,{vers:260,v:.3,bouche:[450,900]});voix(o,240,.2,{vers:300,v:.26,q:.19,bouche:[350,750]})},
  pouet:o=>{note(o,au(190,240),.24,{v:.17,t:'square',vers:150});note(o,310,.12,{v:.08,t:'sawtooth',vers:200,q:.02})},
  boing:o=>{note(o,150,.36,{v:.32,vers:520});note(o,300,.3,{v:.12,vers:170,q:.1,t:'triangle'})},
  couine:o=>{note(o,880,.12,{v:.14,vers:1500,t:'triangle'});note(o,1400,.12,{v:.12,vers:800,q:.12,t:'triangle'})},
  pop:o=>{note(o,240,.09,{v:.35,vers:920});souffle(o,2200,.025,{v:.14})},
  splash:o=>{souffle(o,1400,.22,{v:.3,vers:380,large:.6});for(let i=0;i<4;i++)note(o,au(500,1200),.06,{v:.07,vers:1600,q:.05+i*.045})},
  rire:o=>{const f=au(280,420);for(let i=0;i<5;i++)voix(o,f*(1+.08*(i%2))*(1-i*.02),.1,{q:i*.125,v:.3,vers:f*.86,bouche:[800,1300]})},
  hihi:o=>{for(let i=0;i<4;i++)voix(o,au(560,640),.075,{q:i*.1,v:.22,vers:520,bouche:[400,2300]})},
  aie:o=>voix(o,420,.3,{v:.3,vers:300,bouche:[850,1500]}),
  eternue:o=>{voix(o,300,.28,{v:.2,vers:460,bouche:[700,1200]});souffle(o,3200,.22,{v:.3,q:.32,vers:900})},
  ronfle:o=>{voix(o,85,.6,{v:.3,vers:110,bouche:[320,700],tremble:18});souffle(o,1500,.4,{v:.05,q:.65,a:.1})},
  prout:o=>{note(o,92,.42,{v:.24,t:'sawtooth',vers:62});for(let i=0;i<7;i++)note(o,au(60,100),.045,{v:.17,t:'square',q:i*.055})},
  meuh:o=>voix(o,150,.75,{v:.42,vers:118,bouche:[380,900]}),
  beee:o=>voix(o,330,.55,{v:.28,vers:300,bouche:[700,1700],tremble:9}),
  couac:o=>{for(const q of [0,.13])voix(o,480,.11,{v:.3,vers:340,q,bouche:[900,1700]})},
  cocorico:o=>[[520,.1,0],[700,.1,.12],[620,.09,.24],[900,.42,.35]].forEach(([f,d,q])=>voix(o,f,d,{v:.24,vers:d>.3?620:f,q,bouche:[1000,1900]})),
  ouaf:o=>{for(const q of [0,.19])voix(o,310,.1,{v:.36,vers:190,q,bouche:[600,1150]})},
  miaou:o=>voix(o,480,.5,{v:.24,vers:360,bouche:[900,2100]}),
  grouik:o=>{for(const q of [0,.15])voix(o,210,.12,{v:.3,vers:330,q,bouche:[500,1500],tremble:35})},
  trompette:o=>{voix(o,260,.5,{v:.3,vers:520,bouche:[900,1900],tremble:22})},
  tambour0:o=>{note(o,130,.3,{v:.5,vers:85});souffle(o,300,.05,{v:.2})},
  tambour1:o=>{note(o,196,.26,{v:.46,vers:140});souffle(o,420,.05,{v:.18})},
  tambour2:o=>{note(o,262,.24,{v:.42,vers:200});souffle(o,600,.05,{v:.18})},
  tambour3:o=>{note(o,349,.22,{v:.4,vers:280});souffle(o,800,.05,{v:.18})}
}
export const animaux=['meuh','beee','couac','cocorico','ouaf','miaou','grouik','trompette']
export const bruits=Object.keys(B)
let dernier=0
// x : position gauche-droite, en mètres. Un même instant ne joue jamais plus de quelques sons.
export function bruit(nom,force=.5,x=0){
  if(!A||A.state!=='running'||!B[nom])return
  const n=A.currentTime
  if(n-dernier<.012)return
  dernier=n
  B[nom](sortie(x*1.2),Math.max(0,Math.min(1,force)))
}
// Une voix lit les consignes et les questions, quand le navigateur en a une : pratique avant de savoir lire.
export function dire(texte){
  const s=globalThis.speechSynthesis
  if(!s||!globalThis.SpeechSynthesisUtterance||!A)return
  try{
    s.cancel();const u=new SpeechSynthesisUtterance(texte);u.lang='fr-CA';u.rate=.95;u.pitch=1.15
    const v=s.getVoices().filter(v=>v.lang?.startsWith('fr'));u.voice=v.find(v=>/CA/.test(v.lang))||v[0]||null
    s.speak(u)
  }catch{/* sans voix, le texte reste affiché */}
}
export function taire(){try{globalThis.speechSynthesis?.cancel()}catch{/* rien à arrêter */}}
