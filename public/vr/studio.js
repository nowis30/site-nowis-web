import {kit} from './kit.js'
import {guide,robot} from './guide.js'
import {chess,parch} from './royal.js'
import {casse} from './casse.js'
import {mots} from './mots.js'
import {voyage} from './voyage.js'
import {cinema} from './cinema.js'
import {adresse} from './adresse.js'
import {atelier} from './atelier.js'
import {MONDES,mondeDe,decorer} from './decor.js'
import {toucheur} from './mains.js'
import * as musique from './musique.js'
import {bruit,reglage,choisirMusique,taire} from './sons.js'
import {compagnons,lirePose} from './compagnons.js'
import {partie,avecHasard,enRang,genre,PAGES} from './duo.js'
import {nomDe} from './lien.js'
const modes=new Map()
for(const [fn,ids] of [
  [chess,'chess'],[parch,'parchesi'],
  // Tous les jeux du salon se jouent avec les mains : on prend, on lance, on frappe, on range.
  [atelier,'tower-blocks shape-clicker memory-card connect-four tic-tac-toe dice-roll-simulator tilting-maze 2048'],
  [adresse,'fruit-slicer whack-a-mole insect-catch emoji-catcher archery snatcher simon-says rock-paper-scissors breakout ping-pong'],
  [casse,'candy-crush tetris sliding-puzzle sudoku minesweeper solitaire'],
  [mots,'wordle hangman speed-typing typing typing-challenge type-number-guessing speak-number-guessing quiz combien-de-oui'],
  [voyage,'pac-man snake crossy-road doodle-jump flappy-bird poker heritier']
])for(const id of ids.split(' '))modes.set(id,fn)
const refaits=new Set([...modes].filter(([,f])=>f!==chess&&f!==parch).map(([id])=>id))
export const supports=id=>modes.has(id)
const names={'pac-man':'Tour de planète','candy-crush':'Berlingots','flappy-bird':'Lunettes d’aviateur','doodle-jump':'De nuage en nuage',tetris:'Les briques dansent',solitaire:'Thé au jardin',heritier:'Le petit village',poker:'Menteur !',sudoku:'Neuf nuages',minesweeper:'La mouffette dort','sliding-puzzle':'Tout glisse',snake:'Serpentin','crossy-road':'La poule voyage',wordle:'Cinq lettres',hangman:'La montgolfière','speed-typing':'Champignons chanteurs',typing:'L’alphabet en pyjama','typing-challenge':'Le tapis roulant','type-number-guessing':'Le coffre-fort','speak-number-guessing':'Le perroquet distrait',quiz:'La bonne idée','combien-de-oui':'La machine à oui',snatcher:'Pistache et les golems','2048':'Petits monstres','tilting-maze':'Le hamster','shape-clicker':'Glouton','tic-tac-toe':'Coussins volants',breakout:'Le goûter des souris','insect-catch':'Les lucioles','fruit-slicer':'Salade volante','tower-blocks':'La tour du frigo'}
export const display=item=>names[item.id]||item.title
export function studio(T,rig,data,update,leave,recenter,screen,mains,salle,vider=()=>{}){
  let active,game,helper,theme='',old,paused=false,paysage
  const doigt=toucheur(T)
  const sources=[...data.videos,...data.local]
  const bot=robot(T,rig,talk)
  bot.g.visible=!data.meta
  const light=new T.HemisphereLight(0xfff6ef,0xb3adff,1.84)
  const sun=new T.DirectionalLight(0xffe7cd,2.46);sun.position.set(-2,4,2)
  rig.add(light,sun)
  const lobby=kit(T,rig)
  // ---------- Les amis ----------
  const lien=data.lien,kitAmis=kit(T,rig),copains=compagnons(T,rig,kitAmis),debrancher=[],tete={p:new T.Vector3(),q:new T.Quaternion()},M=new T.Matrix4(),E=new T.Vector3()
  let jeu=null,compteur=0,prochainePose=0,prochaineNote=0,derniereNote=''
  // Dans la galerie, les amis se tiennent de chaque côté des affiches et nous regardent.
  const auSalon=()=>{let n=0;for(const o of copains.tous.values()){const [x,z,r]=[[-1.3,-1.35,-2.3],[1.75,-.75,2.0],[-1.85,-.35,-1.8]][n++]||[0,-2.2,Math.PI];copains.placer(o,x,z,r);copains.bulle(o.id,'')}}
  function asseoir(){if(!jeu)return auSalon();const moi=jeu.ids.indexOf(lien.moi);if(!active?.duo)jeu.ids.forEach((q,i)=>{const o=copains.tous.get(q);if(o&&i!==moi)copains.placer(o,...enRang(i,moi))})}
  const plusPetit=l=>[...l].sort((a,b)=>a-b)[0]
  function convoquer(item,etat){
    const ids=[lien.moi,...lien.relies].sort((a,b)=>a-b),a={id:item.id,tour:++compteur,ids,graine:Math.random()*2**31|0,par:lien.moi,theme:game===item?theme:''}
    lien.dire('jeu',a);demarrer(item,a)
  }
  function suivre(a){
    const item=data.games.find(g=>g.id===a?.id);if(!item||!supports(item.id)||!Array.isArray(a.ids)||!a.ids.includes(lien.moi))return
    // La même partie, avec un ami de plus.
    if(jeu&&a.tour===jeu.tour&&a.id===jeu.id&&a.par===jeu.par){jeu.ids.splice(0,99,...a.ids);asseoir();return}
    if(jeu&&(a.tour<jeu.tour||a.tour===jeu.tour&&+a.par>+jeu.par))return
    compteur=Math.max(compteur,a.tour);vider();demarrer(item,a)
  }
  async function emmener(id,appel){if(appel)lien.dire('aller',id);bruit('zip');await lien.partir();data.partir(PAGES[id])}
  if(lien){
    const on=(t,f)=>debrancher.push(lien.sur(t,f))
    on('membres',()=>{const avant=copains.tous.size;copains.maj(lien.membres);if(copains.tous.size!==avant||!jeu)asseoir()})
    on('pose',copains.poser)
    on('relie',id=>{
      const o=lien.membres.find(m=>m.id===id);bruit('bravo',.5);if(o)copains.bulle(id,'Allo !');if(!jeu)setTimeout(()=>copains.bulle(id,''),4000)
      // Un ami arrive en pleine partie : le plus ancien lui passe le jeu et l'état de la table.
      if(jeu&&plusPetit([lien.moi,...lien.relies.filter(x=>x!==id)])===lien.moi){if(!jeu.ids.includes(id))jeu.ids.push(id);for(const x of lien.relies)lien.dire('jeu',{...jeu,etat:active?.duo?.photo()||null},x);asseoir()}
    })
    on('parti',(id,animal)=>{
      bruit('oups',.5);if(!jeu)return;const i=jeu.ids.indexOf(id),duel=genre(jeu.id)==='duel'&&i>=0&&i<(active?.duo?.places||0);if(!duel)return
      const item=game;if(!lien.ensemble){vider();demarrer(item,null);return}
      if(plusPetit([lien.moi,...lien.relies])===lien.moi)convoquer(item)
    })
    on('message',(de,t,d)=>{
      if(t==='jeu')suivre(d)
      else if(t==='m')active?.duo?.recevoir(de,Array.isArray(d)?d:[])
      else if(t==='note'&&jeu&&typeof d==='string')copains.bulle(de,d)
      else if(t==='galerie'&&jeu)update()
      else if(t==='aller'&&Object.hasOwn(PAGES,d))emmener(d)
    })
    copains.maj(lien.membres);auSalon()
  }
  function scenery(){
    bot.g.position.x=game?1.42:1.06;bot.g.position.z=game?-1.3:-1.15
    paysage?.fermer();paysage=null
    lobby.clear()
    screen.visible=!game
    if(salle)salle.visible=!game
    if(game){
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
    if(helper){helper.close();helper=null;paused=false;musique.baisser(false);if(active)active.root.visible=true;return}
    paused=true
    if(active){active.root.visible=false;active.suspend?.()}
    helper=kit(T,rig)
    musique.baisser(true)
    guide(helper,game?'jeu '+display(game):'accueil',talk)
  }
  function close(){
    helper?.close();active?.close();helper=active=game=undefined;jeu=null;auSalon();bot.g.visible=true;paused=false;theme='';taire();musique.couper();musique.baisser(false);scenery()
  }
  function begin(){
    close();active=kit(T,rig,mains);recenter()
    return active
  }
  function launch(item){
    if(lien?.ensemble){if(PAGES[item.id])return emmener(item.id,true);if(supports(item.id))return convoquer(item)}
    demarrer(item,null)
  }
  const galerie=()=>{if(jeu)lien.dire('galerie');update()}
  function demarrer(item,annonce){
    if(!supports(item.id))return leave(item)
    const garde=game===item?theme:''
    if(annonce)vider()
    const k=begin()
    theme=annonce?.theme||garde;jeu=annonce&&{...annonce,ids:[...annonce.ids],etat:null}
    bot.g.visible=!jeu||jeu.ids.length<3
    const duel=jeu&&genre(item.id)==='duel'?partie(lien,{...annonce,ids:jeu.ids},copains):null;if(duel?.joue)k.duo=duel
    game=item;scenery()
    // Le panneau et les anciens plateaux sont rapprochés de l'œil : même image, mais à portée de main.
    k.ui.scale.setScalar(.66)
    if(!refaits.has(item.id))k.root.scale.setScalar(.66),k.ui.scale.setScalar(1)
    const noms=Object.keys(MONDES)
    const tools=[
      ['Galerie',galerie],['Rejouer',()=>launch(item)],['',()=>{theme=noms[(noms.indexOf(theme||mondeDe(item.id))+1)%noms.length];scenery();themeLabel()}],
      ['Original →',()=>leave(item)]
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
    tools.forEach(([name,action],i)=>{if(i!==2)k.tag(k.ui,name,(i-1.5)*.49,.535,-1.6,.466,.097,'#3a3f9e',action)})
    themeLabel();if(!data.meta)sonLabel()
    k.tag(k.ui,display(item),0,.687,-1.61,1.35,.119,'#ffffff',null,false,'#3a2a78')
    if(jeu)avecHasard(jeu.graine,()=>modes.get(item.id)(k,item.id));else modes.get(item.id)(k,item.id)
    derniereNote='';asseoir()
    if(!data.meta)musique.mettre(item.id)
  }
  // On cogne pendant une partie : une pancarte, deux boutons, sans quitter le jeu.
  let pancarte=null,visiteur=''
  function porte(d){
    if((d?.id||'')===visiteur&&(!d||!!pancarte===!!active))return
    pancarte?.removeFromParent();pancarte=null;visiteur=d?.id||'';if(!d||!active)return
    bruit('tambour1');setTimeout(()=>bruit('tambour1'),180)
    const dire=oui=>()=>{lien.repondre(d.id,oui);pancarte?.removeFromParent();pancarte=null}
    pancarte=active.group(active.root,0,active.root.scale.x<1?.5:.33,-.8)
    active.tag(pancarte,nomDe(d.animal)+' veut jouer avec vous',0,.085,0,.62,.075,'#ffffff',null,false,'#3a2a78')
    active.tag(pancarte,'Oui, entre !',-.16,0,0,.3,.08,'#17956b',dire(true));active.tag(pancarte,'Non',.16,0,0,.3,.08,'#a83a52',dire(false))
  }
  function film(i,mode='2d'){
    const k=begin()
    screen.visible=false
    const source=sources[i]
    const chosen=mode==='360'&&source.vr360?{...source,video:source.vr360,vr360Mode:true}:source
    cinema(k,chosen,cinemaList,()=>film((i+1)%sources.length),
      source.vr360?()=>film(i,mode==='360'?'2d':'360'):null)
  }
  function cinemaList(page=0){
    const k=begin()
    k.msg('Cinéma immersif · '+sources.length+' films')
    sources.slice(page*6,page*6+6).forEach((s,j)=>{
      const x=(j%3-1)*.555,y=.067-Math.floor(j/3)*.38
      const fn=()=>film(page*6+j)
      k.box(k.props,[0x6043a4,0x176265,0x942654][j%3],x,y,-1.55,.524,.35,.095,fn)
      k.body(k.props,'cone',0x79ffe1,x,y+.058,-1.475,.068,.11,.068,fn).rotation.z=-Math.PI/2
      const split=s.title.lastIndexOf(' ',19)
      const title=s.title.length>18&&split>0?s.title.slice(0,split)+'\n'+s.title.slice(split+1,48):s.title
      k.tag(k.props,title,x,y-.093,-1.493,.49,.135,'#141636',fn)
    })
    k.btn('Galerie',0,-.601,.4,update)
    if(page)k.btn('Avant',-.5,-.601,.4,()=>cinemaList(page-1))
    if(page*6+6<sources.length)k.btn('Suite',.5,-.601,.4,()=>cinemaList(page+1))
  }
  function web(item){
    const index=sources.findIndex(s=>s.id===item.id)
    if(index>=0)return film(index)
    cinemaList()
  }
  function press(c,start,ray,point){
    const h=mains?.cotes[c.userData.side==='left'?0:1]
    if(!helper&&active?.handle?.(ray,point,c,start,!start)){
      if(h)mains.sentir(h,start?.4:.25,35,start?'prendre':'bois')
      return
    }
    // Un jouet ou une touche sous la main passe avant le rayon.
    if(!start||h&&mains.occupee(h.cote))return
    const o=c.userData.focus
    if(o?.parent&&o.userData.action){bruit('clic');if(h)mains.vibrer(h,.25,25);o.userData.action(ray,c)}
  }
  // Le bout du doigt presse, le poing ramasse : pour tous les jeux, sans viser.
  const bout=new T.Vector3()
  function toucher(){
    const racine=(helper||active)?.root
    if(!racine||!mains)return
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
    const t=performance.now();if(t<prochainePose||!lien.ensemble)return
    prochainePose=t+48;lien.vite(lirePose(tete,mains,active?.duo?.montrer?.()))
  }
  // Côte à côte, chacun voit où en est l'autre au-dessus de sa tête.
  function noter(t){
    if(!jeu||active?.duo||t<prochaineNote)return
    prochaineNote=t+(lien.lent?2500:500);const n=active?.texte||'';if(n!==derniereNote){derniereNote=n;lien.dire('note',n.slice(0,110))}
  }
  function presser(h,v){
    mains.sentir(h,.55,40,'pop');v.objet.userData.action(undefined,undefined)
  }
  return {
    get jeuEnsemble(){return jeu},get busy(){return !!(active||helper)},get game(){return game},
    close,launch,cinemaList,web,press,talk,porte,
    dispose(){debrancher.forEach(f=>f());close();copains.fermer();kitAmis.close();taire();musique.couper();bot.k.close();paysage?.fermer();lobby.close()},
    hit(ray){
      const group=helper?.root||active?.root
      const targets=group?(data.meta?[group]:[group,bot.g]):(data.meta?[]:[bot.g])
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
    mains(trame,espace,sources,dt){mains?.lire(trame,espace,sources,dt);if(mains)mains.racine.visible=true;envoyerPose(trame,espace)},
    tick(t,sources){
      const dt=Math.min(.05,Math.max(0,(t-(old??t))/1000));old=t
      bot.animate(t/1000);paysage?.tick(dt);musique.battre()
      if(!paused)active?.step(dt,sources)
      copains.tick(dt,tete.p);noter(t)
      helper?.step(dt,sources)
      toucher()
    }
  }
}
