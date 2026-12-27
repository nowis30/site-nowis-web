// Extension facultative. Chaque étape emploie une pièce de la bibliothèque originale.
export function bonus(P){
 const red=0xf23927,blue=0x1862e4,yellow=0xffb617,white=0xf2f6ff,green=0x12b981,navy=0x20324b,steel=0xbac8dc,glass=0x5fc5f9,orange=0xff6717
 const Q=Math.PI/2,d=1.38
 const bridge=[]
 for(let i=-3;i<=3;i++){
  for(let j of [-1,1])bridge.push(P('p22',i*d,.8,j*.69,steel,0,0,Q))
  for(let j of [-1,1]){
   bridge.push(P('bar2',i*d,1.55,j*1.4,blue,Q))
   if(i<3)bridge.push(P('bar3',i*d+.69,1.55,j*1.414,yellow,(i%2?1:-1)*Math.PI/4))
  }
 }
 for(let j of [-1,1]){
  for(let i of [-1,1])bridge.push(P('bar7',i*2.41,2.32,j*1.4,red))
  for(let i of [-3,0,3])bridge.push(P('pin',i*d,2.32,j*1.51,white,0,j<0?Math.PI:0))
 }
 for(let i of [-3,0,3])bridge.push(P('foot',i*d,.49,0,navy))
 // Two portals. Each roof strip crosses the top flanges at z = ±1.035.
 const gazebo=[]
 const post=(x,j)=>gazebo.push(P('bar5',x,1.725,j*1.562,green,Q))
 const beam=j=>gazebo.push(P('rail',0,3.105,j*1.38,blue,0,j<0?Math.PI:0))
 const foot=j=>gazebo.push(P('bar5',0,.345,j*1.38,navy))
 function lock(x,y,j){
  gazebo.push(P('screw',x,y,j*1.667,steel,0,j<0?Math.PI:0),P('locknut',x,y,j*1.155,steel,0,j>0?Math.PI:0))
 }
 const strip=x=>gazebo.push(P('bar6',x,3.698,0,x?yellow:red,0,Q,Q))
 function cap(x,j){
  gazebo.push(P('screw',x,3.803,j*1.035,steel,0,0,-Q),P('locknut',x,3.291,j*1.035,steel,0,0,Q))
 }
 foot(1)
 for(const x of [-1.38,1.38]){post(x,1);lock(x,.345,1)}
 beam(1);for(const x of [-1.38,1.38])lock(x,3.105,1)
 strip(0);cap(0,1);beam(-1);cap(0,-1)
 for(const x of [-1.38,1.38]){post(x,-1);lock(x,3.105,-1)}
 foot(-1);for(const x of [-1.38,1.38])lock(x,.345,-1)
 for(const x of [-.69,.69,-1.38,1.38]){strip(x);cap(x,1);cap(x,-1)}
 function building(garage){
  const a=[],clr=garage?blue:red,trim=garage?yellow:steel,rise=garage?.69:2.07
  const H=4.14,W=4.14,L=2.76
  // Portiques indépendants espacés de quatre trous. Les deux pentes sont ouvertes.
  for(let j=-1;j<=1;j++){
   let z=L*j
   for(let i of [-1,1]){
    const x=W*i
    a.push(P('foot',x,.22,z,navy),P('bar7',x,.39+H/2,z,clr,Q))
    a.push(P('angle',x-i*.69,1.08,z+.184,steel,0,i<0?Math.PI:0))
    a.push(P('screw',x,.39,z+.29),P('screw',x,1.77,z+.29))
    a.push(P('bar7',x/2,H+.39,z+.185,trim),P('screw',x,H+.39,z+.29))
    const theta=-i*Math.atan2(rise,W)
    a.push(P('bar7',x/2,H+.39+rise/2,z-.185,clr,theta))
    a.push(P('p22',x-i*.345,H+.045,z-.37,trim),P('pin',x,H+.39,z-.48,steel,0,Math.PI))
   }
   a.push(P('p22',.345,H+.39+rise-.345,z,trim),P('pin',0,H+.39+rise,z+.125))
  }
  for(let i of [-1,1]){
   // Lisses basses, hautes et contreventements.
   for(let k of [0,1,2]){
    let y=.39+k*H/2
    a.push(P('bar9',i*(W+.39),y,0,trim,0,Q))
    for(let j of [-1,0,1])a.push(P('pin',i*(W+.5),y,L*j,steel,0,Q*i))
   }
   for(let j of [-1,1]){
    for(let k of [0,1])a.push(P('bar6',i*(W+.57),1.425+2.07*k,L*j/2,clr,Q,Q-Math.atan2(-j*(k?1:-1)*2.07,L),Q))
   }
   for(let k of [0,1,2]){
    let x=i*(W-k*2.07),y=H+.77+rise*k/2
    if(x===0&&i===1)continue
    a.push(P('bar9',x,y,0,navy,0,Q,Q))
    for(let j of [-1,0,1])a.push(P('screw',x,y+.11,j*L,steel,0,0,-Q))
   }
  }
  for(let j of [-1,1]){
   for(let i of [-1,1]){
    for(let k of [0,1,2]){
     if(garage&&j>0)continue
     a.push(P('bar5',i*2.76,.39+1.38*k,j*(L+.45),trim))
     for(let x of [1.38,4.14])a.push(P('pin',i*x,.39+1.38*k,j*(L+.56),steel,0,j<0?Math.PI:0))
    }
    a.push(P('bar7',i*1.38,2.46,j*(L+.64),clr,Q))
    if(garage&&j>0)a.push(P('lamp',i*2.76,4.55,L+.35))
    else a.push(P('bar5',i*2.76,3.45,j*(L+.45),clr))
   }
  }
  return a
 }
 const train=[P('foot',0,.15,0,navy),P('bar3',0,1.04,0,navy,Q),P('bar7',0,1.73,.19,steel),
  P('screw',0,1.73,.295),P('shaft',-1.38,1.73,.25),P('shaft',.69,1.73,.25),
  P('washer',-1.38,1.73,.384),P('washer',.69,1.73,.384),
  P('gear12',-1.38,1.73,.598,orange),P('gear24',.69,1.73,.598,blue,Math.PI/24),
  P('crank',-1.38,1.73,.87,red,Math.PI),P('nut',.69,1.73,.87)]
 const winch=[P('foot',0,.15,0,navy),P('bar7',0,2.35,0,blue,Q),P('bar7',0,4.42,.185,yellow),
  P('screw',0,4.42,.29),P('shaft',-1.38,4.42,.37),P('shaft',1.38,4.42,.37),
  P('pulley',-1.38,4.42,.57,red),P('pulley',1.38,4.42,.57,red),
  P('rope',0,4.97,.57,0xb15e21),P('rope',-1.93,3.385,.57,0xb15e21,Q),
  P('rope',1.93,3.385,.57,0xb15e21,Q),P('sling',-1.93,1.74,.57,orange),P('sling',1.93,1.74,.57,green),
  P('pin',-1.38,4.42,.81),P('crank',1.38,4.42,.87,steel,-Q)]
 winch[8].len=2.76
 for(let sign of [-1,1])winch.push(P('ropeBend',sign*1.38,4.42,.57,0xb15e21,0,sign<0?Math.PI:0))
 return [['Kiosque du parc',2,'decor',gazebo],['Pont en treillis',2,'decor',bridge],['Charpente du chalet',3,'decor',building(false)],['Hangar sur portiques',3,'decor',building(true)],['Réducteur 2 pour 1',1,'gears',train],['Treuil à poulies',2,'lift',winch]]
}
