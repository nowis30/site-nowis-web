import {kit} from './kit.js'
import {projeter} from './lutins/projection.js?v=2'
import {guide,robot} from './guide.js'
import {chess,parch} from './royal.js'
import {casse} from './casse.js'
import {mots} from './mots.js'
import {voyage} from './voyage.js'
import {lutins} from './lutins.js'
import {cinema} from './cinema.js?v=30'
import {isStereoSource} from './stereoscopic.mjs'
import {special} from './special.js?v=27'
import {adresse} from './adresse.js'
import {atelier} from './atelier.js'
import {MONDES,mondeDe,decorer} from './decor.js'
import {toucheur} from './mains.js'
import * as musique from './musique.js'
import {bruit,reglage,choisirMusique,taire} from './sons.js'
import {compagnons,lirePose} from './compagnons.js'
import {partie,avecHasard,enRang,genre,DUELS} from './duo.js?v=27'
import {nomDe,imageDe} from './lien.js'
import {diffuseur,spectateur,feuilles} from './miroir.js'
import {creerHall,HALL,enCercle,surLesCotes} from './hall.js'
const modes=new Map()
for(const [fn,ids] of [
  [special,'vertige smash-50 mecafab terre riposte'],[chess,'chess'],[parch,'parchesi'],
  // Tous les jeux du salon se jouent avec les mains : on prend, on lance, on frappe, on range.
  [atelier,'tower-blocks shape-clicker memory-card connect-four tic-tac-toe dice-roll-simulator tilting-maze 2048'],
  [adresse,'fruit-slicer whack-a-mole insect-catch emoji-catcher archery snatcher simon-says rock-paper-scissors breakout ping-pong'],
  [casse,'candy-crush tetris sliding-puzzle sudoku minesweeper solitaire'],
  [mots,'wordle hangman speed-typing typing typing-challenge type-number-guessing speak-number-guessing quiz combien-de-oui'],
  [lutins,'lutins-tannants'],
  [voyage,'pac-man snake crossy-road doodle-jump flappy-bird poker heritier']
])for(const id of ids.split(' '))modes.set(id,fn)
const refaits=new Set([...modes].filter(([,f])=>f!==chess&&f!==parch).map(([id])=>id))
export const supports=id=>modes.has(id)
const names={'pac-man':'Tour de planète','candy-crush':'Berlingots','flappy-bird':'Lunettes d’aviateur','doodle-jump':'De nuage en nuage',tetris:'Les briques dansent',solitaire:'Thé au jardin',heritier:'Le petit village',poker:'Menteur !',sudoku:'Neuf nuages',minesweeper:'La mouffette dort','sliding-puzzle':'Tout glisse',snake:'Serpentin','crossy-road':'La poule voyage',wordle:'Cinq lettres',hangman:'La montgolfière','speed-typing':'Champignons chanteurs',typing:'L’alphabet en pyjama','typing-challenge':'Le tapis roulant','type-number-guessing':'Le coffre-fort','speak-number-guessing':'Le perroquet distrait',quiz:'La bonne idée','combien-de-oui':'La machine à oui',snatcher:'Pistache et les golems','2048':'Petits monstres','tilting-maze':'Le hamster','shape-clicker':'Glouton','tic-tac-toe':'Coussins volants',breakout:'Le goûter des souris','insect-catch':'Les lucioles','fruit-slicer':'Salade volante','tower-blocks':'La tour du frigo'}
export const display=item=>names[item.id]||item.title
export function studio(T,rig,data,update,home,recenter,screen,mains,salle,vider=()=>{}){
  let active,game,helper,theme='',old,paused=false,paysage
  const doigt=toucheur(T)
  const sources=data.local?.length?[...data.videos,...data.local]:data.videos
  const bot=robot(T,rig,talk)
  bot.g.visible=!data.meta
  const light=new T.HemisphereLight(0xfff6ef,0xb3adff,1.84)
  const sun=new T.DirectionalLight(0xffe7cd,2.46);sun.position.set(-2,4,2)
  rig.add(light,sun)
  const lobby=kit(T,rig)
  // ---------- Les amis ----------
  const lien=data.lien,kitAmis=kit(T,rig),copains=compagnons(T,rig,kitAmis),debrancher=[],tete={p:new T.Vector3(),q:new T.Quaternion()},M=new T.Matrix4(),E=new T.Vector3()
  // Chacun est à un endroit : le hall, un film, ou une table. On ne partage un jeu qu'avec ceux de sa table.
  let jeu=null,compteur=0,seul=0,prochainePose=0,prochaineNote=0,derniereNote='',enFilm=false,parcourt=false,obs=null,avec=[],bouge=false
  const FERMES=new Set(['mecafab','terre','vertige']) // ces deux-là prennent toute la place : on ne peut pas s'y joindre d'ici
  const absents=new Set(),arrivee=new Map(),public_=new Map(),nomJeu=id=>{const g=data.games.find(x=>x.id===id);return g?display(g):'un jeu'},animalDe=id=>lien?.membres.find(m=>m.id===id)?.animal||'renard'
  const tablee={get moi(){return lien.moi},get membres(){return lien.membres},get lent(){return lien.lent},
    get relies(){return jeu?lien.relies.filter(q=>jeu.ids.includes(q)&&!absents.has(q)):[]},
    dire(t,d,a){for(const q of a?[a]:this.relies)lien.dire(t,d,q)}}
  const maTable=()=>obs?obs.table:jeu?jeu.par+'-'+jeu.tour:game?'s'+lien.moi+'-'+seul:enFilm?'film'+lien.moi:HALL
  const ici=()=>hall?hall.gens.filter(g=>g.t===HALL):[]
  /* Je change d'endroit : on le dit une seule fois, quand tout est en place. */
  function deplacer(){if(!hall||bouge)return;bouge=true;queueMicrotask(()=>{bouge=false;if(ferme)return;hall.aller({t:maTable(),j:obs?obs.jeu:game?.id||'',y:!!obs,v:!!game&&!FERMES.has(game.id)});asseoir()})}
  let ferme=false
  function asseoir(){
    if(!hall||obs)return
    const la=game?jeu?lien.membres.filter(m=>m.moi||tablee.relies.includes(m.id)):[]:enFilm?[]:lien.membres.filter(m=>m.moi||ici().some(g=>g.id===m.id))
    copains.maj(la)
    if(game){if(jeu&&!active?.duo)jeu.ids.forEach((q,i)=>{const o=copains.tous.get(q),moi=jeu.ids.indexOf(lien.moi);if(o&&i!==moi)copains.placer(o,...enRang(i,moi))});return}
    const l=la.map(m=>m.id).sort((a,b)=>a-b),moi=l.indexOf(lien.moi);let n=0
    l.forEach((q,i)=>{const o=copains.tous.get(q);if(!o)return;copains.placer(o,...(parcourt?surLesCotes(n++):enCercle(i,moi,l.length)));if(o.texte&&o.texte!=='Allo !')copains.bulle(q,'')})
    if(!data.meta&&!active)bot.g.position.set(l.length>1&&!parcourt?2.1:1.06,bot.g.position.y,l.length>1&&!parcourt?-.7:-1.15)
  }
  const plusPetit=l=>[...l].sort((a,b)=>a-b)[0]
  function convoquer(item,ids){
    const a={id:item.id,tour:++compteur,ids:[...ids].sort((a,b)=>a-b),graine:Math.random()*2**31|0,par:lien.moi,theme:game===item?theme:''}
    for(const q of a.ids)if(q!==lien.moi)lien.dire('jeu',a,q)
    demarrer(item,a)
  }
  function suivre(de,a){
    const item=data.games.find(g=>g.id===a?.id);if(!item||!supports(item.id)||!Array.isArray(a.ids)||a.ids.length>8||!a.ids.every(q=>typeof q==='string')||!a.ids.includes(lien.moi)||!Number.isSafeInteger(a.tour))return
    const deMaTable=jeu?.ids.includes(de)&&!absents.has(de)
    // Personne ne m'emmène quelque part sans que j'aie dit oui.
    if(!deMaTable&&!hall.permis(de))return
    // La même partie, avec un ami de plus.
    if(jeu&&a.tour===jeu.tour&&a.id===jeu.id&&a.par===jeu.par){for(const q of a.ids)if(!jeu.ids.includes(q)||absents.has(q)){absents.delete(q);arrivee.set(q,performance.now())}jeu.ids.splice(0,99,...a.ids);deplacer();return}
    if(deMaTable&&(a.tour<jeu.tour||a.tour===jeu.tour&&+a.par>+jeu.par))return
    compteur=Math.max(compteur,a.tour);vider();demarrer(item,a)
  }
  /* Quelqu'un que j'ai accepté vient s'asseoir. */
  function accueillir(id){
    if(!game||obs)return
    const places=DUELS[game.id]||8,la=[lien.moi,...tablee.relies.filter(q=>q!==id)]
    // Table pleine : il regarde, et pourra redemander quand une place se libère.
    if(la.length>=places)return lien.dire('plein',0,id)
    bruit('bravo',.5)
    // Un contre l'autre, ou premier ami : la partie repart, tous ensemble.
    if(!jeu||DUELS[game.id])return convoquer(game,[...la,id])
    // Côte à côte : il s'installe sans déranger personne.
    absents.delete(id);arrivee.set(id,performance.now());if(!jeu.ids.includes(id))jeu.ids.push(id)
    for(const q of tablee.relies)lien.dire('jeu',{...jeu,etat:null},q)
    deplacer()
  }
  function depart(id){
    if(obs?.de===id)return finRegard(nomDe(animalDe(id))+' est parti')
    public_.delete(id);avec=avec.filter(q=>q!==id)
    if(!jeu||!jeu.ids.includes(id)||absents.has(id))return
    const i=jeu.ids.indexOf(id),duel=i<(DUELS[jeu.id]||0),item=game
    absents.add(id);bruit('oups',.5)
    const reste=[lien.moi,...tablee.relies]
    if(duel){if(reste.length<2){vider();demarrer(item,null)}else if(plusPetit(reste)===lien.moi)convoquer(item,reste)}
    deplacer()
  }
  const hall=lien?creerHall(lien,{
    surLieu(id,nouveau){
      if(ferme)return
      const l=id&&hall.lieux.get(id)
      if(l){
        if(obs&&obs.de===id){if(!l.j||l.y)return finRegard(nomDe(animalDe(id))+' a quitté le jeu');if(obs.table!==l.t||obs.jeu!==l.j){obs.table=l.t;obs.jeu=l.j;lien.dire('voir',1,id)}}
        if(public_.has(id)&&(!l.y||l.t!==maTable()))public_.delete(id)
        if(!game&&!enFilm&&!obs&&nouveau&&l.t===HALL){bruit('bravo',.4);asseoir();copains.bulle(id,'Allo !');setTimeout(()=>copains.bulle(id,''),4000)}
      }
      deplacer();asseoir();data.surHall?.()
    },
    surParti(id){depart(id);asseoir()},
    surAppel(){if(hall.appel)bruit('tambour1');data.surHall?.()},
    surOui:accueillir,
    surNon(id){avec=avec.filter(q=>q!==id);annoncerNon(nomDe(animalDe(id))+' dit : pas cette fois')}
  }):null
  if(lien){
    const on=(t,f)=>debrancher.push(lien.sur(t,f))
    on('membres',()=>{if(lien.etat==='seul'&&hall.lieux.size)hall.vider();asseoir();data.surHall?.()})
    on('pose',(id,d)=>{if(!obs&&hall.avecMoi(id))copains.poser(id,d)})
    on('message',(de,t,d)=>{
      if(!hall.present(de))return
      if(t==='jeu')suivre(de,d)
      else if(t==='m'){if(jeu?.ids.includes(de))active?.duo?.recevoir(de,Array.isArray(d)?d:[])}
      else if(t==='note'){if(jeu?.ids.includes(de)&&typeof d==='string')copains.bulle(de,d)}
      else if(t==='plein'){if(hall.permis(de)){if(obs?.de===de)annoncerNon('La table est pleine pour l’instant');else observer(de)}}
      else if(t==='voir'){if(game&&!obs&&!FERMES.has(game.id)){if(!public_.has(de))bruit('pop',.4);public_.set(de,[]);emission.recommencer()}}
      else if(t==='vue'){if(obs?.de===de)obs.s.recevoir(d)}
      else if(t==='oeil'){if(public_.has(de)&&Array.isArray(d))public_.set(de,d.slice(0,10))}
      else if(t==='yeux'){
        if(obs?.de===de)copains.voirYeux(d)
        else if(jeu?.ids.includes(de)){const o=copains.tous.get(de);if(o)copains.voirYeux(d,{x:o.g.position.x,z:o.g.position.z,r:o.g.rotation.y})}
      }
    })
  }
  // ---------- Regarder, ou être regardé ----------
  let affichette=null,yeuxVus=0,prochainsYeux=0,avis=null,finAvis=0
  const emission=lien&&diffuseur(T,{public:()=>!!game&&!obs&&public_.size,
    async envoyer(n,cle,d){for(const f of feuilles(n,cle,d))for(const q of public_.keys())lien.dire('vue',f,q)},
    photo:()=>({racine:game&&active?active.props:null,rig,info:{jeu:game?.id||'',theme:game?theme||mondeDe(game.id):'',texte:game&&active?.texte||''},gens:[[lien.animal,0,0,0,lirePose(tete,mains),''],...copains.places()]})})
  /* Qui a quitté ma table ? On laisse d'abord le temps à un nouveau venu d'arriver. */
  let ronde=0
  function verifier(t){
    if(!jeu||t<ronde)return
    ronde=t+700;for(const q of [...jeu.ids]){if(q===lien.moi||absents.has(q)||performance.now()-(arrivee.get(q)||0)<6000)continue;const l=hall.lieux.get(q);if(!l||l.t!==maTable()||l.y){depart(q);return}}
  }
  function promenerYeux(t){
    if(t<prochainsYeux||obs)return
    prochainsYeux=t+900
    if(!public_.size){if(copains.nombreYeux&&!(jeu&&tablee.relies.length))copains.voirYeux([]);if(yeuxVus&&jeu)tablee.dire('yeux',[]);return}
    const l=[...public_].map(([id,p])=>({id:'v'+id,c:+id%6||0,p}));for(const id of public_.keys())public_.set(id,[])
    copains.voirYeux(l);tablee.dire('yeux',l);for(const q of public_.keys())lien.dire('yeux',l.filter(o=>o.id!=='v'+q),q)
  }
  function compterYeux(){
    const n=obs?0:copains.nombreYeux,k=active;if(n===yeuxVus&&(!n||!k||affichette?.parent===k.ui))return
    yeuxVus=n;affichette?.removeFromParent();affichette=null
    if(n&&k&&game)affichette=k.tag(k.ui,'👀 '+n+(n>1?' regardent':' regarde'),.62,.83,-1.62,.42,.09,'#3a2a78')
  }
  /* Un petit mot qui passe, dans un jeu comme dans le hall. */
  function annoncerNon(m){
    if(!active)return data.surMot?.(m)
    avis?.removeFromParent();avis=active.group(active.root,0,active.root.scale.x<1?.5:.33,-.8);active.tag(avis,m,0,.085,0,.62,.075,'#ffffff',null,false,'#3a2a78');finAvis=performance.now()+4000
  }
  function finRegard(m){home();data.surMot?.(m)}
  // Les places autour de la table : [x, z]. On regarde toujours vers le milieu.
  const PLACES=[[1.12,-.7],[-1.12,-.7],[.95,.25],[-.95,.25],[.9,-1.5],[-.9,-1.5]]
  /* Aller voir quelqu'un jouer. On garde sa voix, on perd ses mains, et on peut demander à jouer. */
  function observer(id){
    const l=hall?.lieux.get(id);if(!l?.v||l.y)return annoncerNon('Cette partie ne se regarde pas')
    const k=begin();vider();k.ui.scale.setScalar(.66);bot.g.visible=false;copains.maj([])
    const monde=k.group(k.root),S=new T.Vector3(),haut=new T.Vector3(0,1,0),v=new T.Vector3(),q=new T.Quaternion(),qui=nomDe(animalDe(id));let place=Math.random()*PLACES.length|0,r=0,titre=null,info={},dernier='',texte='',bouton=null,demande=null
    const asseoirIci=()=>{while(info.jeu==='lutins-tannants'&&PLACES[place][1]<-1)place=(place+1)%PLACES.length;const [x,z]=PLACES[place];S.set(x,0,z);r=Math.atan2(x,z+.55)}
    asseoirIci()
    const titrer=t=>{if(t===dernier)return;dernier=t;titre?.removeFromParent();titre=k.tag(k.ui,t,0,.687,-1.61,1.35,.119,'#ffffff',null,false,'#3a2a78')}
    // Le gros bouton du milieu dit toujours où on en est.
    const proposer=()=>{const a=hall.attend(id);if(a===demande)return;demande=a;bouton?.removeFromParent();bouton=k.tag(k.ui,a?'On attend sa réponse…':'🙋 Demander à jouer',0,.4,-1.6,1.1,.13,a?'#4a4a78':'#17956b',a?null:()=>{hall.demander(id);bruit('pop');proposer()})}
    k.tag(k.ui,'← Hall',-.32,.55,-1.6,.6,.105,'#3a3f9e',home);k.tag(k.ui,'Autre place →',.32,.55,-1.6,.6,.105,'#b4457f',()=>{place=(place+1)%PLACES.length;asseoirIci()})
    titrer('On va voir '+qui+'…')
    const s=spectateur(T,k,monde,{
      oeil(){v.copy(tete.p).applyAxisAngle(haut,r).add(S);q.setFromAxisAngle(haut,r).multiply(tete.q);return [v.x,v.y,v.z,q.x,q.y,q.z,q.w].map(n=>Math.round(n*1000))},
      montrerYeux:p=>lien.dire('oeil',p,id),redemander:()=>lien.dire('voir',1,id),surFin:finRegard,
      surImage(f){
        if(f.i){
          const j=supports(f.i.jeu)?f.i.jeu:'',th=Object.hasOwn(MONDES,f.i.theme)?f.i.theme:'jardin'
          if(th!==info.theme){paysage?.fermer();lobby.clear();paysage=decorer(lobby,th);light.color.set(paysage.lumiere);light.intensity=2.1}
          if(j!==info.jeu){musique.couper();if(j)musique.mettre(j)}
          const change=j!==info.jeu;info={jeu:j,theme:th};if(change)asseoirIci();titrer(j?qui+' · '+nomJeu(j):qui+' choisit un jeu…');texte=String(f.i.texte||'').slice(0,90)
        }
        if(Array.isArray(f.a)){
          const l=f.a.slice(0,8).filter(Array.isArray);copains.maj(l.map((g,i)=>({id:'o'+i,animal:nomDe(g[0])?g[0]:'renard'})))
          l.forEach((g,i)=>{const o=copains.tous.get('o'+i);if(!o||![g[1],g[2],g[3]].every(Number.isFinite))return;copains.placer(o,g[1]/1000,g[2]/1000,g[3]/1000);if(g[4])copains.poser('o'+i,g[4]);copains.bulle('o'+i,i?typeof g[5]==='string'?g[5]:'':texte)})
        }
      }})
    obs={s,de:id,table:l.t,jeu:l.j,oeil:new T.Vector3(),tick(t,dt,sources){
      proposer()
      // Le bâton de la manette promène les yeux, dans le sens où l'on regarde. Jamais au milieu de la table.
      let x=0,y=0;for(const c of sources){const a=c.gamepad?.axes;if(a?.length>=2&&Math.hypot(a.at(-2),a.at(-1))>Math.hypot(x,y)){x=a.at(-2);y=a.at(-1)}}
      if(Math.hypot(x,y)>.2){v.set(x,0,y).applyQuaternion(tete.q).setY(0).applyAxisAngle(haut,r).setLength(Math.min(1,Math.hypot(x,y))*dt*1.3);S.add(v)}
      v.copy(tete.p).setY(0).applyAxisAngle(haut,r).add(S);v.z+=.55;const d=v.length();if(d<.98)S.addScaledVector(d>.01?v.divideScalar(d):v.set(0,0,1),.98-d);else if(d>5)S.addScaledVector(v.divideScalar(d),5-d)
      for(const g of [monde,lobby.root,kitAmis.root]){g.rotation.y=-r;g.position.copy(S).multiplyScalar(-1).applyAxisAngle(haut,-r)}
      this.oeil.copy(tete.p).applyAxisAngle(haut,r).add(S)
      s.tick(t,dt)
    },fermer(){s.fermer();for(const g of [lobby.root,kitAmis.root]){g.rotation.y=0;g.position.set(0,0,0)}copains.voirYeux([]);copains.maj([])}}
    screen.visible=false;if(salle)salle.visible=false;paysage?.fermer();lobby.clear();paysage=decorer(lobby,'jardin');info.theme='jardin'
    lien.dire('voir',1,id);deplacer()
  }
  function scenery(){
    bot.g.position.x=game?1.42:1.06;bot.g.position.z=game?-1.3:-1.15
    paysage?.fermer();paysage=null
    lobby.clear();lobby.props.visible=true
    screen.visible=!game
    if(salle)salle.visible=!game
    if(game){
      // The original Riposte and Smash 50 engines render their own scenery.
      if(['riposte','smash-50'].includes(game.id)){light.color.set(0xffe7cd);light.intensity=1.84;bot.g.visible=false;return}
      paysage=decorer(lobby,theme||mondeDe(game.id))
      light.color.set(paysage.lumiere);light.intensity=2.1
      return
    }
    light.intensity=1.84
    const {box,disc,body,group,props}=lobby
    const neon=0xfdbd4d,metal=0x544659
    light.color.set(0xffead7)
    for(let i=0;i<12;i++){
      const a=group(props);a.rotation.y=i*Math.PI/6
      box(a,metal,1.05,0,-4.3,.192,3.51,.26)
      box(a,neon,1.05,0,-4.158,.033,3.33,.024)
    }
    for(const side of [-1,1]){
      const p=group(props,side*2.76,-1.57,-2.34);p.rotation.y=-side*.68
      for(let i=0;i<3;i++){
        box(p,metal,0,.4+i*.805,0,.826,.79,.58)
        disc(p,0x141225,0,.4+i*.805,.3,.31,.035).rotation.x=Math.PI/2
        body(p,'ring',neon,0,.4+i*.805,.325,.285,.285,.285)
      }
    }
    lobby.batch(props)
  }
  scenery()
  function talk(){
    if(helper){helper.close();helper=null;paused=false;musique.baisser(false);if(active)active.root.visible=true;else update();return}
    paused=true
    if(active){active.root.visible=false;active.suspend?.()}
    helper=kit(T,rig)
    musique.baisser(true)
    guide(helper,game?'jeu '+display(game):'accueil',talk)
  }
  function close(){
    const regardait=obs;obs=null;regardait?.fermer();helper?.close();active?.close();helper=active=game=undefined;jeu=null;absents.clear();arrivee.clear();public_.clear();pancarte=avis=invitation=null;enFilm=false;copains.voirYeux([]);deplacer();asseoir();bot.g.visible=!data.meta;paused=false;theme='';taire();musique.couper();musique.baisser(false);scenery();asseoir()
  }
  function begin(){
    close();active=kit(T,rig,mains);recenter()
    return active
  }
  function launch(item){
    if(!supports(item.id))return update()
    // On reste avec ceux de sa table; ceux qu'on attendait dans le hall reçoivent une invitation.
    if(jeu&&tablee.relies.length)return convoquer(item,[lien.moi,...tablee.relies])
    demarrer(item,null)
    const l=avec;avec=[];if(hall&&!FERMES.has(item.id))setTimeout(()=>{if(game===item)for(const id of l)hall.inviter(id)},60)
  }
  // Retour aux affiches : si on jouait ensemble, le prochain jeu les invitera d'un coup.
  const galerie=()=>{avec=jeu?tablee.relies:[];update()}
  function demarrer(item,annonce){
    if(!supports(item.id))return update()
    const garde=game===item?theme:''
    if(annonce)vider()
    const k=begin()
    theme=annonce?.theme||garde;jeu=annonce&&{...annonce,ids:[...annonce.ids],etat:null};if(!jeu)seul++;else for(const q of jeu.ids)arrivee.set(q,performance.now())
    bot.g.visible=!data.meta&&(!jeu||jeu.ids.length<3)
    const duel=jeu&&genre(item.id)==='duel'?partie(tablee,{...annonce,ids:jeu.ids},copains):null;if(duel?.joue)k.duo=duel
    game=item;scenery()
    // Le panneau et les anciens plateaux sont rapprochés de l'œil : même image, mais à portée de main.
    k.ui.scale.setScalar(.66)
    if(!refaits.has(item.id))k.root.scale.setScalar(.66),k.ui.scale.setScalar(1)
    const noms=Object.keys(MONDES)
    const tools=[
      ['Galerie',galerie],['Rejouer',()=>launch(item)],['',()=>{theme=noms[(noms.indexOf(theme||mondeDe(item.id))+1)%noms.length];scenery();themeLabel()}],
      ['Hall',home]
    ]
    let themeObj,sonObj
    function themeLabel(){
      themeObj?.removeFromParent()
      themeObj=k.tag(k.ui,MONDES[theme||mondeDe(item.id)].nom+' →',.245,.535,-1.6,.466,.097,'#b4457f',tools[2][1])
    }
    function sonLabel(){
      sonObj?.removeFromParent()
      sonObj=k.tag(k.ui,reglage.musique?'Musique · oui':'Musique · non',0,.83,-1.62,.6,.09,'#17756b',()=>{choisirMusique(!reglage.musique);sonLabel()})
    }
    tools.forEach(([name,action],i)=>{if(i!==2)k.tag(k.ui,name,(i-1.5)*.49,.535,-1.6,.466,.097,'#3a3f9e',action).userData.menu=true})
    if(!['riposte','smash-50'].includes(item.id)){themeLabel();if(!data.meta)sonLabel()}
    if(hall&&!FERMES.has(item.id))k.tag(k.ui,'👋 Inviter',-.62,.83,-1.62,.42,.09,'#17956b',inviter).userData.menu=true
    k.tag(k.ui,display(item),0,.687,-1.61,1.35,.119,'#ffffff',null,false,'#3a2a78')
    k.host=data.host;k.videos=sources;k.gallery=galerie
    if(jeu)avecHasard(jeu.graine,()=>modes.get(item.id)(k,item.id));else modes.get(item.id)(k,item.id)
    derniereNote='';asseoir();deplacer()
    if(!data.meta&&!['riposte','smash-50'].includes(item.id))musique.mettre(item.id)
  }
  // Quelqu'un m'invite ou veut jouer : une pancarte, deux boutons, sans quitter ce qu'on fait.
  let pancarte=null,montre=null,invitation=null
  const dire=a=>a.genre==='porte'?nomDe(a.animal)+' veut entrer chez vous':nomDe(animalDe(a.de))+(a.genre==='demande'?jeu&&DUELS[jeu.id]&&tablee.relies.length?' veut jouer (on recommence)':' veut jouer avec toi':' t’invite : '+nomJeu(a.jeu))
  function porte(d){
    if(avis&&performance.now()>finAvis){avis.removeFromParent();avis=null}
    const a=d?{genre:'porte',id:d.id,animal:d.animal,cle:'p'+d.id}:hall?.appel,cle=a?a.cle||a.genre+a.de+a.jeu:''
    if(!active||!cle){if(pancarte){pancarte.removeFromParent();pancarte=null}montre='';return}
    if(cle===montre&&pancarte)return
    pancarte?.removeFromParent();montre=cle;if(a.genre==='porte')bruit('tambour1')
    const r=oui=>()=>{pancarte?.removeFromParent();pancarte=null;montre='';a.genre==='porte'?lien.repondre(a.id,oui):hall.repondre(a,oui)}
    pancarte=active.group(active.root,0,active.root.scale.x<1?.5:.33,-.8)
    active.tag(pancarte,imageDe(a.animal||animalDe(a.de))+' '+dire(a),0,.085,0,.66,.075,'#ffffff',null,false,'#3a2a78')
    active.tag(pancarte,a.genre==='invite'?'J’y vais !':'Oui !',-.16,0,0,.3,.08,'#17956b',r(true));active.tag(pancarte,'Pas maintenant',.16,0,0,.3,.08,'#a83a52',r(false))
  }
  /* Pendant un jeu : la liste de ceux qui sont dans le hall. */
  function inviter(){
    if(invitation){invitation.removeFromParent();invitation=null;return}
    const k=active,l=hall.gens.filter(g=>g.t!==maTable()),h=k.root.scale.x<1?.5:.33;invitation=k.group(k.root,0,h+.07+.08*Math.max(0,Math.ceil(l.length/3)-1),-.8)
    k.tag(invitation,'✕',.38,.085,0,.07,.07,'#a83a52',inviter)
    k.tag(invitation,l.length?'Qui veux-tu inviter ?':lien.etat==='ensemble'?'Personne d’autre ici en ce moment':'On se reconnecte…',0,.085,0,.66,.07,'#ffffff',null,false,'#3a2a78')
    l.forEach((g,i)=>k.tag(invitation,imageDe(g.animal)+' '+nomDe(g.animal)+(g.j?' (joue)':''),(i%3-(Math.min(3,l.length-(i/3|0)*3)-1)/2)*.25,-(i/3|0)*.08,0,.235,.07,'#e0559b',()=>{hall.inviter(g.id);invitation.removeFromParent();invitation=null;annoncerNon('Invitation envoyée à '+nomDe(g.animal))}))
  }
  function film(source,mode){
    const k=begin()
    enFilm=true;deplacer();asseoir()
    screen.visible=false
    if(salle)salle.visible=false
    lobby.props.visible=false;bot.g.visible=false
    if(source.scene==='lutins'||source.scene==='ramasse'){
      projeter(k,update,home,[light,sun],source.scene)
      return
    }
    const rawStereo=isStereoSource(source)
    const modes=[source.depth&&source.video&&!rawStereo&&'depth',(source.stereo||rawStereo)&&'stereo',source.video&&!rawStereo&&'2d',source.vr360&&!rawStereo&&'360'].filter(Boolean)
    if(!modes.includes(mode))mode=modes.includes('depth')?'depth':modes.includes('stereo')?'stereo':modes.includes('360')?'360':modes[0]
    const next=modes[(modes.indexOf(mode)+1)%modes.length]
    const labels={depth:'Relief + parallaxe',stereo:'Version 3D relief (SBS)','2d':'Version 2D originale','360':'Version VR 360'}
    const chosen={...source,nextModeLabel:labels[next],depthMode:mode==='depth',stereoMode:false,vr360Mode:false,
      ...(mode==='stereo'?{video:source.stereo||source.video,stereoMode:true,audio:undefined}:
        mode==='360'?{video:source.vr360,vr360Mode:true,audio:undefined}:{})}
    cinema(k,chosen,update,()=>film(sources[(sources.indexOf(source)+1)%sources.length]),
      modes.length>1?()=>film(source,next):null,home)
  }
  function web(item){film(item)}
  function press(c,start,ray,point){
    const h=mains?.cotes[c.userData.side==='left'?0:1]
    if(!helper&&!c.userData.focus?.userData?.menu&&active?.handle?.(ray,point,c,start,!start)){
      if(h)mains.sentir(h,start?.4:.25,35,start?'prendre':'bois')
      return
    }
    // Un jouet ou une touche sous la main passe avant le rayon.
    if(!start||(!c.userData.focus?.userData?.menu&&h&&mains.occupee(h.cote)))return
    const o=c.userData.focus
    if(o?.parent&&o.userData.action){bruit('clic');if(h)mains.vibrer(h,.25,25);o.userData.action(ray,c)}
  }
  // Le bout du doigt presse, le poing ramasse : pour tous les jeux, sans viser.
  const bout=new T.Vector3()
  function toucher(){
    const racine=(helper||active)?.root
    if(!racine||!mains||obs)return
    for(const h of mains.cotes){
      h.occupe=false
      if(!h.vue||h.tient){h.arme=false;h.serreAvant=h.ferme;continue}
      bout.copy(h.pointe);rig.localToWorld(bout)
      let v=doigt(racine,bout,.034)
      if(h.ferme&&!h.serreAvant&&!v&&!active?.handle){bout.copy(h.p);rig.localToWorld(bout);v=doigt(racine,bout,.045);if(v&&!h.pres&&!helper)presser(h,v)}
      h.serreAvant=h.ferme
      if(!v){h.arme=true;h.vise=null;continue}
      h.occupe=true
      if(h.vise!==v.objet){h.vise=v.objet;mains.sentir(h,.08,12,'effleure')}
      if(v.distance<.011&&h.arme&&(!h.pres||h.pres.tape)&&(!h.ferme||h.pince)){h.arme=false;presser(h,v)}
    }
  }
  // Vingt fois par seconde : ma tête, mes mains, et ce que je tiens s'il faut que l'ami le voie.
  function envoyerPose(trame,espace){
    if(!lien||!mains)return
    const v=trame?.getViewerPose?.(espace);if(!v)return
    M.fromArray(v.transform.matrix).premultiply(rig.matrixWorld.clone().invert()).decompose(tete.p,tete.q,E)
    const t=performance.now();if(t<prochainePose||!lien.ensemble||obs||enFilm)return
    prochainePose=t+48;const l=jeu?tablee.relies:game?[]:ici().map(g=>g.id);if(l.length)lien.vite(lirePose(tete,mains,active?.duo?.montrer?.()),l)
  }
  // Côte à côte, chacun voit où en est l'autre au-dessus de sa tête.
  function noter(t){
    if(!jeu||active?.duo||t<prochaineNote)return
    prochaineNote=t+(lien.lent?2500:500);const n=active?.texte||'';if(n!==derniereNote){derniereNote=n;tablee.dire('note',n.slice(0,110))}
  }
  function presser(h,v){
    mains.sentir(h,.55,40,'pop');v.objet.userData.action(undefined,undefined)
  }
  return {
    suspend(){active?.suspend?.()},
    get external(){return !helper&&active?.external},get jeuEnsemble(){return jeu},get busy(){return !!(active||helper)},get game(){return game},
    close,launch,observer,web,press,talk,porte,hall,nomJeu,dire,
    /* Le prochain jeu choisi invitera cette personne. */
    jouerAvec(id){avec=[id]},get avec(){return avec},oublierAvec(){avec=[]},
    /* Vrai pendant qu'on fouille dans les affiches : les autres se rangent sur les côtés. */
    set parcourt(oui){if(parcourt!==oui){parcourt=oui;asseoir()}},
    dispose(){ferme=true;hall?.fermer();debrancher.forEach(f=>f());close();copains.fermer();kitAmis.close();taire();musique.couper();bot.k.close();paysage?.fermer();lobby.close()},
    hit(ray){
      const group=helper?.root||active?.root
      const targets=group?[group]:[];if(bot.g.visible)targets.push(bot.g)
      const hits=ray.intersectObjects(targets,true)
      for(const h of hits){
        let o=h.object
        if(o.isInstancedMesh&&o.userData.targets)o=o.userData.targets[h.instanceId]
        while(o&&!o.userData.action)o=o.parent
        if(o)return {object:o,distance:h.distance,point:h.point,physical:true}
      }
    },
    point(c,ray,grip){
      if(!active||helper)return
      active.handle?.(ray,grip,c,false,false)
      active.aim?.(ray,c.userData.side)
      if(grip)active.contact?.(active.root.worldToLocal(grip.clone()))
    },
    mains(trame,espace,sources,dt){mains?.lire(trame,espace,sources,dt);if(mains)mains.racine.visible=!obs;envoyerPose(trame,espace)},
    tick(t,sources){
      const dt=Math.min(.05,Math.max(0,(t-(old??t))/1000));old=t
      bot.animate(t/1000);paysage?.tick(dt);musique.battre()
      if(!paused)active?.step(dt,sources)
      obs?.tick(t,dt,sources);copains.tick(dt,obs?obs.oeil:tete.p);noter(t);if(hall){verifier(t);emission.tick(t);promenerYeux(t)}compterYeux()
      helper?.step(dt,sources)
      toucher()
    }
  }
}

