import * as T from '../../jeux/mecafab/three.js'
import {RoundedBoxGeometry} from './arrondi.js'
export function world(scene){
const pi=Math.PI, sin=Math.sin,cos=Math.cos,cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), s=x=>cl(x)**2*(3-2*cl(x)),mix=(a,b,f)=>a+(b-a)*f,v=(...a)=>new T.Vector3(...a)
let seed=302;const rand=()=>((seed=seed*16807%2147483647)/2147483647)
const cream=0xffedcb,white=0xfff8e8,red=0xd31a38,green=0x00866d,gold=0xffab28,dark=0x321727,wood=0x853e2e,teal=0x114249,pine=0x0b6356,sky=0x204779,berry=0x91203c,blue=0x1961b4

const sun=new T.DirectionalLight(0xffe1ba,1.74);sun.position.set(-4,7,4);scene.add(sun,sun.target)
const rim=new T.DirectionalLight(0xffcf85,1.95);rim.position.set(2,3,-5);scene.add(rim,rim.target)
scene.add(new T.HemisphereLight(0xfff2fb,0xe59b9a,1.64))
const mats=new Map, sphere=new T.SphereGeometry(1,18,12), bead=new T.SphereGeometry(1,9,7),cube=new T.BoxGeometry(1,1,1)
function material(c){if(c.isMaterial)return c;if(!mats.has(c)) mats.set(c,c<0?new T.MeshBasicMaterial({color:-c}):new T.MeshStandardMaterial({color:c,roughness:c===gold?.32:.72,metalness:c===gold?.32:0}));return mats.get(c)}
function put(p,m,x=0,y=0,z=0){m.position.set(x,y,z);p.add(m);return m}
function g(p,...a){return put(p,new T.Group,...a)}
function mesh(p,geo,c,...a){return put(p,new T.Mesh(geo,material(c)),...a)}
function size(m,...a){m.scale.set(...a);return m}
function ball(p,c,x,y,z,a,b=a,d=a,hi=a>.065){return size(mesh(p,hi?sphere:bead,c,x,y,z),a,b,d)}
function box(p,c,x,y,z,w,h,d,r=0){return r?mesh(p,new RoundedBoxGeometry(w,h,d,1,r),c,x,y,z):size(mesh(p,cube,c,x,y,z),w,h,d)}
function cyl(p,c,x,y,z,a,b,h,n=24){return mesh(p,new T.CylinderGeometry(a,b,h,n),c,x,y,z)}
function ring(p,c,x,y,z,r,t,flat=false){let m=mesh(p,new T.TorusGeometry(r,t,7,32),c,x,y,z);if(flat)m.rotation.x=pi/2;return m}
function line(p,c,r,...points){return mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(a=>v(...a))),Math.max(9,points.length*3),r,7,false),c)}
function star(p,x,y,z,r,c=gold,n=5){let shape=new T.Shape;for(let i=0;i<2*n;i++){let a=i*pi/n,k=i%2?r*.46:r;shape[i?'lineTo':'moveTo'](sin(a)*k,cos(a)*k)}shape.closePath();return mesh(p,new T.ExtrudeGeometry(shape,{depth:r*.16,bevelThickness:r*.07,bevelSize:r*.055,bevelSegments:2}),c,x,y,z)}
function tex(draw,w=512,h=256){const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;draw(canvas.getContext('2d'),w,h);const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;return t}
function plane(p,mat,x,y,z,w,h){return mesh(p,new T.PlaneGeometry(w,h),mat,x,y,z)}
function label(p,str,x,y,z,w,h,col='#ffe4aa',font='bold 88px Georgia',bg=''){let map=tex((a,W,H)=>{if(bg){a.fillStyle=bg;a.fillRect(0,0,W,H)}a.fillStyle=col;a.font=font;a.textAlign='center';a.textBaseline='middle';a.fillText(str,W/2,H/2,W*.95)},512,128);return plane(p,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}),x,y,z,w,h)}
let grad=tex((a,w,h)=>{let c=a.createRadialGradient(64,64,0,64,64,64);[1,.67,.27,.08,0].forEach((t,i)=>c.addColorStop(i/4,'rgba(255,255,255,'+t+')'));a.fillStyle=c;a.fillRect(0,0,w,h)},128,128)
function glow(p,x,y,z,d,c=0xff9c28,o=.45){let m=put(p,new T.Sprite(new T.SpriteMaterial({map:grad,color:c,transparent:true,opacity:o,depthWrite:false,blending:T.AdditiveBlending})),x,y,z);m.scale.set(d,d,1);return m}
function shadow(p,x,y,z,w,d,o=.65){let m=plane(p,new T.MeshBasicMaterial({map:grad,color:0x180b1c,transparent:true,opacity:o,depthWrite:false}),x,y,z,w,d);m.rotation.x=-pi/2;return m}
const baked=new WeakSet,vmats=[new T.MeshStandardMaterial({vertexColors:true,roughness:.76}),new T.MeshBasicMaterial({vertexColors:true}),new T.MeshStandardMaterial({vertexColors:true,metalness:.35,roughness:.31})]
function bake(group){
 group.updateWorldMatrix(true,true);let inv=group.matrixWorld.clone().invert(),lists=[[],[],[]]
 function walk(m){if(baked.has(m))return;if(m.isMesh&&!m.material.map&&!m.material.transparent)lists[m.material.isMeshBasicMaterial?1:m.material.metalness?2:0].push(m);else m.children.forEach(walk)}
 walk(group)
 lists.forEach((list,j)=>{if(!list.length)return;let total=0;for(let m of list)total+=m.geometry.attributes.position.count
 let data=new T.BufferGeometry(),pos=new Float32Array(total*3),norm=new Float32Array(total*3),col=new Float32Array(total*3),idx=[],off=0,P=v(),N=v()
 for(let m of list){let a=m.geometry,mat=inv.clone().multiply(m.matrixWorld),nm=new T.Matrix3().getNormalMatrix(mat),c=m.material.color
 let {position:p,normal:n}=a.attributes;for(let i=0;i<p.count;i++){P.fromBufferAttribute(p,i).applyMatrix4(mat).toArray(pos,3*(off+i));N.fromBufferAttribute(n,i).applyMatrix3(nm).normalize().toArray(norm,3*(off+i));c.toArray(col,3*(off+i))}
 let ids=a.index?.array;for(let i=0;i<(ids?ids.length:p.count);i++)idx.push(off+(ids?ids[i]:i));off+=p.count;m.removeFromParent()}
 for(let [key,val] of [['position',pos],['normal',norm],['color',col]])data.setAttribute(key,new T.BufferAttribute(val,3))
 data.setIndex(idx);mesh(group,data,vmats[j])})
 baked.add(group);return group
}
function spriteField(p,num,rad,range,top){let data=new Float32Array(num*3),geo=new T.BufferGeometry,orig=[];for(let i=0;i<num;i++){let a=rand()*2*pi,r=rad+rand()*range;orig.push([r*sin(a),rand()*top,r*cos(a),rand()])}
 geo.setAttribute('position',new T.BufferAttribute(data,3));let m=new T.Points(geo,new T.PointsMaterial({color:rad>5?0xffffff:0xffe3a0,size:rad>5?.105:.048,map:grad,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));m.frustumCulled=false;p.add(m);return t=>{orig.forEach(([x,y,z,k],i)=>{data[3*i]=x+.17*sin(t*1.8+k*55);data[3*i+1]=(y+top*50-t*(k+.45)*(rad>5?.68:.18))%top;data[3*i+2]=z+.1*cos(t*2+k*78)});geo.attributes.position.needsUpdate=true}}
let dust=spriteField(scene,280,1.4,4,5.6),snow=spriteField(scene,1100,6.8,5.6,9)
function gift(p,x,y,z,r,c,d=cream){let k=g(p,x,y,z);box(k,c,0,r*.43,0,r,r*.86,r,.032);box(k,c,0,r*.85,0,r*1.07,r*.18,r*1.07,.026);for(let j of [-1,1]){let b=g(k);b.rotation.y=j<0?0:pi/2;box(b,d,0,r*.48,0,.17*r,r*.97,1.08*r);let bow=ring(k,d,j*r*.14,r*1.06,0,r*.14,.032*r);bow.scale.y=.64;bow.rotation.z=j*.56}ball(k,d,0,r*.98,0,.072*r);shadow(k,0,.006,0,r*2,r*2);k.rotation.y=rand()*1.3-.65;return k}
function sock(p,x,y,z,c){let m=g(p,x,y,z);box(m,c,0,-.16,0,.214,.376,.145,.072);box(m,c,.076,-.34,0,.37,.164,.15,.08);box(m,white,0,0,0,.263,.135,.18,.04);ball(m,cream,.213,-.34,0,.072,.082,.078);star(m,0,-.17,.08,.066,cream);m.rotation.z=-.14;return m}
function tree(p,x,y,z,h,decor=false){
 let m=g(p,x,y,z);m.scale.setScalar(h/4);cyl(m,wood,0,.36,0,.19,.23,.72);shadow(m,0,.01,0,4,3.5)
 for(let i=0;i<5;i++){let r=1.26-i*.216,H=.54+i*.64
 cyl(m,[0x08493f,0x075248,0x086153,0x08705a,0x0f805e][i],0,H+.58,0,.04,r,1.32,20)
 for(let j=0;j<12;j++){let a=j*pi/6+i,X=sin(a)*r*.74,Z=cos(a)*r*.74
 let leaf=ball(m,decor?(j%2?0x0a6250:0x09715a):0xd7edff,X,H+.16,Z,r*.297,r*.46,r*.245,false);leaf.rotation.order='YXZ';leaf.rotation.y=a;leaf.rotation.x=-.57}
 if(decor){let pts=[];for(let j=0;j<=40;j++){let a=j*pi/20,R=r*1.018,Y=H+.055+.092*cos(a*5+i)
 pts.push([R*sin(a),Y,R*cos(a)])
 if(j%2===0&&j<40){ball(m,-0xffeb9a,R*sin(a),Y,R*cos(a),.041);if(j%4===0)glow(m,R*sin(a)*1.04,Y,R*cos(a)*1.04,.59)}
 if(j%5===1){let X=sin(a)*r,Z=cos(a)*r;ball(m,[red,gold,cream,red][(i+j)%4],X,Y-.145,Z,.114);ball(m,-0xffefb9,X-.037,Y-.092,Z+.09,.022)}}
 line(m,gold,.015,...pts)}
 }
 if(decor){star(m,0,4.11,0,.385,-0xffcf47);glow(m,0,4.09,.12,2.2);for(let i=0;i<8;i++){let a=i*.73;gift(m,sin(a)*1.17,0,cos(a)*1.17,.37+rand()*.37,[red,green,cream,berry][i%4],i%4===2?red:gold)}}
 return m
}
function elf(c,skin,hair,accent){
 let base=g(scene),body=g(base,0,.48,0),head=g(body,0,.586,.025),arms=[],feet=[],eyes=[],tassel
 let face=g(head)
 ball(face,skin,0,.04,0,.405,.358,.354)
 for(let j of [-1,1]){
 let ear=g(face,j*.364,.028,0);ear.rotation.z=-j*.9;cyl(ear,skin,0,.046,0,.009,.101,.26,16);ball(ear,skin,0,-.047,0,.098,.108,.085);ball(ear,0xf38869,0,0,.063,.054,.09,.034)
 ball(face,hair,j*.306,.161,.113,.092,.173,.128)
 let e=g(head,.154*j,.047,.321);e.rotation.y=j*.32;eyes.push(e)
 ball(e,0x321327,0,0,0,.051,.075,.032,true);ball(e,-0xfff9e0,-.013,.026,.03,.016);ball(e,-0xffdc9b,.015,-.026,.029,.007);bake(e)
 line(face,hair,.011,[j*.097,.152,.319],[j*.151,.17,.297],[j*.198,.158,.276])
 let cheek=ball(face,0xf37664,j*.232,-.049,.277,.073,.045,.019,true);cheek.rotation.y=j*.56;cheek.rotation.x=.23
 for(let k=0;k<3;k++)ball(face,0xb74638,j*(.2+.026*k),-.045+.013*(k%2),.313-k*.016,.007)
 }
 ball(face,0xff9360,0,-.012,.358,.058,.043,.042,true)
 ball(face,0x591f28,0,-.108,.324,.069,.039,.012,true).rotation.x=.43
 ball(face,0xfc6972,0,-.118,.326,.044,.018,.01)
 line(face,0x682429,.009,[-.079,-.078,.331],[0,-.105,.34],[.079,-.078,.331])
 for(let i=0;i<6;i++){let a=(i-2.5)*.39;let lock=ball(face,hair,sin(a)*.337,.243+.027*sin(i*1.7),.254*cos(a),.11,.093,.088);lock.rotation.z=-.55}
 let hat=g(face,0,.264,0)
 const slices=[[0,0,.392],[.115,0,.382],[.24,.035,.3],[.38,.107,.223],[.478,.226,.155],[.517,.36,.102],[.49,.49,.063],[.415,.591,.009]]
 let pts=[],ind=[];slices.forEach(([y,x,r],i)=>{let q=slices[Math.min(i+1,7)],l=slices[Math.max(0,i-1)],a=Math.atan2(q[1]-l[1],q[0]-l[0]);for(let k=0;k<24;k++){let u=k*pi/12;pts.push(x+r*cos(u)*cos(a),y-r*cos(u)*sin(a),r*sin(u)*.95);let b=i*24+k,f=i*24+(k+1)%24;if(i)ind.push(b-24,b,f,f,f-24,b-24)}})
 let cap=new T.BufferGeometry;cap.setAttribute('position',new T.Float32BufferAttribute(pts,3));cap.setIndex(ind);cap.computeVertexNormals();mesh(hat,cap,c)
 ring(hat,cream,0,.006,0,.37,.072,true);ring(hat,gold,0,.082,0,.381,.014,true)
 for(let i=0;i<22;i++){let a=i*pi/11;ball(hat,cream,.371*sin(a),.005,.371*cos(a),.077,.076,.073,false)}
 for(let i=-3;i<4;i++){let a=i*.46;let d=box(hat,accent,.337*sin(a)+.015,.161,.331*cos(a),.066,.066,.017);d.rotation.order='YXZ';d.rotation.y=a;d.rotation.z=.785}
 star(hat,-.19,.06,.394,.094,gold)
 tassel=g(head,.58,.69,0);ball(tassel,cream,0,-.063,0,.112);ring(tassel,gold,0,.026,0,.052,.014,true);bake(tassel);bake(face)
 let coat=g(body)
 cyl(coat,c,0,.114,0,.164,.265,.459);ball(coat,c,0,.278,0,.179,.13,.164)
 ring(coat,cream,0,-.104,0,.24,.039,true);ring(coat,dark,0,.009,0,.241,.028,true);box(coat,gold,0,.01,.265,.112,.082,.022,.014);box(coat,dark,0,.01,.278,.065,.041,.012)
 for(let j=0;j<2;j++)ball(coat,gold,0,.116+j*.092,.221-.019*j,.024)
 ring(coat,accent,0,.328,0,.185,.063,true);ring(coat,accent,0,.384,0,.175,.043,true)
 box(coat,accent,-.119,.241,.184,.09,.238,.045,.02).rotation.z=-.28
 for(let j of [-1,1]){let a=g(body,.161*j,.26,0);arms.push(a)
 cyl(a,c,0,-.128,0,.085,.071,.26,16);ball(a,c,0,0,0,.086);cyl(a,cream,0,-.24,0,.085,.085,.082,16);ball(a,accent,0,-.33,0,.087,.1,.082);ball(a,accent,-.055*j,-.302,.047,.05);bake(a)
 let leg=g(base,.122*j,.382,0);feet.push(leg);for(let i=0;i<5;i++)cyl(leg,i%2?cream:c,0,-.03-i*.052,0,.069,.067,.055,14)
 ball(leg,dark,0,-.288,.044,.102,.093,.147);ball(leg,dark,0,-.29,.164,.089,.066,.1);ball(leg,gold,0,-.242,.236,.039);bake(leg)}
 bake(coat)
 let sh=shadow(scene,0,.02,0,1.22,.71)
 return {base,body,arms,head,feet,pose(t,b,x,y,z,yaw,mode,k=1){
 base.visible=sh.visible=k>.004;if(!base.visible)return
 let run=mode==='run',wave=mode==='wave',dance=mode==='dance',reach=mode==='reach',w=sin(b* (run?2:1)),h=run?.1:dance?.13:.032,hop=h*Math.abs(w)
 base.position.set(x,y+k*hop,z);base.rotation.y=yaw;base.scale.setScalar(k)
 sh.position.set(x,.034,z);sh.scale.setScalar(k);sh.material.opacity=.77/(1.1+Math.max(y,0)*3+hop*3)
 body.rotation.z=(dance?.18:.06)*w;body.rotation.x=run?.26:reach?.18:.025*sin(b*2);head.rotation.z=(wave?-.15:.017)+.085*sin(b+.6);head.rotation.y=.21*sin(b*.5);head.rotation.x=.068*cos(b*2)-.055
 eyes.forEach(e=>e.scale.y=1-.97*Math.pow(Math.max(0,cos(t*2.15+c)),380));tassel.rotation.z=.34*sin(b*2)
 for(let i=0;i<2;i++){let j=i*2-1,A=arms[i],L=feet[i];A.rotation.order='ZXY';A.rotation.z=j*(wave&&i?2.22+.43*sin(b*2):dance?1.45+.84*sin(b+j):reach?.46:.39+.13*cos(b*2));A.rotation.x=run?j*w*.92:reach?-1.4+.29*sin(b*2):-.25-.24*cos(b);L.rotation.x=run?j*w*.98:dance?-.54*Math.max(j*w,0):.06*w*j;L.rotation.z=j*(dance?.19:.078)}
 }}
}
const room=g(scene),cabin=g(room),exterior=g(scene)
for(let i=0;i<33;i++){let x=(i-16)*.39;for(let z=-5.5;z<6;z+=2)box(cabin,[0x8b4936,0x904533,0x9b513b,0x884331][i%4],x,-.066,z+.5,.386,.13,1.996)}
for(let i=0;i<19;i++){let r=3.3-i*.038;cyl(cabin,[berry,berry,0xbd3e42,gold,berry,cream,berry,berry,0xa12b3c,berry][i%10],0,.0007*i,0,r,r,.008,80)}
for(let i=0;i<60;i++){let a=i*pi/30;let d=box(cabin,0xe68758,2.82*sin(a),.017,2.82*cos(a),.119,.007,.119);d.rotation.y=a+.78}
for(let i=0;i<4;i++){
 let wall=g(cabin);wall.rotation.y=i*pi/2
 for(let j of [-1,1]){
 box(wall,teal,j*4.82,2.9,-6,2.4,6,.24);box(wall,teal,j*1.51,2.9,-6,.97,6,.24)
 for(let q of [1.04,3.7,5.76])box(wall,wood,j*q,2.83,-5.78,.21,5.66,.31,.034)
 }
 box(wall,teal,0,2.95,-6,2.24,6,.24);box(wall,teal,0,4.96,-6,12,2.35,.24);box(wall,wood,0,.66,-5.9,12,1.32,.19)
 for(let j=0;j<32;j++)box(wall,0x642d2a,(j-15.5)*.373,.58,-5.788,.017,1.16,.05)
 for(let h of [.14,1.28,3.85,5.3]){box(wall,wood,0,h,-5.74,12,.195,.256);box(wall,0xd78b4b,0,h+.1,-5.62,12,.026,.05)}
 for(let j of [-1,1]){
 let w=g(wall,2.8*j,2.54,-5.831)
 for(let k of [-1,1]){box(w,wood,k*.864,0,0,.15,2.56,.35);box(w,wood,0,k*1.235,0,1.99,.15,.38);box(w,0xe39a57,k*.77,0,.135,.038,2.49,.05)}
 box(w,wood,0,0,0,.08,2.47,.15);box(w,wood,0,.15,0,1.8,.08,.15);box(w,cream,0,-1.146,.08,1.75,.034,.29)
 for(let f of [-1,1])for(let a=0;a<3;a++)ball(w,berry,f*(.87+a*.067),.48,.165,.09,.94,.09).rotation.z=-f*.094
 }
 for(let j=0;j<6;j++){
 let off=(j-2.5)*1.95,pts=[]
 for(let k=0;k<11;k++){let x=off+(k-5)*.195,y=4.52-.49*sin(k*pi/10);pts.push([x,y,-5.43]);if(k%2===0){ball(wall,pine,x,y,-5.5,.305,.164,.133,false);ball(wall,-(k%4?0xffc956:0xffebaa),x,y-.124,-5.32,.057);glow(wall,x,y-.124,-5.26,.85,0xffa139,.49)}}
 line(wall,green,.085,...pts);if(j%2===0)star(wall,off,3.67,-5.36,.194,gold)
 }
 for(let j=-5;j<=5;j++)box(wall,0x6f342a,j,5.68,0,.105,.24,11.9)
}
box(cabin,0x57212a,0,5.89,0,12,.4,12)
ring(cabin,wood,0,4.63,0,1.58,.087,true)
for(let j=0;j<12;j++){let a=j*pi/6,x=sin(a)*1.58,z=cos(a)*1.58;cyl(cabin,gold,x,4.75,z,.047,.047,.31);ball(cabin,-0xffeeae,x,4.969,z,.043,.11,.043);glow(cabin,x,4.98,z,.85);if(j%3===0)line(cabin,gold,.018,[x,4.6,z],[x*.8,5.2,z*.8],[x*.6,5.8,z*.6])}
for(let i=0;i<23;i++){let x=(i-11)*.19,y=2.46+.62*(x/2.1)**2;ball(cabin,pine,x,y,-5.53,.196,.12,.094,false);ball(cabin,-(i%2?0xffca69:0xffeeab),x,y-.074,-5.414,.044);glow(cabin,x,y-.074,-5.35,.57);if(i%4==3){line(cabin,gold,.009,[x,y,-5.5],[x,y-.16,-5.5],[x,y-.34,-5.5]);star(cabin,x,y-.39,-5.46,.129,gold)}}
bake(cabin)
let arbor=g(room);tree(arbor,-2.61,0,-3.86,4.24,true);tree(arbor,3.52,0,3.69,3.9,true);bake(arbor)
let deco=g(room)
function sofa(x,z,r){let o=g(deco,x,0,z);o.rotation.y=r;shadow(o,0,.01,0,4.5,2.3);box(o,berry,0,.73,-.38,3,1.26,.37,.16);box(o,berry,0,.36,0,3,.51,1.12,.16)
 for(let j of [-1,1]){box(o,red,1.38*j,.61,0,.32,.82,1.19,.15);box(o,0xcc3040,j*.61,.634,.147,1.18,.28,.824,.111);let p=g(o,j*.86,1,.08);p.rotation.set(-.26,.11,-j*.31);box(p,cream,0,0,0,.62,.59,.24,.12);star(p,0,0,.135,.18,red,6)}
 for(let j=0;j<5;j++)ball(o,gold,(j-2)*.44,1.05,-.18,.034)}
sofa(-4.89,.25,pi/2);sofa(4.88,1.41,-pi/2)
let fire=g(deco,0,0,5.27);fire.rotation.y=pi
box(fire,0x53202a,0,1.15,0,3.04,2.3,.78);box(fire,0x261029,0,.75,.42,1.95,1.48,.16)
for(let i=0;i<7;i++)for(let j of [-1,1])box(fire,i%2?0xa04b37:wood,j*1.24,.173+.306*i,.45,.634,.288,.31,.04)
box(fire,wood,0,2.21,.16,3.55,.24,1.27,.065);box(fire,gold,0,2.13,.78,3.53,.047,.05);box(fire,wood,0,.115,.51,3.45,.23,1.31,.072)
for(let j=-2;j<=2;j++){sock(fire,.61*j,2.1,.84,j%2?green:red);cyl(fire,wood,j*.343,.337,.94,.127,.127,1,12).rotation.x=1.58}
ring(fire,pine,0,3.09,.18,.571,.149);for(let i=0;i<15;i++)ball(fire,i%2?red:gold,.57*sin(i*.42),3.09+.57*cos(i*.42),.324,.078)
let flames=[];for(let i=0;i<13;i++){let m=ball(room,i%2?-0xff8b29:-0xffd668,(i-6)*.118,.59,4.41+rand()*.15,.135,.39,.13,false);flames.push(m)}
glow(room,0,.89,4.14,3.1,0xff7022,.77)
let closet=g(deco,2.99,0,-4.19);closet.rotation.y=-.53;box(closet,wood,0,1.45,0,1.8,2.91,.71,.057);box(closet,0xa95833,0,2.91,0,1.99,.17,.89,.038)
for(let j of [-1,1]){box(closet,0xa6593a,j*.435,1.44,.39,.84,2.77,.08,.036);box(closet,wood,j*.435,1.51,.45,.68,2.36,.06,.03);ball(closet,gold,j*.111,1.36,.552,.068);star(closet,.432*j,2.2,.49,.122,gold,6)}
for(let j=0;j<15;j++){let a=2*pi*j/15;gift(deco,4.59*sin(a),.01,4.59*cos(a),.35+rand()*.45,[red,pine,cream,blue,berry][j%5],j%5===2?red:gold)}
bake(deco)
let north=g(scene)
cyl(exterior,0xcbe7f7,0,-.33,0,28,28,.6,64);for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++)box(exterior,0xd9edff,2*i,-.111,2*j,2,.211,2)
for(let j=0;j<45;j++){let a=j*2.4,r=9+rand()*9,x=r*sin(a),z=r*cos(a),h=2+rand()*6
 for(let i=0;i<3;i++)cyl(exterior,0xadcee7,x,h*(.29+.23*i),z,.007,h*(.28-.052*i),h*.58,10)
 ball(exterior,0xb9d1ee,x,0,z,3.9,1.03,2.7,false)}
for(let j=0;j<380;j++){let a=rand()*pi*2,r=20;ball(exterior,-0xffecae,sin(a)*r,rand()*18,cos(a)*r,.02+rand()*.04,.035,.035,false)}
ball(exterior,-0xffedbf,5,7,-15,1.27);glow(exterior,5,7,-14,8,0xffefba,.46);bake(exterior)
for(let i=0;i<10;i++){let a=2*pi*i/10;let k=g(north,7*sin(a),0,-7*cos(a));k.rotation.y=-a
 box(k,i%2?berry:teal,0,1.21,0,3.39,2.52,2.98,.06);for(let j of [-1,1]){box(k,0xdaf2ff,j*.91,3.02,0,2.43,.316,3.51,.06).rotation.z=-.622*j;box(k,-0xffb643,j,1.43,1.5,.66,.81,.045);box(k,wood,j,1.43,1.54,.05,.87,.043);box(k,wood,j,1.43,1.54,.7,.05,.043);glow(k,j,1.43,1.67,1.9)}
 box(k,wood,0,.926,1.51,.85,1.83,.08);for(let j=0;j<6;j++)box(k,wood,0,2.58+j*.16,0,3-j*.48,.168,2.94)
 for(let j=0;j<13;j++)ball(k,-0xffec89,(j-6)*.25,2.31,1.56,.05)
 ball(k,0xc8e9ff,1.74,.02,1.62,1.14,.51,.81,false)}
tree(north,-2.79,0,-3.7,4.83,true);tree(north,3.83,0,2.87,4.23,true);bake(north)
let gate=g(scene,0,1.44,-4.31),gateR=g(gate)
cyl(gate,-0x183263,0,0,0,1.232,1.232,.05,64).rotation.x=pi/2
for(let i=0;i<11;i++)ring(gateR,i%2?-0x30b4d6:-0x718eff,0,0,.036+i*.003,1.18-i*.094,.012)
ring(gateR,-0xffcf6a,0,0,.106,1.282,.067);ring(gateR,gold,0,0,.085,1.405,.029)
for(let i=0;i<24;i++){let a=i*pi/12;star(gateR,1.41*sin(a),1.41*cos(a),.132,i%2?.048:.125,-0xffec91,4);if(i%2===0)glow(gateR,1.26*sin(a),1.26*cos(a),.21,1.29,0x51dafa)}
bake(gateR)
let banner=label(gate,'PÔLE NORD',0,.806,.127,1.61,.406,'#fff6cd','bold 78px Georgia')
let elves=[elf(red,0xffb580,0x77331d,0x109c84),elf(green,0x995236,0x311323,0xffb727),elf(blue,0xffc399,0xd47422,red)]
const props=[]
function prop(start,end,x,y,z,d=.45){let m=g(scene,x,y,z);props.push(t=>{let u=s((t-start)/d)*s((end-t)/d);m.visible=u>.001;m.scale.setScalar(u);return t-start});return m}
const table=prop(18.85,28.8,0,0,-2.41)
function bench(p){box(p,wood,0,.723,0,1.57,.122,.85,.057);box(p,cream,0,.79,0,1.6,.05,.87,.024);for(let j of [-1,1])for(let k of [-1,1])cyl(p,wood,j*.62,.36,k*.29,.061,.041,.73,12);shadow(p,0,.022,0,2.56,1.27)}
bench(table)
for(let j of [-1,1]){cyl(table,j>0?red:green,.31*j,.956,0,.281,.166,.28);ring(table,cream,j*.31,1.093,0,.269,.021,true);cyl(table,0x653229,.31*j,1.066,0,.26,.26,.02)}
bake(table)
let marsh=Array.from({length:24},(_,i)=>{let a=i*2.4,r=rand()*.173;let m=cyl(table,[white,0xffa6ae,cream][i%3],(i%2?1:-1)*.31+r*sin(a),0,r*cos(a),.053,.053,.112,10);m.rotation.z=i;return m})
let socks=[-1,1].map(j=>{let p=prop(16.72,20.27,0,0,-2.2);sock(p,0,0,0,j>0?red:green);return bake(p)})
let shoes=[-1,1].map(j=>{let p=prop(17.29,20.63,0,0,-2.1);ball(p,j>0?blue:berry,0,0,0,.15,.133,.277);cyl(p,j>0?blue:berry,0,.071,-.101,.153,.141,.242);ring(p,cream,0,.187,-.102,.136,.022,true);ball(p,dark,0,.195,-.102,.128,.015,.128);return bake(p)})
let vanity=prop(47.1,59.5,0,0,-2.84)
bench(vanity);box(vanity,gold,0,1.68,-.392,1.84,1.48,.11,.05);box(vanity,0x92d4ed,0,1.68,-.316,1.714,1.35,.066,.03)
for(let j of [-1,1])for(let k=0;k<6;k++){ball(vanity,-0xffecae,.913*j,1.08+k*.238,-.298,.057);glow(vanity,.913*j,1.08+k*.238,-.185,.42)}
for(let j=-1;j<2;j++)box(vanity,0xbceeff,.68+j*.08,2.17,-.276,.031,.24,.01).rotation.z=-.62
let msg=label(vanity,'Bonjour !',0,1.698,-.257,1.58,.572,'#a5163a','bold italic 101px Georgia')
bake(vanity)
let drawer=g(vanity,0,.53,0);box(drawer,wood,0,0,0,1.37,.088,.7);box(drawer,0x9c472e,0,.102,.35,1.45,.22,.072,.027);ball(drawer,gold,0,.109,.418,.045);bake(drawer)
let brushes=[red,blue,green].map((c,i)=>{let p=prop(53+i*.17,58.82,(i-1)*.33,1.43,-2.06);box(p,c,0,0,0,.065,.64,.066,.027);box(p,cream,0,.22,.047,.074,.173,.079,.013);return bake(p)})
function bear(p){for(let j of [-1,1]){ball(p,wood,j*.221,.826,0,.119);ball(p,0xf9ad68,j*.221,.826,.063,.081);ball(p,wood,j*.185,.113,.134,.152,.132,.171);ball(p,wood,j*.241,.38,0,.092,.181,.111).rotation.z=j*.46}
 ball(p,wood,0,.337,0,.24,.294,.23);ball(p,0xf9ad68,0,.313,.151,.173,.192,.108);ball(p,wood,0,.676,0,.295,.251,.242);ball(p,0xffc086,0,.631,.191,.166,.116,.083);ball(p,dark,0,.66,.271,.042,.029,.023);for(let j of [-1,1])ball(p,dark,j*.106,.732,.215,.025);ring(p,red,0,.464,0,.203,.038,true);bake(p)}
let teddy=prop(55.16,60.41,.86,.02,-1.95);bear(teddy)
let music=prop(58.63,70.3,0,0,-2.34);bench(music)
let chairs=[-1,1].map(j=>{let m=prop(58.5,69.9,1.15*j,0,-2.44);box(m,wood,0,.5,0,.608,.112,.621,.032);box(m,wood,0,1,-.26,.607,.94,.093,.041);star(m,0,1.19,-.193,.166,gold);for(let a of [-1,1])for(let b of [-1,1])cyl(m,wood,a*.236,.24,b*.235,.041,.028,.48,12);return bake(m)})
for(let i=-1;i<=1;i++){let x=i*.442;cyl(music,red,x,.984,0,.213,.213,.309);cyl(music,cream,x,1.143,0,.213,.213,.03);for(let k of [.844,1.124])ring(music,gold,x,k,0,.212,.018,true)}
bake(music)
let sticks=[-1,1].map(j=>{let p=g(music,j*.28,1.32,-.12);cyl(p,cream,0,0,0,.024,.021,.58);ball(p,gold,0,-.29,0,.045);return bake(p)})
let notes=Array.from({length:8},(_,i)=>{let p=g(music);ball(p,i%2?gold:red,0,0,0,.092,.064,.041);box(p,i%2?gold:red,.073,.12,0,.028,.262,.034);box(p,i%2?gold:red,.125,.237,0,.117,.034,.034);return bake(p)})
const kitchen=prop(87.7,104.83,0,0,-2.41)
bench(kitchen)
cyl(kitchen,0x64302a,-.33,1.057,0,.225,.225,.482);ring(kitchen,gold,-.33,1.295,0,.221,.024,true);label(kitchen,'CAFÉ',-.33,1.059,.23,.37,.156,'#ffdf84')
cyl(kitchen,cream,.307,.962,.024,.237,.166,.29);ring(kitchen,red,.307,1.109,.024,.236,.016,true);cyl(kitchen,blue,.307,1.152,.024,.185,.226,.085);ball(kitchen,red,.307,1.22,.024,.057);bake(kitchen)
const sugar=Array.from({length:11},(_,i)=>box(kitchen,white,0,0,0,.098,.098,.098,.014))
let fridge=prop(92.88,102.64,1.32,.015,-2.91)
box(fridge,0x65b7af,0,1.134,0,1.12,2.26,.84,.112);box(fridge,0xe1feff,0,1.16,.413,.97,2.01,.052)
for(let i=0;i<4;i++)box(fridge,0x80d6d9,0,.35+i*.513,.58,.964,.04,.304)
bake(fridge)
let door=g(fridge,.56,1.134,.726);box(door,0x49bdb5,-.552,0,0,1.125,2.25,.164,.064);box(door,cream,-.942,.15,.128,.072,.588,.082,.034);star(door,-.363,.63,.11,.191,gold);bake(door)
let cereal=prop(93.65,102.56,0,0,0);box(cereal,0xffc537,0,0,0,.37,.457,.163,.022);label(cereal,'MIAM',0,.113,.091,.329,.098,'#ad2445');star(cereal,0,-.064,.087,.103,red);bake(cereal)
let cap=prop(96.31,103.51,0,0,-1.811)
cyl(cap,0x295596,0,0,0,.306,.21,.353);ring(cap,cream,0,.175,0,.306,.044,true);ball(cap,white,0,-.208,0,.081);star(cap,0,-.005,.26,.1,gold);bake(cap)
let spoons=[-1,0,1].map(j=>{let p=g(cap,j*.105,.128,0);cyl(p,0xc1d7db,0,.17,0,.024,.017,.44);ball(p,0xd7e4ef,0,.394,0,.068,.11,.033);p.rotation.z=-j*.29;return bake(p)})
let tracks=[]
for(let i=0;i<14;i++){let x=.19*sin(.7*i)+(i%2?.115:-.115),m=prop(102.58+i*.563,114.91,x,.028,-1.47-i*.178,.211);ball(m,white,0,0,.057,.084,.02,.104,false);ball(m,white,0,0,-.079,.063,.018,.048,false);bake(m)}
for(let i=0;i<24;i++){let a=i*.199-3.36,r=1.48+i*.093+(i%2?.13:-.13),p=prop(102.33+i*.347,116.68,r*sin(a),.028,-r*cos(a),.187);p.rotation.y=-a+1.47;ball(p,white,0,0,.055,.071,.018,.109,false);ball(p,white,0,0,-.087,.059,.019,.047,false);tracks.push(bake(p))}
let presents=Array.from({length:9},(_,i)=>{let p=g(scene);gift(p,0,0,0,.36+(i%3)*.121,[red,pine,blue,cream][i%4],i%4===3?red:gold);return bake(p)})
let sparkles=Array.from({length:26},(_,i)=>{let p=g(scene);star(p,0,0,0,.05+rand()*.056,-(i%2?0xffca58:0xfff2bf),4);if(i%4===0)glow(p,0,0,.067,.47);return p})
let opening=g(scene,0,1.38,-2.97)
label(opening,'Les petits lutins',0,.339,0,3.18,.534,'#fff4d5','bold 77px Georgia')
label(opening,'tannants',0,-.023,0,2.82,.614,'#ffd16e','bold italic 111px Georgia')
label(opening,'du pôle Nord',0,-.417,0,1.99,.391,'#fff4d5','bold 75px Georgia')
for(let j of [-1,1]){star(opening,1.34*j,-.095,0,.113,-0xffcd61,4);glow(opening,1.34*j,-.095,.03,.654)}
let title=label(scene,'À demain !',0,2.31,-3.26,2.88,.808,'#ffe195','bold italic 98px Georgia')
let sign=label(scene,'NOWIS MORIN',0,.11,-1.841,1.23,.277,'#ffeacb','bold 61px Georgia')
let light=new T.PointLight(0xffb139,5,5.8,1.7);light.position.set(-1.9,2.34,-2.4);scene.add(light)
let firelight=new T.PointLight(0xff8133,6,6);firelight.position.set(0,1,3.95);scene.add(firelight)
for(let m of [cabin,arbor,deco,exterior,north])m.traverse(o=>o.userData.fixed=true)

function frame(t,intro=false,portrait=false){
 const b=(t-.044)*pi*90/60,beat=sin(b)
 dust(t);snow(t)
 let outdoor=!intro&&((t>=70.56&&t<87.95)||(t>=114.52&&t<136.48))
 scene.userData.north=outdoor;north.visible=outdoor;room.visible=!outdoor;firelight.visible=!outdoor
 flames.forEach((m,i)=>{m.scale.y=.291+.125*sin(12*t+i)+.15*sin(t*5+i*4);m.rotation.z=.22*sin(t*6+i)})
 firelight.intensity=5.53+.68*sin(t*9);light.intensity=4.36+1.07*beat
 const Tm=intro?-8:t
 props.forEach(f=>f(Tm))
 opening.visible=!intro&&t<6.62;opening.scale.setScalar(.909+.09*s(t/6));opening.children.forEach(o=>o.material.opacity=(o.isSprite?.63:1)*s((6.62-t)/1.02))
 let u=t-17
 socks.forEach((m,i)=>{let j=i*2-1;m.position.set(j*.672*cos(u*2.33),1.41+.21*sin(u*4.66+i),-2.24+.26*j*sin(u*2.33));m.rotation.z=j*.45*cos(u*4)})
 shoes.forEach((m,i)=>{let j=i*2-1;m.position.set(j*.571*cos(u*2.19),.55+.26*sin(u*4.38+i),-2.26+.24*j*sin(u*2.19));m.rotation.y=j*.81*sin(u*2.19)})
 marsh.forEach((m,i)=>{let k=cl((t-19.68-i*.086)/.77);m.visible=k>0;m.position.y=2.6-1.5*k*k+.035*Math.floor(i/7);m.rotation.x=6*k+i})
 let ink=cl((t-50.06)/1.86);msg.scale.x=Math.max(.00001,ink);msg.position.x=(ink-1)*.79;msg.material.map.repeat.x=ink;msg.visible=ink>0
 drawer.position.z=.72*s((t-52.26)/.76)
 brushes.forEach((m,i)=>{let k=s((t-53.42-i*.23)/1.63);m.position.y=1.6-.94*k+.51*sin(pi*k);m.rotation.x=k*1.4;m.rotation.z=.35*cos(b+i)*(1-k)})
 teddy.rotation.z=.19*sin(b*2);teddy.position.y=.065*Math.abs(beat)
 music.rotation.y=.32*sin(t*1.85);chairs.forEach((m,i)=>m.rotation.y=(i?1:-1)*(t-58)*2.82)
 sticks.forEach((m,i)=>{m.rotation.x=-.97+.54*sin(4*b+pi*i);m.rotation.z=.235*(i?1:-1)})
 notes.forEach((m,i)=>{let f=(t*.52+i/8)%1;m.position.set(.78*cos(i*7+t),1.27+1.61*f,.13);m.scale.setScalar(sin(f*pi)*s(t-60.68));m.rotation.z=.36*sin(i+t*4)})
 sugar.forEach((m,i)=>{let f=cl((t-90.64-.177*i)/.9);m.visible=f>0&&f<1;m.position.set(.32-.666*s(f),1.23+.663*sin(pi*f),0);m.rotation.z=i+f*4})
 door.rotation.y=1.81*s((t-93.51)/.72)*s((98.37-t)/.81)
 let cf=s((t-94.52)/1.72);cereal.position.set(.21+1.09*cf,1.711-.086*cf+.166*sin(pi*cf),-1.69-.655*cf);cereal.rotation.z=.51*sin(cf*2*pi);cereal.visible=Tm>93.65&&t<98.23
 cap.position.y=1+.077*beat;cap.rotation.z=.18*sin(b)
 spoons.forEach((p,i)=>{let f=cl((t-97.05-i*.56)/.981);p.visible=f>0;p.position.y=.069+1.42*(1-f*f)})
 let chorus=[29.12,70.49,114.48,145.12].find((start,i)=>t>=start&&t<[47.5,87.99,132.44,156.72][i]),ct=t-(chorus||0)
 let portal=intro?0:Math.max(...[[6.2,16.98],[33.6,41.72],[74.49,82.81],[108.79,122.81],[132.39,138.13],[148.8,157.87]].map(([l,h])=>s((t-l)/1.04)*s((h-t)/1.16)))
 gate.visible=portal>.001;gate.scale.setScalar(Math.max(.001,portal));gateR.rotation.z=t*.53;gate.position.y=1.51+.075*beat
 let finale=t>155.95&&!intro;title.visible=sign.visible=finale;title.material.opacity=sign.material.opacity=s((t-155.95)/1.22)
 presents.forEach((m,i)=>{let f=chorus?ct-6.9-i*.393:t-138.25-i*.35;m.visible=!intro&&(!!chorus&&chorus!==145.12||t>=138&&t<=145.12)&&f>0&&f<6;if(!m.visible)return
 let k=s(f/1.09);m.position.set(mix(.15,-2.01+.432*i,k),.035+(1-k)*1.31+1.042*sin(pi*k)+.108*Math.abs(sin(8*f))*s((3-f)/1.89),-3.63+k*2.015+.34*cos(i*5));m.rotation.y=f*2;m.rotation.z=pi*2*k;m.scale.setScalar(s(f*3)*s(6-f))})
 sparkles.forEach((m,i)=>{let a=.59*t+i*2.4,r=2.01+1.21*(i%6)/6;m.position.set(r*sin(a),1.68+.97*sin(a*2.14+i),-r*cos(a));m.rotation.z=.761*t+i;m.scale.setScalar((.64+.36*sin(t*4+i))*(chorus||finale||portal>.25?1:.41))})
 elves.forEach((e,i)=>{
 let j=i===0?0:i===1?-1:1,x=1.45*j,y=.025,z=-2.41-.253*Math.abs(j),yaw=-j*.47,mode='dance',k=1
 if(intro){k=i?0:1;x=portrait?.012:.734;z=portrait?-2.19:-2.54;y=.024;yaw=-.305;let alpha=portrait?.56:.73;let X=x;x=X*cos(alpha)+z*sin(alpha);z=z*cos(alpha)-X*sin(alpha);yaw+=alpha;mode='wave'}
 else if(t<17){let f=s((t-7.13-i*2.36)/2.641);x=mix(0,j*1.51,f)+.15*sin(b)*sin(pi*f);y=mix(1.12,.025,f);z=mix(-4,-2.31-.42*Math.abs(j),f);k=f;mode=f<1?'run':'wave'}
 else if(chorus){
 let loop=s((ct-2.10)/6.87),angle=j*(.56+pi*2*loop)
 if(i){x=2.81*sin(angle);z=-2.81*cos(angle);yaw=-angle+j*sin(pi*loop)*1.42;mode=loop>0&&loop<1?'run':'dance'}
 else{let step=s((ct-5.04)/2.18)*s((12.401-ct)/1.61);x=.48*sin(b*.51)+1.045*step;z=-2.22-.55*step;mode=step>.44?'reach':'dance';yaw=-x*.51}
 if(t>149.51){let f=s((t-149.54-i*1.172)/3.12);x*=1-f;z=mix(z,-4.11,f);yaw+=pi*s(f*3);k=1-f;y=.025+f*1.01;mode='run'}
 }
 else if(t<28.6){x=i===0?-.024:j*1.292;z=i===0?-2.998:-2.548;y+=i===0?.247*s((t-18.7)/.77)*s((28.6-t)/.65):0;mode=t<22.28?'reach':'dance';yaw=-j*.72}
 else if(t>=47.42&&t<59.11){let f=s((t-49.09)/.981)*s((53.5-t)/1.08);x=i===0?mix(-1.13,-.61+1.49*ink,f):j*1.78;z=i===0?-2.44:-3.26;y+=i===0?-.014*f:0;yaw=i===0?.76-3.68*f:-j*.81;mode=i?'wave':f>.2?'wave':'reach'}
 else if(t>=59.11&&t<70.49){z=i?-2.984:-3.01;x=i?1.67*j:0;y+=i?0:.313*s((t-59.11)/.65)*s((70.49-t)/.65);mode=i?'dance':'reach'}
 else if(t>=87.99&&t<103.53){x=i===0?-1.082:i===1?-2.131:1.99;z=i===0?-2.193:-3.61;yaw=i===0?.86:-j*.96;mode='reach'}
 else if(t>=103.53&&t<114.48){let a=cl((t-103.56-i*.89)/8.48)*pi*2-2*pi;let r=2.45+.29*i;x=r*sin(a);z=-r*cos(a);yaw=-a+1.45;mode='run';k=s((114.48-t)/.76);if(!i){x=-.81+.16*sin(b);z=-3.14;yaw=.63;mode="wave"}}
 else if(t>=132.44&&t<=145.12){let f=s((t-132.43-i*.93)/2.71);x=(1.31*j+.28*beat)*f;z=-4.062+f*1.64;k=f;mode=f<1?'run':t<138.7?'wave':'dance'}
 else if(t>=156.71){k=i?0:s((t-157.18)/.56);x=0;z=-2.68;mode='wave'}
 e.pose(t,b+i*.39,x,y,z,yaw,mode,k)
 })
}
batchLights(scene)
return frame
}

// Static light halos share one camera-facing mesh per location, also in stereo.
export function batchLights(scene) {
 scene.updateMatrixWorld(true)
 for(const root of scene.children.slice()){
  const sprites=[]
  root.traverse(m=>{if(m.isSprite&&m.userData.fixed)sprites.push(m)})
  if(!sprites.length)continue
  const pos=[],uv=[],colors=[],sizes=[],index=[],v=new T.Vector3(),inverse=root.matrixWorld.clone().invert()
  sprites.forEach((sp,i)=>{
   const c=sp.material.color
   const center=new T.Vector3().setFromMatrixPosition(sp.matrixWorld).applyMatrix4(inverse)
   const diameter=v.setFromMatrixScale(sp.matrixWorld).x
   for(let j=0;j<4;j++){
    pos.push(center.x,center.y,center.z);uv.push(j===1||j===2?1:0,j>=2?1:0)
    sizes.push(diameter);colors.push(c.r,c.g,c.b,sp.material.opacity)
   }
   const a=i*4;index.push(a,a+1,a+2,a,a+2,a+3);sp.removeFromParent()
  })
  const geo=new T.BufferGeometry()
  for(let [name,arr,n] of [['position',pos,3],['uv',uv,2],['tint',colors,4],['diameter',sizes,1]])geo.setAttribute(name,new T.Float32BufferAttribute(arr,n))
  geo.setIndex(index)
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`attribute float diameter;attribute vec4 tint;varying vec4 glow;varying vec2 st;
    void main(){glow=tint;st=uv*2.-1.;vec4 center=modelViewMatrix*vec4(position,1.);center.xy+=(uv-.5)*diameter;gl_Position=projectionMatrix*center;}`,
    fragmentShader:`varying vec4 glow;varying vec2 st;
    void main(){float f=max(0.,1.-length(st));gl_FragColor=vec4(glow.rgb,glow.a*f*f);
    #include <colorspace_fragment>
    }`})
  const batch=new T.Mesh(geo,mat);batch.frustumCulled=false;root.add(batch)
 }
}
