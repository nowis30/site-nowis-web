import {half,pi} from './engine.js'
import {names,palette} from './world.js'

// One grid cell per actual world piece. Keep the grid coordinates for placement.
export const tiles=[0,1,2,3,4,6,9,10,11].map(i=>'tile'+i)
export function tileDefinitions(defs){
 for(const t of tiles)defs[t]=[names[+t.slice(4)],7,palette[({tile4:1,tile6:2,tile10:3})[t]??0]]
}
export function projects({P,road,grille,engine,cabSet,sides,light,air,rotor,pair,red,navy,yellow,steel,white,blue,orange,green}){
 const result=[]
 let parts,stages,grid
 function begin(name,kind='decor'){
  parts=[];stages=[];grid=[]
  result.push([name,kind==='decor'?3:2,kind,parts,stages,grid])
 }
 function stage(label,...ps){stages.push([parts.length,label]);parts.push(...ps)}
 const both=f=>pair(f).flat()
 const facing=s=>s<0?pi:0
 const fixing=(x,y,z,s)=>P('screw',x,y,s*z,steel,0,facing(s))
 const cap=(x,y,z)=>P('screw',x,y,z,steel,0,0,-half)
 const bolts=(xs,y,z)=>both(s=>xs.map(x=>fixing(x,y,z,s)))
 const hubs=(xs,z=2.64)=>both(s=>xs.flatMap(x=>[
  P('washer',x,1.075,s*z),P('pin',x,1.075,s*(z+.095),steel,0,facing(s))]))
 const ax=[-2.26,2.26],six=[-2.28,0,2.28]
 function truck(color){
  stage('Train à six roues',...road(color,'wheel',six))
  stage('Moyeux',...hubs(six))
  stage('Poste de conduite',engine(-2.42,color),grille(color),...cabSet(-1.68,color),light(-2.18,3.34),
   ...both(s=>[P('p22',-1.68,1.99,s*1.35,color),fixing(-1.335,2.335,1.45,s)]))
 }

 begin('Rallye des neiges','roule')
 stage('Châssis et essieux',...road(blue,'tire'))
 stage('Moyeux',...hubs(ax,2.43))
 stage('Moteur et capot',engine(2.41,blue),grille(blue),P('hood',-2.04,1.6,0,white),
  ...pair(s=>P('bar3',-2.04,1.975,s*.7,blue,0,0,-half)),...pair(s=>cap(-2.04,2.07,s*.7)))
 stage('Habitacle',...sides(.12,blue),...cabSet(.16,white),...bolts([-.598,.838],1.473,1.49))
 stage('Rampe de phares',light(-.59,3.35),...pair(s=>cap(.81,3.34,s*1.08)))
 stage('Aileron et protections',P('spoiler',2.72,2.84,0,blue),P('bar5',3.24,1.67,0,white,0,half),
  ...pair(s=>P('bar5',.07,.83,s*1.47,blue)),...bolts([-.62,.76],.83,1.58))

 begin('Transport d’acier','roule')
 truck(orange)
 stage('Berceau de chargement',...both(s=>[P('bar5',1.44,1.64,s*1.29,navy),
  ...[.405,2.475].map(x=>P('bar5',x,2.69,s*1.46,orange,half))]),...bolts([.405,2.475],2,1.56))
 stage('Tiges d’acier',...[[-.65,1.9],[.65,1.9],[0,2.66]].map(([z,y])=>P('axle',1.51,y,z,steel,0,half)))
 stage('Sangles',...[.405,2.475].flatMap(x=>[P('bar5',x,3.46,0,orange,0,half,-half),...pair(s=>cap(x,3.555,s*1.38))]))

 begin('Secours alpin','roule')
 truck(red)
 stage('Supports de secours',P('sling',.54,2,0,red),P('sling',1.96,2,0,red),
  ...both(s=>[P('bar5',1.43,1.65,s*1.27,red),P('bar5',1.43,2.34,s*1.27,white),P('bar3',1.43,2.34,s*1.46,red,half)]),
  ...bolts([.05,2.81],2.34,1.37))
 stage('Échelle',...pair(s=>P('bar5',1.44,3.01,s*.86,steel)),
  ...[-2,-1,0,1,2].map(i=>P('bar3',1.44+i*.69,3.23,0,steel,0,half,-half)),
  ...both(s=>[cap(.06,3.33,s*.69),cap(2.82,3.33,s*.69)]))

 begin('Navette du parc','roule')
 stage('Roues et châssis',...road(green),...hubs(ax))
 stage('Cabine',grille(green),engine(-2.43,green),...cabSet(-1.73,green),light(-2.3,3.34))
 stage('Banquettes',...[-.04,1.95].flatMap(x=>[P('p32',x,1.59,0,navy,0,half,-half),P('p32',x+.72,2.12,0,green,0,half)]))
 stage('Portières',...both(s=>[-1.95,.08,2.11].map(x=>P('side',x,1.74,s*1.36,green,0,facing(s)))),
  ...bolts([-2.668,-.638,1.392],1.46,1.48))
 stage('Montants',...both(s=>[-.74,1.33,2.71].map(x=>P('bar3',x,2.38,s*1.22,yellow,half))))
 stage('Pavillon',P('roof',.46,3.46,0,white),P('roof',2.63,3.46,0,white),
  ...both(s=>[P('bar9',.01,3.38,s*1.54,green),fixing(-2.75,3.38,1.64,s),fixing(2.77,3.38,1.64,s)]))

 begin('Biplan du cirque','vole')
 stage('Train et fuselage',...air(red,white))
 stage('Roues et gouvernail',...both(s=>[P('washer',-1.22,.66,s*2.24),fixing(-1.22,.66,2.34,s)]),
  P('bar7',2.67,1.93,0,white,0,half,-half),...pair(s=>P('tail',2.67,2.68,s*2.07,red,-.23)))
 stage('Mâts des ailes',...both(s=>[-1.41,-.03].flatMap(x=>[P('bar3',x,2.3,s*3.12,red,half),P('washer',x,1.61,s*3.23)])))
 stage('Aile supérieure',P('wing',-.72,3.41,0,red),...both(s=>[-1.41,-.03].map(x=>cap(x,3.55,s*3.12))))
 stage('Renforts latéraux',...both(s=>[P('bar3',-.72,1.61,s*3.35,yellow),P('bar3',-.72,2.99,s*3.35,yellow)]),
  ...bolts([-1.41,-.03],2.99,3.45),...bolts([-1.41,-.03],1.61,3.45))
 stage('Hélice',rotor(navy),P('washer',-3.9,1.777,0,steel,0,-half),P('screw',-4,1.777,0,steel,0,-half))

 begin('Bimoteur de sauvetage','vole')
 stage('Fuselage et train',...air(yellow,red),P('axle',1.55,.661),...pair(s=>P('small',1.55,.66,s*1.795,yellow)))
 stage('Roues et volets',...both(s=>[-1.22,1.55].flatMap(x=>[P('washer',x,.66,s*2.24),fixing(x,.66,2.34,s)])),
  P('wing',1.29,1.197,0,yellow))
 stage('Nacelles',...both(s=>[P('bearing',-.86,2.02,s*2.62,yellow),P('bearing',.55,2.02,s*2.62,red),
  P('bar5',-.15,2.03,s*3.41,yellow),fixing(-.84,2.03,3.51,s),fixing(.54,2.03,3.51,s)]))
 stage('Groupe propulseur',...both(s=>[rotor(navy,-1.88,2.02,s*2.62),P('washer',-2.24,2.02,s*2.62,steel,0,-half),P('screw',-2.34,2.02,s*2.62,steel,0,-half)]))
 stage('Empennage',P('bar7',2.75,1.84,0,red,0,half,-half),
  ...both(s=>[P('tail',2.75,2.56,s*2.07,yellow,-.2),fixing(2.75,2.56,2.195,s)]))
 stage('Feux de position',...both(s=>[P('bar3',1.32,1.66,s*4.23,navy),P('pin',1.32,1.66,s*4.34,steel,0,facing(s))]))

 const wall=0,truss=1,column=2,glass=3,slope=4,lantern=6,door=9,tree=10
 const ocean=0,brick=1,gold=2,pine=3,snow=4,slate=5,plum=6,cedar=7
 function put(x,y,z,t,c,r=0){
  grid.push({x,y,z,t,c,r})
  parts.push(P('tile'+t,x,y+.5,z,palette[c],0,r*half))
 }
 function rect(a,b,d,e,fn){
  for(let z=d;z<=e;z++)for(let x=a;x<=b;x++)fn(x,z)
 }
 function rim(w,d,fn){
  rect(-w,w,-d,d,(x,z)=>{if(Math.abs(x)===w||Math.abs(z)===d)fn(x,z,Math.abs(z)===d?0:1)})
 }
 begin('Chalet des pins')
 stage('Fondations')
 rim(3,2,(x,z)=>put(x,0,z,z===2&&x===0?door:wall,z===2&&x===0?brick:slate))
 stage('Murs et fenêtres')
 for(let y of [1,2])rim(3,2,(x,z,r)=>{
  let pane=y===1&&(r?z===0:Math.abs(x)===2)
  put(x,y,z,pane?glass:wall,Math.abs(x)===3&&Math.abs(z)===2?slate:cedar,r)
 })
 stage('Galerie')
 for(let s of [-1,1]){
  for(let y of [0,1,2])put(s*3,y,3,column,snow)
  for(let x of [1,2])put(s*x,0,3,truss,snow)
  put(s*2,1,3,lantern,gold)
  put(5*s,0,1,tree,pine)
 }
 stage('Pignons')
 for(let y=3;y<=5;y++)for(let z of [-2,2])for(let x=y-6;x<=6-y;x++)
  put(x,y,z,x===0&&y===4?glass:wall,cedar)
 stage('Toit à deux versants')
 for(let i=0;i<4;i++)for(let s of [-1,1])for(let z=-3;z<=3;z++)
  put(s*(4-i),3+i,z,slope,brick,s<0?1:3)
 stage('Cheminée et faîte')
 for(let z=-3;z<=3;z++)put(0,7,z,wall,brick)
 for(let y=6;y<=7;y++)put(2,y,-1,wall,slate)

 begin('Villa du lac')
 stage('Rez-de-chaussée')
 for(let y=0;y<3;y++)rim(4,2,(x,z,r)=>{
  const entry=z===2&&x===-2&&!y
  const window=y!==2&&(r?Math.abs(z)<2:x>=0&&x<4)
  put(x,y,z,entry?door:window?glass:wall,entry?gold:window?ocean:y===2?slate:snow,r)
 })
 stage('Terrasse sur piliers')
 for(let s of [-1,1])for(let y of [0,1,2])put(s*4,y,3,column,cedar)
 rect(-4,4,-2,3,(x,z)=>put(x,3,z,wall,snow))
 stage('Étage panoramique')
 for(let y of [4,5])rim(2,1,(x,z,r)=>put(x-1,y,z,Math.abs(x)<2?glass:wall,Math.abs(x)<2?ocean:cedar,r))
 stage('Balcon et éclairage')
 for(let x=-4;x<=4;x++)put(x,4,3,Math.abs(x)===4?lantern:truss,slate)
 for(let z=-2;z<3;z++)put(4,4,z,truss,slate,1)
 for(let x of [-4,-3,3,4])put(x,0,4,tree,pine)
 stage('Toit-terrasse')
 rect(-4,2,-1,1,(x,z)=>put(x,6,z,wall,slate))
 put(-3,7,0,lantern,gold)

 begin('Phare du cap')
 stage('Jetée')
 rect(-2,2,-2,2,(x,z)=>put(x,0,z,wall,slate))
 for(let s of [-1,1])for(let t of [-1,1])put(s*2,1,t*2,lantern,gold)
 for(let y=1;y<=9;y++){
  if(y%3===1)stage(['Porte et soubassement','Tour rayée','Poste de guet'][(y-1)/3])
  rim(1,1,(x,z,r)=>put(x,y,z,y===1&&z===1&&!x?door:y%3===0&&(r?!z:!x)?glass:wall,y===1&&z===1&&!x?ocean:y%4<2?snow:brick,r))
 }
 stage('Coursive')
 rect(-2,2,-2,2,(x,z)=>put(x,10,z,wall,slate))
 rim(2,2,(x,z,r)=>put(x,11,z,truss,snow,r))
 stage('Lanterne')
 for(let y of [11,12])rect(-1,1,-1,1,(x,z)=>put(x,y,z,x&&z?column:lantern,gold))
 stage('Dôme et balise')
 rect(-1,1,-1,1,(x,z)=>put(x,13,z,x||z?slope:wall,brick,z>0?2:z<0?0:x<0?1:3))
 put(0,14,0,lantern,gold)

 begin('Château des remparts')
 for(let y=0;y<=2;y++){
  stage(['Enceinte','Meurtrières','Chemin de ronde'][y])
  rim(4,3,(x,z,r)=>{
   if(Math.abs(x)>=3&&Math.abs(z)>=2)return
   if(z===3&&!x&&y<2){if(!y)put(x,y,z,door,cedar);return}
   put(x,y,z,y===1&&(r?!z:Math.abs(x)===2)?glass:wall,y===0?slate:snow,r)
  })
  for(let i of [-1,1])for(let j of [-1,1])
   rect(3,4,2,3,(x,z)=>put(x*i,y,z*j,wall,y===0?slate:snow))
 }
 stage('Créneaux')
 rim(4,3,(x,z,r)=>{if(r?!z:Math.abs(x)<=2&&x%2===0)put(x,3,z,wall,slate)})
 for(let j of [-1,1]){
  stage(j<0?'Tours arrière':'Tours de garde')
  for(let i of [-1,1])for(let y of [3,4,5])
   rect(3,4,2,3,(x,z)=>put(x*i,y,z*j,y===5?slope:y===4&&z===3?glass:wall,y===5?plum:y===3?slate:snow,x*i<3.5*i?1:3))
 }
 stage('Torches du portail')
 for(let i of [-1,1]){put(i,0,4,column,gold);put(i,1,4,lantern,gold)}
 return result
}
