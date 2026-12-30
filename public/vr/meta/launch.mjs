import {enterRoom} from '/vr/room.js?v=25'
import {supports} from '/vr/studio.js?v=25'
import {reveiller} from '/vr/sons.js'

const elem=id=>document.getElementById(id)
const icon=id=>'/vr/art/'+id+'.webp'
const copy={
  en:{heading:'The NOWIS VR arcade',intro:'Step into a free collection of original NOWIS games. Play in immersive VR or choose a game below.',enter:'Enter VR',games:'Choose a game',privacy:'Privacy policy',ready:'Ready to play with a compatible VR headset.',unsupported:'Immersive WebXR is unavailable on this device. You can still open individual games.',failed:'The VR session could not start. Check your headset permissions and try again.',loading:'Loading the original game collection…',error:'The game collection is temporarily unavailable. Please refresh and try again.'},
  fr:{heading:'La salle de jeux NOWIS VR',intro:'Découvre une collection gratuite de jeux originaux NOWIS. Entre en immersion ou choisis un jeu ci-dessous.',enter:'Entrer en VR',games:'Choisir un jeu',privacy:'Politique de confidentialité',ready:'Prêt à jouer avec un casque VR compatible.',unsupported:'WebXR immersif est indisponible sur cet appareil. Tu peux quand même ouvrir les jeux.',failed:'La session VR n’a pas démarré. Vérifie les permissions de ton casque et réessaie.',loading:'Chargement de la collection de jeux originaux…',error:'La collection est temporairement indisponible. Recharge la page.'}
}
let lang=(navigator.language||'en').toLowerCase().startsWith('fr')?'fr':'en'
let games=[],compatible=false,busy=false,loaded=false
function status(key){elem('status').textContent=copy[lang][key]||''}
function render(){
  document.documentElement.lang=lang
  for(const [id,key] of [['heading','heading'],['intro','intro'],['enter','enter'],['games-label','games'],['privacy','privacy']])elem(id).textContent=copy[lang][key]
  elem('language').textContent=lang==='fr'?'EN':'FR'
  elem('enter').disabled=!compatible||!loaded||busy
  status(loaded?(compatible?'ready':'unsupported'):'loading')
}
elem('language').onclick=()=>{lang=lang==='fr'?'en':'fr';render()}
function openGame(game){location.assign(game.href)}
async function start(initial=''){
  if(!compatible||!loaded||busy)return
  busy=true;elem('enter').disabled=true
  try{
    reveiller()
    const session=await navigator.xr.requestSession('immersive-vr',{optionalFeatures:['hand-tracking']})
    const state={room:'jeux',page:0,items:games,filter:'Tous'}
    const result=await enterRoom(session,state,{
      meta:true,games,videos:[],local:[],icons:icon,thumbnail:item=>icon(item.id),
      names:{accueil:'NOWIS VR',jeux:'Arcade'},initial,cards:()=>[],turn:()=>{},shuffle:()=>{}
    })
    const game=games.find(g=>g.id===result?.id)
    if(game)openGame(game)
  }catch(e){console.warn('NOWIS VR Meta',e);status('failed')}
  finally{busy=false;elem('enter').disabled=!compatible}
}
elem('enter').onclick=()=>start()
render()
try{
  const [response,webxr]=await Promise.all([
    fetch('/vr/meta/catalog.json',{cache:'no-cache'}),navigator.xr?.isSessionSupported('immersive-vr').catch(()=>false)
  ])
  if(!response.ok)throw Error('catalog')
  games=await response.json();compatible=!!webxr;loaded=true
  const tiles=games.map(game=>{
    const tile=document.createElement('button');tile.type='button';tile.className='tile'
    const image=document.createElement('img');image.src=icon(game.id);image.alt='';image.loading='lazy'
    const title=document.createElement('span');title.textContent=game.title
    tile.append(image,title);tile.onclick=()=>compatible&&supports(game.id)?start(game.id):openGame(game)
    return tile
  })
  elem('games').replaceChildren(...tiles);render()
  // Meta's immersive PWA runtime allows a session on page load. Regular web browsers
  // keep the explicit launch button, avoiding a permission prompt without a gesture.
  if(compatible&&typeof window.getDigitalGoodsService!=='undefined')await start()
}catch(e){console.warn('NOWIS VR Meta',e);status('error')}
