import * as T from './three.js'
import {V,camera,draw} from './engine.js'
import {palette,part,names,hex,radius,ceiling,terrain} from './world.js'
import {ic} from './icons.js'
import {clamp} from './physics.js'

export function buildWorld(done,tone,shared=null,invite=null,blueprint=null){
 const land=shared?.land||terrain(blueprint),root=document.createElement('section')
 root.id='universe';root.setAttribute('aria-label','Mon monde')
 root.innerHTML='<canvas aria-label="Terrain de construction"></canvas><div class="wh"><button id="whBack">'+ic('left')+'Atelier</button><button id="whLand"></button><span id="whCount"></span><button id="whUndo" aria-label="Annuler">'+ic('undo')+'</button><button id="whRedo" aria-label="Rétablir">'+ic('redo')+'</button></div><div class="whZoom"><button aria-label="Zoom avant" id="whIn">'+ic('plus')+'</button><button aria-label="Zoom arrière" id="whOut">'+ic('minus')+'</button><button id="whView" aria-label="Tourner la vue">'+ic('turn')+'</button><button id="whHome" aria-label="Recentrer">'+ic('cube')+'</button></div><div id="whHint" role="status"></div><div class="whShelf"><div class="whTools"><button id="whAdd">'+ic('plus',18)+'Poser</button><button id="whDel">'+ic('trash',18)+'Retirer</button><button id="whTurn">'+ic('redo',18)+'Pivoter</button><div id="whPaint"></div></div><div id="whParts"></div></div>'
 document.body.append(root)
 const $=s=>root.querySelector('#wh'+s),cv=root.querySelector('canvas'),ctx=cv.getContext('2d')
 const frames=new Map(),cache=new Map(),contacts=new Map(),sel=[],paints=[]
 let site=null
 let W,H,yaw=-Math.PI/4,zoom=1,cam,over=null,drag,anim,frame=0,closed=false
 const center=new V()
 if(shared){
  $('Back').textContent='‹ Salon'
  $('Land').textContent='Piloter'
  $('Land').className='on'
  shared.change=m=>{sync();if(m?.piece)tone(!m.remove)}
 }else if(invite){
  const b=document.createElement('button');b.id='whShare';b.className='on'
  b.textContent='Entre amis';b.onclick=()=>{exit();invite()}
  $('Back').after(b)
 }
 function sprite(p){
  const key=[p.t,p.c,p.r,yaw].join()
  if(!cache.has(key)){
   const icon=document.createElement('canvas');icon.width=icon.height=152
   const view=camera(yaw,.59,new V(),82,76,76)
   draw(icon.getContext('2d'),part(p),view,152,152,1.3)
   if(cache.size>175)cache.clear()
   cache.set(key,icon)
  }
  return cache.get(key)
 }
 // Frame the crane and the foreground between the header and the toolbox.
 const header=$('Back').parentNode,shelf=root.querySelector('.whShelf'),hint=$('Hint')
 function drawWorld(){
  frame=0;if(closed)return
  const now=performance.now(),top=header.offsetHeight
  const bottom=Math.min(shelf.offsetTop,hint.offsetHeight?hint.offsetTop:H)
  const available=Math.max(1,bottom-top)
  const size=zoom*(land.slot?Math.min(W/12,Math.max(27,available/8),68)
   :Math.min(W/17.5,Math.max(16,available/14.6),68))
  cam=camera(yaw,.59,center,size,W/2,(top+bottom)/2)
  let bg=ctx.createLinearGradient(0,0,W*.3,H)
  bg.addColorStop(0,'#96defb');bg.addColorStop(1,'#368fdc');ctx.fillStyle=bg;ctx.fillRect(0,0,W,H)
  const point=new V()
  const xy=(x,y,z)=>cam.project(point.set(x,y,z))
  const path=(points,color,stroke)=>{
   ctx.beginPath();for(let p of points)ctx.lineTo(p[0],p[1]);ctx.closePath()
   if(color){ctx.fillStyle=color;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.stroke()}
  }
  const tile=(x,z,y=.001,l=.5)=>[xy(x-l,y,z-l),xy(x+l,y,z-l),xy(x+l,y,z+l),xy(x-l,y,z+l)]
  const edge=radius+.5
  for(let [y,c] of [[-1.03,'#3789ad'],[-.77,'#b67948'],[-.32,'#f0c777'],[-.17,'#589c61']])path(tile(0,0,y,edge),c)
  ctx.lineWidth=.84
  for(let x=-radius;x<=radius;x++)for(let z=-radius;z<=radius;z++){
   const [u,v]=xy(x,0,z);if(u< -size||u>W+size||v< -size||v>H+size)continue
   path(tile(x,z),(x+z)%2?'#a0d981':'#a9df8a','#83c578')
   ctx.fillStyle='#55995644';ctx.beginPath();ctx.ellipse(u,v,size*.051,size*.029,0,0,Math.PI*2);ctx.fill()
  }
  const list=[]
  function add(p,ghost=false){
   const [x,y,d]=xy(p.x,p.y+.5,p.z)
   if(x> -size&&x<W+size&&y> -size&&y<H+size)list.push({p,x,y,d,ghost})
  }
  const shadows=new Set()
  for(const p of land.items.values()){
   add(p)
   const k=p.x+','+p.z
   if(!shadows.has(k)){path(tile(p.x+.13,p.z+.14,0,.51),'#164e542d');shadows.add(k)}
  }
  const preview=land.project(site||over)
  if(preview){
   const occupied=new Set()
   for(const p of preview.pieces){
    const key=p.x+','+p.z
    if(!occupied.has(key))path(tile(p.x,p.z),preview.ok?'#10a850aa':'#ff203acc')
    occupied.add(key)
    add(p,true)
   }
  }else if(over&&land.mode==='add')add(over,true)
  const t=anim?clamp((now-anim.time)/215,0,1):1
  if(anim?.remove)add(anim.p)
  for(const {p,x,y,ghost} of list.sort((a,b)=>a.d-b.d)){
   let f=1,h=0
   if(anim?.p===p){f=anim.remove?1-t:.48+.52*t;h=(1-f)*size*.53}
   let w=152/82*size*f
   ctx.globalAlpha=ghost?.64:1
   ctx.drawImage(sprite(p),x-w/2,y-w/2-h,w,w)
   ctx.globalAlpha=1
  }
  if(shared?.map.route.length){
   const {size,route}=shared.map,[x,z,a]=route[0]
   const [u,v]=xy(x/size,1.12,-z/size)
   const dest=xy(x/size+Math.sin(a),1.12,-z/size-Math.cos(a))
   ctx.save();ctx.translate(u,v);ctx.rotate(Math.atan2(dest[1]-v,dest[0]-u))
   const r=clamp(cam.scale*.44,9,26)
   ctx.lineWidth=2.5
   path([[r,0],[-r,-r*.68],[-r*.52,0],[-r,r*.68]],'#ffda35','#102953')
   ctx.restore()
  }
  if(over&&!preview){
   const col=land.mode==='remove'?'#ff3c2e':'#0b6eea'
   ctx.lineWidth=2.6
   let a=tile(over.x,over.z,over.y),b=tile(over.x,over.z,over.y+1)
   path(a,null,col);path(b,col+'23',col)
   for(let i=0;i<4;i++)path([a[i],b[i]],null,col)
  }
  if(t<1)paint();else anim=null
 }
 function paint(){if(!frame&&!closed)frame=requestAnimationFrame(drawWorld)}
 function resize(){
  W=cv.clientWidth;H=cv.clientHeight;const r=Math.min(2,devicePixelRatio)
  cv.width=W*r;cv.height=H*r;ctx.setTransform(r,0,0,r,0,0);paint()
 }
 function sync(){
  if(!shared)$('Land').textContent=land.label+'  ⇄'
  $('Count').textContent=land.items.size+' pièce'+(land.items.size===1?'':'s')
  $('Undo').disabled=!land.canUndo;$('Redo').disabled=!land.canRedo
  $('Add').className=land.mode==='add'?'on':'';$('Del').className=land.mode==='remove'?'on red':''
  $('Turn').disabled=land.mode==='remove'
  $('Hint').textContent=land.warning||(land.mode==='remove'?'Touche une pièce pour la retirer.':'Touche le sol ou une face pour construire. Glisse pour explorer.')
  root.classList.toggle('placing',!!land.blueprint)
  const pending=land.project(site)
  $('Add').innerHTML=land.blueprint?'Poser ici':ic('plus',18)+'Poser'
  $('Add').disabled=!!land.blueprint&&!pending?.ok
  $('Del').innerHTML=land.blueprint?'Annuler la pose':ic('trash',18)+'Retirer'
  $('Parts').hidden=$('Paint').hidden=!!land.blueprint
  $('Parts').style.display=$('Paint').style.display=land.blueprint?'none':''
  if(land.blueprint)$('Hint').textContent=!pending?'Touche un espace libre au sol pour voir le décor.':pending.ok?'Emplacement libre. Touche « Poser ici ».':'Espace occupé ou hors du terrain. Choisis un autre endroit.'
  if(shared){
   $('Count').textContent=shared.code+' · '+shared.people+' en ligne'
   $('Hint').textContent=land.warning||((land.mode==='remove'?'Retirer':'Poser')+' · '+shared.map.label)
  }
  sel.forEach((b,i)=>{
   b.className=land.t===i&&land.mode==='add'?'on':''
   const s=sprite({t:i,c:land.c,r:land.r})
   if(frames.get(b)!==s){b.querySelector('img').src=s.toDataURL();frames.set(b,s)}
  })
  paints.forEach((b,i)=>{b.innerHTML=land.c===i?ic('check',17):'';b.setAttribute('aria-pressed',String(land.c===i))})
  over=null;paint()
 }
 function change(op){
  if(!op)return
  site=null
  anim=Array.isArray(op.p)?null:{...op,time:performance.now()}
  tone(!op.remove);sync()
 }
 function reset(){site=null;zoom=land.blueprint?.63:1;yaw=-Math.PI/4;center.set(0,land.slot?1.1:3,0);anim=null;sync()}
 function scale(x){zoom=clamp(x,.38,6);over=null;paint()}
 function action(id,fn){const b=$(id);b.onclick=fn;b.title=b.getAttribute('aria-label')||b.textContent}
 for(let [i,n] of names.entries()){
  const b=document.createElement('button');b.setAttribute('aria-label',n)
  b.innerHTML='<img alt="" draggable="false">'+n
  b.onclick=()=>{land.t=i;land.mode='add';sync()}
  $('Parts').append(b);sel.push(b)
 }
 palette.forEach((c,i)=>{
  const b=document.createElement('button')
  b.style.background=hex(c);b.setAttribute('aria-label',['Bleu','Rouge','Jaune','Vert','Blanc','Ardoise','Violet','Orange'][i])
  b.onclick=()=>{land.c=i;land.mode='add';sync()}
  $('Paint').append(b);paints.push(b)
 })
 action('Land',()=>{if(shared)return shared.ride();land.swap();reset()});$('Land').title=shared?'Se promener':'Changer de terrain'
 action('In',()=>scale(zoom*1.25));action('Out',()=>scale(zoom*.8))
 action('View',()=>{yaw+=Math.PI/2;if(yaw>Math.PI)yaw-=2*Math.PI;sync()})
 action('Home',reset);action('Turn',()=>{land.turn();sync()})
 action('Add',()=>{if(land.blueprint)return change(land.edit(site));land.mode='add';sync()})
 action('Del',()=>{if(land.blueprint){land.cancel();site=null}else land.mode='remove';sync()})
 action('Undo',()=>change(land.undo()));action('Redo',()=>change(land.redo()))
 function pick(e){
  if(!cam)return null
  return land.target(new T.Ray(cam.point(e.clientX,e.clientY,75),cam.n.clone().negate()))
 }
 function distance(){const [a,b]=contacts.values();return Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1]))}
 cv.onpointerdown=e=>{
  cv.setPointerCapture(e.pointerId);contacts.set(e.pointerId,[e.clientX,e.clientY])
  drag=contacts.size>1?{pinch:distance(),zoom}:{x:e.clientX,y:e.clientY,center:center.clone()}
  over=contacts.size===1?pick(e):null;paint()
 }
 cv.onpointermove=e=>{
  if(!drag){over=pick(e);paint();return}
  if(!contacts.has(e.pointerId))return
  contacts.set(e.pointerId,[e.clientX,e.clientY])
  if(drag.pinch){if(contacts.size>=2)scale(drag.zoom*distance()/drag.pinch);return}
  const a=e.clientX-drag.x,b=e.clientY-drag.y
  if(!cam||Math.hypot(a,b)<6&&!drag.moved)return
  drag.moved=true;over=null
  center.copy(drag.center).addScaledVector(cam.u,-a/cam.scale)
  // Use screen elevation so the highest layer remains reachable at every edge.
  center.x=clamp(center.x,-radius,radius)
  center.z=clamp(center.z,-radius,radius)
  center.y=clamp(drag.center.y+b/(cam.scale*Math.cos(.59)),-radius,ceiling+radius)
  paint()
 }
 cv.onpointercancel=cv.onpointerup=e=>{
  contacts.delete(e.pointerId)
  if(!contacts.size){
   if(drag&&!drag.moved&&!drag.pinch&&e.type==='pointerup'){
    if(land.blueprint){site=pick(e);sync()}
    else change(land.edit(pick(e)))
   }
   drag=null;over=null;paint()
  }
 }
 cv.onpointerleave=()=>{over=null;paint()}
 cv.onwheel=e=>{e.preventDefault();scale(zoom*(e.deltaY<0?1.1:1/1.1))}
 function key(e){
  if(e.key==='Escape')exit()
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();change(e.shiftKey?land.redo():land.undo())}
 }
 function exit(silent=false){
  if(closed)return
  if(shared)shared.change=null
  closed=true;cancelAnimationFrame(frame);window.removeEventListener('keydown',key)
  window.removeEventListener('resize',resize);root.remove();if(silent!==true)done()
 }
 window.addEventListener('keydown',key);window.addEventListener('resize',resize)
 action('Back',exit);resize();reset();return ()=>exit(true)
}
