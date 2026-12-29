// Jouer à plusieurs : qui est assis où, qui joue quand, et l'état de la partie partagé entre les casques.
// Un jeu à adversaire reçoit « k.duo ». Les autres jeux partent du même tirage, côte à côte : c'est une course.
import {nomDe} from './lien.js'
export const DUELS={chess:2,parchesi:4,'connect-four':2,'tic-tac-toe':2,'rock-paper-scissors':2,'ping-pong':2,'memory-card':4,poker:3,quiz:4,'combien-de-oui':4,'dice-roll-simulator':4}
export const PAGES={'smash-50':'/jeux/smash-50?salon=1',mecafab:'/jeux/mecafab/index.html?salon=1'}
export const genre=id=>DUELS[id]?'duel':PAGES[id]?'page':'course'

/* Un hasard qui se répète d'un casque à l'autre. */
export function semer(n){let s=n>>>0||1;return()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
export function avecHasard(graine,fn){const vrai=Math.random;Math.random=semer(graine);try{return fn()}finally{Math.random=vrai}}

export function partie(lien,annonce,copains){
  // annonce : { id, tour, ids:[places], graine, etat }
  const {id,tour,ids}=annonce,moi=ids.indexOf(lien.moi),places=DUELS[id]||0,ecoute=new Map(),animal=i=>lien.membres.find(m=>m.id===ids[i])?.animal||'renard'
  let v=0,lire=null,poser=null,attente=annonce.etat||null
  const joueurs=ids.slice(0,places||ids.length),present=i=>i===moi||lien.relies.includes(ids[i])
  const d={repris:!!annonce.etat,tour,moi,places,n:joueurs.length,ids,graine:annonce.graine,
    /* Assis à la table, ou à côté parce qu'elle est pleine. */
    get joue(){return !!places&&moi>=0&&moi<places},
    present,animal,nom:i=>i===moi?'Toi':nomDe(animal(i)),
    /* L'arbitre : la première place occupée. Lui seul fait jouer les robots et le hasard. */
    get arbitre(){return joueurs.findIndex((_,i)=>present(i))===moi},
    envoyer(t,x){lien.dire('m',[tour,t,x])},
    sur(t,f){ecoute.set(t,f)},
    /* Demander à l'arbitre; s'il est ici, c'est immédiat. */
    demander(t,x){const a=joueurs.findIndex((_,i)=>present(i));if(a===moi)ecoute.get(t)?.(x,moi);else lien.dire('m',[tour,t,x],ids[a])},
    /* L'état d'une partie en cours arrive une fois le jeu entièrement monté. */
    etat(l,p){lire=l;poser=p;if(attente){const e=attente;attente=null;v=e.v;queueMicrotask(()=>p(e.e,true))}},
    publier(){v++;lien.dire('m',[tour,'_etat',{v,e:lire()}])},
    photo:()=>lire?{v,e:lire()}:null,
    recevoir(de,[t0,t,x]){
      const i=ids.indexOf(de);if(t0!==tour||i<0)return
      if(t==='_etat'){if(x?.v>v&&poser){v=x.v;poser(x.e,false)}return}
      ecoute.get(t)?.(x,i)
    },
    /* Asseoir les amis : { place : [x, z, angle] }. */
    asseoir(fn){ids.forEach((q,i)=>{if(i===moi)return;const o=copains.tous.get(q),p=i<places?fn(i):enRang(i,moi);if(o&&p)copains.placer(o,...p)})},
    montrer:null,objet:(i,n,p,q)=>copains.objet(ids[i],n,p,q),bulle:(i,texte)=>copains.bulle(ids[i],texte)
  }
  return d
}
/* Face à face autour d'un point, ou en rang quand chacun a sa table. */
export const enFace=z=>i=>i<2?[0,2*z,Math.PI]:[i===2?-1.25:1.25,2*z+.3,Math.PI+(i===2?-.6:.6)]
export const enRang=(i,moi)=>{const s=[-1,1,-1.5][i>moi?i-1:i]??1.5;return Math.abs(s)>1?[s*.95,-.35,s*1.0]:[s*1.02,-1.25,s*2.3]}
