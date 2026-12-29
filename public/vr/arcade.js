import {colors,compass,pick} from './kit.js'
const limit=(x,a,b)=>Math.max(a,Math.min(x,b))
export function rally(k,id){
  const pong=id==='ping-pong',p=k.table(1,1.12),blocks=[]
  let score=0,miss=0,live=false,x=0,z=.34,vx=.29,vz=-.72,px=0,bt=0
  const bat=k.box(p,colors[0],0,.04,.46,.227,.069,.033),ball=k.orb(p,0xfff098,0,.068,0,.031)
  const rival=k.box(p,colors[1],0,.04,-.482,pong?.222:1,.064,.03)
  for(const s of [-1,1])k.box(p,0x643e98,s*.5,.04,0,.012,.08,1.12)
  if(pong)k.box(p,0xffffff,0,.006,0,1,.006,.011)
  else for(let i=0;i<28;i++)blocks.push(k.box(p,colors[i%6],(i%7-3)*.136,.043,-.392+(i/7|0)*.089,.127,.082,.078))
  const serve=()=>{if(score<(pong?7:28)&&miss<5)live=true}
  k.btn('Servir',0,.11,.38,serve)
  k.aim=(ray,side)=>{
    if(side==='left')return
    const r=ray.clone().applyMatrix4(p.matrixWorld.clone().invert())
    const pt=r.intersectPlane(new k.T.Plane(new k.T.Vector3(0,1,0),0),new k.T.Vector3())
    if(pt&&Math.abs(pt.x)<.7&&pt.z>-.75&&pt.z<.68){px=pt.x;bt=k.time}
  }
  k.tick=(dt,dx)=>{
    if(miss>=5||score===(pong?7:28)){k.msg(miss>=5?'Fin · '+score:'Victoire !');return}
    k.msg('Manche ou rayon · '+score+' points · '+(5-miss)+' essais')
    if(Math.abs(dx)>.15)px+=dx*dt*1.23
    bat.position.x=limit(px,-.38,.38)
    if(!live){ball.position.set(bat.position.x,.065,.387);x=bat.position.x;z=.387;return}
    if(pong)rival.position.x=limit(rival.position.x+limit(x-rival.position.x,-dt*.54,dt*.54),-.38,.38)
    x+=vx*dt;z+=vz*dt
    if(Math.abs(x)>.465){x=Math.sign(x)*.464;vx*=-1}
    if(z>.405&&z<.47&&vz>0&&Math.abs(x-bat.position.x)<.144){vz=-Math.min(1.32,vz*1.045);vx=(x-bat.position.x)*4}
    if(z<-.43&&z>-.51&&vz<0&&(!pong||Math.abs(x-rival.position.x)<.141))vz*=-1
    for(const b of blocks)if(b.visible&&Math.abs(x-b.position.x)<.082&&Math.abs(z-b.position.z)<.054){vz*=-1;b.visible=false;score++;break}
    if(Math.abs(z)>.558){if(z>0)miss++;else score++;live=false;vz=-.8;vx=pick([-.32,.32])}
    ball.position.set(x,.067+(pong?.128*Math.max(0,1-(z/.45)**2):0),z)
  }
}
export function stacks(k,id){
  const p=k.props,build=id==='tower-blocks'
  let height=0,over=false,t=0,axis='x',speed=.53
  if(build){
    let last=k.box(p,0x47315d,0,-.51,-1.25,.52,.082,.52),block
    function add(){
      const b=last.position
      block=k.box(p,colors[height%6],b.x,b.y+.082,b.z,last.scale.x,.08,last.scale.z,drop)
      block.position[axis]-=.41;speed=.5+height*.037
    }
    function drop(){
      if(over)return
      const delta=block.position[axis]-last.position[axis],len=block.scale[axis]-Math.abs(delta)
      if(len<.01){over=true;k.msg('Tour de '+height+' étages');return}
      block.position[axis]-=delta/2;block.scale[axis]=len;last=block;axis=axis==='x'?'z':'x';height++
      if(height>=7)for(const obj of p.children)if(obj.isMesh&&obj.geometry.type==='BoxGeometry')obj.position.y-=.082
      if(height===25){k.msg('Tour terminée !');over=true;return}
      add()
    }
    add();k.btn('Déposer',.61,.1,.34,drop)
    k.tick=dt=>{
      if(over)return
      block.position[axis]+=speed*dt
      if(Math.abs(block.position[axis]-last.position[axis])>.42)speed*=-1
      k.msg('Empile les étages · '+height+' / 25')
    };return
  }
  // Three-layer well with linked crystal clusters. Fill a whole floor to clear it.
  const M=5,D=3,H=9,s=.104,used=new Map()
  const key=(a,b,c)=>a+M*(b+D*c)
  const world=(obj,a,b,c)=>obj.position.set((a-2)*s,-.51+s*c,-1.21+b*s)
  k.box(p,0x2d3560,0,-.584,-1.11,.59,.042,.378)
  for(let a=0;a<M;a++)for(let b=0;b<D;b++)k.box(p,0x4e5687,(a-2)*s,-.56,-1.21+b*s,.099,.009,.099)
  let dx,dz,y,shape,pieces,shadows
  function valid(x,z,v,S=shape){return S.every(([a,b])=>a+x>=0&&a+x<M&&b+z>=0&&b+z<D&&v>=0&&!used.has(key(a+x,b+z,v)))}
  function show(){
    let floor=y
    while(valid(dx,dz,floor-1))floor--
    shape.forEach(([a,b],i)=>{world(pieces[i],dx+a,dz+b,y);world(shadows[i],dx+a,dz+b,floor);shadows[i].position.y-=.042})
  }
  function spawn(){
    shape=pick([[[0,0],[1,0]],[[0,0],[0,1],[1,0]],[[0,0],[1,0],[-1,0]],[[0,0]]])
    dx=2;dz=1;y=H-1
    const c=pick(colors)
    pieces=shape.map(()=>k.box(p,c,0,0,0,.098,.098,.098))
    shadows=shape.map(()=>k.box(p,0xffc557,0,0,0,.101,.008,.101))
    if(!valid(dx,dz,y))over=true
    show()
  }
  function step(){
    if(over)return
    if(valid(dx,dz,y-1)){y--;show();return}
    shape.forEach(([a,b],i)=>used.set(key(a+dx,b+dz,y),pieces[i]))
    shadows.forEach(m=>m.removeFromParent())
    for(let layer=0;layer<H;layer++){
      const start=layer*M*D
      if(!Array.from({length:M*D},(_,i)=>used.has(start+i)).every(Boolean))continue
      for(let i=start;i<start+M*D;i++){used.get(i).removeFromParent();used.delete(i)}
      for(let i=start+M*D;i<M*D*H;i++)if(used.has(i)){
        const m=used.get(i);used.delete(i);used.set(i-M*D,m);m.position.y-=s
      }
      layer--;height++
    }
    spawn()
  }
  spawn();compass(k,d=>{
    const x=dx+[0,1,0,-1][d],z=dz+[-1,0,1,0][d]
    if(valid(x,z,y)){dx=x;dz=z;show()}
  })
  k.btn('Tourner',-.57,.077,.303,()=>{const next=shape.map(([a,b])=>[-b,a]);if(valid(dx,dz,y,next)){shape=next;show()}})
  k.btn('Poser',-.57,-.084,.303,()=>{if(!over){while(valid(dx,dz,y-1))y--;show();step()}})
  k.tick=()=>{k.msg((over?'Fin · ':'Complète un étage de 5 × 3 · ')+height);if(k.time-t>.95){step();t=k.time}}
}
export function flight(k,id){
  const fly=id==='flappy-bird',p=k.props
  const player=k.group(p,0,-.18,-1.09)
  k.orb(player,0xff4373,0,0,0,.057)
  k.orb(player,0x92f4ff,0,.019,.03,.044)
  for(const s of [-1,1])k.box(player,0xffc652,.062*s,0,0,.064,.028,.058).rotation.z=s*.46
  let go=false,over=false,vy=0,score=0,vx=0
  const objects=[]
  for(let i=0;i<7;i++){
    const o=k.group(p,i?Math.sin(i*2.12)*.304:0,fly?Math.sin(i)*.215:-.3+i*.255,fly?-2.23-i*1.54:-1.1)
    if(fly){
      for(const a of [-1,1]){
        k.box(o,colors[i%6],a*.674,0,0,.78,1.78,.102)
        k.box(o,colors[i%6],0,a*.608,0,.563,.718,.102)
      }
    }else k.box(o,colors[i%6],0,0,0,.317,.036,.21)
    objects.push(o)
  }
  const act=()=>{if(over)return;if(fly||!go)vy=fly?.91:1.24;go=true}
  k.btn(fly?'Impulsion':'Décoller',.64,.089,.346,act)
  player.userData.action=act
  compass(k,d=>{if(d===0)act();if(d===1||d===3)vx=d===1?.58:-.58})
  k.tick=(dt,dx)=>{
    k.msg((over?'Fin':fly?'Traverse les portails':'Rebondis de nuage en nuage')+' · '+score)
    if(over||!go)return
    const a=player.position
    a.x=limit(a.x+dt*(Math.abs(dx)>.07?dx*1.21:vx),-.56,.56);vx*=Math.exp(-3*dt)
    const old=a.y
    vy-=dt*(fly?2.38:2.45);a.y+=vy*dt
    if(fly){
      a.y=Math.min(.395,a.y)
      for(const o of objects){
        const q=o.position;q.z+=dt*(.74+score*.022)
        if(q.z>=a.z&&!o.userData.scored){
          if(Math.abs(a.x-q.x)>.245||Math.abs(a.y-q.y)>.213)over=true
          else score++
          o.userData.scored=true
        }
        if(q.z>-.58){q.z-=7*1.54;o.userData.scored=false}
      }
    }else{
      const shift=Math.max(0,a.y+.016)
      a.y-=shift
      for(const o of objects){
        const q=o.position;q.y-=shift
        if(vy<0&&old>=q.y+.069&&a.y<=q.y+.069&&Math.abs(a.x-q.x)<.18){
          vy=1.26;a.y=q.y+.069
          if(!o.userData.scored){score++;o.userData.scored=true}
        }
        if(q.y<-.84){q.y+=.255*7;o.userData.scored=false}
      }
    }
    if(a.y<-.71)over=true
  }
}
export function toys(k,id){
  const dice=id==='dice-roll-simulator',simon=id==='simon-says'
  let score=0,over=false,showing=false,seq=[],step=0,next=0,lit=-1,deadline=0
  const p=k.table(.93,.77),toys=[]
  if(dice){
    let result=[1,1,1],last=-10
    function roll(){
      if(k.time-last<1)return
      last=k.time;result=result.map(()=>Math.floor(Math.random()*6)+1)
    }
    for(let i=0;i<3;i++){
      const g=k.group(p,(i-1)*.249,.085,0);g.userData.action=roll
      k.box(g,colors[i],0,0,0,.167,.167,.167)
      for(let j=0;j<4;j++){const f=k.group(g);f.rotation.x=j*Math.PI/2;k.tag(f,[1,5,6,2][j],0,0,.085,.158,.158,'#151633',roll)}
      for(const j of [-1,1]){const f=k.group(g);f.rotation.y=j*Math.PI/2;k.tag(f,j===1?3:4,0,0,.085,.158,.158,'#151633',roll)}
      toys.push(g)
    }
    k.btn('Lancer les dés',0,.088,.54,roll)
    k.tick=()=>{
      const a=Math.min(1,(k.time-last)/.92)
      toys.forEach((g,i)=>{
        const n=result[i];g.position.y=.085+.294*Math.abs(Math.sin(a*7.2))*(1-a)
        g.rotation.order='XZY';g.rotation.x=(1-a)*12.56+(n===5?-Math.PI:n===6?Math.PI/2:n===2?0:-Math.PI/2)
        g.rotation.y=n===3?-Math.PI/2:n===4?Math.PI/2:0;g.rotation.z=(1-a)*9.42
      })
      k.msg(a<1?'Ça roule…':result.join(' + ')+' = '+result.reduce((a,b)=>a+b))
    }
    return
  }
  if(!simon){
    const labels=['Pierre','Papier','Ciseaux']
    k.msg('Choisis ton objet · trois victoires')
    let lost=0
    for(let i=0;i<3;i++){
      const x=.291*(i-1),g=k.group(p,x,.107,0)
      const go=()=>{
        if(over)return
        const b=Math.random()*3|0,res=(3+i-b)%3
        if(res===1)score++;if(res===2)lost++
        over=score===3||lost===3
        k.msg((over?score===3?'Victoire':'Défaite':'Boulon · '+labels[b])+' · '+score+' à '+lost)
      }
      g.userData.action=go
      if(!i)k.body(g,'gem',0x94aadd,0,0,0,.103,.092,.097)
      if(i===1)k.box(g,0xffefc9,0,0,0,.159,.022,.208)
      if(i===2)for(const d of [-1,1]){
        k.box(g,0xeeeaff,0,0,0,.023,.021,.246).rotation.y=d*.39
        k.body(g,'ring',0xfc395a,.053*d,0,.133,.041,.041,.041).rotation.x=1.57
      }
      k.tag(p,labels[i],x,.014,.246,.273,.086,'#201247',go,true)
    }
    return
  }
  function start(){step=0;showing=true;seq.push(Math.random()*4|0);next=k.time+.6}
  for(let i=0;i<4;i++){
    const go=()=>{
      if(showing||over)return
      lit=i;deadline=k.time+.22
      if(i!==seq[step++]){over=true;return}
      if(step===seq.length){score++;start()}
    }
    toys.push(k.disc(p,colors[i],(i%2-.5)*.382,.044,((i/2|0)-.5)*.324,.144,.082,go))
  }
  start()
  k.tick=()=>{
    if(k.time>deadline)lit=-1
    if(showing&&k.time>=next){
      if(step===seq.length){showing=false;step=0}
      else{lit=seq[step++];deadline=k.time+.405;next=k.time+.663}
    }
    toys.forEach((o,i)=>{o.position.y=lit===i?.145:.044})
    k.msg((over?'Fin':showing?'Observe les plots qui montent':'Reproduis la séquence')+' · '+score)
  }
}
