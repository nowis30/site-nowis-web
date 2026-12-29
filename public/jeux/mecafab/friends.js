import {sources,sharedPlot} from './shared-plot.js'
import {buildWorld} from './world-screen.js'
import {plans,assemble} from './parts.js'
import {thumb} from './engine.js'
import {measure,initial,clamp} from './physics.js'
import {drive} from './drive.js'

const endpoint='wss://mecafab-courses-nowis.onrender.com/race'
const colors=['#1768ee','#dd4731','#00876a','#803bd7']
const $=id=>document.getElementById(id)
const el=(tag,label,cls='')=>{let e=document.createElement(tag);e.className=cls;e.textContent=label;return e}
const button=(label,fn,cls='blue wide')=>{let e=el('button',label,cls);e.onclick=fn;return e}
const normalize=s=>s.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g,'').slice(0,6)
const launchCode=()=>normalize(new URLSearchParams(location.hash.slice(1)).get('course')||'')
// Compare the fields used by the server, irrespective of property order or editor metadata.
const sameParts=(a,b)=>a.length===b.length&&a.every((part,i)=>
 ['t','c','x','y','z','rx','ry','rz','len','js','jx','jy'].every(k=>part[k]===b[i][k]))
const format=s=>s.toFixed(2).replace('.',',')+' s'

export function friends(api){
 const panel=api.host?document.createElement('dialog'):$('friendsDialog'),body=$('friendsBody'),db=api.db
 const images=new Map()
 let xr=null,entering=false,shared=null,editor=null,variants=[],variant=0
 function endEditor(){
  const cleanup=editor;editor=null;cleanup?.()
 }
 function workshop(){
  const done=()=>{editor=null;lobby(room)}
  shared.ride=()=>send({type:'ride',on:true})
  shared.note('')
  editor=xr?xr.edit(shared,done):buildWorld(done,api.tone,shared)
  if(panel.open)panel.close()
 }
 function record(m){
  if(!shared)shared=sharedPlot(send,()=>{})
  if(!shared.receive(m)){socket?.close();return}
  if(m.type==='patch'&&!round&&!editor&&room?.type==='lobby'){
   const me=room.players.find(p=>p.id===session.id)
   if(!me?.ready){
    if(xr)lobby(room)
    else freshness()
   }
  }
 }
 function freshness(){
  const label=$('sharedInfo')
  if(!label||!shared)return
  const map=shared.map
  label.textContent=map.label+' · '+shared.land.items.size+' pièces'
  label.classList.toggle('warn',!!map.error)
  if($('sharedReady'))$('sharedReady').disabled=!!map.error
 }
 let socket,session,room,choices=[],choice,round,finish,closed=false,retry=0,waitStart=0,joining=false
 let code=launchCode(),nick='',pending,copyTimer
 try{nick=localStorage.getItem('mf-nick')||''}catch{}
 const status=(s,bad=false)=>{if(xr)return xr.status(s,bad);let line=$('netStatus');if(line){line.textContent=s;line.classList.toggle('danger',bad)}}
 function picture(parts){
  let key=JSON.stringify(parts)
  if(!images.has(key)){
   if(images.size>20)images.clear()
   images.set(key,thumb(assemble(parts),294,162,-.67,.35))
  }
  let image=el('img','');image.src=images.get(key);image.alt='';return image
 }
 function title(s){
  body.replaceChildren(el('h2',s))
  if(!panel.open)panel.showModal()
  panel.scrollTop=0
 }
 function footer(){
  const st=el('div','','net-status');st.id='netStatus';st.setAttribute('role','status');body.append(st)
 }
 function send(m){if(socket?.readyState===1)socket.send(JSON.stringify(m))}
 function close(){
  endEditor();shared=null;variant=0
  closed=true;clearTimeout(retry);clearTimeout(copyTimer)
  send({type:'leave'});socket?.close();socket=null;session=room=finish=null
  if(round){let r=round;round=null;r.stop?.()}
  if(panel.open)panel.close()
  if(launchCode())window.history.replaceState(null,'',location.pathname+location.search)
  code='';waitStart=0
  const view=xr;xr=null
  if(view)view.home()
  else api.busy(false)
 }
 panel.oncancel=e=>{e.preventDefault();close()}
 if(!api.host)$('friendsClose').onclick=close
 function open(world=false){
  variant=world===true?1:0
  if(round||panel.open||xr)return
  api.prepare();api.busy(true);loadChoices(api.current())
 }
 function loadChoices(current){
  closed=false;images.clear();variants=[{label:'Course classique'},...sources()]
  choices=db.slots.map((ps,i)=>({parts:ps,label:'Atelier '+(i+1)+' · ma création'})).filter(c=>c.parts.length)
  plans.forEach(([name,,kind,parts],i)=>{
   if(['roule','vole'].includes(kind)&&(i===0||i===1||db.won.includes(i)))choices.push({label:name+(db.won.includes(i)?' · terminé':i?' · prêt à voler':' · prêt à rouler'),parts})
  })
  choice=choices.find(c=>c.parts===current)||choices.find(c=>c.parts===plans[0][3])
  code=launchCode()||code
  if(code&&new URLSearchParams(location.hash.slice(1)).get('type')==='air'&&!measure(choice.parts).air)choice=choices.find(c=>c.parts===plans[1][3])
  setup(!!code)
 }
 function picker(where,inRoom){
  const confirmed=choice
  let card=el('div','','driverCard'),sel=el('select',''),img=el('div','','garagePhoto'),stats=el('div','','garageStats')
  sel.ariaLabel='Choisis ton véhicule'
  let options=inRoom?compatible():choices
  options.forEach((o,i)=>sel.add(new Option(o.label,String(i),false,o===choice)))
  function show(){
   const v=measure(choice.parts)
   img.replaceChildren(picture(choice.parts))
   stats.textContent=(v.air?'Avion':'Auto')+'   ·   '+choice.parts.length+' pièces   ·   '+v.mass+' kg'
  }
  sel.onchange=()=>{
   choice=options[Number(sel.value)];show()
   let v=measure(choice.parts)
   if(v.problems.length){status(v.problems[0],true);if(inRoom){choice=confirmed;sel.value=String(options.indexOf(choice));show()}return}
   status('')
   if(inRoom){sel.disabled=true;send({type:'car',parts:choice.parts})}
  }
  show();card.append(img,sel,stats);where.append(card)
 }
 function setup(join,error=''){
  joining=join
  if(xr)return xr.setup({nick,code,choices,choice,error,close,variants,variant,select:i=>{variant=i},submit:(item,name,key)=>{
   choice=item;nick=name;code=normalize(key);joining=!!code;submit(joining)
  }})
  title('Entre amis')
  const seg=el('div','','net-switch')
  for(let [label,value] of [['Créer un salon',false],['Rejoindre',true]])seg.append(button(label,()=>setup(value),join===value?'blue':''))
  body.append(seg)
  if(!join){
   const select=el('select','','map-choice')
   select.setAttribute('aria-label','Mode et terrain du salon')
   variants.forEach((o,i)=>select.add(new Option(o.label,i,false,i===variant)))
   select.onchange=()=>{variant=+select.value;setup(false)}
   body.append(select)
   if(variant)body.append(el('p','Construisez et pilotez ensemble. Une copie du monde est enregistrée sur cet appareil.','net-help'))
  }
  const row=el('div','','driverFields')
  function field(label,value,key,limit,placeholder,fn){
   let wrap=el('label',label),input=el('input','');input.value=value;input.maxLength=limit;input.placeholder=placeholder;input.autocomplete='off';input.id=key;input.oninput=()=>fn(input);input.onkeydown=e=>{if(e.key==='Enter')$('goNet')?.click()}
   wrap.append(input);row.append(wrap)
  }
  field('Ton pseudo',nick,'driverName',16,'Pilote',i=>nick=i.value)
  if(join)field('Code du salon',code,'driverCode',6,'ABC234',i=>{code=normalize(i.value);i.value=code})
  body.append(row)
  picker(body,false)
  body.append(el('p','2 à 4 pilotes sur casque VR, cellulaire ou ordinateur. Choisis ton atelier, un plan terminé ou un véhicule de départ. Autos et avions ont chacun leur parcours.','net-help'))
  const go=button(join?'Rejoindre le salon':variant?'Créer le monde partagé':'Créer mon salon',()=>submit(join))
  go.id='goNet';body.append(go,button('Retour à l’atelier',close,'plain wide'));footer();if(error)status(error,true)
 }
 function submit(join){
   nick=nick.trim()||'Pilote '+(10+Math.floor(Math.random()*90))
   if(!xr)$('driverName').value=nick
   if(join&&code.length!==6)return status('Entre les 6 caractères du code.',true)
   const v=measure(choice.parts)
   if(v.problems.length)return status(v.problems.join(' '),true)
   try{localStorage.setItem('mf-nick',nick)}catch{}
   if(!join&&variants[variant].rows?.length>1000)return status('Le monde partagé accepte 1 000 pièces. Choisis un autre terrain.',true)
   pending={protocol:2,plot:join?undefined:variants[variant].rows,type:join?'join':'create',name:nick,parts:choice.parts,code}
   waitStart=Date.now()
   if(!xr)body.querySelectorAll('input,select,button').forEach(b=>b.disabled=true)
   connect()
 }
 function compatible(){
  return choices.filter(c=>c.parts.some(p=>['wing','body','prop'].includes(p.t))===room.air)
 }
 // The headset uses the same socket, driver ID and authoritative race as the screen.
 open.attach=(view,current,fromLobby,world=false)=>{
  if(!fromLobby)variant=world?1:0
  if(fromLobby&&(!room||room.type!=='lobby'||round||finish||closed))return false
  xr=view
  if(panel.open)panel.close()
  if(fromLobby)lobby(room)
  else loadChoices(current)
  return true
 }
 open.detach=view=>{if(view===xr)close()}
 async function immersive(){
  if(entering)return
  entering=true
  body.querySelectorAll('input,select,button').forEach(b=>b.disabled=true)
  try{await api.vr()}
  catch{
   entering=false
   if(!closed&&!xr&&room?.type==='lobby'){
    lobby(room);status('Impossible de démarrer la VR. Vérifie les autorisations du casque. Tu peux aussi jouer sur écran.',true)
   }
  }finally{entering=false}
 }
 function offerVR(){
  const b=button('Passer en VR',immersive,'white wide')
  b.disabled=entering
  if(!navigator.xr?.isSessionSupported)return
  navigator.xr.isSessionSupported('immersive-vr').then(ok=>{
   if(ok&&b.isConnected)b.style.display='flex'
  }).catch(()=>{})
  b.style.display='none';body.append(b)
 }
 function invite(){
  const url=new URL(location.pathname,location.origin)
  url.hash='course='+room.code+'&type='+(room.air?'air':'road')
  return url.href
 }
 function lobby(msg){
  room=msg;finish=null
  const me=room.players.find(p=>p.id===session.id),owner=room.host===session.id
  if(!me)return close()
  if(shared){
   shared.people=room.players.filter(p=>p.online).length;shared.code=room.code
   if(me.riding){
    endEditor()
    const key=JSON.stringify(room.players.map(p=>[p.id,p.name,p.parts]))
    if(round&&key!==round.signature){const old=round;round=null;old.stop()}
    start({...msg,frame:msg.driveFrame,ride:true,signature:key})
    return
   }
   if(editor){shared.change?.();return}
  }
  if(round){let r=round;round=null;r.stop?.()}
  if(!sameParts(choice.parts,me.parts))choice=choices.find(c=>sameParts(c.parts,me.parts))||choice
  const all=room.players.length>=2&&room.players.every(p=>p.ready&&p.online)
  const ride=()=>send({type:'ride',on:true})
  if(xr)return xr.lobby({room,me,owner,all,choice,shared,workshop,ride,options:compatible().filter(item=>
   item===choice||!measure(item.parts).problems.length),colors,close,
   ready:()=>send({type:'ready',ready:!me.ready,rev:shared?.rev}),start:()=>send({type:'start'}),
   change:item=>{
    const error=measure(item.parts).problems[0]
    if(error)return status(error,true)
    send({type:'car',parts:item.parts})
   }
  })
  title(shared?'Monde partagé':room.air?'Course aérienne':'Course sur circuit')
  let banner=el('div','','net-share')
  const link=invite()
  const copy=button('Copier le lien',async()=>{
   try{await navigator.clipboard.writeText(link);copy.textContent='Lien copié !';clearTimeout(copyTimer);copyTimer=setTimeout(()=>copy.textContent='Copier le lien',2400)}
   catch{let input=el('input','');input.readOnly=true;input.value=link;banner.after(input);input.select()}
  },'white')
  banner.append(el('strong',room.code),copy)
  if(navigator.share)banner.append(button('Inviter',()=>navigator.share({title:'MécaFab',text:'Rejoins MécaFab avec le code '+room.code,url:link}).catch(()=>{}),'blue'))
  body.append(banner,el('p',shared?'Invite des amis avec le code ou le lien. '+(room.air?'Avions seulement.':'Autos seulement.'):'Envoie le code ou le lien à tes amis.','net-help'))
  let list=el('div','','drivers')
  for(let p of room.players){
   let line=el('div','','driverLine'),name=el('b',p.name+(p.id===session.id?' (toi)':''))
   line.style.setProperty('--pilot',colors[p.id]);line.append(picture(p.parts),name,el('small',!p.online?'Hors ligne':p.riding?'En balade':p.ready?'Prêt ✓':'En attente',p.ready?'ready':''))
   list.append(line)
  }
  body.append(list)
  if(shared){
   const track=el('div','','shared-info');track.id='sharedInfo';body.append(track)
   if(!me.ready){
    const actions=el('div','','build-actions')
    actions.append(button('Construire',workshop,'blue'),button('Se promener',ride,'white'))
    body.append(actions,el('p','Posez les routes au sol en ligne ou en boucle, sans embranchement. Revenez au salon pour la course. Les modifications annulent les confirmations.','net-help'))
   }
  }
  if(salonVR){offerVR();body.append(button('Retour au Salon VR',()=>location.assign('/vr?salon=1'),'white wide'))}
  if(!me.ready){picker(body,true);if(!salonVR)offerVR()}
  const confirm=button(me.ready?'Modifier mon choix':shared?'Prêt pour la course':'Je suis prêt',()=>send({type:'ready',ready:!me.ready,rev:shared?.rev}),me.ready?'white wide':'blue wide')
  body.append(confirm)
  if(shared){if(!me.ready)confirm.id='sharedReady';freshness()}
  if(owner){
   let start=button('Lancer la course',()=>send({type:'start'}));start.disabled=!all;body.append(start)
  }
  footer()
  status(room.players.length<2?(shared?'Tu peux déjà construire et te promener.':'Il manque au moins un adversaire.'):!all?'Chaque pilote doit confirmer son véhicule.':!owner?'En attente du départ donné par l’hôte.':'La grille est complète. À toi de donner le départ !')
  body.append(button('Quitter le salon',close,'plain wide'))
  if(entering)body.querySelectorAll('input,select,button').forEach(b=>b.disabled=true)
 }
 function results(msg){
  finish=msg
  if(round){let r=round;round=null;r.stop?.()}
  if(xr)return xr.results({room,rank:msg.rank,me:session.id,owner:room.host===session.id,colors,close,again:()=>send({type:'again'})})
  title('Classement')
  const pilots=room.players
  let list=el('div','','drivers')
  msg.rank.forEach((r,i)=>{
   const p=pilots.find(x=>x.id===r.id)
   let line=el('div','','driverLine resultLine')
   line.style.setProperty('--pilot',colors[p.id])
   line.append(el('strong',String(i+1)),el('b',p.name+(p.id===session.id?' (toi)':'')),el('small',r.passed+'/'+(room.total??(room.air?8:12))+' · '+(r.done?format(r.time):r.reason)))
   list.append(line)
  })
  body.append(list)
  if(room.host===session.id)body.append(button('Retour au salon pour la revanche',()=>send({type:'again'})))
  else body.append(el('p','Attends que l’hôte relance le salon ou retourne à l’atelier.'))
  body.append(button('Quitter la course',close,'white wide'));footer()
 }
 function start(msg){
  room=msg.ride?room:{...room,...msg};finish=null
  if(panel.open)panel.close()
  if(round){round.connected=true;round.frame=msg.frame;round.arrived=performance.now();return}
  const me=msg.players.find(p=>p.id===session.id)
  const players=msg.players.map(p=>({...p,color:colors[p.id]}))
  let lastInput='',lastSent=0
  round={shared,ride:!!msg.ride,signature:msg.signature,reset:()=>send({type:'reset'}),me:me.id,players,others:players.filter(p=>p.id!==me.id),connected:true,frame:msg.frame,arrived:performance.now(),
   control(inputs){
    const key=JSON.stringify(inputs),now=performance.now()
    if(now-lastSent<38||key===lastInput&&now-lastSent<165)return
    send({type:'control',...inputs});lastInput=key;lastSent=now
   },
   sync(s,dt){
    let age=(performance.now()-this.arrived)/1000
    let rest=this.frame.remaining-age*1000
    for(const p of this.players){
     const raw=this.frame.states.find(m=>m.id===p.id)
     if(!raw){p.s=null;continue}
     if(!p.s){p.s=p.id===this.me?s:initial({air:room.air});Object.assign(p.s,raw);if(shared)p.s.course=this.ride?[]:shared.map.gates}
     const factor=1-Math.exp(-dt*24)
     const q=p.s,old={x:q.x,z:q.z,y:q.y,heading:q.heading}
     Object.assign(q,raw)
     let lead=raw.ended?0:clamp(age,0,.12)
     const target={x:raw.x+Math.sin(raw.heading)*raw.speed*lead,z:raw.z+Math.cos(raw.heading)*raw.speed*lead,y:Math.max(0,raw.y+raw.vy*lead),heading:raw.heading+raw.yaw*lead}
     for(let k in old)q[k]=old[k]+(target[k]-old[k])*factor
    }
    const rank=this.frame.rank
    let line=rank.map(r=>this.players.find(p=>p.id===r.id)?.name)
    if(this.ride)return {position:0,names:line,note:!this.connected||age>2?'Reconnexion…':'',count:false}
    let count=rest>0?String(Math.ceil(rest/1000)):this.frame.time<.85?'GO !':''
    let note=!this.connected||age>2?'Reconnexion…':count|| (s.ended?s.ended+' · En attente · '+Math.max(0,Math.ceil(this.frame.limit-this.frame.time))+' s max':'')
    return {position:rank.findIndex(r=>r.id===this.me)+1,names:line,note,count:!!count}
   }
  }
  const exit=msg.ride?()=>send({type:'ride',on:false}):close
  if(xr)xr.race(me.parts,round,exit)
  else drive(me.parts,exit,round)
 }
 function resetError(message){
  endEditor();shared=null
  if(socket){socket.onclose=null;socket.close();socket=null}
  if(round){let r=round;round=null;r.stop?.()}
  if(session)joining=true
  session=room=finish=null;setup(joining,message)
 }
 function connect(){
  if(closed)return
  if(shared&&(editor||round))shared.note('Reconnexion…')
  else status(session?'Reconnexion au salon…':'Connexion au serveur… Le premier démarrage peut prendre une minute.')
  let ws=new WebSocket(endpoint)
  socket=ws
  const timeout=setTimeout(()=>{if(socket===ws&&ws.readyState===0)ws.close()},20000)
  ws.onopen=()=>{clearTimeout(timeout);send(session?{type:'resume',code:session.code,token:session.token}:pending)}
  ws.onmessage=e=>{
   if(socket!==ws||closed)return
   const m=JSON.parse(e.data)
   switch(m.type){
   case 'welcome':session=m;code=m.code;waitStart=0;break
   case 'plot':case 'patch':record(m);break
   case 'lobby':lobby(m);break
   case 'start':start(m);break
   case 'frame':if(round){round.frame=m;round.arrived=performance.now()}break
   case 'results':results(m);break
   case 'host':if(room)room.host=m.host;if(finish)results(finish);break
   case 'error':
    if(shared&&session&&!waitStart&&!m.message.startsWith('Salon fermé')&&(editor||round)){shared.note(m.message);break}
    if(session&&room&&room.type==='lobby'&&!round&&waitStart===0&&!m.message.startsWith('Salon fermé')){lobby(room);status(m.message,true)}
    else resetError(m.message)
   }
  }
  ws.onclose=()=>{
   clearTimeout(timeout)
   if(socket!==ws||closed)return
   if(round)round.connected=false
   waitStart||=Date.now()
   if(Date.now()-waitStart>(session?19000:95000))return resetError('Connexion perdue. Vérifie ton réseau et réessaie.')
   retry=setTimeout(connect,session?1100:2400)
  }
 }
 if(!api.host)window.addEventListener('pagehide',close)
 // Des amis arrivent ensemble du Salon VR : l'hôte ouvre un monde partagé, les autres y entrent. Aucun code à taper.
 let salonVR=null,vuVR=''
 async function suivreSalon(){
  const {creerLien,nomDe}=await import('/vr/lien.js')
  const lien=api.host?api.link:creerLien({page:'mecafab'});if(api.host?closed:!lien.reprendre())return
  salonVR=lien;if(!panel.open&&!xr)open(true)
  let annonce=false
  const avancer=()=>{
   if(closed||lien.etat!=='ensemble')return
   const moi=lien.membres.find(m=>m.moi);if(!moi)return
   nick=nomDe(moi.animal)
   if(lien.membres[0].moi){
    if(!annonce){annonce=true;lien.annoncer({mecafab:null});code='';variant=Math.min(1,variants.length-1);setup(false);submit(false)}
    else if(session?.code&&vuVR!==session.code){vuVR=session.code;lien.annoncer({mecafab:vuVR,air:!!room?.air})}
   }else{
    const m=lien.aller
    if(m?.mecafab&&m.mecafab!==vuVR&&!session){vuVR=normalize(m.mecafab);code=vuVR;setup(true);submit(true)}
    else if(!session&&!annonce){annonce=true;setup(true);status(nomDe(lien.membres[0].animal)+' prépare le monde…')}
   }
  }
  const off=lien.sur('membres',avancer);const t=setInterval(()=>{if(closed){clearInterval(t);off();return}avancer()},700)
 }
 if(api.host){open.follow=suivreSalon;return open}
 window.addEventListener('hashchange',()=>{if(launchCode()&&!room&&!xr)open()})
 if(code)queueMicrotask(open)
 else if(new URLSearchParams(location.search).get('salon'))queueMicrotask(()=>suivreSalon().catch(e=>console.warn('Salon VR',e)))
 // Le casque a gardé la séance en changeant de page : on entre dès que le salon est prêt.
 navigator.xr?.addEventListener?.('sessiongranted',()=>{const t=setInterval(()=>{if(room?.type==='lobby'&&!xr&&!round){clearInterval(t);immersive()}},300)})
 return open
}
