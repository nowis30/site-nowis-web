import { enterRoom } from './room.js?v=11'
import {creerLien} from './lien.js'
import {reveiller} from './sons.js'
import {collection,sleeve,mountFilm} from './library.mjs?v=13'
import {films} from './cinema.js'
const local=[]
const lien=creerLien()
const requested=new URLSearchParams(location.search).get('jeu')

const $ = id => document.getElementById(id)
const get = async name => {
  const response = await fetch('/vr/' + name + '.json', {cache:'no-cache'})
  if (!response.ok) throw Error(name)
  return response.json()
}
const icons = id => '/vr/art/' + id + '.webp'
const thumbnail = item => item.video ? sleeve(item) : icons(item.id)
const gameURL = id => {
  if (id==='terre') return '/terre'
  if (['village','poker','heritier','riposte'].includes(id)) return '/api/jeux/lancer?jeu='+id
  return '/jeux/'+id
}
const make = (tag,text) => {
  const n=document.createElement(tag)
  if (text!==undefined) n.textContent=text
  return n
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
function turn(i) {
  revealed |= 1<<i
  spread()
}
function spread() {
  $('spread').replaceChildren(...cards().map(({step,title,text,index})=>{
    const button=make('button')
    button.className='card'
    button.append(make('small',step.toUpperCase()),make('i',['☽','✧','☀'][index]),make('b',title),make('span',text))
    button.onclick=()=>{turn(index);$('spread').children[index].focus({preventScroll:true})}
    return button
  }))
}
$('shuffle').onclick=()=>{shuffle();spread()}
const notify=message=>{ $('status').hidden=!message; $('status').textContent=message }
const match=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’']/g,'').toLowerCase()
let games=[],videos=[],page=0,room='accueil',filter='Tous',playing=[],cursor=0, immersive=false,ready=false, supported=false
const names={accueil:'Accueil',jeux:'Jeux',clips:'Vidéothèque',tarot:'Tarot',ensemble:'Jouer ensemble'}
function clip(item) {return !!item.video||!!item.vr360}
function tile(item) {
  const node=make(clip(item)?'button':'a')
  node.className='tile'
  if (clip(item)) node.onclick=()=>play(item)
  else node.href=gameURL(item.id)
  const frame=make('div'), img=make('img')
  img.loading='lazy'; img.alt=''; img.decoding='async'
  img.onerror=()=>{img.onerror=null;img.src=icons('musique')}
  img.src=thumbnail(item)
  frame.append(img)
  if(!clip(item)&&supported&&!['smash-50','terre','mecafab','riposte','village'].includes(item.id)){
    const badge=make('span','3D · VR')
    frame.append(badge)
    node.href='/vr?jeu='+item.id+'#jeux'
  }
  if (clip(item)) frame.append(make('span',(item.vr360?'VR 360 / 2D · ':'VR · ')+(item.duration||'')))
  node.append(frame,make('strong',item.title))
  return node
}
const filtered=()=> {
  const q=match($('find').value.trim())
  const data=room==='clips'?videos:games
  const list=data.filter((item,i)=>{
    if (!match(item.title).includes(q)) return false
    if(filter==='Vedettes')return i<10
    if(filter==='Mini-jeux')return i>=10
    if(filter==='Shorts')return item.short
    return true
  })
  return filter==='A à Z'?list.sort((a,b)=>a.title.localeCompare(b.title,'fr-CA')):list
}
function play(item) {
  playing=room==='clips'?filtered():videos
  if (!playing.some(x=>x.id===item.id)) playing=videos
  cursor=playing.findIndex(x=>x.id===item.id)
  showPlayer()
}
let stopPlayer=()=>{},playerMode='2d'
function showPlayer(mode='2d') {
  const item=playing[cursor]
  if(!item)return
  playerMode=item.vr360?mode:'2d'
  stopPlayer()
  stopPlayer=mountFilm($('player'),item,playerMode)
  $('versions').hidden=!item.vr360
  $('version360').setAttribute('aria-pressed',String(playerMode==='360'))
  $('version2d').setAttribute('aria-pressed',String(playerMode==='2d'))
  $('song').textContent=item.title
  $('return').hidden=!supported
  $('back').disabled=$('forward').disabled=playing.length<2
  if (!$('cinema').open) $('cinema').showModal()
}
$('forward').onclick=()=>{cursor=(cursor+1)%playing.length;showPlayer()}
$('back').onclick=()=>{cursor=(cursor+playing.length-1)%playing.length;showPlayer()}
$('version360').onclick=()=>showPlayer('360')
$('version2d').onclick=()=>showPlayer('2d')
$('close').onclick=()=>$('cinema').close()
$('cinema').onclose=()=>stopPlayer()
$('return').onclick=()=>{
  const index=cursor
  if(room!=='clips'){history.replaceState(null,'','#clips');change('clips')}
  xrPage=Math.floor(index/8)
  $('cinema').close()
  start()}
function render() {
  $('home').hidden=room!=='accueil'
  $('oracle').hidden=room!=='tarot'
  $('catalog').hidden=room!=='jeux'&&room!=='clips'
  for(const a of document.querySelectorAll('nav a')){
    if(a.hash==='#'+room)a.setAttribute('aria-current','page')
    else a.removeAttribute('aria-current')
  }
  if(room==='tarot')spread()
  if($('catalog').hidden)return
  const list=filtered(),isVideo=room==='clips',n=isVideo?12:18
  const count=Math.ceil(list.length/n)
  page=Math.max(0,Math.min(page,count-1))
  $('title').textContent=names[room]
  $('counter').textContent=count?(page+1)+' / '+count+' · '+list.length+' titres':'Aucun résultat'
  $('prev').disabled=!page
  $('next').disabled=page+1>=count
  $('list').classList.toggle('clips',isVideo)
  $('list').replaceChildren(...list.slice(page*n,page*n+n).map(tile))
  const options=isVideo?['Tous','A à Z',...(videos.some(v=>v.short)?['Shorts']:[])]:['Tous','Vedettes','Mini-jeux','A à Z']
  $('options').replaceChildren(...options.map(label=>{
    const button=make('button',label)
    button.setAttribute('aria-pressed',String(label===filter))
    button.onclick=()=>{filter=label;page=0;render()}
    return button
  }))
  if(isVideo) {
    for(const [text,href] of [['Discographie →','/musique'],['L’amour de Nowis →','/album']]){
      const a=make('a',text);a.href=href;a.className='outline';$('options').append(a)
    }
  }
}
function change(tab) {
  room=Object.hasOwn(names,tab)&&tab!=='ensemble'?tab:'accueil'
  $('find').value=''
  page=0;filter='Tous'
  render()
  scrollTo(0,0)
}
$('find').oninput=()=>{page=0;render()}
$('prev').onclick=()=>{page--;render();scrollTo(0,0)}
$('next').onclick=()=>{page++;render();scrollTo(0,0)}
addEventListener('hashchange',()=>change(location.hash.slice(1)))
let xrPage=0,loadingFilms=Promise.resolve()
$('cinemaVR').onclick=()=>{if(supported)start('cinema');else location.hash='clips'}
$('assistantVR').onclick=()=>start('boulon')
$('ensembleVR').onclick=()=>start('ensemble')
// Le micro se permet ici, sur la page : dans le casque, la question du navigateur ferait sortir du salon.
$('micro').onclick=async()=>{
  try{const oui=await lien.parler(!lien.micro);$('micro').textContent=oui?'Micro activé ✓':'Activer le micro'}
  catch{$('micro').textContent='Micro bloqué dans les réglages du navigateur'}
}
// De retour d'un autre jeu avec les amis : le salon nous attend, et le casque peut rouvrir la salle tout seul.
const revenu=lien.reprendre()
if(revenu)$('ensembleVR').textContent='Retourner au salon'
navigator.xr?.addEventListener?.('sessiongranted',()=>{const t=setInterval(()=>{if(ready){clearInterval(t);start(revenu?'ensemble':requested||'')}},100)})
$('files').onchange=()=>{
  for(const film of local)URL.revokeObjectURL(film.video)
  local.length=0
  for(const file of $('files').files)if(file.type.startsWith('video/'))local.push({title:file.name,video:URL.createObjectURL(file)})
  $('imported').textContent=local.length+' vidéos locales · disponibles pour cette visite'
}
$('features').textContent=films.map(s=>s.title).join(' · ')
async function start(initial='') {
  if(!supported){$('instructions').showModal();return}
  if(!ready||immersive)return
  immersive=true
  reveiller()
  notify('')
  try {
    const session=await navigator.xr.requestSession('immersive-vr',{optionalFeatures:['hand-tracking']})
    if(initial==='cinema'||room==='clips')await loadingFilms
    const state={room,page:xrPage,items:filtered(),filter}
    session.addEventListener('end',()=>{immersive=false},{once:true})
    const destination=await enterRoom(session,state,{
      games,videos,icons,thumbnail,names,cards,turn,shuffle,initial,local,lien,
      // Aller ensemble dans une autre page sans fermer la séance : le casque la garde s'il sait faire.
      partir:url=>location.assign(url)
    })
    xrPage=state.page
    if (room!==state.room||state.reset) {
      history.replaceState(null,'','#'+state.room)
      change(state.room)
    }
    const index=filtered().findIndex(item=>item.id===destination?.id)
    if (index>=0)page=Math.floor(index/(room==='clips'?12:18))
    render()
    if(destination?.url)location.assign(destination.url)
    else if(destination && clip(destination))play(destination)
    else if(destination)location.assign(gameURL(destination.id))
  } catch (e) {
    console.warn('NOWIS VR',e)
    notify('La session VR ne s’est pas ouverte. Vérifie les autorisations du casque ou continue sur cet écran.')
  } finally {immersive=false}
}
$('xr').onclick=()=>{xrPage=Math.floor(page*(room==='clips'?12:18)/8);start(requested||(revenu?'ensemble':''))}
$('help').onclick=()=>$('instructions').showModal()
$('xr').disabled=true
try {
  const [catalog,library,canEnter]=await Promise.all([
    get('games'),get('clips'),navigator.xr?.isSessionSupported('immersive-vr').catch(()=>false)
  ])
  games=catalog
  supported=!!canEnter
  videos=collection(library.videos,[],films)
  const refreshLibrary=async()=>{
    try{
      const res=await fetch('/api/vr/cinema',{cache:'no-store',signal:AbortSignal.timeout(10000)})
      if(!res.ok)throw Error()
      const {ids,extras=[]}=await res.json()
      videos=collection([...library.videos,...extras],ids,films)
      $('clipCount').textContent=videos.length+' vidéos'
      $('features').textContent=videos.length+' films disponibles en immersion'
      $('latest').replaceChildren(...videos.slice(0,4).map(tile))
      if(room==='clips'&&!immersive)render()
    }catch{
      $('features').textContent='Catalogue temporairement incomplet. Les films déjà chargés restent accessibles.'
    }
  }
  loadingFilms=refreshLibrary()
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!immersive)loadingFilms=refreshLibrary()})
  $('support').textContent=supported?'Ton casque est compatible. Sélectionne « Entrer en VR » pour ouvrir le salon.':'Pour entrer en immersion, ouvre nowis.store/vr dans un navigateur de casque compatible WebXR. Toutes les salles sont aussi accessibles sur cet écran.'
  if(!supported)$('xr').lastChild.textContent=' Mode VR'
  if(revenu&&supported)$('xr').lastChild.textContent=' Retour au salon'
  if(requested&&games.some(g=>g.id===requested)&&supported){
    $('xr').lastChild.textContent=' Jouer en 3D'
    const choice=games.find(g=>g.id===requested)
    const original=make('a','Version classique →')
    original.href=gameURL(requested)
    original.className='text'
    notify(choice.title+' · Sélectionne « Jouer en 3D » dans la barre du haut. ')
    $('status').append(original)
  }
  $('gameCount').textContent=games.length+' jeux à explorer'
  $('clipCount').textContent=videos.length+' vidéos'
  $('latest').replaceChildren(...videos.slice(0,4).map(tile))
  change(location.hash.slice(1))
  $('xr').disabled=false
  ready=true
} catch(e) {
  notify('Chargement interrompu. Recharge la page pour retrouver les jeux et les clips.')
  console.warn(e)
}
