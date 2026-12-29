import {colors,compass,mix,pick} from './kit.js'
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
const offsets=[[0,-1],[1,0],[0,1],[-1,0]]
// A geodesic treasure chase. Every vertex of an icosphere can be visited.
// The planet rotates under the rover; no camera spin.
export function orbit(k){
  const {T}=k,g=k.group(k.props,0,-.158,-1.27),r=.394
  const geo=new T.IcosahedronGeometry(1,2),attr=geo.attributes.position
  const nodes=[],adj=[],seen=new Map()
  for(let i=0;i<attr.count;i+=3){
    const face=[0,1,2].map(j=>{
      const pt=new T.Vector3().fromBufferAttribute(attr,i+j)
      const key=pt.toArray().map(x=>x.toFixed(4)).join(',')
      if(!seen.has(key)){seen.set(key,nodes.length);nodes.push(pt);adj.push(new Set())}
      return seen.get(key)
    })
    for(const a of face)for(const b of face)if(a!==b)adj[a].add(b)
  }
  geo.dispose()
  k.orb(g,0x172755,0,0,0,r-.014)
  const spots=[],open=new Set([0])
  // Build a connected maze with occasional loops.
  const lanes=adj.map(()=>[])
  for(const a of open){
    for(const b of mix(adj[a])){
      if(open.has(b)&&(lanes[a].includes(b)||Math.random()>.18))continue
      open.add(b);lanes[a].push(b);lanes[b].push(a)
      const v=nodes[a].clone().add(nodes[b]).multiplyScalar(r/2),d=nodes[b].clone().sub(nodes[a])
      const road=k.box(g,0x5ab7ce,v.x,v.y,v.z,.009,.009,r*d.length())
      road.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),d.normalize())
    }
  }
  let here=0,score=0,lives=3,enemy=nodes.length-2,delay=0,finished=false
  const front=new T.Vector3(0,0,1),target=new T.Quaternion().setFromUnitVectors(nodes[0],front)
  g.quaternion.copy(target)
  const rover=k.group(g),bot=k.group(g)
  k.body(rover,'gem',0xff6ab0,0,0,0,.036,.046,.032)
  k.orb(rover,0x73ffee,.009,.009,.025,.018)
  for(const s of [-1,1])k.box(rover,0xffffff,s*.029,0,0,.018,.034,.021)
  k.body(bot,'gem',0xff472b,0,0,0,.03,.044,.03)
  function place(obj,i){obj.position.copy(nodes[i]).multiplyScalar(r+.029);obj.quaternion.setFromUnitVectors(front,nodes[i])}
  function move(i){
    if(finished||!lanes[here].includes(i))return
    here=i
    target.premultiply(new T.Quaternion().setFromUnitVectors(nodes[i].clone().applyQuaternion(target),front))
    if(!spots[i].visited){spots[i].visited=true;score++}
    refresh()
  }
  nodes.forEach((p,i)=>{
    const pos=p.clone().multiplyScalar(r)
    const mesh=k.orb(g,0xffc044,pos.x,pos.y,pos.z,.012,()=>move(i))
    spots.push({mesh,visited:i===0})
  })
  function refresh(){
    place(rover,here);place(bot,enemy)
    if(here===enemy){lives--;enemy=(here+Math.floor(nodes.length/2))%nodes.length;place(bot,enemy)}
    for(const [i,{mesh,visited}] of spots.entries()){
      mesh.visible=!visited||lanes[here].includes(i)
      mesh.scale.setScalar(lanes[here].includes(i)?.023:.009)
      mesh.material=lanes[here].includes(i)?(visited?old:fresh):gold
    }
    finished=!lives||score===nodes.length-1
    k.msg(!lives?'Fin de l’orbite · '+score:finished?'Planète explorée !':'Orbite · '+score+' / '+(nodes.length-1)+' · '+lives+' vies')
  }
  const gold=spots[0].mesh.material,old=k.orb(g,0x706dff,0,0,0,.01).material,fresh=k.orb(g,0x4fffe1,0,0,0,.01).material
  refresh()
  k.batch(g,o=>o.parent===g&&o.geometry.type==='BoxGeometry')
  compass(k,d=>{
    const [dx,dy]=offsets[d]
    const angle=i=>{const v=nodes[i].clone().applyQuaternion(target);return (v.x*dx-v.y*dy)/Math.hypot(v.x,v.y)}
    move([...lanes[here]].sort((a,b)=>angle(b)-angle(a))[0])
  })
  k.tick=dt=>{
    g.quaternion.rotateTowards(target,dt*2.2)
    if(finished||k.time<delay)return
    delay=k.time+1.7
    const q=[here],prev=new Map([[here,here]])
    for(const a of q)for(const b of lanes[a])if(!prev.has(b)){q.push(b);prev.set(b,a)}
    enemy=prev.get(enemy)??enemy;refresh()
  }
}
export function targets(k,id){
  const p=k.props,arch=id==='archery',fruit=id==='fruit-slicer',bugs=id==='insect-catch',moles=id==='whack-a-mole',shape=id==='shape-clicker',snake=id==='snatcher'
  let total=0,goal=0,over=false,last=0,streak=0
  const objs=[],arrow=k.group(p)
  k.box(arrow,0xffcf77,0,0,0,.014,.014,.55);k.body(arrow,'cone',0x67ffff,0,0,-.28,.035,.1,.035).rotation.x=-Math.PI/2
  arrow.visible=false
  const tips=arch?'Vise le centre des cibles':fruit?'Tranche avec ta manette ou le rayon':bugs?'Attrape les lucioles':moles?'Tape les taupes':shape?'Vise '+['le cube','la boule','le cristal'][goal]:snake?'Pistache · envoie des bulles aux golems':'Attrape les sourires'
  const update=()=>k.msg(over?'Temps écoulé · '+total+' points':(shape?'Vise '+['le cube','la boule','le cristal'][goal]:tips)+' · '+total+' · '+Math.ceil(40-k.time)+' s')
  if(moles)k.table()
  if(snake){
    for(let i=0;i<6;i++)k.orb(p,colors[0],-.35+i*.042,-.31+Math.sin(i)*.025,-.67+i*.03,.045)
    k.orb(p,0x70ee71,-.35,-.288,-.7,.077)
    for(const s of [-1,1])k.orb(p,0x251541,-.35+s*.03,-.26,-.644,.013)
  }
  for(let i=0;i<(arch?3:moles?9:6);i++){
    const g=k.group(p),col=colors[i%6],kind=i%3
    function spawn(){
      const depth=arch?-1.8-i*.66:moles?-.5-(i/3|0)*.29:snake?-3.9-Math.random()*2:-.66-Math.random()*.61
      g.position.set(moles?(i%3-1)*.28:arch?(i-1)*.59:(Math.random()-.5)*1.04,arch?-.1:moles?-.52:fruit?-.68:Math.random()*.51-.34,depth)
      g.userData.speed=1.56+Math.random()*.29;g.userData.at=k.time;g.visible=true
    }
    if(arch){
      for(let j=0;j<4;j++)k.disc(g,[0xffeed4,0x175681,0xef426c,0xffca4c][j],0,0,j*.013,.265-j*.064,.022).rotation.x=Math.PI/2
    }else if(shape)k.body(g,['box','orb','gem'][kind],col,0,0,0,kind?.078:.113,kind?.078:.113,kind?.078:.113)
    else if(snake){
      k.box(g,col,0,0,0,.303,.27,.26)
      for(const s of [-1,1]){k.box(g,0xfbffcb,s*.06,.012,.14,.052,.047,.03);k.orb(g,col,s*.2,-.08,.01,.075)}
    }else{
      k.orb(g,moles?0xc67b4d:fruit?col:bugs?0xf3ec58:0xffc049,0,0,0,.071)
      if(fruit)k.body(g,'cone',0x69df56,.012,.079,0,.022,.051,.015).rotation.z=-.65
      else{
        for(const s of [-1,1]){
          k.orb(g,0x140727,s*.024,.013,.068,.009)
          if(bugs)k.orb(g,0xbbfaf5,s*.07,.017,0,.044).scale.z=.014
        }
        k.box(g,0x471743,0,-.021,.07,.046,.008,.008)
      }
    }
    spawn()
    g.userData.action=(ray)=>{
      if(over||!g.visible||moles&&g.position.y<-.397||k.time-g.userData.at<.11)return
      if(shape&&goal!==kind){total=Math.max(0,total-2);streak=0;update();return}
      if(arch&&ray){
        const r=ray.clone().applyMatrix4(k.rig.matrixWorld.clone().invert())
        const v=r.intersectPlane(new k.T.Plane(new k.T.Vector3(0,0,1),-g.position.z),new k.T.Vector3())
        if(v){total+=Math.max(1,10-Math.floor(v.distanceTo(g.position)*33));arrow.position.copy(v);arrow.position.z+=.26;arrow.visible=true;last=k.time}
      }else total+=1+Math.min(4,Math.floor(streak++/4))
      goal=Math.random()*3|0;g.visible=false;g.userData.at=k.time;update()
    }
    objs.push({g,spawn})
  }
  if(fruit||moles||bugs)k.contact=point=>{
    for(const {g} of objs)if(point.distanceTo(g.position)<.103)g.userData.action()
  }
  k.tick=dt=>{
    if(over)return
    if(k.time>40)over=true
    if(k.time-last>.26)arrow.visible=false
    update()
    objs.forEach(({g,spawn},i)=>{
      const age=k.time-g.userData.at
      if(!g.visible){if(age>(moles?.91:.38))spawn();return}
      const q=g.position
      if(arch){q.y=Math.sin(k.time*(.65+i*.18)+i)*.343-.147}
      else if(fruit){q.y=-.65+age*g.userData.speed-1.02*age*age;g.rotation.z+=dt*2;if(q.y<-.7)spawn()}
      else if(moles)q.y=-.485+.16*Math.max(0,Math.sin(k.time*2.78+i*2.1))
      else if(snake){q.z+=dt*(.49+i*.036);q.x+=dt*.18*Math.sin(k.time+i);if(q.z>-.58){total=Math.max(0,total-3);spawn()}}
      else{q.x+=dt*.29*Math.sin(k.time*2+i);q.y+=dt*.22*Math.cos(2.7*k.time+i);if(shape)g.rotation.y+=dt;if(age>4)spawn()}
    })
  }
}
export function pathGame(k,id){
  const tilt=id==='tilting-maze',frog=id==='crossy-road',snake=id==='snake'
  const p=k.table(1,1),n=11,s=.086,at=v=>(v-5)*s
  let x=5,z=10,last=0,over=false,direction=0,score=0
  const tail=[[5,10]],bits=[],cars=[],walls=new Set(),food=k.orb(p,0xfb5c87,0,.052,0,.035)
  function pellet(){
    const choices=Array.from({length:121},(_,i)=>[i%11,i/11|0]).filter(([a,b])=>!tail.some(([c,d])=>a===c&&b===d))
    if(!choices.length){over=true;return}
    const [a,b]=pick(choices);food.position.set(at(a),.052,at(b))
  }
  if(snake)pellet()
  for(let j=1;j<10;j++){
    if(tilt&&j%2){
      for(let a=0;a<11;a++)if(a!==(j%4===1?1:9)){
        walls.add(a+11*j);k.box(p,0x59418a,at(a),.04,at(j),s,.085,s)
      }
    }
    if(frog){
      k.box(p,0x252035,0,.003,at(j),.98,.006,.081)
      const car=k.group(p,(Math.random()-.5)*.91,0,at(j))
      k.box(car,colors[j%6],0,.039,0,.14,.065,.063)
      k.box(car,0xcaffff,0,.077,0,.065,.032,.05)
      cars.push({car,j})
    }
  }
  const head=k.orb(p,0x49ffac,0,.052,at(10),.041)
  if(!snake)food.position.set(0,.05,at(0))
  function step(d){
    if(over)return
    const [dx,dz]=offsets[d],a=x+dx,b=z+dz
    if(a<0||a>10||b<0||b>10||walls.has(a+b*11)){if(snake)over=true;return}
    x=a;z=b;head.position.set(at(x),.052,at(z))
    if(snake){
      if(head.position.distanceTo(food.position)<.05){score++;bits.push(k.orb(p,colors[0],0,0,0,.036))}
      else tail.pop()
      if(tail.some(([u,v])=>x===u&&z===v))over=true
      tail.unshift([x,z]);if(head.position.distanceTo(food.position)<.05)pellet()
      bits.forEach((o,i)=>o.position.set(at(tail[i+1][0]),.05,at(tail[i+1][1])))
    }else if(x===5&&z===0){over=true;score=1}
  }
  compass(k,d=>{if(snake){if(d!==(direction+2)%4)direction=d}else if(!tilt)step(d);else{vx=offsets[d][0]*.45;vz=offsets[d][1]*.45}})
  let vx=0,vz=0
  k.tick=(dt,dx,dy)=>{
    if(over){k.msg(snake?'Fin · '+score:score?'Arrivée !':'Collision · réessaie');return}
    k.msg(snake?'Serpent · '+score+' · manche pour tourner':frog?'Traverse et rejoins le rubis':'Incline le plateau avec le manche')
    if(snake&&k.time-last>Math.max(.17,.49-score*.013)){last=k.time;step(direction)}
    if(tilt){
      p.rotation.z=-dx*.14;p.rotation.x=dy*.14
      vx=(vx+dx*dt*1.38)*Math.exp(-2.2*dt);vz=(vz+dy*dt*1.38)*Math.exp(-2.2*dt)
      const q=head.position
      function blocked(x,z){
        if(Math.max(Math.abs(x),Math.abs(z))>.45)return true
        for(const i of walls)if(Math.abs(x-at(i%11))<.074&&Math.abs(z-at(i/11|0))<.074)return true
        return false
      }
      if(blocked(q.x+vx*dt,q.z))vx*=-.3;else q.x+=vx*dt
      if(blocked(q.x,q.z+vz*dt))vz*=-.3;else q.z+=vz*dt
      if(q.distanceTo(food.position)<.064){over=true;score=1}
    }
    for(const {car,j} of cars){
      car.position.x+=dt*(j%2?1:-1)*(.17+j*.019)
      if(Math.abs(car.position.x)>.57)car.position.x*=-.998
      if(j===z&&Math.abs(car.position.x-at(x))<.098)over=true
    }
  }
}
