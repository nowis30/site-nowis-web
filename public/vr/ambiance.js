// Musique douce pour les jeux qui ont leur propre page : Smash 50 et MécaFab.
// Elle suit le bouton de son du jeu et se tait quand la page passe à l'arrière-plan.
import {reveiller,contexte,reglage} from './sons.js'
import {mettre,battre} from './musique.js'
const jeu=new URL(import.meta.url).searchParams.get('jeu')
let permis=()=>true,casque=false,lance=false
if(jeu==='smash-50'){const {reglage:son}=await import('/jeux/smash-50/sons.js');permis=()=>son.son}
if(jeu==='mecafab')permis=()=>document.getElementById('sound')?.getAttribute('aria-label')!=='Activer le son'
const xr=navigator.xr
if(xr?.requestSession){
  const ouvrir=xr.requestSession.bind(xr)
  try{xr.requestSession=async(...a)=>{const s=await ouvrir(...a);casque=true;s.addEventListener('end',()=>{casque=false});return s}}catch{/* le jeu reste jouable sans cette information */}
}
function tour(){
  if(!lance)return
  reglage.musique=permis()&&(casque||!document.hidden)
  battre()
}
// Les navigateurs attendent un premier geste avant de laisser jouer du son.
for(const e of ['pointerdown','keydown'])addEventListener(e,()=>{reveiller();if(!lance&&contexte()){lance=true;mettre(jeu)}},{passive:true})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!casque)tour()})
setInterval(tour,180)
