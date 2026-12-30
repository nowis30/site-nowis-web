// Ce qu'on voit du hall : les gens, leur fiche, les invitations, et les réglages (animal, code, hall public).
// Rien à taper : le code d'un salon privé est fait de quatre animaux qu'on se dit de vive voix.
import {ANIMAUX,nomDe,imageDe} from './lien.js'
import {HALL} from './hall.js'
import {genre} from './duo.js?v=23'
export function salle({lien,scene,panel,button,label,text,accent,update,go,voir}){
  let vue='accueil',saisie='',proches=[],mot='',finMot=0,occupe=false,prochain=0,cherche=false,fiche='',essai=performance.now()+8000
  const essayer=async fn=>{if(occupe)return;occupe=true;mot='Un instant…';update();try{await fn();mot=''}catch(e){mot=e.message}finally{occupe=false;essai=0;update()}}
  const gros=(x,y,w,h,image,titre,action,choisi=false,fond='#1d1a45')=>panel(x,y,w,h,action,(c,W,H)=>{c.fillStyle=choisi?accent():fond;c.fillRect(0,0,W,H);text(c,image,W/2,H*.4,W,H*.46);text(c,titre,W/2,H*.84,W-14,Math.min(44,H*.19),choisi?'#0f1127':'#fff')})
  const bouton=(x,y,w,h,titre,action,fond,encre='#fff',taille=52)=>panel(x,y,w,h,action,(c,W,H)=>{c.fillStyle=fond;c.fillRect(0,0,W,H);text(c,titre,W/2,H/2,W-30,taille,encre,2)})
  const micro=(x,y,w=.86)=>bouton(x,y,w,.24,lien.micro?'🎤 Micro · oui':'🎤 Micro · non',()=>essayer(()=>lien.parler(!lien.micro).catch(()=>{throw Error('Le micro est bloqué. Active-le sur la page, avant d’entrer en VR')})),lien.micro?'#17956b':'#a83a52','#fff',46)
  const ou=g=>g.j?(g.y?'regarde : ':'joue : ')+scene.nomJeu(g.j):g.t===HALL?lien.commun?'dans le hall':'dans le salon':'regarde un film'
  function quatre(c,y,taille=.3){for(let i=0;i<4;i++){const a=c[i]===undefined?null:ANIMAUX[c[i]];gros((i-1.5)*(taille+.03),y,taille,taille,a?a[1]:'·',a?a[2]:'',null)}}
  const enPrive=()=>essayer(async()=>{vue='accueil';await lien.chezMoi()}),dehors=()=>essayer(async()=>{vue='accueil';await lien.dehors();go('accueil')})
  const versPublic=()=>{vue='public';mot='';go('ensemble')}
  const seulChezMoi=()=>lien.etat==='ensemble'&&!lien.commun&&lien.membres.length<2
  const rejoindre=y=>proches.forEach((p,i)=>bouton((i-(proches.length-1)/2)*1.04,y,1,.26,imageDe(p.animal)+' Rejoindre '+nomDe(p.animal),()=>{go('ensemble');essayer(()=>lien.entrer(p.code))},'#17756b','#fff',46))
  return {
    /* Appelé à chaque image. Un hall perdu (casque endormi, réseau coupé) se retrouve tout seul. */
    veiller(t,options){
      if(finMot&&t>finMot){finMot=0;mot='';update()}
      if(lien.etat==='seul'&&!occupe&&t>essai){essai=t+15000;(lien.public?lien.dehors():lien.chezMoi()).then(update).catch(()=>{})}
      // Tant qu'on est seul chez soi, on regarde si quelqu'un de la maison ou un ami est arrivé.
      if(seulChezMoi()&&t>prochain&&!cherche){prochain=t+(options?4000:9000);cherche=true;lien.proches().then(p=>{if(JSON.stringify(p)!==JSON.stringify(proches)){proches=p;scene.busy||update()}}).catch(()=>{}).finally(()=>{cherche=false})}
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
      label(mot||(lien.commun?'Le hall public · ':'Ton salon privé · ')+(l.length+1)+' personnes',.62,2.2)
      const w=Math.min(.62,3.5/l.length)
      l.forEach((g,i)=>panel((i-(l.length-1)/2)*(w+.03),-.6,w,.36,()=>{fiche=g.id;update()},(c,W,H)=>{
        c.fillStyle=g.j&&!g.y?'#4b2a8f':'#1d1a45';c.fillRect(0,0,W,H);text(c,imageDe(g.animal)+(g.m?' 🎤':''),W/2,H*.3,W,H*.36);text(c,nomDe(g.animal),W/2,H*.62,W-14,36);text(c,ou(g),W/2,H*.85,W-14,27,accent())}))
      bouton(-1.32,-.96,.8,.27,'Jeux',()=>go('jeux'),'#e0559b');bouton(-.44,-.96,.8,.27,'Vidéothèque',()=>go('clips'),'#5b3df5');micro(.44,-.96,.8);bouton(1.32,-.96,.8,.27,'Réglages',()=>go('ensemble'),'#3a3f6e')
      label('Touche quelqu’un pour jouer avec lui ou aller le voir',-1.23,3.1)
    },
    /* Tout seul : les portes vers les autres, sous les affiches. */
    portes(){
      if(lien.commun)bouton(-1.13,-.825,.86,.2,'🔒 Mon salon',enPrive,'#3a3f6e','#fff',46);else bouton(-1.13,-.825,.86,.2,'🌍 Hall public',versPublic,'#3a3f6e','#fff',46)
      bouton(0,-.825,1.28,.24,lien.commun?'Réglages':'👋 Inviter mes amis',()=>{vue='accueil';go('ensemble')},'#e0559b')
      if(!mot&&seulChezMoi()&&proches.length)rejoindre(-1.13)
      else label(mot||(lien.etat==='seul'?'On prépare ton salon…':lien.commun?'Tu es le premier dans le hall public. Les autres paraîtront ici.':'Tu es chez toi, en privé. Personne n’entre sans ton oui.'),-1.13,3.15)
    },
    dessiner(){
      if(lien.etat==='attente'){
        label('On cogne à la porte…',.55);quatre(lien.code,.12)
        label('Ton ami doit dire « oui » dans son casque',-.24,3.1);button(0,-.6,1,'Annuler',()=>{lien.quitter();update()});return
      }
      if(vue==='code'){
        label(mot||'Quels sont les quatre animaux de ton ami ?',.62,3.1);quatre(saisie,.36,.24)
        ANIMAUX.forEach((a,i)=>gros((i%5-2)*.4,-.02-(i/5|0)*.37,.37,.34,a[1],a[2],()=>{if(saisie.length>3)return;saisie+=i;mot='';if(saisie.length===4){const c=saisie;essayer(async()=>{try{await lien.entrer(c);vue='accueil'}finally{saisie=''}})}else update()}))
        button(-.55,-.72,1,'← Retour',()=>{vue='accueil';saisie='';mot='';update()});button(.55,-.72,1,'Effacer',()=>{saisie=saisie.slice(0,-1);update()});return
      }
      if(vue==='public'&&!lien.commun){
        label(mot||'Le hall public',.6);gros(0,.2,.5,.5,'🌍','',null)
        label('Tu verras et entendras d’autres visiteurs du site, que tu ne connais pas.',-.2,3.3);label('Pour un enfant : demande d’abord à un adulte.',-.4,3.1)
        bouton(-.62,-.72,1.16,.3,'Entrer',dehors,'#17956b');bouton(.62,-.72,1.16,.3,'Rester en privé',()=>{vue='accueil';go('accueil')},'#e0559b');return
      }
      label(mot||'Ton animal',.62,3.1)
      ANIMAUX.forEach((a,i)=>gros((i-4.5)*.268,.37,.255,.27,a[1],a[2],()=>{lien.choisir(a[0]);update()},a[0]===lien.animal))
      if(lien.commun){
        label('Tu es dans le hall public',.1,3.1)
        bouton(-1.1,-.2,1.02,.27,'← Retour au hall',()=>go('accueil'),'#e0559b','#fff',46);micro(0,-.2,1.02);bouton(1.1,-.2,1.02,.27,'🔒 Mon salon',enPrive,'#3a3f6e','#fff',46);return
      }
      label(lien.etat==='ensemble'?'Dis ces quatre animaux à ton ami. Tu lui diras oui quand il cognera.':'On prépare ton salon…',.1,3.3)
      if(lien.etat==='ensemble')quatre(lien.code,-.17,.25)
      const b=[['← Mon salon',()=>go('accueil'),'#e0559b'],['J’ai un code',()=>{vue='code';saisie='';mot='';update()},'#5b3df5'],null,['🌍 Hall public',versPublic,'#3a3f6e']]
      b.forEach((x,i)=>x?bouton((i-1.5)*.88,-.52,.84,.24,x[0],x[1],x[2],'#fff',44):micro((i-1.5)*.88,-.52,.84))
      if(seulChezMoi()&&proches.length)rejoindre(-.81)
      if(lien.amis)button(0,-1.08,1.2,'Oublier mes amis',()=>{lien.oublier();proches=[];mot='C’est fait : il faudra redire oui à chacun';update()})
    }
  }
}
/* Les jeux à adversaire d'abord quand on est plusieurs. */
export const pourNous=l=>[...l].sort((a,b)=>rang(a)-rang(b))
const rang=g=>({duel:0,course:1})[genre(g.id)]+(['terre','riposte','village'].includes(g.id)?1:0)
