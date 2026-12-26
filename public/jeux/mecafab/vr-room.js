import {measure} from './physics.js'

// The callbacks below belong to the shared multiplayer client. No separate VR rooms.
export function headsetRoom({text,button,rect,show,preview,home,race,edit}){
 let screen,state,name,code,selected,message='',error=false,busy=false
 const update=()=>show(draw)
 function status(label,bad=false){
  message=label;error=bad;busy=!bad
  update()
 }
 function reset(next,data){
  state=data;screen=next;message=data.error||'';error=!!message;busy=false
 }
 function field(which){
  screen=which;message='';error=false;update()
 }
 function keyboard(){
  const key=screen==='code',value=key?code:name,limit=key?6:16
  const alphabet=key?'ABCDEFGHJKLMNPQRSTUVWXYZ23456789':'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
  const columns=key?8:9,step=1494/columns
  const change=v=>{if(key)code=v;else name=v;update()}
  text(key?'Code du salon':'Ton pseudo',800,60,50)
  rect(330,112,940,105,'#153563')
  text(key?value.padEnd(6,'_').split('').join('  '):value||'…',800,165,55,'white',870)
  Array.from(alphabet).forEach((k,i)=>button(k,61+i%columns*step,260+118*Math.floor(i/columns),step-16,()=>{
   if(value.length<limit)change(value+k)
  },false,98))
  button('Retour',60,765,290,()=>field('garage'))
  button('Effacer',370,765,300,()=>change(value.slice(0,-1)))
  button('Tout vider',690,765,310,()=>change(''))
  if(!key||value.length===6)button('Valider',1019,765,521,()=>field('garage'),true)
  else text('6 caractères',1280,812,38,'#536985',490)
 }
 function garage(){
  const {choices,close,submit}=state,item=choices[selected],v=measure(item.parts)
  text('Entre amis',800,65,57)
  button('Atelier',48,25,246,close)
  if(busy){
   text(message,800,440,45);button('Annuler',480,720,640,close);return
  }
  const {variants,variant}=state
  button(variants[variant].label,404,117,792,()=>{
   state.variant=(variant+1)%variants.length;state.select(state.variant);update()
  },variant!==0,77)
  button(name||'Pseudo',1165,25,390,()=>field('name'))
  preview(item.parts)
  const cycle=d=>{selected=(selected+d+choices.length)%choices.length;message='';update()}
  button('Précédent',45,295,360,()=>cycle(-1))
  button('Suivant',1195,295,360,()=>cycle(1))
  text(item.label,800,562,43)
  text((v.air?'Avion':'Auto')+'   •   '+item.parts.length+' pièces   •   '+v.mass+' kg',800,619,34,'#335980')
  text(message||v.problems[0]||'2 à 4 pilotes   •   Casque VR, cellulaire ou ordinateur',800,685,35,
   (message?error:v.problems.length)?'#b43a26':'#045d58')
  const go=key=>submit(item,name,key)
  button(variant?'Créer le monde':'Créer un salon',48,760,476,()=>go(''),true,110)
  button(code?'Code  '+code:'Entrer un code',551,760,495,()=>field('code'),false,110)
  button('Rejoindre',1073,760,479,()=>code.length===6?go(code):field('code'),true,110)
 }
 function lobby(){
  const {room,owner,all,me,choice,options,colors,close,ready,start,change}=state
  text(state.shared?'Monde partagé':room.air?'Course aérienne':'Course sur circuit',381,65,48,'#123159',640)
  rect(760,19,782,98,'#153563')
  text('Code    '+room.code.split('').join(' '),1151,68,51,'#ffe492',730)
  room.players.forEach((p,i)=>{
   const x=56+754*(i%2),y=149+111*Math.floor(i/2)
   rect(x,y,730,95,'white');rect(x+12,y+15,18,65,colors[p.id])
   text(p.name+(p.id===me.id?' (toi)':''),x+262,y+48,36,'#123159',437)
   text(!p.online?'Absent':p.riding?'En balade':p.ready?'Prêt':'En attente',x+608,y+48,34,p.ready?'#007452':'#765419',205)
  })
  text(choice.label,800,432,40,'#123159',870)
  if(!me.ready&&!busy&&options.length>1){
   const cycle=d=>change(options[(options.indexOf(choice)+d+options.length)%options.length])
   button('Précédent',56,386,298,()=>cycle(-1))
   button('Suivant',1246,386,298,()=>cycle(1))
  }
  if(state.shared){
   if(!me.ready&&!busy){
    button('Construire',82,493,675,state.workshop,true,84)
    button('Se promener',843,493,675,state.ride,true,84)
   }else text('Reviens au salon avec B ou une pince gauche à hauteur des yeux pendant 1 s.',800,534,32)
   text(state.shared.map.label,800,625,35,'#175cca')
  }else{
  text('Serre les boutons latéraux ou pince les poignées pour piloter',800,509,35)
  text('Gaz et frein aux gâchettes   •   Mains nues, tiens les deux côtés pour accélérer',800,564,33)
  text('X pour la vue, Y pour recentrer   •   Quitter avec B ou pince gauche à hauteur des yeux 1 s',800,619,34,'#175cca')
  }
  const hint=room.players.length<2?'Donne le code à tes amis pour qu’ils te rejoignent.':
   all?owner?'Tout le monde est prêt !':'L’hôte va donner le départ.':'Chaque pilote doit confirmer son véhicule.'
  text(message||hint,800,689,38,error?'#b43a26':'#045d58')
  button('Quitter le salon',56,765,446,close)
  if(!busy&&(!state.shared?.map.error||me.ready))button(me.ready?'Modifier mon choix':'Je suis prêt',530,765,540,ready,!me.ready)
  if(!busy&&all&&owner)button('Lancer la course',1096,765,448,start,true)
 }
 function results(){
  const {rank,room,owner,me,colors,again,close}=state
  text('Classement',800,76,62)
  rank.forEach((r,i)=>{
   const p=room.players.find(p=>p.id===r.id),y=158+i*128
   rect(67,y,1466,107,r.id===me?'#fff0bc':'white')
   text(String(i+1),150,y+54,49,colors[r.id])
   text(p.name+(r.id===me?' (toi)':''),503,y+54,42,'#123159',545)
   text(r.passed+' / '+(room.total??(room.air?8:12)),909,y+54,43)
   text(r.done?r.time.toFixed(2).replace('.',',')+' s':r.reason,1263,y+54,42,'#123159',476)
  })
  text(message||(owner?'Relance le salon pour une revanche.':'Attends la revanche ou retourne à l’atelier.'),800,708,35)
  button('Retour à l’atelier',128,773,640,close)
  if(owner&&!busy)button('Revanche',844,773,620,again,true)
 }
 function draw(){
  if(screen==='garage')garage()
  else if(screen==='lobby')lobby()
  else if(screen==='results')results()
  else keyboard()
 }
 return {
  setup(data){
   reset('garage',data);selected=data.choices.indexOf(data.choice)
   name=data.nick||'Pilote VR '+(10+Math.floor(Math.random()*90));code=data.code;update()
  },
  lobby(data){reset('lobby',data);update()},
  results(data){reset('results',data);update()},
  status,home,race,edit
 }
}
