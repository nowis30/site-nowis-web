import {structure} from './frames.js'
// Extension facultative. Chaque étape emploie une pièce de la bibliothèque originale.
export function bonus(P){
 const red=0xf23927,blue=0x1862e4,yellow=0xffb617,white=0xf2f6ff,green=0x12b981,navy=0x20324b,steel=0xbac8dc,glass=0x5fc5f9,orange=0xff6717
 const Q=Math.PI/2,d=1.38
 // Two portals. Each roof strip crosses the top flanges at z = ±1.035.
 const gazebo=[]
 const post=(x,j)=>gazebo.push(P('bar5',x,1.725,j*1.562,green,Q))
 const beam=j=>gazebo.push(P('rail',0,3.105,j*1.38,blue,0,j<0?Math.PI:0))
 const foot=j=>gazebo.push(P('bar5',0,.345,j*1.38,navy))
 function lock(x,y,j){
  gazebo.push(P('screw',x,y,j*1.667,steel,0,j<0?Math.PI:0),P('locknut',x,y,j*1.155,steel,0,j>0?Math.PI:0))
 }
 const sheet=(type,x,c)=>gazebo.push(P(type,x,3.698,0,c,0,0,Q))
 function cap(x,j){
  gazebo.push(P('screw',x,3.803,j*1.035,steel,0,0,-Q),P('locknut',x,3.291,j*1.035,steel,0,0,Q))
 }
 foot(1)
 for(const x of [-1.38,1.38]){post(x,1);lock(x,.345,1)}
 beam(1);for(const x of [-1.38,1.38])lock(x,3.105,1)
 sheet('p36',-.69,yellow);cap(0,1);beam(-1);cap(0,-1)
 for(const j of [-1,1])cap(-.69,j)
 for(const x of [-1.38,1.38]){post(x,-1);lock(x,3.105,-1)}
 foot(-1);for(const x of [-1.38,1.38])lock(x,.345,-1)
 sheet('p26',1.035,red)
 for(const j of [-1,1])cap(.69,j)
 gazebo.push(P('p52',0,1.38,-1.744,white))
 for(const x of [-1.38,1.38])for(const y of [1.035,1.725]){
  gazebo.push(P('screw',x,y,-1.849,steel,0,Math.PI),P('locknut',x,y,-1.337,steel))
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
 return [['Kiosque du parc',2,'decor',gazebo,[[0,'Premier portique'],[12,'Toiture'],[22,'Deuxième portique'],[33,'Deuxième plaque du toit'],[38,'Panneau arrière']]],['Pont en treillis',2,'decor',...structure(P,'bridge')],['Charpente du chalet',3,'decor',...structure(P,'chalet')],['Hangar sur portiques',3,'decor',...structure(P,'hangar')],['Réducteur 2 pour 1',1,'gears',train],['Treuil à poulies',2,'lift',winch]]
}
