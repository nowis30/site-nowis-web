import {radar} from './scenery.js'
import * as T from './three.js'
import {measure,initial,step,clamp} from './physics.js'
import {track3D,flatView,lights} from './track.js'
export const empty=()=>({gas:0,brake:0,pull:0,turn:0})
export function advance(v,s,inputs,dt){
 let count=Math.ceil(dt*120)
 for(let i=0;i<count;i++)step(v,s,inputs,dt/count)
}
export function explain(v){
 return v.air?'Prends de la vitesse sur la piste. Monte à partir de '+Math.ceil(v.stall*3.6)+' km/h et traverse les anneaux dorés. Relâche le manche pour stabiliser le vol.':'Passe sous les 12 arches dorées dans l’ordre. Relâche les gaz avant les virages. Maintiens le frein à l’arrêt pour reculer.'
}
export function stats(v){
 return [['Masse',Math.round(v.mass)+' kg'],...(v.air?[['Surface des ailes',v.area.toFixed(1).replace('.',',')+' m²'],['Décollage',Number.isFinite(v.stall)?Math.ceil(v.stall*3.6)+' km/h':'—'],['Hélices actives',Math.round(v.power)]]:[['Roues au sol',v.wheels.length],['Moteurs',v.drive],['Largeur des voies',(v.track*.55).toFixed(2).replace('.',',')+' m']])]
}
export function readout(v,s){
 if(!s.course.length)return {speed:Math.round(Math.abs(s.speed*3.6)),alt:Math.round(s.y),score:'Balade',info:'Balade libre',dist:0}
 let gate=s.course[s.gate],a=gate?Math.atan2(gate[0]-s.x,gate[1]-s.z)-s.heading:0
 let rel=Math.atan2(Math.sin(a),Math.cos(a)),d=gate?Math.hypot(gate[0]-s.x,gate[1]-s.z):0
 let info=rel>.19?'Droite':rel<-.19?'Gauche':'Tout droit'
 if(v.air&&gate&&Math.abs(gate[3]-s.y)>5)info+=(gate[3]>s.y?' • Monte':' • Descends')
 if(s.stall)info='Décrochage • Accélère'
 if(!v.air&&s.off)info='Hors piste • '+info
 if(!s.time)info='Accélère pour partir'
 return {speed:Math.round(Math.abs(s.speed*3.6)),alt:Math.round(s.y),score:s.passed+' / '+s.course.length,info,dist:Math.round(d)}
}
export function drive(ps,exit,net=null){
 let v=measure(ps),s=initial(v),active=true,hold=false,inputs=empty(),keys=new Set(),touch=new Map()
 let root=document.createElement('section');root.id='race'
 document.body.append(root)
 root.innerHTML='<canvas id="land"></canvas><div class="topbar"><button id="leave">Atelier</button><span id="points"></span><button id="pause">Pause</button><button id="restart" aria-label="Repartir">↻</button></div><div id="sign"></div><div id="meter"><b id="km"></b> km/h <span id="alt"></span></div><div class="pads" id="steer"><button data-key="left" aria-label="Gauche">◀</button><button data-key="right" aria-label="Droite">▶</button></div><div class="pads" id="pedals"><button data-key="brake">Frein</button><button data-key="gas">Gaz</button></div>'+(v.air?'<div class="pads" id="pitch"><button data-key="up">Monter</button><button data-key="down">Descendre</button></div>':'')+'<div id="paused" hidden><div id="finish"></div></div>'
 const el=id=>root.querySelector('#'+id),cv=el('land')
 if(net){
  root.classList.add('online')
  el('pause').hidden=true;el('pause').style.display='none'
  el('restart').style.display='none';el('leave').textContent='Quitter'
  const position=document.createElement('span');position.id='position';position.setAttribute('aria-label','Position dans la course')
  root.querySelector('.topbar').append(position)
  const board=document.createElement('div');board.id='raceBoard';root.append(board)
  position.onclick=()=>board.classList.toggle('expanded')
  net.stop=()=>leave(true)
 }
 let mini,stamp=0
 if(net?.shared){
  net.sync(s,0)
  const map=document.createElement('canvas');map.width=map.height=206;map.id='miniMap'
  root.append(map);mini=map.getContext('2d')
  el('restart').style.display='flex'
  if(net.ride)el('leave').textContent='Salon'
 }
 let scene,rig,cam,renderer,view
 const context=cv.getContext('webgl2',{antialias:true,alpha:false})
 if(context){
 renderer=new T.WebGLRenderer({canvas:cv,context,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.65))
 scene=new T.Scene();lights(scene);rig=new T.Group();scene.add(rig)
 cam=new T.PerspectiveCamera(57,1,.08,950);rig.add(cam);view=track3D(scene,ps,v,s,net?.others,null,net?.shared)
 }else view=flatView(cv,ps,v,net?.others,net?.shared)
 let portrait=false
 function resize(){
 const w=root.clientWidth,h=root.clientHeight
 portrait=w/h<.79
 if(renderer){
 renderer.setSize(w,h,false);cam.aspect=w/h;cam.fov=cam.aspect<.89?(v.air?81:72):57;cam.updateProjectionMatrix()
 }else{let r=Math.min(1.55,1100/w,990/h);cv.width=w*r;cv.height=h*r}
 }
 resize();window.addEventListener('resize',resize)
 function key(e){
 if(e.type==='keydown'&&e.code==='Escape'&&!e.repeat){pause();return}
 if(e.type==='keydown')keys.add(e.code);else keys.delete(e.code)
 if(e.code.startsWith('Arrow')||e.code==='Space')e.preventDefault()
 }
 function clear(){touch.clear();keys.clear();inputs=empty();root.querySelectorAll('.pressed').forEach(b=>b.classList.remove('pressed'))}
 const down=(x,...k)=>Number([...touch.values()].includes(x)||k.some(i=>keys.has(i)))
 for(let b of root.querySelectorAll('[data-key]')){
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);touch.set(e.pointerId,b.dataset.key);b.classList.add('pressed')}
 b.onlostpointercapture=b.onpointercancel=b.onpointerup=e=>{touch.delete(e.pointerId);b.classList.remove('pressed')}
 b.oncontextmenu=e=>e.preventDefault()
 }
 function reset(){if(net?.shared)return net.reset();s=initial(v);clear();hold=false;el('paused').hidden=true}
 function leave(silent=false){if(!active)return
 active=false;clear();window.removeEventListener('resize',resize);window.removeEventListener('keydown',key);window.removeEventListener('keyup',key);window.removeEventListener('blur',blur)
 view.dispose();renderer?.dispose();root.remove();if(silent!==true)exit()}
 function pause(){
 if(net)return
 if(hold&&!s.ended){hold=false;el('paused').hidden=true;return}
 hold=true;clear()
 let d=el('finish');d.innerHTML='<h2>'+(s.ended||'Pause')+'</h2><p>'+s.passed+' / '+s.course.length+(v.air?' anneaux':' arches')+' · '+s.time.toFixed(1)+' s</p><p>'+explain(v)+'</p>'
 for(let [t,f] of [[s.ended?'Recommencer':'Reprendre',s.ended?reset:pause],['Retour à l’atelier',leave]]){
 let b=document.createElement('button');b.className='blue wide';b.textContent=t;b.onclick=f;d.append(b)
 }
 el('paused').hidden=false
 }
 function blur(){clear();if(net)net.control(inputs);else if(!hold)pause()}
 window.addEventListener('blur',blur);window.addEventListener('keydown',key);window.addEventListener('keyup',key)
 el('leave').onclick=leave;el('pause').onclick=pause;el('restart').onclick=reset
 let last=performance.now()
 function tick(t){
 if(!active)return
 let dt=clamp((t-last)*.001,0,.12);last=t
 if(!hold){
 inputs.gas=down('gas','KeyW','KeyZ','Space',v.air?'ShiftLeft':'ArrowUp');inputs.brake=down('brake','KeyS',v.air?'ControlLeft':'ArrowDown')
 inputs.pull=down('up','ArrowUp','KeyE')-down('down','ArrowDown','KeyC')
 inputs.turn=down('right','ArrowRight','KeyD')-down('left','ArrowLeft','KeyA','KeyQ')
 let rank
 if(net){
  net.control(inputs);rank=net.sync(s,dt)
  el('position').textContent=net.ride?rank.names.length+' en balade':rank.position+(rank.position===1?'er':'e')+' / '+rank.names.length
  const board=el('raceBoard')
  const boardKey=net.frame.rank.map(p=>p.id+'-'+p.passed+'-'+p.done).join()
  if(board.dataset.order!==boardKey){
   board.dataset.order=boardKey;board.replaceChildren()
   net.frame.rank.forEach((item,i)=>{
    const line=document.createElement('div'),pilot=net.players.find(x=>x.id===item.id)
    line.style.borderLeftColor=pilot.color
    line.textContent=net.ride?pilot.name:(i+1)+'. '+pilot.name+(pilot.id===net.me?' • toi':'')+'  ·  '+(item.done?'✓':item.reason?'–':item.passed)
    board.append(line)
   })
  }
  el('position').title=rank.names.join('  ·  ')
  el('sign').className=rank.count?'count':rank.note?'note':''
 }else advance(v,s,inputs,dt)
 if(mini&&t-stamp>80){radar(mini,net.shared,s,net);stamp=t}
 let r=readout(v,s)
 el('points').textContent=net?.ride?net.shared.code:r.score+'  ·  '+s.time.toFixed(1)+' s'
 el('meter').classList.toggle('slow',s.stall)
 el('km').textContent=r.speed;el('alt').textContent=v.air?'  |  '+r.alt+' m':''
 el('sign').textContent=rank?.note||(net?.ride?'Balade libre':r.info+(s.time?' · '+r.dist+' m':''))
 if(renderer){view.update(s,rig,false);if(portrait){rig.position.y+=1.25;rig.rotation.x=-.055}renderer.render(scene,cam)}else view.paint(s)
 if(s.ended&&!net)pause()
 }
 requestAnimationFrame(tick)
 }
 requestAnimationFrame(tick)
}
