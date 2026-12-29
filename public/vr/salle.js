// Le coin « Jouer ensemble » de la galerie : choisir son animal, ouvrir ou trouver un salon, dire oui à un ami.
// Rien à taper : le code d'un salon est fait de quatre animaux qu'on se dit de vive voix.
import {ANIMAUX,nomDe,imageDe} from './lien.js'
import {genre} from './duo.js'
export function salle({lien,panel,button,label,text,accent,update,go,nomJeu,visiter}){
  let vue='accueil',saisie='',proches=[],mot='',occupe=false,prochain=0,cherche=false,ouverts=null
  const code=c=>[...c].map(n=>ANIMAUX[n])
  const essayer=async fn=>{if(occupe)return;occupe=true;mot='Un instant…';update();try{await fn();mot=''}catch(e){mot=e.message}finally{occupe=false;update()}}
  const gros=(x,y,w,h,image,titre,action,choisi=false,fond='#1d1a45')=>panel(x,y,w,h,action,(c,W,H)=>{c.fillStyle=choisi?accent():fond;c.fillRect(0,0,W,H);text(c,image,W/2,H*.4,W,H*.46);text(c,titre,W/2,H*.84,W-14,Math.min(44,H*.19),choisi?'#0f1127':'#fff')})
  const bouton=(x,y,w,h,titre,action,fond,encre='#fff',taille=52)=>panel(x,y,w,h,action,(c,W,H)=>{c.fillStyle=fond;c.fillRect(0,0,W,H);text(c,titre,W/2,H/2,W-30,taille,encre,2)})
  async function regarder(){
    if(cherche||lien.etat!=='seul')return
    if(vue==='regarder'){cherche=true;try{const o=await lien.ouverts();if(JSON.stringify(o)!==JSON.stringify(ouverts)){ouverts=o;if(vue==='regarder')update()}}catch(e){if(!ouverts){ouverts=[];mot=e.message;update()}}finally{cherche=false}return}
    cherche=true;try{const p=await lien.proches();if(JSON.stringify(p)!==JSON.stringify(proches)){proches=p;if(lien.etat==='seul')update()}}catch{/* on réessaie au prochain tour */}finally{cherche=false}
  }
  function quatre(c,y,taille=.3){for(let i=0;i<4;i++){const a=c[i]===undefined?null:ANIMAUX[c[i]];gros((i-1.5)*(taille+.03),y,taille,taille,a?a[1]:'·',a?a[2]:'',null)}}
  return {
    /* Appelé à chaque image quand ce coin est ouvert. */
    veiller(t){if(t>prochain){prochain=t+4000;regarder()}},
    set message(m){mot=m},
    dessiner(){
      if(lien.etat==='attente'){
        label('On cogne à la porte…',.55);quatre(lien.code,.12)
        label('Ton ami doit dire « oui » dans son casque',-.24,3.1);button(0,-.6,1,'Annuler',()=>{lien.quitter();update()});return
      }
      if(lien.etat==='ensemble')return dedans()
      if(vue==='code'){
        label(mot||'Quels sont les quatre animaux du salon ?',.62,3.1);quatre(saisie,.36,.24)
        ANIMAUX.forEach((a,i)=>gros((i%5-2)*.4,-.02-(i/5|0)*.37,.37,.34,a[1],a[2],()=>{if(saisie.length>3)return;saisie+=i;mot='';if(saisie.length===4){const c=saisie;essayer(async()=>{try{await lien.entrer(c);vue='accueil'}finally{saisie=''}})}else update()}))
        button(-.55,-.72,1,'← Retour',()=>{vue='accueil';saisie='';mot='';update()});button(.55,-.72,1,'Effacer',()=>{saisie=saisie.slice(0,-1);update()});return
      }
      if(vue==='regarder'){
        label(mot||(ouverts===null?'On cherche des parties…':ouverts.length?'Choisis une partie à regarder':'Aucune partie ouverte en ce moment'),.62,3.1)
        ;(ouverts||[]).forEach((o,i)=>{const n=Math.min(3,ouverts.length-(i/3|0)*3);gros((i%3-(n-1)/2)*1.0,.24-(i/3|0)*.56,.95,.52,o.animaux.map(imageDe).join(' '),(o.jeu?nomJeu(o.jeu):'Choisissent un jeu')+(o.yeux?' · 👀 '+o.yeux:''),()=>{mot='';visiter(o.vitrine,m=>{mot=m;ouverts=null;prochain=0})})})
        label('Tu verras tout, sans rien toucher. Eux ne verront que tes yeux.',-.68,3.1);button(0,-.93,1,'← Retour',()=>{vue='accueil';mot='';update()});return
      }
      label(mot||'Choisis ton animal, puis ouvre ou trouve un salon',.62,3.1)
      ANIMAUX.forEach((a,i)=>gros((i-4.5)*.268,.37,.255,.27,a[1],a[2],()=>{lien.choisir(a[0]);update()},a[0]===lien.animal))
      bouton(-1.0,-.03,.96,.34,'Ouvrir un salon',()=>essayer(()=>lien.creer()),'#e0559b')
      bouton(0,-.03,.96,.34,'J’ai un code',()=>{vue='code';saisie='';mot='';update()},'#5b3df5')
      bouton(1.0,-.03,.96,.34,'👀 Regarder',()=>{vue='regarder';ouverts=null;mot='';prochain=0;update()},'#b4650f')
      label(proches.length?'Salons ouverts chez toi ou chez tes amis':'Les salons de ta maison et de tes amis paraîtront ici',-.33,3.1)
      proches.forEach((p,i)=>bouton((i-(proches.length-1)/2)*.98,-.6,.94,.3,imageDe(p.animal)+' Rejoindre '+nomDe(p.animal),()=>essayer(()=>lien.entrer(p.code)),'#17756b'))
      if(lien.amis)button(0,-.95,1.2,'Oublier mes amis',()=>{lien.oublier();proches=[];mot='C’est fait : il faudra redire oui à chacun';update()})
    }
  }
  function dedans(){
    const l=lien.membres,d=lien.demandes[0]
    if(d){
      label('Toc toc toc !',.55);gros(0,.17,.52,.52,imageDe(d.animal),nomDe(d.animal)+' veut entrer',null)
      bouton(-.55,-.33,1,.32,'Oui, entre !',()=>lien.repondre(d.id,true),'#17956b');bouton(.55,-.33,1,.32,'Non',()=>lien.repondre(d.id,false),'#a83a52')
      label('Dis oui seulement à quelqu’un que tu connais',-.64,3.1);return
    }
    label(mot||(lien.yeux?'👀 '+lien.yeux+(lien.yeux>1?' personnes vous regardent':' personne vous regarde'):l.length>1?'Vous êtes ensemble !':'Dis ces quatre animaux à ton ami'),.62,3.1)
    quatre(lien.code,.36,.25)
    const dit={moi:'toi',cherche:'arrive…',direct:'prêt',relais:'prêt · réseau lent'}
    l.forEach((m,i)=>gros((i-(l.length-1)/2)*.56,-.06,.53,.42,imageDe(m.animal),nomDe(m.animal)+' · '+(m.page!=='salon'&&!m.moi?'dans un jeu':dit[m.etat]),null,m.moi))
    if(l.length<2)label('Même maison ? Ton salon paraît tout seul dans son casque',-.38,3.1)
    bouton(-1.13,-.66,.72,.28,lien.micro?'Micro · oui':'Micro · non',()=>essayer(()=>lien.parler(!lien.micro).catch(()=>{throw Error('Le micro est bloqué. Active-le sur la page, avant d’entrer en VR')})),lien.micro?'#17956b':'#3a3f6e')
    if(lien.hote)bouton(-.377,-.66,.72,.28,lien.ouvert?'👀 Regards · oui':'👀 Regards · non',()=>lien.ouvrir(!lien.ouvert),lien.ouvert?'#b4650f':'#3a3f6e')
    bouton(.377,-.66,.72,.28,'Choisir un jeu →',()=>go('jeux'),'#e0559b')
    bouton(1.13,-.66,.72,.28,'Quitter le salon',()=>{lien.quitter();proches=[];update()},'#3a3f6e')
    if(lien.hote)label(lien.ouvert?'On peut regarder vos parties, sans toucher ni vous entendre':'Personne ne peut regarder vos parties',-.93,3.1)
    if(l.length>1&&l.some(m=>m.etat==='relais'))label('Réseau lent : choisis un jeu à tour de rôle, comme les échecs',-1.13,3.1)
  }
}
/* Les jeux à adversaire d'abord quand on est plusieurs. */
export const pourNous=l=>[...l].sort((a,b)=>rang(a)-rang(b))
const rang=g=>({duel:0,page:0,course:1})[genre(g.id)]+(['terre','riposte','village'].includes(g.id)?1:0)
