import {creerLien} from './lien.js'
import {reveiller} from './sons.js'
import {collection,sleeve} from './library.mjs?v=16'
import {films} from './cinema.js?v=30'
const $=id=>document.getElementById(id)
const notice=message=>$('status').textContent=message
const names={accueil:'Hall',jeux:'Jeux',clips:'Vidéothèque',tarot:'Tarot',ensemble:'Réglages'}
const icons=id=>'/vr/art/'+id+'.webp'
const thumbnail=item=>item.scene==='ramasse'?'/vr/ramasse/affiche.webp':item.scene==='lutins'?'/vr/lutins/affiche.webp':(item.video||item.vr360||item.stereo)?(item.local?icons('musique'):sleeve(item)):icons(item.id)
async function get(path){
  const response=await fetch(path,{cache:'no-store',signal:AbortSignal.timeout(12000)})
  if(!response.ok)throw Error(path)
  return response.json()
}
const arcana = [
  ['Le Mat','Une envie de partir revient. Quel premier pas peux-tu faire sans tout bouleverser ?'],
  ['Le Bateleur','Regarde les outils que tu as déjà. Que pourrais-tu en faire dès demain ?'],
  ['La Papesse','Accorde-toi une pause. Quelle information aimerais-tu avoir avant de choisir ?'],
  ['L’Impératrice','Une idée demande à prendre forme. À qui pourrais-tu en parler librement ?'],
  ['L’Empereur','Pose une limite claire pour garder du temps à ce qui compte.'],
  ['Le Pape','Pense à une personne dont les conseils t’ont aidé. Quelle question lui poserais-tu ?'],
  ['L’Amoureux','Si personne ne te jugeait, vers quel choix ton cœur pencherait-il ?'],
  ['Le Chariot','Définis une seule destination. Quelle distraction peux-tu laisser de côté ?'],
  ['La Justice','Qu’est-ce qui serait juste pour toi et pour les autres dans cette situation ?'],
  ['L’Hermite','Prends un moment loin du bruit. Quelle pensée revient quand tout se calme ?'],
  ['La Roue de Fortune','Repère ce qui change et ce qui se répète. Sur quoi as-tu réellement prise ?'],
  ['La Force','Essaie de répondre avec douceur là où tu as envie de forcer les choses.'],
  ['Le Pendu','Imagine cette histoire du point de vue de l’autre. Que découvres-tu ?'],
  ['L’Arcane sans nom','Une étape s’achève peut-être. Quelle habitude es-tu prêt à laisser derrière toi ?'],
  ['Tempérance','Cherche un rythme que tu pourrais garder même après une grosse semaine.'],
  ['Le Diable','Observe ce qui t’attire et le prix que tu y mets. Est-ce encore ton choix ?'],
  ['La Maison Dieu','Une certitude vacille. Quelle base plus solide pourrais-tu choisir ?'],
  ['L’Étoile','Rappelle-toi ce qui te redonne de l’élan. Fais-lui une petite place aujourd’hui.'],
  ['La Lune','Distingue ce que tu sais de ce que tu imagines. Quel détail peux-tu vérifier ?'],
  ['Le Soleil','Une joie partagée peut éclairer la suite. Avec qui as-tu envie de la vivre ?'],
  ['Le Jugement','Quel appel as-tu remis à plus tard ? Il est peut-être temps d’y répondre.'],
  ['Le Monde','Prends le temps de voir le chemin parcouru. De quoi es-tu fier ?']
]
const steps=['Ce qui t’accompagne','Le moment présent','Une piste à explorer']
let deck=[], revealed=0
function shuffle() {
  const pool=arcana.slice()
  deck=steps.map(step=>[step,...pool.splice(Math.floor(Math.random()*pool.length),1)[0]])
  revealed=0
}
shuffle()
function cards() {
  return deck.map(([step,title,text],i)=>({
    step,title:(revealed & (1<<i))?title:'Retourner',text:(revealed & (1<<i))?text:'',index:i
  }))
}

const turn=i=>{revealed|=1<<i}
const local=[]
let startRoom, games, lien, active=false, ready=false, granted=false
const requested=new URLSearchParams(location.search).get('jeu')
const film=new URLSearchParams(location.search).get('film')
const requestedClip=new URLSearchParams(location.search).get('clip')||''
const directClip=film==='relief'&&/^[A-Za-z0-9_-]{1,100}$/.test(requestedClip)?requestedClip:''
const direct=film==='lutins'||film==='ramasse'||film==='party-3d'||!!directClip
if(film==='ramasse'){
  const hero=document.querySelector('.hero')
  hero.classList.add('ramasse')
  const title='Ramasse un peu, on s’aime à deux'
  document.title=title+' · NOWIS VR'
  hero.querySelector('h1').textContent=title
  hero.querySelector('p').textContent='Entre dans l’appartement du couple et regarde autour de toi. Un film de Nowis Morin à 360° · 3 min 53 s.'
  hero.querySelector('.eyebrow').innerHTML='<b></b> FILM 3D À 360°'
  $('xr').textContent='Voir le film en VR →'
  const web=document.createElement('a')
  web.className='text alternative'
  web.href='/ramasse-360.html'
  web.textContent='Voir sur téléphone ou ordinateur →'
  hero.querySelector('.actions').after(web)
}else if(film==='party-3d'){
  document.title='Le party qui dérape · 3D relief · NOWIS VR'
  document.querySelector('.hero h1').textContent='Le party qui dérape'
  document.querySelector('.hero p').textContent='Le vidéoclip en relief stéréoscopique · 2 min 57 s. Entre dans le cinéma VR : chaque œil recevra sa propre image.'
  document.querySelector('.hero .eyebrow').textContent='FILM 3D RELIEF'
  $('xr').textContent='Entrer dans le cinéma 3D →'
}else if(directClip){
  document.title='Cinéma 3D relief · NOWIS VR'
  const hero=document.querySelector('.hero')
  hero.querySelector('h1').textContent='Cinéma 3D relief'
  hero.querySelector('p').textContent='Découvre les vidéos en relief. Quand la carte de profondeur est disponible, bouge légèrement la tête pour découvrir la parallaxe.'
  hero.querySelector('.eyebrow').textContent='RELIEF 3D'
  $('xr').textContent='Entrer dans le cinéma 3D →'
  catalog().then(videos=>{
    const clip=videos.find(v=>v.id===directClip)
    if(!clip)return
    hero.querySelector('h1').textContent=clip.title
    document.title=clip.title+' · Cinéma 3D · NOWIS VR'
    hero.querySelector('.eyebrow').textContent=clip.depth?'RELIEF + PARALLAXE':clip.stereo?'FILM 3D RELIEF':'VIDÉOTHÈQUE'
    hero.querySelector('p').textContent=clip.depth?'Bouge légèrement la tête à gauche ou à droite : les éléments proches se déplacent différemment de l’arrière-plan.':clip.stereo?'Chaque œil reçoit sa propre image du vidéoclip.':'Le relief n’est pas encore disponible pour ce titre. Retrouve sa version originale dans la vidéothèque VR.'
  }).catch(()=>{})
}else if(direct){
  document.querySelector('.hero').classList.add('lutins')
  document.title='Les petits lutins tannants · NOWIS VR'
  document.querySelector('.hero h1').textContent='Les petits lutins tannants'
  document.querySelector('.hero p').textContent='Un film de Nowis Morin à 360° · 2 min 42 s. Regarde autour de toi. Maintiens B une seconde pour revenir au salon.'
  $('xr').textContent='Voir le film en VR →'
}
const destination=location.hash.slice(1)
const initialRoom=['jeux','clips','tarot','ensemble'].includes(destination)?destination:'accueil'
async function catalog(){
  const [library,{ids,extras=[],depths={}}]=await Promise.all([get('/vr/clips.json'),get('/api/vr/cinema')])
  return collection([...library.videos,...extras],ids,films,depths)
}
$('files').onchange=()=>{
  for(const film of local)URL.revokeObjectURL(film.video)
  local.length=0
  for(const file of $('files').files)if(file.type.startsWith('video/'))
    local.push({id:'local-'+local.length,local:true,title:file.name,video:URL.createObjectURL(file)})
}
$('micro').onclick=async()=>{
  try{const oui=await lien.parler(!lien.micro);$('micro').textContent=oui?'Désactiver le micro':'Activer le micro'}
  catch{$('micro').textContent='Micro bloqué par le navigateur'}
}
async function start(){
  if(!ready||active)return
  active=true;$('xr').disabled=true;$('setup').hidden=true
  notice('Ouverture du salon dans le casque…')
  try{
    try{reveiller()}catch{ /* Le casque peut refuser le son. */ }
    const session=await navigator.xr.requestSession('immersive-vr',{optionalFeatures:['hand-tracking','local-floor']})
    // Chacun arrive dans son salon privé. Un essai manqué se reprend de lui-même.
    if(lien.etat==='seul'&&!lien.reprendre())lien.chezMoi().catch(()=>{})
    const initial=direct?film:games.some(x=>x.id===requested)?requested:''
    const room=direct?'clips':initial?'jeux':initialRoom
    const videos=[...collection([],[],films),...local]
    const state={room,page:initial&&!direct?Math.floor(games.findIndex(x=>x.id===initial)/8):0,items:room==='clips'?videos:games}
    notice('Session en cours dans ton casque.')
    await startRoom(session,state,{games,videos,icons,thumbnail,names,cards,turn,shuffle,initial,directClip,local:[],lien,
      loadVideos:async()=>[...await catalog(),...local]})
    notice('Tu as quitté le salon. Tu peux y revenir avec ton casque.')
  }catch(e){
    console.warn('NOWIS VR',e)
    notice('Entrée impossible. Vérifie le casque et l’autorisation de réalité virtuelle, puis réessaie.')
  }finally{
    lien.quitter();lien.parler(false).catch(()=>{})
    $('micro').textContent='Activer le micro'
    active=false;$('xr').disabled=false;$('setup').hidden=false
  }
}
$('xr').onclick=start
navigator.xr?.addEventListener?.('sessiongranted',()=>{if(active)return;granted=true;if(ready)start()})
async function prepare(){
  if(!await navigator.xr?.isSessionSupported('immersive-vr').catch(()=>false)){
    $('xr').hidden=true
    notice(film==='ramasse'?'Pour la réalité virtuelle, ouvre cette page dans le navigateur du casque.':'Ouvre nowis.store/vr dans le navigateur de ton casque compatible WebXR.')
    return
  }
  notice('Préparation du salon…')
  const [room,list]=await Promise.all([import('./room.js?v=30'),get('/vr/games.json'),import('/jeux/mecafab/three.js')])
  games=list.filter(g=>g.id!=='village'&&room.supports(g.id))
  startRoom=room.enterRoom
  lien=creerLien()

  const choice=games.find(g=>g.id===requested)
  if(choice&&!direct)$('xr').textContent='Jouer en VR · '+choice.title+' →'
  $('setup').hidden=false
  ready=true;$('xr').disabled=false
  notice('Gâchette pour choisir · Y pour recentrer · Maintiens B une seconde pour revenir au salon.')
  if(granted)start()
}
prepare().catch(e=>{console.warn(e);notice('Chargement interrompu. Vérifie la connexion et recharge cette page.')})

