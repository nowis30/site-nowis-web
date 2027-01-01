// Tout ce qui est à portée de main dans « Vertige » : le laveur de vitres, sa nacelle, le fil, la terrasse.
import {coller} from './vertige-ville.js?v=27'
export function matieres(T){
  const jeter=[],J=x=>(jeter.push(x),x)
  const image=(w,h,f,couleur=true)=>{const C=document.createElement('canvas');C.width=w;C.height=h;f(C.getContext('2d'),w,h);const t=J(new T.CanvasTexture(C));if(couleur)t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;return t}
  // Des rayures et des traces d'usure : le métal neuf a toujours l'air faux.
  const usure=image(256,256,(c,w,h)=>{c.fillStyle='#8a8a8a';c.fillRect(0,0,w,h);for(let i=0;i<900;i++){const g=90+Math.random()*130|0;c.strokeStyle=`rgba(${g},${g},${g},.35)`;c.lineWidth=.5+Math.random()*1.4;c.beginPath();const x=Math.random()*w,y=Math.random()*h,a=Math.random()*6.3,l=4+Math.random()*40;c.moveTo(x,y);c.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);c.stroke()}},false)
  const S=o=>J(new T.MeshStandardMaterial(o))
  return {
    image,jeter,
    acier:S({color:0xaab0b6,metalness:.92,roughness:.62,roughnessMap:usure,vertexColors:false}),
    jaune:S({color:0xf0a80c,metalness:.15,roughness:.62,roughnessMap:usure}),
    gris:S({color:0x7d858e,metalness:.55,roughness:.5,roughnessMap:usure}),noir:S({color:0x2b2e34,metalness:.1,roughness:.75}),
    beton:S({color:0x77736e,roughness:.95,metalness:0,map:image(256,256,(c,w,h)=>{c.fillStyle='#b9b6b0';c.fillRect(0,0,w,h);for(let i=0;i<5000;i++){const g=120+Math.random()*110|0;c.fillStyle=`rgba(${g},${g},${g-6},.35)`;c.fillRect(Math.random()*w,Math.random()*h,1+Math.random()*2,1+Math.random()*2)}})}),
    rouge:S({color:0xc4161c,roughness:.35,metalness:.05}),
    vert:S({color:0x12a04a,roughness:.35,emissive:0x0a7a34,emissiveIntensity:.6}),
    verre:S({color:0xbfe4ea,metalness:0,roughness:.04,transparent:true,opacity:.16,depthWrite:false,side:T.DoubleSide}),
    toile:S({color:0xe9601a,roughness:.88}),pantalon:S({color:0x1c2738,roughness:.92}),cuir:S({color:0x4a2f1c,roughness:.7}),
    casque:S({color:0xffc414,roughness:.28,metalness:.02}),visiere:S({color:0x20242c,roughness:.05,metalness:.95}),
    bande:S({color:0xe8efe9,roughness:.3,metalness:.4,emissive:0xb8c4b0,emissiveIntensity:.25}),peau:S({color:0xc98d6b,roughness:.7}),
    texte(t,{fond='#f4c313',encre='#17140a',w=512,h=128,taille=70}={}){return image(w,h,(c)=>{c.fillStyle=fond;c.fillRect(0,0,w,h);c.fillStyle=encre;c.textAlign='center';c.textBaseline='middle';let k=taille;do{c.font='800 '+k+'px Arial,sans-serif';k-=2}while(c.measureText(t).width>w-24);c.fillText(t,w/2,h/2+2)})}
  }
}
const M4=(T,x,y,z,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1)=>new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),new T.Vector3(sx,sy,sz))
export function atelier(T,m){
  const J=x=>(m.jeter.push(x),x),boite=(a,b,c)=>new T.BoxGeometry(a,b,c)
  const tuyau=(a,b,r=.021)=>{const A=new T.Vector3(...a),B=new T.Vector3(...b),d=B.clone().sub(A),L=d.length();return {g:new T.CylinderGeometry(r,r,L,12),m:new T.Matrix4().compose(A.addScaledVector(d,.5),new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()),new T.Vector3(1,1,1))}}
  const piece=(parent,l,mat)=>{const o=new T.Mesh(J(coller(T,l)),mat);parent.add(o);return o}
  const B=(x,y,z,a,b,c,rx=0,ry=0,rz=0)=>({g:boite(a,b,c),m:M4(T,x,y,z,rx,ry,rz)})
  return {piece,tuyau,B,
    /* La nacelle : un plancher en caillebotis, pour voir la rue entre ses bottes. */
    nacelle(){
      const g=new T.Group(),X=1.12,A=-.52,D=.56,barres=[]
      for(let i=0;i<29;i++)barres.push(B(0,-.016,A+.02+i*.037,2*X,.032,.005))
      for(let i=0;i<23;i++)barres.push(B(-X+.02+i*.1,-.022,.02,.006,.02,D-A))
      piece(g,barres,m.acier)
      piece(g,[B(0,-.05,A,2*X+.08,.09,.05),B(0,-.05,D,2*X+.08,.09,.05),B(-X,-.05,.02,.05,.09,D-A),B(X,-.05,.02,.05,.09,D-A),B(0,.055,D+.01,2*X,.11,.012),
        ...[-X,0,X].flatMap(x=>[tuyau([x,0,D],[x,1.06,D],.02)]),...[-X,X].map(x=>tuyau([x,0,A],[x,1.06,A],.02)),
        tuyau([-X,1.06,D],[X,1.06,D],.024),tuyau([-X,.56,D],[X,.56,D],.017),tuyau([X,1.06,A],[X,1.06,D],.024),tuyau([X,.56,A],[X,.56,D],.017),tuyau([-X,.62,A],[X,.62,A],.02)],m.jaune)
      // Le portillon de gauche s'ouvre sur le fil.
      const porte=new T.Group();porte.position.set(-X,0,A);g.add(porte);piece(porte,[tuyau([0,1.06,.02],[0,1.06,D-A-.02],.022),tuyau([0,.56,.02],[0,.56,D-A-.02],.017),tuyau([0,.56,.54],[0,1.06,.54],.014)],m.rouge)
      // Treuils, poulies et câbles de suspension.
      const treuils=[];for(const s of [-1,1]){treuils.push(B(s*(X+.05),1.16,.36,.11,.20,.17),{g:new T.CylinderGeometry(.075,.075,.10,20),m:M4(T,s*(X+.05),1.32,.36,0,0,Math.PI/2)},tuyau([s*(X-.02),1.06,.3],[s*(X-.02),1.75,.3],.016))}
      piece(g,treuils,m.gris)
      const cable=new T.Mesh(J(coller(T,[-1,1].map(s=>({g:new T.CylinderGeometry(.007,.007,1,6),m:M4(T,s*(X-.02),.5,.3)})))),m.acier);cable.position.y=1.7;g.add(cable)
      const plaque=new T.Mesh(J(new T.PlaneGeometry(.9,.11)),J(new T.MeshStandardMaterial({map:m.texte('⚠  CHARGE MAX : 2 LAVEURS + 1 PIGEON',{w:1024,h:128,taille:60}),roughness:.6})));plaque.position.set(0,.80,D-.028);plaque.rotation.y=Math.PI;g.add(plaque)
      const fond=piece(g,[tuyau([-.45,.56,D],[-.45,1.06,D],.01),tuyau([.45,.56,D],[.45,1.06,D],.01),B(0,.80,D-.02,.94,.14,.01)],m.noir)
      // Le seau de mousse, accroché dans le coin.
      piece(g,[{g:new T.CylinderGeometry(.14,.11,.24,18,1,true),m:M4(T,.86,.14,.34)},{g:new T.CylinderGeometry(.11,.11,.01,18),m:M4(T,.86,.03,.34)}],J(Object.assign(m.rouge.clone(),{side:T.DoubleSide})))
      piece(g,Array.from({length:26},(_,i)=>{const a=i*2.4,r=.115*Math.sqrt(i/26);return {g:new T.SphereGeometry(.018+(i*7%5)*.006,8,6),m:M4(T,.86+Math.cos(a)*r,.245+(i%3)*.012,.34+Math.sin(a)*r)}}),J(new T.MeshStandardMaterial({color:0xf4f8ff,roughness:.25})))
      return {g,porte,cable}
    },
    /* La raclette : le manche suit la main, la lame lave. */
    raclette(){const g=new T.Group();piece(g,[{g:new T.CylinderGeometry(.015,.017,.26,12),m:M4(T,0,0,-.03,Math.PI/2)}],m.noir);piece(g,[B(0,-.004,-.175,.42,.018,.03),{g:new T.CylinderGeometry(.01,.01,.06,8),m:M4(T,0,0,-.155,Math.PI/2)}],m.acier);piece(g,[B(0,-.022,-.186,.42,.034,.006)],m.noir);return g},
    /* Une botte et une jambe, des vraies : c'est ce qu'on voit en premier quand on regarde en bas. */
    botte(){const g=new T.Group();piece(g,[B(0,.013,-.045,.10,.026,.27)],m.noir);piece(g,[{g:new T.SphereGeometry(1,16,12),m:M4(T,0,.055,-.115,0,0,0,.05,.045,.075)},{g:new T.SphereGeometry(1,16,12),m:M4(T,0,.06,.02,0,0,0,.047,.055,.07)},B(0,.06,-.05,.085,.06,.12),{g:new T.CylinderGeometry(.052,.05,.17,16),m:M4(T,0,.15,.03)}],m.cuir);piece(g,[0,1,2,3].map(i=>B(0,.085+i*.03,-.045+i*.018,.07,.008,.008)),m.jaune);return g},
    capsule(r,mat){const o=new T.Mesh(J(new T.CapsuleGeometry(1,1,6,14)),mat);o.userData.r=r;return o},
    /* Le casque et la visière miroir, vus seulement dans le reflet. */
    tete(){const g=new T.Group();piece(g,[{g:new T.SphereGeometry(1,24,16),m:M4(T,0,0,.02,0,0,0,.082,.108,.095)}],m.peau);piece(g,[{g:new T.SphereGeometry(1,28,14,0,7,0,1.55),m:M4(T,0,.045,.02,.08,0,0,.112,.112,.135)},{g:new T.CylinderGeometry(1,1,.012,28),m:M4(T,0,.048,-.005,.08,0,0,.122,1,.16)},B(0,.152,.02,.03,.014,.2,.05)],m.casque);piece(g,[{g:new T.SphereGeometry(1,24,12,Math.PI*1.12,Math.PI*.76,1.15,.75),m:M4(T,0,.005,.015,0,0,0,.099,.1,.115)}],m.visiere);return g},
    torse(){const g=new T.Group();piece(g,[{g:new T.CapsuleGeometry(1,1.15,8,20),m:M4(T,0,0,0,0,0,0,.185,.165,.125)},{g:new T.SphereGeometry(1,16,12),m:M4(T,-.17,.17,0,0,0,0,.075,.07,.075)},{g:new T.SphereGeometry(1,16,12),m:M4(T,.17,.17,0,0,0,0,.075,.07,.075)},{g:new T.CylinderGeometry(.06,.075,.09,14),m:M4(T,0,.27,0)}],m.toile);piece(g,[{g:new T.CylinderGeometry(1,1,.05,24),m:M4(T,0,-.06,0,0,0,0,.188,1,.13)},...[-1,1].map(s=>B(s*.085,.06,-.118,.045,.27,.012,-.05)),...[-1,1].map(s=>B(s*.085,.06,.118,.045,.27,.012,.05))],m.bande);piece(g,[{g:new T.CylinderGeometry(1,1,.045,24),m:M4(T,0,-.24,0,0,0,0,.186,1,.133)},B(0,-.24,-.137,.06,.06,.012)],m.noir);return g}
  }
}
