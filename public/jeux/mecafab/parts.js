import {projects,tiles,tileDefinitions} from './projects.js'
import {part as worldPart,palette} from './world.js'
import {V,pi,half,group,box,cyl,ring,plate,bounds} from './engine.js'
export const blue=0x1862e4,red=0xf23927,yellow=0xffb617,green=0x12b981,orange=0xff6717,steel=0xbac8dc,navy=0x20324b,white=0xf2f6ff,black=0x222936
const dark=0x111928,chrome=0xdbe3ea
export const cats=['Toutes','Barres','Roues','Panneaux','Visserie','Accessoires','Décors']
export const defs={
 wheel:['Roue 4×4',2,yellow],bar5:['Barre 5',1,blue],p32:['Panneau 3×2',3,red],screw:['Vis',4,steel],bar3:['Barre 3',1,yellow],angle:['Équerre',1,green],nut:['Écrou',4,steel],prop:['Hélice',5,red],p22:['Carré 2×2',3,blue],small:['Roulette',2,red],axle:['Essieu',4,steel],bar9:['Barre 9',1,red],base:['Châssis',3,navy],lamp:['Phare',5,yellow],roof:['Toit',3,yellow],cab:['Arceau',1,blue],spoiler:['Aileron',5,blue],motor:['Moteur',5,orange],body:['Fuselage',3,blue],wing:['Aile',3,yellow],tail:['Dérive',3,red],window:['Verrière',5,0x5fc5f9],foot:['Socle',3,green],face:['Visage',5,blue],bar7:['Barre 7',1,green],nose:['Calandre',5,yellow],hood:['Capot',3,yellow],side:['Portière',3,yellow],pin:['Boulon',4,chrome],tire:['Pneu fin',2,blue],cube:['Bloc',3,orange],bar2:['Barre 2',1,orange],washer:['Rondelle',4,chrome],fin:['Pale',5,green]
}
tileDefinitions(defs)
export {tiles}
export const section=(plan,n)=>plan[4]?.findLast(([start])=>start<=n)?.[1]||''
function bolt(g,x,y,z,r=.14,c=steel){
 cyl(g,r*1.19,.055,navy,x,y,z);cyl(g,r,.095,c,x,y,z+.036,6)
 cyl(g,r*.51,.012,0x384863,x,y,z+.087,6)
}
function holes(n,m=1,d=.69){
 let a=[];for(let i=0;i<n;i++)for(let j=0;j<m;j++)a.push([(i-(n-1)/2)*d,(j-(m-1)/2)*d,.146]);return a
}
function wheel(g,c,s,thin){
 g.scale.set(s,s,s)
 const w=thin?.42:.87
 cyl(g,1.015,w,black,0,0,0,48)
 for(let i=0;i<26;i++){
  const a=i*2*pi/26,p=group(g,0,0,0,a)
  for(let j of [-1,1]){
    let b=box(p,.19,.132,w*.54,0x282f3c,0,1.012,j*w*.25,.03);b.rotation.y=j*.25
  }
 }
 for(let j of [-1,1]){
  const p=group(g,0,0,j*w/2,0,j<0?pi:0)
  ring(p,.87,.126,black);ring(p,.738,.048,0x39404e,0,0,.048)
  cyl(p,.7,.12,dark);ring(p,.596,.062,chrome,0,0,.09)
  cyl(p,.558,.11,navy,0,0,.057)
  for(let k=0;k<6;k++){
   let a=group(p,0,0,0,pi*k/3)
   box(a,.153,.34,.1,steel,0,.39,.12,.035);cyl(a,.041,.016,dark,0,.447,.175,10)
  }
  cyl(p,.34,.135,c,0,0,.132,12);ring(p,.31,.024,c,0,0,.194);bolt(p,0,0,.215,.188)
 }
}
function panel(g,n,m,c){plate(g,n*.69-.04,m*.69-.04,.18,c,holes(n,m),.16)}
function seven(p){
 cyl(p,.42,.052,white,0,0,.125,48)
 box(p,.34,.08,.02,navy,0,.185,.165,.008)
 box(p,.093,.47,.02,navy,.03,-.01,.165,.008).rotation.z=-.45
}
export function make(type,col){
 if(tiles.includes(type))return worldPart({t:+type.slice(4),c:palette.indexOf(col??defs[type][2]),r:0})
 let g=group(),c=col??defs[type][2]
 switch(type){
 case 'wheel':case 'small':case 'tire':wheel(g,c,type==='small'?.61:1,type==='tire');break
 case 'bar2':case 'bar3':case 'bar5':case 'bar7':case 'bar9':panel(g,+type[3],1,c);break
 case 'p32':case 'p22':panel(g,+type[1],+type[2],c);break
 case 'angle':panel(group(g,0,-.68,0),3,1,c);panel(group(g,-.69,.35,0,half),2,1,c);break
 case 'screw':
   cyl(g,.115,.85,c,0,0,-.35)
   for(let i=0;i<10;i++)ring(g,.12,.022,c,0,0,-i*.078)
   cyl(g,.276,.17,c,0,0,.07,32);ring(g,.246,.03,c,0,0,.147)
   box(g,.35,.073,.018,navy,0,0,.157,.01);box(g,.073,.35,.018,navy,0,0,.157,.01);break
 case 'nut':for(let i=0;i<6;i++){
   let p=group(g,0,0,0,pi*i/3);box(p,.537,.25,.42,c,0,.393,0,.026)
 }ring(g,.303,.054,c,0,0,.145);break
 case 'washer':ring(g,.31,.105,c);break
 case 'pin':bolt(g,0,0,0,.24,c);cyl(g,.13,.53,c,0,0,-.255);break
 case 'axle':cyl(g,.144,4.36,c);for(let j of [-1,1])cyl(g,.255,.24,navy,0,0,j*1.4,12);break
 case 'base':
 box(g,6.43,.48,2.67,c);box(g,6.1,.25,2.38,dark,0,-.27,0)
 for(let j of [-1,1]){let p=group(g,0,0,j*1.36,0,j<0?pi:0);panel(p,9,1,blue);for(let i of [-4,-1,1,4])bolt(p,i*.69,0,.095)}
 break
 case 'hood':
 box(g,2.42,.54,2.67,c,0,0,0,.13)
 for(let j of [-1,1]){
  box(g,2.34,.04,.21,navy,0,.265,j*.27,.02)
  let p=group(g,0,0,j*1.345,0,j<0?pi:0);for(let k=-1;k<=1;k++)box(p,.12,.35,.04,navy,k*.238,0,0,.016).rotation.z=-.22
  for(let k of [-1,1])bolt(group(g,k*.96,.277,j*1.06,0,0,-half),0,0,0,.105)
 } break
 case 'nose':
 box(g,3.08,.91,.36,c,0,0,0,.125)
 box(g,1.3,.67,.12,dark,0,0,.18)
 for(let k=-2;k<=2;k++)box(g,.09,.525,.065,0x657589,k*.226,0,.244,.025)
 for(let j of [-1,1]){
 let p=group(g,j*1.077,.04,.2);cyl(p,.366,.17,navy);ring(p,.277,.04,chrome,0,0,.113);cyl(p,.245,.12,0xfff4bc,0,0,.086)
 box(g,.27,.145,.062,orange,j*1.28,-.338,.19)
 }
 let p=group(g,0,-.612,.19);plate(p,3.62,.46,.32,navy,holes(5),.16)
 for(let j of [-1,1])bolt(p,j*1.38,0,.17,.135)
 break
 case 'side':
 plate(g,1.99,1.076,.22,c,[[-.718,.28],[-.718,-.28],[.718,.28],[.718,-.28]],.124)
 for(let j of [-1,1])bolt(g,j*.718,.28,.118,.112)
 seven(g);break
 case 'cab':
 for(let j of [-1,1]){
  let p=group(g,0,0,j*1.163)
  for(let i of [-1,1]){
   let b=group(p,i*1.045,0,0,i*.36)
   box(b,.244,1.92,.24,c,0,0,0,.083)
   if(i===1)box(b,.07,1.67,2.19,0x244060,0,0,-j*1.163)
  }
  box(p,2,.183,.227,c,0,.772,0)
  let s=group(p,.365,-.49,-j*.58)
  box(s,.32,1,.847,navy,0,0,0,.127).rotation.z=-.17;box(s,.35,.46,.61,black,.079,.531,0,.108)
 }
 let p1=group(g,-1.045,0,0,-.36)
 box(p1,.093,1.51,2.236,0x467eab)
 box(p1,.012,1.38,.23,0x70b7dc,-.054,0,-.58).rotation.x=.38
 box(p1,.012,1.38,.078,0x70b7dc,-.054,0,-.29).rotation.x=.38
 box(p1,.145,.12,2.46,navy,0,-.605,0)
 break
 case 'roof':
 box(g,2.16,.242,2.79,c,0,0,0,.099)
 for(let j of [-1,1]){
  let p=group(g,0,0,j*1.374,0,j<0?pi:0)
  box(p,2.005,.21,.12,c)
  for(let i=-2;i<=2;i++)cyl(p,.061,.022,navy,i*.386,0,.065,12)
 }
 for(let j of [-1,1])box(g,2.085,.03,.212,navy,0,.122,j*.27,.012)
 break
 case 'lamp':
 box(g,2.145,.149,.277,navy)
 for(let j=0;j<4;j++){let x=(j-1.5)*.511;cyl(g,.236,.28,black,x,.219,0);ring(g,.189,.029,steel,x,.219,.14);cyl(g,.168,.062,0xfff2b3,x,.219,.123)}
 break
 case 'spoiler':
 for(let j of [-1,1]){
 box(g,.19,.78,.18,c,0,-.37,j*.94).rotation.z=-.28
 box(g,.804,.395,.14,c,0,0,j*1.566);bolt(group(g,0,0,j*1.643,0,j<0?pi:0),0,0,0,.109)
 }
 box(g,.788,.18,3.05,c).rotation.z=.15;break
 case 'motor':
 box(g,1.53,.82,2.51,c,0,0,0,.14)
 for(let i=-2;i<=2;i++)box(g,.123,.07,1.795,navy,i*.235,.42,0)
 for(let j of [-1,1])box(g,.14,.28,.71,red,.75,0,j*.744)
 break
 case 'body':
 box(g,6.87,1.39,1.36,c,0,0,0,.34)
 for(let j of [-1,1]){box(g,.364,.604,.173,navy,-1.22,-.878,j*.634);cyl(g,.213,.21,navy,-1.22,-1.116,j*.634)}
 for(let i of [-1,1]){let p=group(g,0,0,.668*i,0,i<0?pi:0);panel(p,9,1,white)}
 break
 case 'wing':
 let t=group(g,0,0,0,0,half,-half);plate(t,8.96,1.93,.248,c,holes(13),.38)
 for(let i of [-1,1]){box(g,1.87,.268,.47,red,0,0,i*3.788);box(g,1.86,.26,.121,white,0,0,i*3.399)}break
 case 'prop':
 for(let i of [-1,1]){let p=group(g,0,i*.916,0,0,.26);plate(p,.416,1.83,.169,c,[],.176);box(p,.398,.21,.19,white,0,i*.611,0)}
 cyl(g,.346,.442,navy);bolt(g,0,0,.235,.209,yellow);break
 case 'tail':plate(g,1.25,1.74,.232,c,holes(1,2),.313);break
 case 'window':box(g,1.901,1.241,1.213,c,0,0,0,.47);box(g,.147,1.26,1.26,navy,.13,0,0,.066);break
 case 'foot':box(g,3.127,.393,2.178,c,0,0,0,.16);for(let i of [-1,1])bolt(g,i*1.114,0,1.1);break
 case 'cube':box(g,1.38,1.38,1.38,c,0,0,0,.11);for(let j of [-1,1])bolt(group(g,0,0,j*.69,0,j<0?pi:0),0,0,0,.262);break
 case 'face':
 box(g,2.827,1.867,1.559,c,0,0,0,.25);box(g,2.521,1.49,.289,navy,0,0,.775,.14)
 for(let j of [-1,1]){cyl(g,.24,.128,white,j*.598,.12,.923);cyl(g,.124,.08,0x23d9f4,j*.598,.126,.978)}
 box(g,.632,.107,.094,white,0,-.401,.925);break
 case 'fin':plate(g,.725,2.608,.25,c,holes(1,3),.28);break
 }
 return g
}
export const P=(t,x=0,y=0,z=0,c=defs[t][2],rz=0,ry=0,rx=0)=>({t,x,y,z,c,rz,ry,rx})
export function assemble(parts){
 let all=group()
 parts.forEach(({t,x,y,z,c,rz,ry,rx},i)=>{
  let g=make(t,c);g.position.set(x,y,z);g.rotation.set(rx,ry,rz,'ZYX');g.traverse(m=>m.pid=i);all.add(g)
 });return all
}
const pair=(fn)=>[-1,1].map(fn)
export const plans=[
 ['Buggy tout-terrain',2,'roule',[
 P('base',0,1.075),...pair(i=>P('axle',i*2.26,1.075)),...pair(i=>P('wheel',i*2.26,1.075,-1.91)),...pair(i=>P('wheel',i*2.26,1.075,1.91)),
 P('motor',2.46,1.671,0,yellow),P('hood',-2.04,1.602),P('nose',-3.286,1.425,0,yellow,0,-half),
 ...pair(i=>P('side',.117,1.753,i*1.373,yellow,0,i<0?pi:0)),
 P('cab',.19,2.55,0,navy),P('roof',.19,3.421),P('lamp',-.57,3.586,0,yellow,0,-half),P('spoiler',2.74,2.7),
 ...pair(i=>P('screw',1.016,3.562,i*1.146,steel,0,0,-half))
 ]],
 ['Avion à hélice',2,'vole',[
 P('body',0,1.777),P('wing',-.747,1.199),P('window',-.46,2.456),
 P('tail',2.72,2.766,0,red,-.24),P('bar5',2.688,1.877,0,yellow,0,half,half),
 P('axle',-1.22,.661),...pair(i=>P('small',-1.22,.66,i*1.795)),
 P('prop',-3.54,1.777,0,red,0,-half,.63),P('screw',-3.835,1.777,0,steel,0,-half)
 ]],
 ['Petit robot',2,'danse',[
 ...pair(i=>P('cube',i*.82,.69,0,navy)),P('foot',0,1.522,0,blue),P('motor',0,2.419,0,yellow,half,0,half),
 P('p32',0,2.428,.514,red),...pair(i=>P('bar3',i*1.659,2.326,0,blue,i*.34+half)),
 ...pair(i=>P('nut',i*1.89,1.672,.156)),P('face',0,3.972),P('screw',0,5.004,0,steel,0,0,-half)
 ]],
 ['Moulin à vent',1,'tourne',[
 P('foot',0,.196),P('bar7',0,2.65,0,blue,half),P('pin',0,.559,.119),
 ...[0,1,2,3].map((i)=>P('fin',-Math.sin(i*half+.57)*1.35,4.603+Math.cos(i*half+.57)*1.35,.28,[red,green,yellow,orange][i],i*half+.57)),P('screw',0,4.603,.49)
 ]],
 ['Camion de piste',3,'roule',[
 P('base',0,1.075),...[-2.272,.148,2.448].map(x=>P('axle',x,1.075)),...pair(i=>[-2.272,.148,2.448].map(x=>P('wheel',x,1.075,i*1.91,orange))).flat(),
 P('nose',-3.286,1.425,0,red,0,-half),P('motor',-2.433,1.637,0,red),P('cab',-1.685,2.34,0,red),
 P('roof',-1.685,3.203,0,red),P('lamp',-2.35,3.372,0,orange,0,-half),
 ...pair(i=>P('bar5',1.51,1.652,i*1.267,orange)),...pair(i=>P('bar5',1.51,2.326,i*1.267,yellow)),
 P('bar5',3.141,1.659,0,orange,0,half),P('bar5',3.141,2.335,0,yellow,0,half)
 ]]
]
// Les points d’attache utilisent la même unité que le bac à sable.
const road=(color,kind='wheel',xs=[-2.26,2.26])=>{
 let h=kind==='small'?.66:1.075
 return [P('base',0,h,0,navy),...xs.flatMap(x=>[P('axle',x,h),...pair(j=>P(kind,x,h,j*1.91,color))])]
}
const grille=(c,h=1.425)=>P('nose',-3.286,h,0,c,0,-half)
const engine=(x,c,h=1.69)=>P('motor',x,h,0,c)
const light=(x,h)=>P('lamp',x,h,0,yellow,0,-half)
const cabSet=(x,c)=>[P('cab',x,2.34,0,navy),P('roof',x,3.203,0,c)]
const sides=(x,c)=>pair(i=>P('side',x,1.753,i*1.37,c,0,i<0?pi:0))
const car=(name,ps)=>plans.push([name,ps.length<12?1:ps.length<19?2:3,'roule',ps])
const jet=(name,ps)=>plans.push([name,ps.length<11?1:ps.length<15?2:3,'vole',ps])
car('Mini-kart',[...road(orange,'small'),engine(2.35,orange,1.278),P('window',0,1.31),P('hood',-2.025,1.199,0,orange)])
car('Formule éclair',[...road(red,'tire'),engine(2.41,red),P('hood',-2.03,1.6,0,red),P('window',.06,1.875,0,0x53cbff),P('spoiler',2.7,2.74,0,navy),P('bar5',-3.26,1.1,0,white,0,half)])
car('Dépanneuse',[...road(yellow),grille(yellow),engine(-2.38,yellow),...cabSet(-1.65,yellow),light(-2.16,3.35),P('cube',.609,2,0,navy),P('bar5',1.905,3.115,0,yellow,.47),P('bar3',3.254,3.319,0,steel,half),P('nut',3.254,2.36,.19)])
car('Camion de pompiers',[...road(white,'wheel',[-2.25,.12,2.43]),grille(red),engine(-2.408,red),...cabSet(-1.77,red),light(-2.18,3.38),...pair(i=>P('cube',i*.018+.47+(i+1)*.693,2,0,red)),...pair(i=>P('p32',1.326,1.99,i*.8,red)),...pair(i=>P('bar9',-.08,3.155,i*.629,steel,-.146)),P('lamp',2.31,2.74,0,white,0,half)])
car('Taxisoleil',[...road(yellow,'tire'),grille(yellow),P('hood',-2.04,1.604),engine(2.45,yellow),...cabSet(.19,yellow),...sides(.13,yellow),P('bar3',.23,3.642,0,white)])
car('Rover lunaire',[...road(white,'wheel',[-2.28,.02,2.33]),engine(2.43,white),P('window',-1.886,1.941),P('cube',.19,2.009,0,white),P('bar3',.43,3.432,0,steel,half),P('p22',.431,4.446,.149,blue,.32),light(-2.97,1.473)])
car('Dragster turbo',[...road(green,'tire'),engine(2.45,green),engine(.847,green),P('hood',-2.026,1.604,0,green),P('window',-.524,1.946),P('spoiler',2.652,2.706,0,green),grille(navy)])
car('Camionnette safari',[...road(green),grille(green),engine(-2.395,green),...cabSet(-1.604,green),light(-2.2,3.393),...pair(i=>P('bar5',1.495,1.628,i*1.28,green)),P('bar5',3.14,1.628,0,green,0,half),P('wheel',1.486,1.843,0,green,0,0,half)])
const air=(color,wingColor,x=-.72)=>[P('body',0,1.777,0,color),P('wing',x,1.197,0,wingColor),P('window',-.462,2.476),P('tail',2.737,2.763,0,color,-.23),P('axle',-1.22,.661),...pair(i=>P('small',-1.22,.66,i*1.795,color))]
const rotor=(c,x=-3.54,y=1.777,z=0)=>P('prop',x,y,z,c,0,-half,.63)
jet('Biplan rétro',[...air(red,white),rotor(navy),...pair(i=>P('bar3',-.74,2.161,i*3.066,red,half)),P('wing',-.74,3.206,0,red),P('bar5',2.677,1.854,0,white,0,half,half)])
jet('Bimoteur azur',[...air(white,blue),...pair(i=>P('cube',-.938,1.946,i*2.715,blue)),...pair(i=>rotor(orange,-1.862,1.946,i*2.715)),P('bar5',2.706,1.803,0,blue,0,half,half)])
jet('Acrobate',[...air(green,orange,-.34),rotor(orange),P('spoiler',2.68,2.551,0,orange),P('lamp',-2.354,2.448,0,green,0,-half)])
jet('Cargo polaire',[...air(blue,white),rotor(red),P('wing',1.459,1.224,0,white),...pair(i=>P('cube',1.513,2.042,i*1.483,red)),P('axle',1.514,.661),...pair(i=>P('small',1.514,.66,i*1.795,blue)),P('bar5',2.675,1.825,0,white,0,half,half)])
jet('Aile du soleil',[...air(yellow,red,-.28),rotor(blue),...pair(i=>P('tail',.076,1.892,i*4.324,yellow,-.215)),P('bar5',2.674,1.836,0,red,0,half,half)])
plans.push(['Ventilateur',1,'ventile',[P('foot',0,.2,0,blue),P('bar5',0,1.961,0,white,half),P('cube',0,3.09,0,blue),P('prop',0,3.09,.85,yellow),P('screw',0,3.09,1.155)]],
 ['Grande roue',3,'roue',[P('foot',0,.2,0,navy),P('bar7',0,2.65,0,blue,half),P('pin',0,3.742,.163),...[0,1,2,3].map(i=>P('bar9',0,3.742,.39+i*.176,[red,green,orange,blue][i],i*pi/4)),...Array.from({length:8},(_,i)=>P('cube',2.756*Math.cos(i*pi/4),3.742+2.756*Math.sin(i*pi/4),1.649,[yellow,red,green,blue][i%4])),P('screw',0,3.742,1.043)]])

// Append only. Saved progress and stars use the original plan numbers.
for(const plan of plans)plan[1]=1
plans.push(...projects({P,road,grille,engine,cabSet,sides,light,air,rotor,pair,red,navy,yellow,steel,white,blue,orange,green}))
