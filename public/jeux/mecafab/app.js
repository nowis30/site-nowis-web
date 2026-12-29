import {aligned,line,speeds,motion,obstructed,positions,hardware} from './mechanics.js'
import {buildWorld} from './world-screen.js'
import {friends} from './friends.js'
import {measure} from './physics.js'
import {drive,stats,explain} from './drive.js'
import {enterXR} from './vr.js'
import {V,half,camera,thumb,draw,bounds,frame,shadow} from './engine.js'
import {make,screwAt,panelSize,assemble,plans,section,tiles,cats,defs,P,red,yellow,blue,orange,steel,green,navy,white} from './parts.js'
import {migrateFrames} from './frames.js'
import {ic} from './icons.js'
const $=s=>document.getElementById(s), main=document.querySelector('main'),cv=$('view'),ctx=cv.getContext('2d'),modal=$('modal')
const limited=(x,l,h)=>Math.max(l,Math.min(x,h)),types=Object.keys(defs).filter(t=>!tiles.includes(t)),names=t=>defs[t][0],icons=['grid','bar','wheel','panel','nut','extras','hammer','panel']
let db={counts:[0,0,0,0,0],won:[],slots:[[],[],[]],slot:0,mute:false}
try{
 const saved=localStorage.getItem('mecafab1')
 Object.assign(db,JSON.parse(saved))
 if(saved&&!db.sheetEdition){
  try{if(!localStorage.getItem('mecafab1-before-sheets'))localStorage.setItem('mecafab1-before-sheets',saved)}catch{}
  migrateFrames(db,plans)
 }
 if(db.slots.some(ps=>ps.some(p=>p.t==='cube'))){
  try{if(!localStorage.getItem('mecafab1-before-mechanics'))localStorage.setItem('mecafab1-before-mechanics',saved)}catch{}
  for(const ps of db.slots)for(const p of ps)if(p.t==='cube')p.t='sling'
 }
}catch{}
db.sheetEdition=1
db.counts=plans.map((p,i)=>Math.min(db.counts[i]||0,p[3].length))
let racing=false
let heldPlate=null,anchor=null,pending=null,turns=0,rates=new Map()
let turn=0,hole=0,bolts=hardware([])
let plan=plans.findIndex(p=>p[2]==='structure'),mode='preview',filter=0,picked=null,selection=-1,history=[],future=[],playing=false,peek=false
let cam,model,full,ghost,ids={},W,H,yaw,pitch,zoom=1,focus,span,guidePos,animation=0,dirty=false,toastTimer,ac,drag=null,placing=false
const free=()=>mode==='free',building=()=>mode==='build',design=()=>plans[plan],steps=()=>design()[3],n=()=>db.counts[plan],slot=()=>db.slots[db.slot],wanted=()=>steps()[n()]?.t
const hasSel=()=>free()&&!!slot()[selection]
const state=()=>free()?slot():steps().slice(0,n())
function save(){try{localStorage.setItem('mecafab1',JSON.stringify(db))}catch{toast('Sauvegarde indisponible dans ce navigateur.')}}
function toast(s){$('notice').textContent=s;$('notice').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('notice').classList.remove('show'),2250)}
function clickSound(ok=true){
 if(db.mute)return
 try{ac??=new AudioContext();if(ac.state==='suspended')ac.resume()
 let t=ac.currentTime,o=ac.createOscillator(),v=ac.createGain()
 o.frequency.setValueAtTime(ok?990:210,t);o.frequency.exponentialRampToValueAtTime(ok?320:95,t+.075)
 v.gain.setValueAtTime(.09,t);v.gain.exponentialRampToValueAtTime(.0001,t+.1);o.connect(v).connect(ac.destination);o.start();o.stop(t+.11)}catch{}
}
function btn(el,name,label,fn,cl='square'){
 let b=document.createElement('button');b.innerHTML=ic(name);b.title=label;b.setAttribute('aria-label',label);b.className=cl;b.onclick=fn;el.append(b);return b
}
function action(el,name,label,fn,cl='blue big'){
 let b=btn(el,name,label,fn,cl);b.innerHTML+=label;return b
}
function sheet(title,html=''){
 $('sheet').innerHTML='<button id="close" aria-label="Fermer">'+ic('x')+'</button><h2>'+title+'</h2>'+html
 $('close').onclick=()=>modal.close();modal.showModal();modal.scrollTop=0;return $('sheet')
}
modal.onclick=e=>{if(e.target===modal)modal.close()}
const thumbs={},previews={}
function photo(t){
 return thumbs[t]??=thumb(make(t),242,138,t==='screw'||t==='axle'?-1.02:t==='prop'?-.52:-.59,t==='screw'?.72:t==='prop'?.54:.43)
}
function preview(i){return previews[i]??=thumb(assemble(plans[i][3]),364,206,[ -.67,-.79,-.32,-.31,-.63][i],.32)}
function planList(){
 let el=sheet('Les '+plans.length+' plans','<div id="filters" class="row"></div><div class="grid plans" id="plans"></div>')
 const labels=['Tous','Autos','Avions','Objets','Découverte','Moyen · 40–60','Décors · 100+','Mécanique']
 function show(k){
 let grid=$('plans');grid.replaceChildren()
 Array.from($('filters').children).forEach((b,i)=>b.className=i===k?'blue':'')
 plans.map((_,i)=>i).sort((a,b)=>(b>=30)-(a>=30)||(a>=30?b-a:plans[b][1]-plans[a][1])).forEach(i=>{
 let [label,d,m,ps]=plans[i]
 let kind=m==='vole'?2:m==='roule'?1:3
 if(k===7?i<30:k>=4?d!==k-3:k===3?(kind!==3||d===3):k&&kind!==k)return
 let b=document.createElement('button');b.className='card';b.innerHTML='<img alt=""><b>'+label+'</b><small>'+(db.won.includes(i)?ic('star',16)+' '+ps.length+' pièces':(db.counts[i]?db.counts[i]+' / ':'')+ps.length+' pièces')+'</small>'
 let photo=b.firstChild
 if(previews[i])photo.src=previews[i]
 else{let io=new IntersectionObserver(records=>{if(!b.isConnected){io.disconnect();return}if(records[0].isIntersecting){photo.src=preview(i);io.disconnect()}},{root:modal,rootMargin:'180px'});io.observe(b)}
 b.onclick=()=>{modal.close();switchMode('preview',i)};grid.append(b)
 })
 modal.scrollTop=0
 }
 labels.forEach((label,k)=>{let b=document.createElement('button');b.textContent=label;b.onclick=()=>show(k);$('filters').append(b)})
 show(0)
}
const decor=()=>!free()&&design()[2]==='decor'
const libraryTypes=()=>decor()?tiles:types
function vehicle(){return free()?slot().some(p=>['wheel','small','tire','prop','wing','body','base'].includes(p.t)):['roule','vole'].includes(design()[2])}
function vrStart(fromLobby=false){
 fromLobby=fromLobby===true
 if(modal.open)modal.close()
 if(playing)stop()
 racing=true
 return enterXR({db,save,tone:clickSound,friends:openFriends,fromLobby,preview:mode==='preview',plan:free()?-1:plan,done:(i,b)=>{racing=false;switchMode(i<0?'free':b?'build':'preview',Math.max(0,i))}}).catch(e=>{
 if(fromLobby)throw e
 racing=false
 sheet('Jouer en VR','<p>Ouvre nowis.store/jeux/mecafab dans le navigateur de ton casque et touche le bouton VR. Autorise la session immersive et utilise deux manettes ou le suivi des mains si disponible.</p><p>'+(navigator.xr?'La session VR n’a pas pu démarrer. Vérifie les autorisations et la compatibilité WebXR du casque.':'Ce navigateur ne propose pas de session WebXR immersive.')+'</p><p>Sur le casque, vise et valide avec la gâchette ou en pinçant les doigts. Approche les mains du volant ou du manche. Serre les boutons latéraux ou pince les poignées et tourne. Dans l’avion, tire vers toi pour monter et pousse pour descendre. En VR, X alterne entre la vue du pilote et la vue extérieure. Regarde droit devant toi et appuie sur Y pour recentrer le siège.</p>')
 })
}
function testDrive(){
 if(modal.open)modal.close()
 if(playing)stop()
 const ps=free()?slot():steps(),v=measure(ps),demo=!free()&&n()<steps().length
 let el=sheet(v.air?'Vol d’essai':'Essai sur circuit','<div class="measure">'+stats(v).map(([k,t])=>'<div>'+k+'<b>'+t+'</b></div>').join('')+'</div>')
 let info=document.createElement('p')
 info.textContent=v.problems.length?v.problems.join(' '):explain(v)
 el.append(info)
 if(v.problems.length){action(el,'hammer','Modifier ma création',()=>modal.close(),'blue wide');return}
 if(v.warnings.length){let w=document.createElement('p');w.textContent=v.warnings.join(' ');el.append(w)}
 let keys=document.createElement('small');keys.textContent='Clavier · Espace ou W pour accélérer, S pour freiner. Flèches gauche et droite pour tourner.'+(v.air?' Flèches haut et bas pour monter ou descendre.':'')
 el.append(keys)
 action(el,'play',demo?'Lancer la démo':v.air?'Décoller':'Prendre le volant',()=>{
 modal.close();racing=true;drive(ps,()=>{racing=false;paint()})
 },'blue wide')
 if(!demo)action(el,'play','Course entre amis',openFriends,'white wide')
 if(navigator.xr)action(el,'vr','Ouvrir l’atelier VR',vrStart,'white wide')
}
function slots(){
 let el=sheet('Mes créations','<p>Trois espaces sauvegardés sur cet appareil.</p><div id="slots" class="grid"></div>')
 db.slots.forEach((ps,i)=>{
 let b=document.createElement('button');b.className='card slot '+(i===db.slot?'active':'')
 b.innerHTML=(ps.length?'<img alt="" src="'+thumb(assemble(ps))+'">':ic('plus',34))+'Atelier '+(i+1);b.onclick=()=>{db.slot=i;modal.close();save();switchMode('free')};$('slots').append(b)
 })
 if(slot().length)action(el,'trash','Vider cet atelier',()=>{modal.close();record();slot().length=0;selection=-1;refresh(true);toast('Atelier vidé. Tu peux annuler.')},'white wide')
}
function help(){
 sheet('Comment jouer ?','<h3>Plans guidés</h3><p>Choisis un modèle en touchant son nom. Lance le montage. Observe la forme bleue et cherche la bonne pièce dans le tiroir. Glisse-la sur le + ou touche la pièce puis le +. Pour une vis, appuie trois fois sur le +. En VR, utilise le tournevis. Si les gants sont décalés, ouvre « Table et mains » puis « Régler les mains ». Tiens les manettes vers l’avant, sélectionne une main ou les deux et ajuste la position et les angles avec la gâchette. Choisis « Pas fin » pour régler au millimètre ou au degré, puis « Enregistrer ». L’ampoule donne un indice et l’œil montre le modèle final.</p><h3>Mécanique</h3><p>Dans le bac, règle l’angle et le trou de la nouvelle plaquette. Touche un trou libre du support puis serre la vis en trois pressions. Pour un angle droit, vise le retour d’une traverse pliée. En VR, ouvre Plaquettes. Pose la plaque, place l’écrou à l’arrière et insère la vis. Tourne le tournevis à droite pour serrer. Saisis la dernière plaque vissée et tourne à gauche pour la démonter. Pour une corde, touche ses deux extrémités. Pose une roue dentée sur le bord du premier pignon, termine la sélection puis appuie sur Animer.</p><h3>Grands décors</h3><p>Les charpentes mécaniques restent sur l’établi. Pour les quatre plans du village, termine les sections. En VR, visse la dernière pièce de chaque section. Choisis Placer, pivote le modèle et vise un espace libre au sol. Annuler retire le montage entier juste après sa pose. Pour le transformer, retire ou ajoute des pièces dans Mon monde. Pour jouer avec tes amis, crée ensuite un salon avec ce terrain.</p><h3>Bac à sable</h3><p>Choisis une pièce, puis touche le plateau ou une autre pièce pour les assembler. Tu peux aussi la glisser depuis le tiroir. Déplace-la au doigt ou utilise la croix de déplacement pour ajuster les trois axes. X déplace de côté, Y en hauteur et Z en profondeur. Touche le nom de ton atelier pour changer de création.</p><h3>Piloter</h3><p>Une fois le véhicule terminé, choisis Piloter. Dans le bac à sable, touche la coche après une modification, puis Essayer. Les pièces doivent se toucher ou presque. Le moteur et les roues font avancer l’auto. L’hélice intègre son moteur. La masse et la surface des ailes changent la vitesse de décollage. Dans la simulation, la carrosserie reste rigide.</p><h3>Mon monde</h3><p>Monte et démonte un village ou passe au terrain libre avec le bouton ⇄. Choisis une pièce et sa couleur. Touche le sol ou une face, ou vise avec la manette et valide avec la gâchette ou un pincement. Utilise Retirer pour démonter, Annuler pour revenir en arrière. En VR, choisis À la main pour prendre la pièce dans le bac bleu. Pour la retirer, sélectionne Retirer, saisis la pièce et soulève-la. Le bouton Au rayon redonne accès aux zones éloignées. Les deux terrains sont enregistrés séparément dans le navigateur.</p><h3>Monde partagé</h3><p>Ouvre Mon monde, puis Entre amis. Choisis le terrain actuel, le circuit du garage, un terrain vide ou la dernière partie partagée. Crée le salon et donne son code à tes amis. Utilisez tous des autos ou tous des avions.</p><p>Dans Construire, posez les pièces Route au sol, côte à côte. Un sprint demande au moins 4 routes et une boucle au moins 8. Évitez les embranchements. Les arches ou les anneaux suivent les routes dans l’ordre. La flèche indique le départ. La course verrouille le tracé jusqu’au retour au salon.</p><p>Choisis Se promener pour explorer pendant que tes amis construisent. Pour revenir, touche Salon ou maintiens B une seconde en VR. Le bouton ↻ ou A replace le véhicule. Sur ordinateur, utilise les flèches pour conduire. En avion, W pour accélérer et les flèches pour diriger. Les avions commencent en vol.</p><p>Le salon accueille 4 joueurs et 1 000 pièces. Le dernier monde partagé est enregistré séparément dans ce navigateur. Pour le reprendre après la fermeture du salon, crée un nouveau salon avec ce terrain.</p><h3>Entre amis</h3><p>Dans le bac à sable, construis ton véhicule ou modifie un modèle terminé. Ouvre Entre amis, choisis ton atelier et crée un salon. Partage le code avec tes amis. Chaque pilote confirme son véhicule avant que l’hôte donne le départ. Tu peux aussi choisir un buggy ou un avion de départ.</p><h3>Établi en VR</h3><p>Garde de la place autour de toi. Choisis Régler la table pour régler la hauteur et la distance. Regarde droit devant et appuie sur Y pour recentrer. Saisis la pièce au centre avec le bouton latéral de la manette ou en pinçant le pouce et l’index. Déplace-la sur la cible bleue et relâche quand elle devient verte. Tourne le plateau par le bord ou avec le joystick gauche.</p><p>Insère la vis, puis prends le tournevis orange à droite. Approche sa pointe du cercle et tourne le poignet dans le sens des aiguilles d’une montre. Ramène le poignet et répète jusqu’à 100 %. Le cliquet garde ton progrès pendant le serrage. Les pièces sont enregistrées après fixation.</p><p>Dans le bac à sable, change de bacs pour trouver les pièces. Fais pivoter ta main pour les orienter. Tu peux aussi reprendre une pièce et la déposer dans le bac orange à gauche pour la retirer. Une fois ton montage prêt, choisis Essai.</p><h3>Casque VR</h3><p>Ouvre le jeu dans le navigateur du casque avec les manettes ou le suivi des mains, puis touche VR. Vise et valide avec la gâchette ou en pinçant les doigts. Tu pilotes depuis le siège de ton auto ou le cockpit de ton avion, en solo et entre amis. Assieds-toi, regarde droit devant et appuie sur Y pour te recentrer. X passe à la vue extérieure ou revient à la première personne. En solo, A relance l’essai et B ramène à l’atelier. En VR, choisis Entre amis pour créer un salon ou entrer le code de tes amis sur cellulaire, ordinateur ou casque. Si tu ouvres un lien dans le navigateur du casque, rejoins la course puis touche Passer en VR avant de confirmer ton véhicule. En course, maintiens B une seconde pour quitter.</p><h3>Piloter avec les mains</h3><p>Approche tes mains du volant ou des poignées du manche. Quand les points deviennent verts, maintiens les boutons latéraux ou pince le pouce et l’index. Tourne les mains ensemble. Pour monter en avion, tire le manche vers toi. Pour descendre, pousse-le. Avec les manettes, la gâchette droite accélère et la gauche freine. Les joysticks fonctionnent quand tu lâches les poignées.</p><p>Avec les mains nues, tiens les deux côtés pour accélérer, relâche un côté pour rouler sur ton élan ou les deux pour freiner. Pince à hauteur des yeux pendant une seconde avec la main gauche pour quitter ou la droite pour recommencer en solo.</p><h3>Vue 3D</h3><p>Glisse sur le fond pour tourner. Pince avec deux doigts pour zoomer. Le cube recentre la vue. La progression est enregistrée dans ce navigateur.</p>')
}
function sound(){let b=$('sound');b.innerHTML=ic(db.mute?'mute':'speaker');b.title=db.mute?'Activer le son':'Couper le son';b.setAttribute('aria-label',b.title)}
$('vr').innerHTML=ic('vr',23)+'<span>VR</span>';$('vr').onclick=vrStart
$('guide').innerHTML=ic('book')+'Plans guidés';$('guide').onclick=planList
$('free').innerHTML=ic('blocks')+'Bac à sable';$('free').onclick=()=>free()?slots():switchMode('free')
const worldBtn=document.createElement('button')
worldBtn.id='world';worldBtn.innerHTML=ic('grid')+'Mon monde'
$('friends').before(worldBtn)
worldBtn.onclick=()=>openWorld()
function placeDecor(){
 if(!decor()||n()!==steps().length)return
 if(modal.open)modal.close()
 openWorld(design()[5])
}
function openWorld(blueprint=null){
 if(racing)return
 if(playing)stop()
 racing=true;buildWorld(()=>{racing=false;resize();paint()},clickSound,null,()=>openFriends(true),blueprint)
}
$('help').innerHTML=ic('help');$('help').onclick=help
$('score').onclick=planList;$('sound').onclick=()=>{db.mute=!db.mute;sound();clickSound();save()};sound()
$('turn').innerHTML=ic('turn',26)+'Glisse pour tourner'
$('title').onclick=()=>free()?slots():planList
for(let [id,icon,fn] of [['in','plus',()=>magnify(1.22)],['out','minus',()=>magnify(1/1.22)],['home','cube',()=>{resetCamera();paint()}],['next','right',()=>scrollParts(1)],['prev','left',()=>scrollParts(-1)]]){
 $(id).innerHTML=ic(icon,id==='home'?25:22);$(id).onclick=fn;$(id).title=$(id).ariaLabel
}
$('all').innerHTML=ic('tiles',20)+'<span>Tout voir</span>';$('all').ariaLabel='Toutes les pièces'
$('all').onclick=()=>{sheet('Les '+libraryTypes().length+' pièces','<div class="grid" id="library"></div>');libraryTypes().forEach(t=>$('library').append(card(t,true)))}
function scrollParts(j){$('items').scrollBy({left:j*$('items').clientWidth*.79,behavior:'smooth'})}
function edges(){let a=$('items');$('prev').disabled=a.scrollLeft<=2;$('next').disabled=a.scrollLeft+a.clientWidth>=a.scrollWidth-3}
$('items').onscroll=edges
cats.forEach((name,i)=>{let b=action($('tabs'),icons[i],name,()=>{filter=i;tray();b.scrollIntoView({block:'nearest',inline:'nearest'})},'')})
function card(t,library=false){
 let b=document.createElement('button');b.className='card';b.dataset.type=t;b.innerHTML='<img draggable="false" alt="" src="'+photo(t)+'">'+names(t)
 b.onclick=()=>{if(suppress&& !library){suppress=0;return}if(library){modal.close();filter=defs[t][1];tray()}
 choose(t)}
 if(!library)b.onpointerdown=e=>startPart(e,t)
 return b
}
function tray(){
 Array.from($('tabs').children).forEach((b,i)=>{
  b.classList.toggle('active',filter===i)
  b.style.display=i&&decor()!==(i===7)?'none':''
 })
 let choices=libraryTypes().filter(t=>!filter||defs[t][1]===filter)
 if(building()&&!filter&&wanted()){
   let target=wanted(),pool=libraryTypes().filter(t=>t!==target)
   let start=(plan*7+n()*5+3)%pool.length
   choices=pool.slice(start).concat(pool.slice(0,start))
   choices.splice((plan*2+n()*7+1)%3,0,target)
 }
 $('items').replaceChildren(...choices.map(t=>card(t)))
 $('items').scrollTo({left:0,behavior:'instant'});mark();requestAnimationFrame(edges)
}
function mark(){for(let b of $('items').children)b.classList.toggle('pick',picked===b.dataset.type)}
function resetTool(){heldPlate=null;anchor=null;pending=null;turns=0}
function choose(t){
 resetTool()
 if(playing)stop()
 if(!building()&&!free()){
 let el=sheet(names(t),'<img class="particon" alt="" src="'+photo(t)+'"><p>'+cats[defs[t][1]]+' · '+steps().filter(p=>p.t===t).length+' sur ce modèle</p>')
 if(!decor())action(el,'blocks','Utiliser dans le bac à sable',()=>{modal.close();switchMode('free');choose(t)},'blue wide')
 if(decor()&&n()===steps().length)action(el,'grid','Placer dans mon monde',placeDecor,'blue wide')
 else action(el,'hammer','Monter le modèle',()=>{modal.close();start()},'white wide');return
 }
 if(pending&&heldPlate){toast('Serre la vis ou annule la pose.');return}
 if(building()&&t!==wanted()){clickSound(false);toast('Essaie une autre pièce ou touche l’ampoule.');return}
 peek=false;selection=-1;picked=picked===t?null:t;clickSound();ui();paint()
}
function start(){if(n()===steps().length)db.counts[plan]=0;save();switchMode('build',plan)}
function switchMode(next,i=plan){
 resetTool();playing=false;peek=false;mode=next;plan=i;selection=-1;picked=null;filter=0;history=[];future=[];animation=0
 $('notice').classList.remove('show');$('tabs').scrollLeft=0;tray();refresh(true)
}
function refresh(reset=false){
 if(free()){full=model=assemble(slot());bolts=hardware(slot())}
 else{
  if(reset||!full)full=assemble(steps())
  if(!building())model=full
  else if(!reset&&model!==full&&n()===model.children.length+1){
   const next=assemble([steps()[n()-1]]).children[0]
   model.add(next)
  }else model=assemble(state())
 }
 ghost=building()&&wanted()?assemble([steps()[n()]],false):null
 if(reset)resetCamera()
 ui();paint();save()
}
function resetCamera(){
 yaw=free()?-.61:([-.69,-.78,-.34,-.29,-.67][plan]??-.65);pitch=free()?.41:([.36,.38,.22,.18,.34][plan]??.33);zoom=1
 let c=camera(yaw,pitch),f=frame(full,c)
 if(f.w>0){let mid=bounds(full).getCenter(new V());focus=f.c.addScaledVector(c.n,mid.dot(c.n));span=[f.w,f.h]}
 else{focus=new V();span=[8.7,5.7]}
 if(free()){span[0]=Math.max(8.7,span[0]*1.2);span[1]=Math.max(5.7,span[1]*1.2)}
}
function magnify(s){zoom=limited(zoom*s,.22,4);paint()}
function hint(){
 peek=false;filter=defs[wanted()][1];tray();$('tabs').children[filter].scrollIntoView({block:'nearest',inline:'nearest'})
 let b=$('items').querySelector('[data-type="'+wanted()+'"]');b.scrollIntoView({block:'nearest',inline:'center'})
 b.animate([{background:'#ffdc6a'},{background:'#fff4b5'},{background:'#ffdc6a'}],{duration:800,iterations:3})
 toast('Cherche la pièce « '+names(wanted())+' ».');ui();paint()
}
function ui(){
 const [label,l,m,ps]=design(),done=n()===ps.length
 $('guide').className=free()?'':'active';$('free').className=free()?'active':''
 $('score').innerHTML=ic('star',25)+db.won.length+' / '+plans.length
 $('title').innerHTML=(free()?'Atelier '+(db.slot+1):label)+ic('down',20)
 $('meta').innerHTML=free()?slot().length+' pièce'+(slot().length===1?'':'s'):building()?
 (section(design(),n())||'Étape')+' · '+(n()+1)+' / '+ps.length+'<span class="track"><b style="width:'+100*n()/ps.length+'%"></b></span>':
 '<span class="level l'+l+'">'+[1,2,3].map(j=>'<i class="'+(j<=l?'on':'')+'"></i>').join('')+'</span>'+['','Découverte','Moyen','Grand décor'][l]+'<span class="dot"></span>'+ps.length+' pièces'
 let a=$('actions'),p=$('prompt'),ed=$('edit')
 main.className=building()?'building':free()?'editing':''
 a.replaceChildren();p.replaceChildren();ed.replaceChildren();$('target')?.remove()
 $('turn').style.visibility=free()||building()?'hidden':''
 if(playing){action(p,'stop','Arrêter',stop);mark();return}
 if(free()){
 btn(a,'undo','Annuler la modification',()=>restore(history,future)).disabled=!history.length
 btn(a,'redo','Rétablir',()=>restore(future,history)).disabled=!future.length
 if(hasSel()){
 if(!bolts.pairs.has(selection)&&!bolts.locked.has(selection)&&(!panelSize(slot()[selection].t)||!slot().some(q=>q.js))){
 btn(ed,'turn','Pivoter',()=>change(q=>q.ry+=half))
 btn(ed,'redo','Incliner',()=>change(q=>q.rz+=half))
 btn(ed,'move','Ajuster la position',movePanel)
 }
 btn(ed,'paint','Changer la couleur',colors)
 if(!bolts.pairs.has(selection)&&!panelSize(slot()[selection].t))btn(ed,'copy','Dupliquer',()=>{let q=slot()[selection];add({...q,x:q.x+.69,y:q.y+.69})})
 btn(ed,'trash',slot()[selection].js||bolts.pairs.has(selection)?'Dévisser et retirer':'Retirer',()=>{
 if(bolts.locked.has(selection)){toast('Retire les vis qui traversent cette pièce.');return}
 if(panelSize(slot()[selection].t)&&slot().slice(selection+1).some(q=>q.js)){toast('Démonte les plaques dans l’ordre inverse.');return}
 record();slot().splice(bolts.pairs.get(selection)??selection,bolts.pairs.has(selection)?2:1);selection=-1;refresh()})
 }
 if(picked){
  if(pending)action(p,'turn','Visser '+(turns+1)+'/3',fit)
  else if(panelSize(picked)&&slot().some(q=>panelSize(q.t))){
   action(p,'turn',''+turn*90+'°',()=>{turn=(turn+1)%4;ui()},'white big')
   action(p,'grid','Trou · '+positions[hole],()=>{hole=(hole+1)%positions.length;ui()},'white big')
  }
  else p.innerHTML='<div class="hint">'+(picked==='rope'?(anchor?'Touche l’arrivée de la corde':'Touche le départ de la corde'):'Touche le point de montage')+'</div>'
  btn(p,'x','Annuler',()=>{resetTool();picked=null;ui();paint()})
 }
 else if(!slot().length)p.innerHTML='<div class="hint">'+ic('blocks')+'Choisis ta première pièce</div>'
 else if(hasSel()){p.innerHTML='<div class="hint">'+names(slot()[selection].t)+'</div>';btn(p,'check','Terminé',()=>{selection=-1;ui();paint()})}
 else if(vehicle())action(p,'play','Essayer',testDrive);else action(p,'play','Animer',play)
 }else if(building()){
 btn(a,'undo','Retirer la dernière pièce',()=>{resetTool();db.counts[plan]--;picked=null;peek=false;refresh()}).disabled=!n()
 btn(a,'eye',peek?'Revenir au montage':'Voir le modèle',()=>{peek=!peek;ui();paint()})
 if(peek)action(p,'hammer','Retour au montage',()=>{peek=false;ui();paint()})
 else{
 p.innerHTML='<div class="hint">'+(picked==='screw'?'Visser '+(turns+1)+'/3 · touche le +':picked?'Touche le + pour fixer la pièce':'Trouve la pièce bleutée')+'</div>'
 btn(p,'hint','Indice',hint)
 if(picked){
  if(pending)btn(p,'x','Annuler la pose',()=>{resetTool();picked=null;ui();paint()})
  let t=btn(main,picked==='screw'?'turn':'plus',picked==='screw'?'Visser':'Fixer la pièce',fit,'');t.id='target'
 }
 else{let icon=new Image();icon.className='sample';icon.alt='';icon.src=photo(wanted());p.firstChild.prepend(icon)}
 }
 }else if(done){
 if(decor())action(p,'grid','Placer',placeDecor);else if(vehicle())action(p,'play','Piloter',testDrive);else if(m!=='structure')action(p,'play','Animer',play);action(p,'undo','Refaire',start,'white big')
 if(!decor())btn(a,'blocks','Modifier dans le bac à sable',clonePlan)
 }else{
 action(p,'hammer',n()?'Continuer le montage':'Commencer le montage',start)
 if(vehicle())action(a,'play','Essai démo',testDrive,'demo')
 else if(['gears','lift'].includes(m))action(a,'play','Animer',play,'demo')
 }
 mark()
}
function fit(){
 if(pending){
  if(++turns>=3){
   if(!heldPlate||free()){add(heldPlate||pending);return}
   resetTool();advance()
  }
  else{clickSound();ui();paint()}
  return
 }
 if(!building()||peek)return
 if(picked!==wanted()){toast('Choisis d’abord une pièce en bas.');return}
 clickSound()
 if(picked==='screw'&&++turns<3){ui();paint();return}
 if(steps()[n()].js){
  heldPlate=steps()[n()];pending=screwAt(heldPlate);picked='screw';turns=0
  toast('Plaque en attente • serre la vis au tournevis.');ui();paint();return
 }
 resetTool();advance()
}
function advance(){
 db.counts[plan]++;picked=null
 if(n()===steps().length){
 if(!db.won.includes(plan))db.won.push(plan)
    void fetch('/api/jeux/podium',{method:'POST',headers:{'Content-Type':'application/json'},keepalive:true,body:JSON.stringify({action:'score',game:'mecafab',score:db.won.length})}).catch(()=>{});
 switchMode('preview')
 let el=sheet('Bravo !','<img class="particon" src="'+preview(plan)+'" alt=""><h3>'+design()[0]+' terminé !</h3><p>'+steps().length+' pièces assemblées. Tu as gagné une étoile !</p>')
 if(decor())action(el,'grid','Placer dans mon monde',placeDecor,'blue wide')
 else if(vehicle())action(el,'play',design()[2]==='vole'?'Faire voler mon avion':'Conduire mon véhicule',testDrive,'blue wide');else if(design()[2]!=='structure')action(el,'play','Animer le modèle',()=>{modal.close();play()},'blue wide')
 if(vehicle())action(el,'play','Course entre amis',openFriends,'white wide')
 if(!decor())action(el,'blocks','Personnaliser',clonePlan,'white wide')
 action(el,'book','Autres plans',planList,'white wide')
 }else{filter=0;$('tabs').scrollLeft=0;tray();refresh();if(!onBoard(guidePos)){resetCamera();paint()}}
}
function clonePlan(){
 let j=db.slots.findIndex(s=>!s.length)
 if(j<0){toast('Libère un atelier pour copier ce modèle.');modal.close();return}
 db.slot=j;db.slots[j]=structuredClone(steps());modal.close();switchMode('free')
}
function record(){history.push(structuredClone(slot()));if(history.length>60)history.shift();future=[]}
function restore(from,to){resetTool();to.push(structuredClone(slot()));db.slots[db.slot]=from.pop();selection=-1;picked=null;refresh(true)}
function change(fn){record();fn(slot()[selection]);refresh()}
function add(q){resetTool();record();slot().push(q);selection=slot().length-1;picked=null;clickSound();refresh()}
function colors(){
 sheet('Choisis une couleur','<div class="row" id="swatches"></div>')
 ;[blue,red,yellow,orange,green,navy,steel,white,0xa13ee9,0xff6aa7].forEach((c,i)=>{
 let b=document.createElement('button');b.className='swatch';b.ariaLabel=['Bleu','Rouge','Jaune','Orange','Vert','Marine','Gris','Blanc','Violet','Rose'][i];b.style.background='#'+c.toString(16).padStart(6,'0')
 b.onclick=()=>{change(q=>q.c=c);modal.close()};$('swatches').append(b)
 })
}
function movePanel(){
 let ed=$('edit');ed.replaceChildren()
 for(let k of ['x','y','z'])for(let d of [-1,1]){
 let b=document.createElement('button');b.textContent=k.toUpperCase()+(d>0?'+':'−');b.className='square'
 b.onclick=()=>{change(q=>q[k]+=d*.1725);movePanel()};ed.append(b)
 }
 btn(ed,'check','Fermer',ui)
}
function play(){rates=speeds(free()?slot():steps());playing=true;animation=performance.now();ui();tick(animation)}
function stop(){playing=false;refresh(true)}
function tick(id){
 if(!playing||animation!==id)return
 let t=(performance.now()-animation)/1000,kind=free()?'libre':design()[2],ps=free()?slot():steps()
 full.rotation.y=kind==='libre'&&!rates.size?t*.71:Math.sin(t*1.58)*.22
 full.position.y=kind==='vole'?Math.sin(t*3)*.26:kind==='danse'?Math.abs(Math.sin(t*4))*.41:0
 full.position.x=kind==='roule'?.37*Math.sin(t*2.1):0
 full.children.forEach((g,i)=>{
 let q=ps[i]
 motion(g,q,i,kind,rates,t)
 if(['wheel','small','tire','prop'].includes(q.t)){g.rotation.set(q.rx,q.ry,q.rz,'ZYX');g.rotateZ(t*(q.t==='prop'?9:4))}
 if(kind==='tourne'&&q.t==='fin'){g.rotation.z=q.rz+t*2;g.position.x=-Math.sin(g.rotation.z)*1.35;g.position.y=4.603+Math.cos(g.rotation.z)*1.35}
 if(kind==='roue'&&q.t==='bar9')g.rotation.z=q.rz+t*.74
 if(kind==='roue'&&q.t==='sling'){let a=(i-7)*Math.PI/4+t*.74;g.position.x=Math.cos(a)*2.756;g.position.y=3.742+Math.sin(a)*2.756}
 if(kind==='danse'&&q.t==='bar3')g.rotation.z=q.rz+.44*Math.sin(t*4)
 })
 paint(true);requestAnimationFrame(()=>tick(id))
}
function resize(){
 W=main.clientWidth;H=main.clientHeight
 let d=Math.min(2,window.devicePixelRatio||1)
 cv.width=W*d;cv.height=H*d;ctx.setTransform(d,0,0,d,0,0);edges();paint()
}
function onBoard([x,y]){return x>26&&x<W-33&&y>35&&y<H-65}
function paint(fast=false){
 if(!W||!H)return
 let mobile=W<=800,short=H<320,top=short?22:mobile?84:44,bottom=short?42:free()&&mobile?125:mobile?82:122
 let scale=Math.min((W*(mobile?.87:.73))/span[0],Math.max(H*.45,H-top-bottom)/span[1])*zoom
 cam=camera(yaw,pitch,focus,scale,W/2,(H+top-bottom)/2)
 ctx.clearRect(0,0,W,H)
 let shown=building()&&!peek?model:full
 let res=fast?Math.min(1,690/W+.32):limited(1750/W,1.25,2.25)
 if(playing)res=Math.min(1,res)
 ids={}
 if(shown.children.length){
 let size=bounds(shown),mid=size.getCenter(new V()),extent=size.getSize(new V())
 mid.y=size.min.y;let w=extent.x*.61+extent.z*.27,h=extent.z*.47+extent.x*.091
 shadow(ctx,cam,mid,w,h*Math.max(.28,Math.sin(pitch)),.32,-yaw*.22)
 if(!fast||playing)shown.children.forEach((g,i)=>{
 let q=(free()?slot():steps())[i]
 if(!['small','wheel','tire'].includes(q.t))return
 let p=g.getWorldPosition(new V());p.y=mid.y;shadow(ctx,cam,p,.98,.39,.48)
 })
 draw(ctx,shown,cam,W,H,res,free()&&!playing?ids:null)
 }
 if(anchor&&free()){
  const [x,y]=cam.project(anchor)
  ctx.fillStyle='#ffb617';ctx.strokeStyle='#402e0c';ctx.lineWidth=2
  ctx.beginPath();ctx.arc(x,y,7,0,Math.PI*2);ctx.fill();ctx.stroke()
 }
 if((ghost||pending)&&!peek){
 if(heldPlate)draw(ctx,assemble([heldPlate],false),cam,W,H,res)
 const showing=pending||picked==='screw'?assemble([pending||steps()[n()]]):ghost
 if(pending||picked==='screw'){
  const screw=showing.children[0]
  screw.translateZ(.15*(2-turns));screw.rotateZ(-turns*Math.PI/5)
 }
 draw(ctx,showing,cam,W,H,res,null,true)
 let g=bounds(showing).getCenter(new V())
 guidePos=cam.project(g)
 let t=$('target')
 if(t){
 let tX=limited(guidePos[0],28,W-28),tY=limited(guidePos[1],short?28:mobile?94:44,H-(short?50:82))
 if(mobile&&W<=460&&Math.abs(tY-H*.48)<94)tX=Math.min(tX,W-88)
 if(!mobile&&Math.abs(tY-H*.49)<102)tX=Math.min(tX,W-118)
 t.style.left=tX+'px';t.style.top=tY+'px'
 }
 }
 if(hasSel()&&!playing){
 let g=shown.children[selection],pt=bounds(g).getCenter(new V()),[x,y]=cam.project(pt)
 ctx.strokeStyle='white';ctx.lineWidth=6;ctx.beginPath();ctx.arc(x,y,10,0,Math.PI*2);ctx.stroke()
 ctx.strokeStyle='#216cef';ctx.lineWidth=3;ctx.stroke()
 }
}
function requestPaint(){if(dirty)return;dirty=true;requestAnimationFrame(()=>{dirty=false;if(!playing)paint(!!drag)})}
function pos(e){let r=cv.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]}
function hit(x,y){
 if(!ids.i||x<0||y<0||x>=W||y>=H)return -1
 return ids.i[Math.floor(y*ids.res)*ids.w+Math.floor(x*ids.res)]??-1
}
const snap=x=>Math.round(x/.345)*.345
function mount(q){
 if(q.js){
  heldPlate=q;pending=screwAt(q);turns=0;picked='screw';selection=-1
  toast('Trous alignés • serre la vis avant de continuer.');ui();paint();return
 }
 if(panelSize(q.t)&&slot().some(p=>panelSize(p.t))){toast('Vise un trou de la plaque à assembler.');return}
 if(q.t!=='screw'){add(q);return}
 pending=q;turns=0;picked='screw';selection=-1;ui();paint()
}
function place(t,x,y){
 if(heldPlate)return
 if(t!==picked){resetTool();picked=t;selection=-1}
 if(pending){fit();return}
 let id=hit(x,y),p=cam.point(x,y,0),q=P(t,snap(p.x),snap(p.y),snap(p.z))
 if(id<0&&ids.i){for(let r=2;r<=15&&id<0;r+=2)for(let a=0;a<6.28;a+=.524){let xx=x+r*Math.cos(a),yy=y+r*Math.sin(a),other=hit(xx,yy);if(other>=0){id=other;x=xx;y=yy;break}}}
 const depth=id<0?0:ids.z[Math.floor(y*ids.res)*ids.w+Math.floor(x*ids.res)]
 const contact=cam.point(x,y,depth)
 if(t==='rope'){
  if(!anchor){anchor=contact;ui();paint();return}
  const rope=line(q,anchor,contact)
  if(!rope){toast('Choisis un autre point pour ta corde.');return}
  add(rope);return
 }
 if(id>=0){
 const seat=aligned(q,slot()[id],contact,cam.n,{turn,hole})
 if(seat?.js&&obstructed(seat,slot())){toast('Trou occupé ou plaques en conflit. Change de trou ou d’angle.');return}
 if(seat){mount(seat);return}
 let dest=bounds(model.children[id]),b=bounds(assemble([q])),mid=dest.getCenter(new V())
 let d=ids.z[Math.floor(y*ids.res)*ids.w+Math.floor(x*ids.res)],point=cam.point(x,y,d)
 let axes=['x','y','z'].sort((a,b)=>Math.abs(cam.n[b])-Math.abs(cam.n[a]))
 let k=axes.reduce((a,k)=>Math.abs(point[k]-(cam.n[k]>0?dest.max[k]:dest.min[k]))<Math.abs(point[a]-(cam.n[a]>0?dest.max[a]:dest.min[a]))-.04?k:a,axes[0])
 for(let a of axes)q[a]=mid[a]+snap(point[a]-mid[a])
 q[k]=cam.n[k]>0?dest.max[k]-(b.min[k]-pCoord(b,k)):dest.min[k]+(pCoord(b,k)-b.max[k])
 if(['screw','pin','nut','wheel','tire','small','washer','prop'].includes(t)){
 q.ry=k==='x'?Math.sign(cam.n.x)*half:k==='z'&&cam.n.z<0?Math.PI:0
 q.rx=k==='y'?-Math.sign(cam.n.y)*half:0
 let at=bounds(assemble([q]))
 q[k]+=(cam.n[k]>0?dest.max[k]-at.min[k]:dest.min[k]-at.max[k])
 if(['screw','pin'].includes(t))q[k]-=Math.sign(cam.n[k])*(t==='screw'?.69:.45)
 }
 }else if(!slot().length&&Math.hypot(x-W/2,y-H/2)<80)q=P(t)
 mount(q)
}
function pCoord(b,k){return (b.min[k]+b.max[k])/2}
let suppress=0,partDrag=null
function startPart(e,t){
 suppress=0
 if(!free()&&!building()||e.button!==0||peek||playing)return
 partDrag={x:e.clientX,y:e.clientY,t,el:e.currentTarget,id:e.pointerId}
}
window.addEventListener('pointermove',e=>{
 let a=partDrag;if(!a||a.id!==e.pointerId)return
 if(!a.img){
 if(Math.abs(e.clientX-a.x)>12&&Math.abs(e.clientX-a.x)>Math.abs(e.clientY-a.y)){partDrag=null;return}
 if(e.clientY>a.y-8)return
 a.el.setPointerCapture(e.pointerId);a.img=new Image();a.img.src=photo(a.t);a.img.className='drag';document.body.append(a.img)
 }
 a.img.style.left=e.clientX+'px';a.img.style.top=e.clientY+'px'
})
function endPart(e){
 let a=partDrag;if(!a||a.id!==e.pointerId)return;partDrag=null;if(!a.img)return
 a.img.remove();suppress=1
 let [x,y]=pos(e);if(e.type==='pointercancel'||x<0||y<0||x>=W||y>=H)return
 if(heldPlate)return
 if(free())place(a.t,x,y)
 else if(a.t!==wanted()){clickSound(false);toast('La forme ne correspond pas. Essaie encore !')}
 else{if(picked!==a.t)resetTool();picked=a.t;if(Math.hypot(x-guidePos[0],y-guidePos[1])<Math.max(60,cam.scale*.96))fit();else{ui();paint();toast('Touche le + pour la fixer.')}}
}
window.addEventListener('pointerup',endPart);window.addEventListener('pointercancel',endPart)
const points=new Map()
const dist=()=>{let [[x,y],[a,b]]=[...points.values()];return Math.hypot(x-a,y-b)}
cv.onpointerdown=e=>{
 if(e.button!==0)return
 cv.setPointerCapture(e.pointerId)
 let [x,y]=pos(e);points.set(e.pointerId,[x,y])
 if(points.size>1){drag={pinch:dist(),z:zoom};return}
 let id=free()&&!playing&&!picked?hit(x,y):-1
 drag={x,y,id,yaw,pitch,origin:id>=0?{...slot()[id]}:null}
}
cv.onpointermove=e=>{
 if(!drag||!points.has(e.pointerId))return
 let [x,y]=pos(e),d=drag;points.set(e.pointerId,[x,y])
 if(d.pinch){if(points.size>=2){zoom=limited(d.z*dist()/d.pinch,.22,4);requestPaint()}return}
 let dx=x-d.x,dy=y-d.y
 if(!d.moved&&Math.hypot(dx,dy)<5)return
 if(!d.moved&&d.id>=0){record();selection=d.id}
 d.moved=true
 if(d.id>=0&&(bolts.pairs.has(d.id)||bolts.locked.has(d.id)||panelSize(slot()[d.id].t)&&slot().some(q=>q.js))){toast('Démonte la plaque vissée avant de la déplacer.');return}
 if(d.id>=0){
 let delta=cam.u.clone().multiplyScalar(dx/cam.scale).addScaledVector(cam.v,-dy/cam.scale)
 for(let k of ['x','y','z'])slot()[d.id][k]=d.origin[k]+snap(delta[k])
 model=full=assemble(slot())
 }else{yaw=d.yaw-dx*.009;pitch=limited(d.pitch+dy*.009,-1.25,1.46)}
 requestPaint()
}
function release(e){
 points.delete(e.pointerId)
 if(!drag||points.size)return
 let [x,y]=pos(e),d=drag;drag=null
 if(!d.moved&&!d.pinch&&e.type!=='pointercancel'&&!playing){
 if(free()){
 if(picked){if(pending)fit();else place(picked,x,y);return}
 selection=d.id;ui()
 }else if(building()&&!peek&&Math.hypot(x-guidePos[0],y-guidePos[1])<Math.max(47,cam.scale*.72)){fit();return}
 }
 if(d.moved&&d.id>=0){ui();save()}
 paint()
}
cv.onpointerup=release;cv.onpointercancel=release
cv.onwheel=e=>{e.preventDefault();magnify(e.deltaY<0?1.1:1/1.1)}
window.onkeydown=e=>{if(modal.open||racing)return
 if(e.key==='Escape'){if(playing)stop();else{resetTool();selection=-1;picked=null;peek=false;ui();paint()}}
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){yaw+=e.key==='ArrowLeft'?-.14:.14;paint()}
}
switchMode('preview');resize();new ResizeObserver(resize).observe(main)

const openFriends=friends({db,tone:clickSound,vr:()=>vrStart(true),current:()=>free()?slot():steps(),prepare(){if(modal.open)modal.close();if(playing)stop()},busy(value){racing=value}})
$('friends').onclick=openFriends
