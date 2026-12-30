// Des mondes colorés autour de l'enfant. Un groupe d'objets répétés, très peu d'appels de dessin.
export const MONDES={
  jardin:{nom:'Jardin',ciel:['#4fb7ff','#d9f4ff'],sol:0x7ed957,colline:[0x5ec24b,0x8fe06a],arbre:'boule',feuille:[0x3fae49,0xff9ecb,0xffd34d],lumiere:0xfff4dc},
  plage:{nom:'Plage',ciel:['#22c1f1','#fff1c9'],sol:0xffe09a,colline:[0x35c8d8,0x55dbe3],arbre:'palmier',feuille:[0x35b36b,0x2fa05f,0x58c77f],lumiere:0xfff0c4},
  bonbons:{nom:'Bonbons',ciel:['#ff9fd6','#fff0fa'],sol:0xffc4e6,colline:[0xb79bff,0xffa5b8],arbre:'sucette',feuille:[0xff5b8d,0x59d0ff,0xffd23f],lumiere:0xffeef8},
  banquise:{nom:'Banquise',ciel:['#5a8dff','#d8f6ff'],sol:0xf3fbff,colline:[0xc7ecff,0xa7dcff],arbre:'sapin',feuille:[0x4cc7c0,0x63b8ff,0x9be8dd],lumiere:0xf0f8ff},
  noel:{nom:'Nuit de Noël',ciel:['#101a4a','#3d5aa8'],sol:0xeaf4ff,colline:[0xcfe3ff,0xb4cdf2],arbre:'sapin',feuille:[0x2f8f5b,0x3aa56a,0x287a4d],lumiere:0xffe6c4,etoiles:true},
  nuit:{nom:'Belle étoile',ciel:['#241a63','#7a5bd0'],sol:0x3f7f6a,colline:[0x3b5f8f,0x4a4a9c],arbre:'boule',feuille:[0x44b08a,0x7d6bd6,0xf59ac0],lumiere:0xd9d4ff,etoiles:true}
}
const PLACES={'lutins-tannants':'noel',snatcher:'nuit','insect-catch':'nuit','pac-man':'nuit','flappy-bird':'plage','fruit-slicer':'plage','connect-four':'plage',breakout:'bonbons','candy-crush':'bonbons','emoji-catcher':'bonbons','shape-clicker':'bonbons','2048':'banquise','tower-blocks':'jardin','tilting-maze':'banquise',hangman:'plage','doodle-jump':'bonbons','sliding-puzzle':'banquise',tetris:'bonbons','ping-pong':'plage',poker:'nuit',sudoku:'banquise'}
export const mondeDe=id=>PLACES[id]||'jardin'
export function decorer(kit,nom){
  const {T,props,disc,body,group}=kit,orb=(p,c,x,y,z,r)=>body(p,'orb',c,x,y,z,r,r,r),grain=(p,c,x,y,z,r)=>body(p,'grain',c,x,y,z,r,r,r),m=MONDES[nom]
  const cv=document.createElement('canvas');cv.width=4;cv.height=256
  const c=cv.getContext('2d')
  if(c.createLinearGradient){const g=c.createLinearGradient(0,0,0,256);g.addColorStop(.1,m.ciel[0]);g.addColorStop(.56,m.ciel[1]);c.fillStyle=g;c.fillRect(0,0,4,256)}
  const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace
  const ciel=new T.Mesh(new T.SphereGeometry(30,24,16),new T.MeshBasicMaterial({map:tex,side:T.BackSide,depthWrite:false,fog:false}))
  ciel.renderOrder=-5;props.add(ciel)
  disc(props,m.sol,0,-1.7,0,24,.08)
  const fixe=group(props)
  for(let i=0;i<11;i++){
    const a=i*.571+.2,r=15+i%3*2
    orb(fixe,m.colline[i%2],Math.sin(a)*r,-2.6,-Math.cos(a)*r,1).scale.set(5.5,3.1+i%4*.7,4)
  }
  // Rien dans les deux mètres : les bras restent libres.
  for(let i=0;i<13;i++){
    const a=i*.483+.35,r=4.6+(i*37%17)*.2,x=Math.sin(a)*r,z=-Math.cos(a)*r,f=m.feuille[i%3],t=group(fixe,x,-1.66,z),h=.8+i%4*.22
    t.scale.setScalar(1+(i%3)*.15)
    if(m.arbre==='sapin'){disc(t,0x8a5a3c,0,.15,0,.07,.3);for(let j=0;j<3;j++)body(t,'cone',f,0,.45+j*.3,0,.44-j*.11,.46,.44-j*.11)}
    else if(m.arbre==='sucette'){disc(t,0xffffff,0,h/2,0,.035,h);disc(t,f,0,h+.2,0,.3,.09).rotation.x=Math.PI/2;disc(t,0xffffff,0,h+.2,.01,.17,.1).rotation.x=Math.PI/2;disc(t,f,0,h+.2,.02,.09,.1).rotation.x=Math.PI/2}
    else if(m.arbre==='palmier'){
      for(let j=0;j<4;j++)disc(t,0xb98350,j*j*.022,.2+j*.36,0,.075-j*.008,.4).rotation.z=-.06*j
      for(let j=0;j<6;j++){const q=group(t,.2,1.5,0);q.rotation.y=j*1.047;orb(q,f,.3,-.04,0,1).scale.set(.34,.04,.1);q.rotation.z=-.22}
    }else{disc(t,0x8a5a3c,0,h*.35,0,.075,h*.7);orb(t,f,0,h,0,.42);orb(t,f,.24,h-.12,.1,.27);orb(t,f,-.22,h-.1,-.05,.29)}
  }
  if(nom!=='noel')for(let i=0;i<30;i++){
    const a=i*2.4,r=2.6+(i*29%23)*.11,x=Math.sin(a)*r,z=-Math.cos(a)*r,col=[0xff6f91,0xffd23f,0xffffff,0xb388ff][i%4]
    disc(fixe,0x4fae4b,x,-1.58,z,.009,.16)
    for(let j=0;j<5;j++)grain(fixe,col,x+Math.cos(j*1.257)*.036,-1.49,z+Math.sin(j*1.257)*.036,1).scale.set(.03,.014,.03)
    grain(fixe,0xffb52e,x,-1.485,z,.022)
  }
  if(m.etoiles)for(let i=0;i<60;i++){const a=i*2.399,y=2+(i*31%50)*.17,r=Math.sqrt(Math.max(20,240-y*y));grain(fixe,0xfff6c9,Math.sin(a)*r,y,Math.cos(a)*r,.05+i%3*.025)}
  else{orb(fixe,0xffd84a,8,8.5,-16,1.5)}
  kit.batch(fixe)
  const nuages=group(props)
  for(let i=0;i<7;i++){
    const a=i*.9,n=group(nuages,Math.sin(a)*13,3.6+i%3*1.3,-Math.cos(a)*13)
    for(let j=0;j<4;j++)orb(n,m.etoiles?0xa99be8:0xffffff,(j-1.5)*.75,Math.sin(j*1.9)*.24,0,.62+.2*(j%2))
  }
  kit.batch(nuages)
  return {lumiere:m.lumiere,tick:dt=>{nuages.rotation.y+=dt*.006},fermer(){tex.dispose();ciel.geometry.dispose();ciel.material.dispose()}}
}
