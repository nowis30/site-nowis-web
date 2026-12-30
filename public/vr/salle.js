// Ce qu'on voit du hall : les gens, leur fiche, les invitations, et les réglages (animal, salon privé, rester seul).
// Rien à taper : le code d'un salon privé est fait de quatre animaux qu'on se dit de vive voix.
import {ANIMAUX,nomDe,imageDe} from './lien.js'
import {HALL} from './hall.js'
import {genre} from './duo.js?v=22'
export function salle({lien,scene,panel,button,label,text,accent,update,go,voir}){
  let vue='accueil',saisie='',proches=[],mot='',finMot=0,occupe=false,prochain=0,cherche=false,fiche='',essai=0
  const essayer=async fn=>{if(occupe)return;occupe=true;mot='Un instant…';update();try{await fn();mot=''}catch(e){mot=e.message}finally{occupe=false;update()}}
  const gros=(x,y,w,h,image,titre,action,choisi=false,fond='#1d1a45')=>panel(x,y,w,h,action,(c,W,H)=>{c.fillStyle=choisi?accent():fond;c.fillRect(0,0,W,H);text(c,image,W/2,H*.4,W,H*.46);text(c,titre,W/2,H*.84,W-14,Math.min(44,H*.19),choisi?'#0f1127':'#fff')})
  const bouton=(x,y,w,h,titre,action,fond,encre='#fff',taille=52)=>panel(x,y,w,h,action,(c,W,H)=>{c.fillStyle=fond;c.fillRect(0,0,W,H);text(c,titre,W/2,H/2,W-30,taille,encre,2)})
  const micro=(x,y,w=.86)=>bouton(x,y,w,.24,lien.micro?'🎤 Micro · oui':'🎤 Micro · non',()=>essayer(()=>lien.parler(!lien.micro).catch(()=>{throw Error('Le micro est bloqué. Active-le sur la page, avant d’entrer en VR')})),lien.micro?'#17956b':'#a83a52','#fff',46)
  const ou=g=>g.j?(g.y?'regarde : ':'joue : ')+scene.nomJeu(g.j):g.t===HALL?'dans le hall':'regarde un film'
  function quatre(c,y,taille=.3){for(let i=0;i<4;i++){const a=c[i]===undefined?null:ANIMAUX[c[i]];gros((i-1.5)*(taille+.03),y,taille,taille,a?a[1]:'·',a?a[2]:'',null)}}
  const entrer=()=>essayer(async()=>{lien.accueil=true;await lien.hall()})
  return {
    /* Appelé à chaque image. Un hall perdu (casque endormi, réseau coupé) se retrouve tout seul. */
    veiller(t,options){
      if(finMot&&t>finMot){finMot=0;mot='';update()}
      if(lien.etat==='seul'&&lien.accueil&&!occupe&&!options&&t>essai){essai=t+15000;lien.hall().then(update).catch(()=>{})}
      if(options&&lien.etat==='seul'&&t>prochain&&!cherche){prochain=t+4000;cherche=true;lien.proches().then(p=>{if(JSON.stringify(p)!==JSON.stringify(proches)){proches=p;if(lien.etat==='seul')update()}}).catch(()=>{}).finally(()=>{cherche=false})}
    },
    set message(m){mot=m;finMot=m?performance.now()+6000:0},
    fermerFiche(){fiche=''},
    get seul(){return !scene.hall?.gens.length},
    /* Une invitation, une demande ou quelqu'un à la porte passe avant tout le reste. Dit vrai si quelque chose est affiché. */
    appel(){
      const d=lien.demandes[0],a=d?{genre:'porte',animal:d.animal}:scene.hall?.appel;if(!a)return false
      const animal=a.animal||lien.membres.find(m=>m.id===a.de)?.animal
      const r=oui=>()=>{d?lien.repondre(d.id,oui):scene.hall.repondre(a,oui);if(oui&&!d)this.message='On te fait une place…';update()}
      label(d?'Toc toc toc !':'Une invitation !',.6);gros(0,.17,.56,.56,imageDe(animal),nomDe(animal),null)
      label(scene.dire(a),-.24,3.1)
      bouton(-.55,-.52,1,.32,a.genre==='invite'?'J’y vais !':'Oui !',r(true),'#17956b');bouton(.55,-.52,1,.32,'Pas maintenant',r(false),'#a83a52')
      if(d)label('Dis oui seulement à quelqu’un que tu connais',-.8,3.1)
      return true
    },
    /* Le hall, quand il y a du monde. Le milieu reste libre : c'est là qu'on se voit. */
    hall(){
      const l=scene.hall.gens,g=l.find(x=>x.id===fiche)
      if(fiche&&!g)fiche=''
      if(g){
        const la=g.t===HALL,nom=nomDe(g.animal)
        label(mot||nom+' · '+ou(g),.62,3.1)
        gros(-1.16,-.62,.5,.5,imageDe(g.animal),nom,null)
        if(la)bouton(-.24,-.5,1.18,.27,'Jouer avec '+nom+' →',()=>{scene.jouerAvec(g.id);fiche='';go('jeux')},'#e0559b')
        else if(g.v)bouton(-.24,-.5,1.18,.27,g.y?'Rejoindre la partie →':'👀 Aller voir →',()=>{fiche='';voir(g.id)},'#e0559b')
        else panel(-.24,-.5,1.18,.27,null,(c,W,H)=>text(c,g.y?'Regarde une partie':'On ne peut pas le rejoindre là',W/2,H/2,W-30,44))
        bouton(.98,-.5,1.1,.27,'← Retour',()=>{fiche='';update()},'#3a3f9e')
        bouton(-.24,-.8,1.18,.24,scene.hall.muets.has(g.id)?'Entendre de nouveau':'Couper sa voix',()=>{scene.hall.couperSon(g.id);update()},'#3a3f6e','#fff',46)
        bouton(.98,-.8,1.1,.24,'Bloquer',()=>{scene.hall.bloquer(g.id);fiche='';this.message=nom+' ne peut plus te voir, te parler ni t’inviter';update()},'#7a2f45','#fff',46)
        return
      }
      label(mot||(lien.commun?'Le hall · ':'Ton salon privé · ')+(l.length+1)+' personnes',.62,2.2)
      const w=Math.min(.62,3.5/l.length)
      l.forEach((g,i)=>panel((i-(l.length-1)/2)*(w+.03),-.6,w,.36,()=>{fiche=g.id;update()},(c,W,H)=>{
        c.fillStyle=g.j&&!g.y?'#4b2a8f':'#1d1a45';c.fillRect(0,0,W,H);text(c,imageDe(g.animal)+(g.m?' 🎤':''),W/2,H*.3,W,H*.36);text(c,nomDe(g.animal),W/2,H*.62,W-14,36);text(c,ou(g),W/2,H*.85,W-14,27,accent())}))
      bouton(-1.32,-.96,.8,.27,'Jeux',()=>go('jeux'),'#e0559b');bouton(-.44,-.96,.8,.27,'Vidéothèque',()=>go('clips'),'#5b3df5');micro(.44,-.96,.8);bouton(1.32,-.96,.8,.27,'Réglages',()=>go('ensemble'),'#3a3f6e')
      label('Touche quelqu’un pour jouer avec lui ou aller le voir',-1.23,3.1)
    },
    /* La ligne du bas quand on est tout seul. */
    ligne(){return mot||(lien.etat==='seul'?lien.accueil?'On ouvre la porte du hall…':'Tu restes seul':'Tu es le premier dans le hall. Les autres paraîtront ici.')},
    dessiner(){
      if(lien.etat==='attente'){
        label('On cogne à la porte…',.55);quatre(lien.code,.12)
        label('Ton ami doit dire « oui » dans son casque',-.24,3.1);button(0,-.6,1,'Annuler',()=>{lien.quitter();update()});return
      }
      if(vue==='code'){
        label(mot||'Quels sont les quatre animaux du salon privé ?',.62,3.1);quatre(saisie,.36,.24)
        ANIMAUX.forEach((a,i)=>gros((i%5-2)*.4,-.02-(i/5|0)*.37,.37,.34,a[1],a[2],()=>{if(saisie.length>3)return;saisie+=i;mot='';if(saisie.length===4){const c=saisie;essayer(async()=>{try{await lien.entrer(c);vue='accueil'}finally{saisie=''}})}else update()}))
        button(-.55,-.72,1,'← Retour',()=>{vue='accueil';saisie='';mot='';update()});button(.55,-.72,1,'Effacer',()=>{saisie=saisie.slice(0,-1);update()});return
      }
      label(mot||'Ton animal',.62,3.1)
      ANIMAUX.forEach((a,i)=>gros((i-4.5)*.268,.37,.255,.27,a[1],a[2],()=>{lien.choisir(a[0]);update()},a[0]===lien.animal))
      if(lien.etat==='ensemble'&&!lien.commun){
        label('Ton salon privé : dis ces quatre animaux à ton ami',.1,3.1);quatre(lien.code,-.17,.25)
        micro(-.95,-.56);bouton(0,-.56,.86,.24,'Voir le salon',()=>go('accueil'),'#e0559b','#fff',46);bouton(.95,-.56,.86,.24,'Hall commun',()=>{lien.quitter();entrer()},'#3a3f6e','#fff',46)
        return
      }
      if(lien.etat==='ensemble'){
        bouton(-.85,.02,1.1,.24,'← Retour au hall',()=>go('accueil'),'#e0559b','#fff',46);micro(.27,.02,1.04)
        bouton(1.35,.02,1.02,.24,'Rester seul',()=>{lien.accueil=false;lien.quitter();update()},'#3a3f6e','#fff',46)
      }else bouton(0,.02,1.6,.24,'Entrer dans le hall commun',entrer,'#e0559b','#fff',46)
      label('Ou juste entre amis, à l’abri des autres',-.24,3.1)
      bouton(-.62,-.48,1.16,.27,'Ouvrir un salon privé',()=>essayer(()=>lien.creer()),'#5b3df5','#fff',46);bouton(.62,-.48,1.16,.27,'J’ai un code',()=>{vue='code';saisie='';mot='';update()},'#5b3df5','#fff',46)
      if(lien.etat==='seul')proches.forEach((p,i)=>bouton((i-(proches.length-1)/2)*.98,-.8,.94,.26,imageDe(p.animal)+' Rejoindre '+nomDe(p.animal),()=>essayer(()=>lien.entrer(p.code)),'#17756b','#fff',46))
      if(lien.amis)button(0,-1.08,1.2,'Oublier mes amis',()=>{lien.oublier();proches=[];mot='C’est fait : il faudra redire oui à chacun';update()})
    }
  }
}
/* Les jeux à adversaire d'abord quand on est plusieurs. */
export const pourNous=l=>[...l].sort((a,b)=>rang(a)-rang(b))
const rang=g=>({duel:0,course:1})[genre(g.id)]+(['terre','riposte','village'].includes(g.id)?1:0)
