// Tenir, guider, faire tourner : les jeux de voyage, plus le bluff et l'immobilier, refaits pour les mains.
import {pick,mix,colors} from './kit.js'
import {jouets,visage,confettis} from './jouets.js'
import {pions,meuble,essaim,yeux,bete,borne,au,premiere} from './prises.js'
import {bruit,dire} from './sons.js'
export function voyage(k,id){return {'pac-man':planete,snake:serpentin,'crossy-road':poule,'doodle-jump':nuages,'flappy-bird':aviateur,poker:menteur,heritier:village}[id](k)}

/* Tour de planète : prendre la planète à pleines mains et la faire rouler sous le glouton. */
function planete(k){
  const {T}=k,f=confettis(k),mains=k.mains?.cotes||[],R=.25,C=new T.Vector3(0,-.24,-.62),haut=new T.Vector3(0,.62,.78).normalize(),N=90
  const g=k.group(k.props,C.x,C.y,C.z),fixe=k.group(g);k.orb(fixe,0x3f7be0,0,0,0,R);for(let i=0;i<11;i++){const y=1-2*(i+.5)/11,r=Math.sqrt(1-y*y),a=i*2.4,o=k.orb(fixe,[0x55c94a,0x7ed957,0xffe09a][i%3],Math.cos(a)*r*R*.9,y*R*.9,Math.sin(a)*r*R*.9,.055+.02*(i%3));o.scale.multiplyScalar(1)}k.fondre(fixe)
  const pts=Array.from({length:N},(_,i)=>{const y=1-2*(i+.5)/N,r=Math.sqrt(1-y*y),a=i*2.39996;return new T.Vector3(Math.cos(a)*r,y,Math.sin(a)*r)}),mange=new Set(),E=essaim(k,new T.IcosahedronGeometry(1,1),N,g),P=new T.Vector3(),gros=new Set([4,31,58,85])
  const remettre=()=>{mange.clear();pts.forEach((p,i)=>E.mettre(i,P.copy(p).multiplyScalar(R+.017),gros.has(i)?.021:.0095,gros.has(i)?0xff5b8d:0xfff06a))};remettre()
  const glouton=k.group(k.props);glouton.position.copy(haut).multiplyScalar(R+.04).add(C);const bas=k.orb(glouton,0xffd23f,0,0,0,.045);bas.scale.y=.038;const b=k.group(glouton,0,.006,0),couv=k.group(b,0,0,-.03);k.body(couv,'bol',0xffd23f,0,0,.03,.045,.045,.045).rotation.x=Math.PI;k.orb(couv,0xff3b5c,0,-.004,.03,.03).scale.y=.004;const v=visage(k,couv,0,.028,.068,.013)
  const F=[0xff4d6d,0x5bd6ff,0xff9f43].map((c,i)=>{const o=k.group(g);k.orb(o,c,0,.012,0,.034);k.disc(o,c,0,-.008,0,.034,.03);for(let j=0;j<3;j++)k.orb(o,c,(j-1)*.022,-.024,0,.012);k.fondre(o);const t=visage(k,o,0,.014,.031,.012);return {g:o,t,d:pts[20+i*25].clone(),peur:0,boude:0}})
  let score=0,niveau=1,pouvoir=0,saut=0,croc=0;const u=new T.Vector3(),q=new T.Quaternion(),iq=new T.Quaternion(),inertie=new T.Quaternion(),un=new T.Quaternion(),w=new T.Vector3()
  g.userData.action=()=>{}
  k.tick=(dt,dx,dy)=>{
    f.tick(dt);v.tick(dt);let tient=0
    for(const h of mains){
      if(!h.vue||!h.ferme){h.globe=null;continue}
      w.subVectors(h.p,C);const d=w.length()
      if(!h.globe&&d<R+.1&&!h.avantGlobe){h.globe=w.clone().normalize();k.mains.sentir(h,.4,40,'prendre')}
      if(h.globe){
        if(d>R+.32){h.globe=null;continue}
        tient++;h.occupe=true;w.normalize();q.setFromUnitVectors(h.globe,w);const a=2*Math.acos(Math.min(1,Math.abs(q.w)));h.roule=(h.roule||0)+a;if(h.roule>.12){h.roule=0;k.mains.vibrer(h,.14,12)}
        g.quaternion.premultiply(q);inertie.slerp(q,.4);h.globe.copy(w)
      }
    }
    for(const h of mains)h.avantGlobe=h.ferme
    if(!tient){g.quaternion.premultiply(inertie);inertie.slerp(un,Math.min(1,dt*2.4))}
    if(Math.hypot(dx,dy)>.2)g.quaternion.premultiply(q.setFromAxisAngle(w.set(-dy,0,dx).normalize(),dt*1.1))
    g.quaternion.normalize();iq.copy(g.quaternion).invert();u.copy(haut).applyQuaternion(iq);pouvoir=Math.max(0,pouvoir-dt);saut=Math.max(0,saut-dt)
    pts.forEach((p,i)=>{if(mange.has(i)||p.dot(u)<.988)return;mange.add(i);E.cacher(i);croc=1;score+=gros.has(i)?5:1;bruit('pop',.35,0);for(const h of mains)if(h.globe)k.mains.vibrer(h,.3,22);if(gros.has(i)){pouvoir=7;bruit('trompette',.5);for(const o of F)o.t.humeur('oh',7)}})
    for(const [i,o] of F.entries()){
      if(o.boude>0){o.boude-=dt;if(o.boude<=0)o.t.humeur('content')}else{const but=pouvoir?w.copy(u).negate():w.copy(u).addScaledVector(pts[(i*13+Math.floor(k.time*.4))%N],.35*i);but.addScaledVector(o.d,-but.dot(o.d));if(but.lengthSq()>1e-5)o.d.addScaledVector(but.normalize(),dt*(.2+niveau*.03+i*.03)).normalize()}
      o.g.position.copy(o.d).multiplyScalar(R+.035+(o.boude>0?Math.sin(Math.min(1,o.boude/3)*3.14)*.09:0));o.g.quaternion.setFromUnitVectors(w.set(0,1,0),o.d);o.t.tick(dt)
      if(o.boude<=0&&!saut&&o.d.dot(u)>.955){
        if(pouvoir){score+=10;bruit('hihi',.8);bruit('bravo',.4)}else{score=Math.max(0,score-5);bruit('aie',.7);v.humeur('oh',1);saut=1.6;for(const h of mains)if(h.globe)k.mains.sentir(h,.9,120)}
        o.boude=4;o.t.humeur('triste');w.copy(pts[(i*37+Math.floor(k.time*7))%N]);if(w.dot(u)>.2)w.negate();o.d.copy(w);f.eclat(glouton.position,{nombre:14})
      }
    }
    croc*=Math.exp(-7*dt);couv.rotation.x=-.15-croc*.7-Math.abs(Math.sin(k.time*5))*.12;glouton.position.copy(haut).multiplyScalar(R+.04+Math.sin(saut/1.6*3.14)*.12).add(C);glouton.scale.setScalar(pouvoir?1.35:1)
    if(mange.size===N){niveau++;bruit('fete');f.eclat({x:0,y:.1,z:-.6},{nombre:100});remettre()}
    k.msg('Prends la planète et fais-la tourner pour nourrir le glouton · '+(N-mange.size)+' miettes · '+score+' points'+(pouvoir?' · SUPER GLOUTON !':''))
  }
}

/* Serpentin : on tient le serpent par la tête et on le promène dans l'air. */
function serpentin(k){
  const {T}=k,j=jouets(k),f=confettis(k),Y=-.5;j.table({l:.46,p:.24,y:Y,z:-.4,couleur:0xffe08a,bord:0x35c46f})
  const g=k.group(k.props,0,Y+.06,-.4);k.orb(g,0x35d07f,0,0,0,1).scale.set(.05,.042,.056);k.orb(g,0xffe9b8,0,-.016,.018,1).scale.set(.036,.022,.036);const chapeau=k.group(g,0,.035,-.005);k.disc(chapeau,0xff5b8d,0,0,0,.034,.006);k.disc(chapeau,0xff5b8d,0,.018,0,.021,.032);const v=visage(k,g,0,.012,.046,.018),langue=k.group(g,0,-.012,.056);langue.userData.libre=true;k.box(langue,0xff3b5c,0,0,.014,.007,.003,.03)
  const tete=j.jouet(g,{demi:[.05,.045,.055],outil:true,nom:'gelatine',portee:.09,place:{p:new T.Vector3(0,-.04,0),q:new T.Quaternion().setFromEuler(new T.Euler(Math.PI/2,0,Math.PI))},prise(){bruit('hihi',.6);v.humeur('rire',1)}})
  const MAX=70,corps=essaim(k,new T.SphereGeometry(1,12,8),MAX),pos=Array.from({length:MAX},(_,i)=>g.position.clone().add({x:0,y:0,z:-.03*i}));let n=8,mange=0,record=8,digere=-1
  const pommes=[],herissons=[],SORTES=[[0xff3b4e,'pomme'],[0xffc93c,'orange'],[0xb76bff,'raisin']]
  const libre=()=>new T.Vector3(au(-.42,.42),au(-.42,.16),au(-.72,-.36))
  function pomme(){const [c]=pick(SORTES),q=k.group(k.props);q.position.copy(libre());k.orb(q,c,0,0,0,.034);k.disc(q,0x6b4a2f,0,.034,0,.004,.02);k.orb(q,0x4cc14c,.012,.04,0,1).scale.set(.014,.004,.008);yeux(k,q,0,.004,.031,.009);k.fondre(q,'fruit'+c);pommes.push({g:q,c,y:q.position.y,a:au(0,6)})}
  function herisson(){const q=k.group(k.props);q.position.copy(libre());k.orb(q,0x8a6a58,0,0,0,.034);for(let i=0;i<18;i++){const y=1-2*(i+.5)/18,r=Math.sqrt(1-y*y),a=i*2.4,d=new T.Vector3(Math.cos(a)*r,y,Math.sin(a)*r);if(d.z>.55)continue;const e=k.body(q,'cone',0x5b4438,d.x*.04,d.y*.04,d.z*.04,.008,.026,.008);e.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d)}yeux(k,q,0,.006,.033,.01);k.fondre(q,'herisson');herissons.push({g:q,a:au(0,6),c:q.position.clone(),repos:0})}
  for(let i=0;i<4;i++)pomme();herisson()
  const d=new T.Vector3()
  k.tick=dt=>{
    j.tick(dt);f.tick(dt);v.tick(dt,pommes[0]?.g.position);langue.scale.z=Math.sin(k.time*7)>.2?1:.01
    pos[0].copy(g.position);for(let i=1;i<n;i++){const l=.036;d.subVectors(pos[i],pos[i-1]);if(!tete.main&&i>1)d.y-=dt*.2;if(d.length()>l)pos[i].copy(pos[i-1]).addScaledVector(d.normalize(),l);if(pos[i].y<Y+.03&&Math.abs(pos[i].x)<.23&&Math.abs(pos[i].z+.4)<.12)pos[i].y=Y+.03}
    if(digere>=0){digere+=dt*16;if(digere>n)digere=-1}
    for(let i=1;i<MAX;i++)if(i<n){const e=digere>=0?Math.max(0,1-Math.abs(i-digere)/1.6)*.018:0;corps.mettre(i,pos[i],.032*(1-.55*i/n)+.004+e,i%2?0x7be36b:0x35d07f)}else corps.cacher(i)
    for(const p of [...pommes]){p.g.position.y=p.y+Math.sin(k.time*2+p.a)*.012;p.g.rotation.y=Math.sin(k.time+p.a)*.5
      if(tete.main&&p.g.position.distanceTo(g.position)<.078){mange++;n=Math.min(MAX,n+2);record=Math.max(record,n);digere=1;bruit('pop',.7,p.g.position.x);k.mains.sentir(tete.main,.55,45);f.eclat(p.g.position,{nombre:12,couleur:p.c});v.humeur('rire',.8);if(mange%5===0){bruit('grouik',.8);bruit('bravo',.4)}p.g.removeFromParent();pommes.splice(pommes.indexOf(p),1);pomme();if(mange%6===0&&herissons.length<5)herisson()}}
    for(const h of herissons){h.a+=dt;h.repos-=dt;h.g.position.set(h.c.x+Math.sin(h.a*.7)*.14,h.c.y+Math.sin(h.a)*.06,h.c.z+Math.cos(h.a*.6)*.07);h.g.rotation.y=Math.sin(h.a)*.8;if(tete.main&&h.repos<0&&h.g.position.distanceTo(g.position)<.078){h.repos=2;n=Math.max(5,n-4);bruit('aie',.8,h.g.position.x);v.humeur('oh',1.2);k.mains.sentir(tete.main,1,150);f.eclat(g.position,{nombre:16,couleur:0x7be36b})}}
    // Chatouille : la tête qui touche la queue fait un nœud… et rire.
    if(tete.main&&k.time>(k.noeud||3))for(let i=14;i<n;i++)if(pos[i].distanceTo(g.position)<.045){k.noeud=k.time+3;bruit('rire',.7);v.humeur('rire',1.4);k.mains.sentir(tete.main,.4,160);break}
    chapeau.rotation.z=Math.sin(k.time*3)*.1
    k.msg(!tete.main&&!mange?'Prends le serpent par la tête':'Croque les fruits, évite les hérissons · '+n+' anneaux · record '+record)
  }
}

/* La poule voyage : la porter de l'autre côté, et arrêter les autos de l'autre main. */
function poule(k){
  const {T}=k,P=pions(k),f=confettis(k),Y=-.46,L=5,S=.105,Z0=-.24;meuble(k,{l:1.16,p:.74,y:Y,z:-.53,couleur:0x7ed957,bord:0x4fae4b})
  const route=k.group(k.props);k.box(route,0x565b78,0,Y+.002,Z0-S*3,1.14,.006,S*L);for(let r=1;r<L;r++)for(let i=0;i<9;i++)k.box(route,0xffffff,(i-4)*.13,Y+.006,Z0-S*(r+.5),.06,.002,.006);k.fondre(route)
  const nid=k.group(k.props,0,Y,Z0-S*6-.02);k.body(nid,'cerceau',0xd9a441,0,.02,0,.07,.07,.2).rotation.x=Math.PI/2;k.disc(nid,0xe9c46a,0,.006,0,.06,.012);k.fondre(nid);const oeufs=k.group(nid)
  const g=k.group(k.props,0,Y+.045,Z0);k.orb(g,0xffffff,0,0,0,1).scale.set(.04,.038,.048);k.orb(g,0xffffff,0,.045,-.028,.024);k.body(g,'cone',0xff8c1a,0,.043,-.058,.007,.02,.007).rotation.x=-Math.PI/2;for(let i=0;i<3;i++)k.orb(g,0xff2f4e,0,.07,-.02-i*.009,.007);for(const s of [-1,1])k.orb(g,0xf0ead8,s*.038,.004,.008,1).scale.set(.012,.022,.03);k.box(g,0xa8693d,.056,-.012,.0,.022,.034,.044);k.box(g,0x5f3d28,.056,.01,0,.004,.012,.02);const w=k.group(g,0,.045,-.03);w.rotation.y=Math.PI;yeux(k,w,0,.008,.02,.009);k.fondre(g)
  let passes=0,record=0,niveau=1,mot='Prends la poule et porte-la jusqu’au nid',sonne=0
  const p=P.pion(g,{r:.07,droit:true,ecartMax:.02,vite:7,lourd:3.4,borner:a=>{a.y=borne(a.y,Y+.045,Y+.075);a.x=borne(a.x,-.5,.5);a.z=borne(a.z,Z0-S*6.3,Z0+.05)},prise(){bruit('cocorico',.5)},depose(){p.place.copy(g.position).setY(Y+.045);bruit('couac',.3)}})
  const autos=[],enfants=[];const V=new T.Vector3()
  function auto(r,i){const s=r%2?1:-1,a=k.group(k.props,(i*.62-.4)*s,Y+.006,Z0-S*(r+1)),c=pick(colors),bus=r===2;k.box(a,c,0,.03,0,bus?.2:.13,bus?.06:.034,.068);k.box(a,0xdff6ff,-.0,bus?.05:.056,0,bus?.17:.07,.026,.06);for(const x of [-1,1])for(const z of [-1,1])k.disc(a,0x2a2438,x*(bus?.065:.042),.012,z*.034,.014,.012).rotation.x=Math.PI/2;const y=k.group(a,s*(bus?.1:.066),.032,0);y.rotation.y=s*Math.PI/2;yeux(k,y,0,.0,0,.012);k.fondre(a);autos.push({g:a,s,r,l:bus?.1:.066,v:0,max:.13+r*.02+(r===3?.05:0),t:au(.9,1.1)})}
  for(let r=0;r<L;r++)for(let i=0;i<2;i++)auto(r,i)
  k.tick=dt=>{
    P.tick(dt);f.tick(dt);const paumes=P.mains.filter(h=>h.vue&&!h.tient&&!h.ferme)
    for(const a of autos){
      const nez=a.g.position.x+a.s*a.l;let stop=false
      for(const h of paumes)if(Math.abs(h.p.z-a.g.position.z)<.075&&h.p.y<Y+.17){const d=(h.p.x-nez)*a.s;if(d>-.03&&d<.13){stop=true;h.stop=k.time}}
      for(const b of autos)if(b!==a&&b.r===a.r){let d=(b.g.position.x-a.g.position.x)*a.s;if(d>0&&d<a.l+b.l+.05)stop=true}
      if(stop&&a.v>.05){bruit('pouet',.6,a.g.position.x);for(const h of paumes)if(h.stop===k.time)k.mains.sentir(h,.5,60)}
      a.v+=((stop?0:a.max*a.t*(1+niveau*.09))-a.v)*Math.min(1,dt*(stop?14:3));a.g.position.x+=a.s*a.v*dt;a.g.position.y=Y+.006+(a.v>.02?Math.abs(Math.sin(k.time*18+a.r))*.003:0);if(a.g.position.x*a.s>.64)a.g.position.x=-a.s*.64
      if(Math.abs(g.position.z-a.g.position.z)<.062&&Math.abs(g.position.x-a.g.position.x)<a.l+.034&&k.time>sonne){sonne=k.time+1.2;const h=p.main;if(h){P.lacher(h);k.mains.sentir(h,1,160)}bruit('boing',.9,g.position.x);bruit('cocorico',.7);f.eclat(g.position,{nombre:26,couleur:0xffffff,taille:1.4});p.place.set(0,Y+.045,Z0);mot='Boing ! Elle retourne au trottoir · lève une main devant les autos';passes=0}
    }
    if(g.position.z<Z0-S*5.75&&Math.abs(g.position.x)<.13){
      passes++;record=Math.max(record,passes);niveau=1+passes*.6;bruit('bravo');f.eclat(nid.position,{nombre:30});if(p.main)P.lacher(p.main);p.place.set(0,Y+.045,Z0);g.position.set(0,Y+.045,Z0+.0);if(oeufs.children.length<9){const i=oeufs.children.length;k.orb(oeufs,colors[i%6],Math.cos(i*2.1)*.03,.028+(i>5?.018:0),Math.sin(i*2.1)*.03,1).scale.set(.013,.017,.013)}else{oeufs.clear();bruit('fete')}
      const q=k.group(k.props,0,Y+.02,Z0+.06);k.orb(q,0xffd93d,0,0,0,.017);k.orb(q,0xffd93d,0,.02,-.006,.012);k.body(q,'cone',0xff8c1a,0,.02,-.02,.004,.01,.004).rotation.x=-Math.PI/2;k.fondre(q,'poussin');enfants.push(q);if(enfants.length>8)enfants.shift().removeFromParent();mot='Un œuf de plus !'
    }
    let av=g.position;enfants.forEach((q,i)=>{V.set(av.x,Y+.02+Math.abs(Math.sin(k.time*9+i))*.008,Math.min(Z0+.07,av.z+.05));if(q.position.distanceTo(V)>.03)q.position.lerp(V,Math.min(1,dt*4));av=q.position})
    g.rotation.z=p.main?Math.sin(k.time*16)*.1:0
    k.msg(mot+' · '+passes+' de suite · record '+record)
  }
}

/* De nuage en nuage : tenir des nuages-trampolines sous un petit monstre. */
function nuages(k){
  const {T}=k,j=jouets(k),f=confettis(k),Y=-.5,G=1.75;j.table({l:.9,p:.24,y:Y,z:-.4,couleur:0xbfe9ff,bord:0xff7ab8})
  const N=[-1,1].map(s=>{const g=k.group(k.props,s*.24,Y+.06,-.4);for(const [x,y,r] of [[-.06,0,.045],[0,.008,.056],[.06,0,.045],[0,-.012,.05]])k.orb(g,0xffffff,x,y,0,r);const v=visage(k,g,0,-.002,.052,.018),o=j.jouet(g,{demi:[.1,.045,.055],outil:true,nom:'mousse',portee:.09,place:{p:new T.Vector3(0,-.02,-.075)},vise:(p,q)=>{q.identity()},prise(){bruit('boing',.3,g.position.x)}});o.v=v;o.mou=0;return o})
  const M=[],etoiles=[];let sauts=0,score=0,record=0,suite=0
  function monstre(x){const g=k.group(k.props,x,.1,-.5),c=pick(colors);k.orb(g,c,0,0,0,1).scale.set(.045,.05,.043);for(const s of [-1,1]){k.orb(g,c,s*.022,-.05,.01,.014);k.disc(g,c,s*.018,.058,0,.004,.03);k.orb(g,0xffd23f,s*.018,.075,0,.009)}k.fondre(g);const v=visage(k,g,0,.01,.04,.018);M.push({g,v,vit:new T.Vector3(0,.9,0),e:0,c})}
  monstre(0)
  function etoile(){const g=k.group(k.props,au(-.38,.38),au(-.02,.34),au(-.6,-.42));for(let i=0;i<5;i++){const b=k.body(g,'cone',0xffd42e,Math.sin(i*1.257)*.018,Math.cos(i*1.257)*.018,0,.013,.036,.009);b.rotation.z=-i*1.257}k.orb(g,0xffd42e,0,0,0,.019);k.fondre(g,'etoile');etoiles.push(g)}
  for(let i=0;i<4;i++)etoile()
  k.tick=dt=>{
    j.tick(dt);f.tick(dt);const pret=N.some(o=>o.main)
    for(const o of N){o.v.tick(dt,M[0].g.position);o.mou*=Math.exp(-6*dt);o.g.scale.set(1+o.mou*.3,1-o.mou*.5,1+o.mou*.3)}
    for(const m of M){
      const p=m.g.position;m.v.tick(dt,premiere(k));m.e*=Math.exp(-7*dt);m.g.scale.set(1+m.e*.35,1-m.e*.4,1+m.e*.35)
      if(!pret){p.set(p.x*.96,.1+Math.sin(k.time*2)*.02,-.5);m.vit.set(0,.7,0);continue}
      m.vit.y-=G*dt;p.addScaledVector(m.vit,dt);p.z+=(-.5-p.z)*dt*.8;m.g.rotation.z=-m.vit.x*.6
      if(Math.abs(p.x)>.55){p.x=Math.sign(p.x)*.55;m.vit.x*=-.7}
      for(const o of N)if(o.main&&m.vit.y<0){const q=o.g.position,dx=p.x-q.x,h=p.y-q.y;if(Math.abs(dx)<.15&&Math.abs(p.z-q.z)<.17&&h>-.02&&h<.12){
        const pousse=borne(o.main.v.y,0,1);m.vit.y=1.12+pousse*.35;m.vit.x=borne(m.vit.x*.4+dx*3+o.main.v.x*.25,-.55,.55);m.e=1;o.mou=1;sauts++;suite++;record=Math.max(record,suite);bruit('boing',.6,p.x);k.mains.sentir(o.main,.65,60);if(suite%5===0){m.v.humeur('rire',1.2);bruit('hihi',.6);o.v.humeur('rire',.8)}if(suite===12&&M.length<2){monstre(.25);bruit('bravo')}break}}
      if(p.y<-1.15){suite=0;bruit('aie',.6,p.x);m.v.humeur('oh',1);f.eclat(p,{nombre:12,couleur:m.c});p.set(0,.38,-.5);m.vit.set(0,0,0);if(M.length>1&&m!==M[0]){m.g.removeFromParent();M.splice(M.indexOf(m),1);break}}
      for(const e of [...etoiles])if(e.position.distanceTo(p)<.085){score++;bruit('piece',.7,p.x);f.eclat(e.position,{nombre:14,couleur:0xffd42e});e.removeFromParent();etoiles.splice(etoiles.indexOf(e),1);etoile();m.v.humeur('rire',.7)}
    }
    for(const e of etoiles)e.rotation.y+=dt*2
    k.msg(pret?score+(score>1?' étoiles · ':' étoile · ')+suite+' rebonds · record '+record:'Prends un nuage dans chaque main et fais rebondir le petit monstre')
  }
}

/* Lunettes d'aviateur : faire voler l'oiseau dans les cerceaux. */
function aviateur(k){
  const {T}=k,j=jouets(k),f=confettis(k),Y=-.5,ZP=-.45;j.table({l:.4,p:.24,y:Y,z:-.4,couleur:0xffe08a,bord:0x3fa9ff})
  const g=k.group(k.props,0,Y+.06,-.4);k.orb(g,0x3fa9ff,0,0,0,1).scale.set(.042,.04,.052);k.orb(g,0xfff0dc,0,-.012,-.014,1).scale.set(.03,.026,.036);k.body(g,'cone',0xff9f1c,0,-.002,-.062,.012,.028,.01).rotation.x=-Math.PI/2;k.orb(g,0x2b7fd0,0,.004,.056,1).scale.set(.018,.006,.03);k.body(g,'cerceau',0x8a5a3c,0,.016,0,.041,.036,.05).rotation.x=Math.PI/2
  const face=k.group(g,0,0,0);face.rotation.y=Math.PI;for(const s of [-1,1]){k.body(face,'cerceau',0x8a5a3c,s*.018,.016,.042,.015,.015,.03);k.orb(face,0xffffff,s*.018,.016,.038,.013);k.orb(face,0x1b1030,s*.018,.016,.05,.005)}
  const ailes=[-1,1].map(s=>{const a=k.group(g,s*.036,.006,.004);a.userData.libre=true;k.orb(a,0x7cc7ff,s*.034,0,0,1).scale.set(.042,.007,.024);return a})
  const o=j.jouet(g,{demi:[.05,.045,.055],outil:true,nom:'mousse',portee:.09,place:{p:new T.Vector3(0,-.045,-.02)},vise:(p,q,h)=>{q.setFromEuler(new T.Euler(borne(h.v.y*.35,-.5,.5),0,borne(-h.v.x*.5,-.7,.7)))},prise(){bruit('couac',.5)}})
  const portes=[];let prochain=1,score=0,suite=0,record=0,n=0
  function porte(){const g=k.group(k.props),x=au(-.36,.36),y=au(-.36,.14),r=Math.max(.115,.17-n*.0016),c=colors[n%6];k.body(g,'cerceau',c,0,0,0,r,r,.2);for(let i=0;i<8;i++)k.orb(g,0xffffff,Math.cos(i*.785)*r,Math.sin(i*.785)*r,.012,.014);const etoile=n%3===2;if(etoile)k.orb(g,0xffd42e,0,0,0,.028);k.fondre(g);g.position.set(x,y,-5);portes.push({g,x,y,r,c,b:n%4===3?au(.05,.12):0,etoile,a:au(0,6)});n++}
  // Des petits nuages qui défilent donnent la vitesse, sans bouger l'enfant.
  const E=essaim(k,new T.IcosahedronGeometry(1,1),16),nu=Array.from({length:16},(_,i)=>new T.Vector3((i%2?1:-1)*au(.9,2.2),au(-.9,1.1),-i*.4-.5)),taille=new T.Vector3(.16,.09,.12)
  k.tick=dt=>{
    j.tick(dt);f.tick(dt);const vit=o.main?.85+Math.min(.55,score*.012):.2,t=k.time*(o.main?20:3);ailes.forEach((a,i)=>{a.rotation.z=(i?1:-1)*Math.sin(t)*.6})
    nu.forEach((p,i)=>{p.z+=vit*dt;if(p.z>.4)p.z=-6;E.mettre(i,p,taille,0xffffff)})
    if(o.main&&(prochain-=dt)<0){prochain=Math.max(1.05,1.9-score*.018);porte()}
    for(const q of [...portes]){
      const av=q.g.position.z;q.g.position.z+=vit*dt;q.g.position.x=q.x+Math.sin(k.time*1.3+q.a)*q.b;q.g.rotation.z+=dt*.4;const plan=o.main?g.position.z:ZP
      if(!q.fait&&av<plan&&q.g.position.z>=plan&&o.main){
        q.fait=true;const d=Math.hypot(g.position.x-q.g.position.x,g.position.y-q.g.position.y)
        if(d<q.r-.012){suite++;score+=1+(q.etoile&&d<.06?3:0);record=Math.max(record,suite);bruit(q.etoile&&d<.06?'bravo':'piece',.7,q.g.position.x);k.mains.sentir(o.main,.4,40);f.eclat(q.g.position,{nombre:16,couleur:q.c});if(suite%8===0){bruit('fete');dire(suite+' de suite !')}}
        else if(d<q.r+.05){suite=0;bruit('boing',.9,g.position.x);bruit('couac',.6);k.mains.sentir(o.main,1,140);f.eclat(g.position,{nombre:24,couleur:0x7cc7ff,taille:1.4})}
        else{suite=0;bruit('oups',.4)}
      }
      if(q.g.position.z>.25){q.g.removeFromParent();portes.splice(portes.indexOf(q),1)}
    }
    k.msg(o.main?score+' points · '+suite+' de suite · record '+record:'Prends l’oiseau dans ta main et passe dans les cerceaux')
  }
}

/* Menteur ! : poser ses cartes face cachée et surveiller les tics du renard et de la poule. */
function menteur(k){
  const {T}=k,P=pions(k),f=confettis(k),Y=-.46,B=['vache','cochon','canard','grenouille','chat','ours'],NOM={vache:'vaches',cochon:'cochons',canard:'canards',grenouille:'grenouilles',chat:'chats',ours:'ours'}
  meuble(k,{l:1.05,p:.66,y:Y,z:-.58,couleur:0x2fae93,bord:0xff9f6b});const pileG=k.group(k.props,0,Y,-.62)
  const J=[{nom:'Toi'},...['renard','poule'].map((b,i)=>{const s=i?1:-1,g=k.group(k.props,s*.36,-.17,-1.06);k.orb(g,b==='renard'?0xff8a3d:0xfff2dc,0,-.17,0,1).scale.set(.1,.13,.08);const t=k.group(g);bete(k,t,b,.095,true);k.fondre(g);const v=visage(k,g,0,.022,.083,.03),sueur=k.orb(g,0x6fd3ff,.085,.09,.05,.014);sueur.visible=false;g.rotation.y=-s*.35;return {nom:b==='renard'?'Renard':'Poule',b,g,v,sueur,main:[],x:s*.36}})]
  let tour=0,annonce=0,pile=[],phase='jouer',quand=0,dernier=null,mot='',fini=0
  // À plusieurs : trois chaises. Les amis prennent la place des robots; l'arbitre garde le compte des cartes.
  // Ici « 0 » est toujours moi. Sur le fil, les chaises gardent leur vrai numéro.
  const D=k.duo,ici=c=>D?(c-D.moi+3)%3:c,vrai=l=>D?(l+D.moi)%3:l,ami=l=>!!D&&l>0&&vrai(l)<D.n&&D.present(vrai(l)),chef=()=>!D||D.arbitre
  if(D){
    D.asseoir(s=>{const l=ici(s);return l===1?[.62,-1.35,Math.PI-.42]:[-.62,-1.35,Math.PI+.42]})
    for(const l of [1,2])if(vrai(l)<D.n){J[l].nom=D.nom(vrai(l));J[l].g.visible=false}else J[l].nom='Le robot'
    D.sur('carte',(b,qui)=>{const l=ici(qui);if(!chef()||tour!==l||phase!=='jouer'||fini)return;const i=J[l].main.indexOf(b);if(i<0)return;J[l].main.splice(i,1);deposer(l,b);mot=J[l].nom+' dit : '+NOM[B[annonce]]})
    D.sur('accuse',(x,qui)=>{if(chef())accuser(ici(qui))})
  }
  const publier=()=>{if(D&&chef())D.publier()}
  const buzzer=k.group(k.props,.4,Y+.02,-.36);k.disc(buzzer,0x3a2a78,0,0,0,.07,.03);const dome=k.orb(buzzer,0xff2f4e,0,.015,0,1);dome.scale.set(.056,.045,.056);k.tag(k.props,'Menteur !',.4,Y+.004,-.265,.17,.045,'#d92b57',null,true);buzzer.userData.action=()=>crier()
  function dessin(g,b){k.box(g,0xffffff,0,0,0,.08,.115,.005);k.box(g,0xffe9b8,0,0,.003,.07,.105,.001);const t=k.group(g,0,.004,.012);bete(k,t,b,.022);t.scale.z=.4;k.box(g,0x5b3df5,0,0,-.003,.076,.111,.001)}
  function ranger(){const l=P.liste,n=l.length;l.sort((a,b)=>B.indexOf(a.b)-B.indexOf(b.b)).forEach((p,i)=>{const u=i-(n-1)/2,e=Math.min(.062,.62/Math.max(1,n));p.place.set(u*e,-.35-Math.abs(u)*.003,-.4-i*.0025);p.pose.setFromEuler(new T.Euler(-.25,0,-u*.025))})}
  function donner(b){const g=k.group(k.props,0,Y+.1,-.62);dessin(g,b);const p=P.pion(g,{r:.045,ecartMax:.02,dispo:()=>tour===0&&phase==='jouer'&&!fini,prise(){bruit('papier',.7);if(b===B[annonce])bruit('hihi',.3)},depose(){if(g.position.z<-.47&&g.position.y<Y+.24||Math.hypot(g.position.x,g.position.z+.62)<.16)jouer(p)}});p.b=b}
  function neuf(){while(P.liste.length)P.enlever(P.liste[0]);const d=mix(B.flatMap(b=>[b,b,b,b]));d.slice(0,8).forEach(donner);J[1].main=d.slice(8,16);J[2].main=d.slice(16);pile=[];tour=0;annonce=Math.random()*6|0;phase='jouer';fini=0;dernier=null;mot='';if(D){tour=ici((D.tour+D.manche++)%3);quand=k.time+2}montrer();ranger();demande();publier()}
  const demande=()=>{if(tour===0)dire('À toi. Pose une carte : '+NOM[B[annonce]])}
  function montrer(){pileG.clear();pile.forEach((_,i)=>{const c=k.box(pileG,i%2?0x5b3df5:0x7b5cff,Math.sin(i*2.1)*.012,.004+i*.004,Math.cos(i*1.7)*.012,.08,.004,.115);c.rotation.y=Math.sin(i*3.3)*.4})}
  const deposer=(i,b)=>{pile.push(b);dernier={i,b,vrai:b===B[annonce],dit:B[annonce]};montrer();bruit('papier',.8);quand=k.time+(D?4.2:i?3.4:1.5);phase='doute';publier()}
  function crier(){if(chef())accuser(0);else{if(phase!=='doute'||dernier?.i===0)return;buzzer.mou=1;bruit('pouet',.8);D.demander('accuse',1)}}
  function jouer(p){const b=p.b;P.enlever(p);ranger();if(!chef()){bruit('papier',.8);phase='envoi';D.demander('carte',b);return}deposer(0,b);mot='Tu dis : '+NOM[B[annonce]]}
  function robot(){const o=J[tour],b=B[annonce],i=o.main.indexOf(b),c=i>=0&&Math.random()<.9?i:Math.random()*o.main.length|0,x=o.main.splice(c,1)[0];deposer(tour,x);const ment=x!==b;o.tic=(ment?Math.random()<.8:Math.random()<.15)?k.time+3:0;o.sueur.visible=!!o.tic;o.v.humeur(o.tic?'oh':'content',3);if(o.tic)bruit(o.b==='poule'?'couac':'couine',.6,o.x);mot=o.nom+' dit : '+NOM[b]}
  function accuser(q){
    if(phase!=='doute'||!dernier||dernier.i===q)return
    const vrai=dernier.vrai,perd=vrai?q:dernier.i;phase='montre';quand=k.time+3;buzzer.mou=1;bruit('pouet',1);const g=k.group(pileG,0,.13,.02);g.scale.setScalar(1.7);dessin(g,dernier.b);k.fondre(g)
    mot=(q?J[q].nom+' crie : Menteur ! ':'')+(vrai?'C’était vrai !':'Attrapé !')+' '+(perd?J[perd].nom+' ramasse':'Tu ramasses')+' la pile';dire(vrai?'C’était vrai !':'Menteur !');setTimeout(()=>{if(!k.alive)return;bruit(perd?(q===0?'fete':'rire'):'oups');if(perd&&q===0)f.eclat({x:J[perd].x,y:0,z:-.9},{nombre:50})},350)
    for(const o of [J[1],J[2]])o.v.humeur(o===J[perd]?'triste':'rire',2.6);J.perd=perd;J.crie=q;publier()
  }
  function suite(){
    const i=dernier.i,reste=i?J[i].main.length:P.liste.length
    if(!reste){fini=k.time+6;mot=i?J[i].nom+' n’a plus de cartes et gagne !':'Tu n’as plus de cartes : bravo !';bruit(i?'rire':'fete');if(!i)f.eclat({x:0,y:0,z:-.6},{nombre:100});dire(mot);publier();return}
    tour=(tour+1)%3;annonce=(annonce+1)%6;phase='jouer';quand=k.time+1.3;mot='';for(const o of [J[1],J[2]])o.sueur.visible=false;demande();publier()
  }
  // La table entière, numérotée en vraies chaises.
  D&&(D.manche=0)
  D?.etat(()=>({m:[0,1,2].map(c=>ici(c)?J[ici(c)].main:P.liste.map(p=>p.b)),tour:vrai(tour),annonce,pile,phase,fini:fini>0,der:dernier&&{...dernier,i:vrai(dernier.i)},perd:J.perd==null?null:vrai(J.perd),crie:J.crie==null?null:vrai(J.crie)}),(e,arrive)=>{
    const p0=phase,t0=tour,n0=pile.length
    tour=ici(e.tour);annonce=e.annonce;pile=e.pile;phase=e.phase;dernier=e.der&&{...e.der,i:ici(e.der.i)};for(const c of [0,1,2])if(ici(c))J[ici(c)].main=e.m[c]
    // Ma main : on garde les cartes déjà là, on ajoute ou retire le reste.
    const reste=[...e.m[D.moi]];for(const p of [...P.liste]){const i=reste.indexOf(p.b);if(i<0)P.enlever(p);else reste.splice(i,1)}reste.forEach(donner);ranger();montrer()
    const i=dernier?.i;for(const o of [J[1],J[2]])o.sueur.visible=false
    if(phase==='doute'){mot=i?J[i].nom+' dit : '+NOM[dernier.dit]:'Tu dis : '+NOM[dernier.dit];if(!arrive&&n0!==pile.length)bruit('papier',.8)}
    else if(phase==='montre'&&p0!=='montre'){
      const q=ici(e.crie),perd=ici(e.perd),g=k.group(pileG,0,.13,.02);g.scale.setScalar(1.7);dessin(g,dernier.b);k.fondre(g);buzzer.mou=1;bruit('pouet',1)
      mot=(q?J[q].nom+' crie : Menteur ! ':'')+(dernier.vrai?'C’était vrai !':'Attrapé !')+' '+(perd?J[perd].nom+' ramasse':'Tu ramasses')+' la pile';dire(dernier.vrai?'C’était vrai !':'Menteur !');setTimeout(()=>k.alive&&bruit(perd?'rire':'oups'),350)
    }else if(e.fini){const g=[0,1,2].find(c=>!e.m[c].length);mot=g===D.moi?'Tu n’as plus de cartes : bravo !':J[ici(g)].nom+' n’a plus de cartes et gagne !';if(!fini){bruit(g===D.moi?'fete':'rire');if(g===D.moi)f.eclat({x:0,y:0,z:-.6},{nombre:100})}}
    else if(phase==='jouer'){mot='';if(t0!==tour||p0!=='jouer')demande()}
    fini=e.fini?1e9:0;quand=k.time+(phase==='montre'?3:4.2)
  })
  if(!D||chef()&&!D.repris)neuf()
  k.tick=dt=>{
    P.tick(dt);f.tick(dt);buzzer.mou=(buzzer.mou||0)*Math.exp(-8*dt);dome.scale.y=.045*(1-buzzer.mou*.6)
    for(const o of [J[1],J[2]]){o.v.tick(dt,tour===0?premiere(k):pileG.position);o.g.position.y=-.17+Math.sin(k.time*2+o.x*9)*.008;o.g.rotation.z=o.tic>k.time?Math.sin(k.time*30)*.035:0;if(o.sueur.visible)o.sueur.position.y=.09-(k.time*.09)%.09}
    for(const h of P.mains)if(h.vue&&!h.tient){const d=Math.hypot(h.p.x-.4,h.p.z+.36);if(h.p.y>Y+.13)h.cloche=true;else if(h.cloche&&d<.09&&h.p.y<Y+.085&&h.v.y<-.15){h.cloche=false;k.mains.sentir(h,.9,80);crier()}}
    if(!chef()){/* l'arbitre mène le jeu */}
    else if(fini){if(k.time>fini||fini>1e8)neuf()}
    else if(k.time>quand){
      if(phase==='jouer'&&tour){if(!ami(tour))robot()}
      else if(phase==='doute'){if(D){const r=[1,2].filter(l=>!ami(l)&&l!==dernier.i&&J[l].main.length);if(r.length&&Math.random()<(dernier.vrai?.1:.3)){accuser(pick(r));return}}else if(dernier.i===0||Math.random()<.3){const q=dernier.i===0?1+(Math.random()*2|0):3-dernier.i;if(Math.random()<(dernier.vrai?.14:.42)&&!(J[q].main.length===0)){accuser(q);return}}suite()}
      else if(phase==='montre'){const p=J.perd;if(p)J[p].main.push(...pile);else{pile.forEach(donner);ranger()}pile=[];montrer();const vide=dernier.i?J[dernier.i].main.length===0:P.liste.length===0;if(vide)suite();else suite()}
    }
    k.msg((mot||(phase==='envoi'?'…':tour?J[tour].nom+' réfléchit…':'Pose une carte sur la pile et fais croire : '+NOM[B[annonce]].toUpperCase()))+' · '+J[1].nom+' '+J[1].main.length+' · '+J[2].nom+' '+J[2].main.length)
  }
}

/* La tirelire : planter des maisons, secouer pour faire tomber les loyers. */
function village(k){
  const {T}=k,P=pions(k),f=confettis(k),Y=-.47,LOTS=[];let argent=250000,maisons=0,fini=0,mot='Prends une maison et plante-la sur un terrain'
  meuble(k,{l:1.12,p:.74,y:Y,z:-.56,couleur:0x8fe06a,bord:0x5b8cff});const rue=k.group(k.props);k.box(rue,0x6a6f8c,0,Y+.003,-.63,1.08,.004,.07);for(let i=0;i<8;i++)k.box(rue,0xffffff,(i-3.5)*.14,Y+.006,-.63,.06,.002,.006);for(let i=0;i<8;i++){const x=(i%4-1.5)*.25,z=i<4?-.8:-.46;k.box(rue,0xe9c98f,x,Y+.004,z,.16,.006,.15);LOTS.push({x,z,p:null})}k.fondre(rue)
  const cochon=k.group(k.props,.0,Y+.05,-.24);k.orb(cochon,0xffa6c1,0,0,0,1).scale.set(.07,.055,.055);k.disc(cochon,0xff7ba6,0,-.005,.052,.018,.02).rotation.x=Math.PI/2;k.box(cochon,0x7d3a55,0,.054,0,.034,.004,.008);for(const s of [-1,1])for(const z of [-1,1])k.disc(cochon,0xffa6c1,s*.035,-.05,z*.025,.012,.03);k.fondre(cochon);const vc=visage(k,cochon,0,.02,.05,.014)
  const PRIX=[[100000,9000,0xff8f6b,1],[180000,18000,0x7bb8ff,1.35],[300000,34000,0xc79bff,1.75]],fmt=n=>Math.round(n).toLocaleString('fr-CA')+' $'
  const DRAMES=[['un hippopotame dans le bain','splash',0x9aa0b8],['un raton dans les poubelles','couine',0x6b6f80],['une vache au salon','meuh',0xffffff],['un orchestre de canards','couac',0xffd93d]]
  function boutique(n){
    const [prix,loyer,c,h]=PRIX[n],x=(n-1)*.3,g=k.group(k.props,x,Y+.05,-.34);const corps=k.group(g);corps.scale.setScalar(.8)
    k.box(corps,c,0,.035*h-.035,0,.1,.07*h,.09);k.body(corps,'cone',0xffc93c,0,.07*h-.008,0,.085,.055,.085).rotation.y=.785;k.box(corps,0x7d4a2f,0,-.015,.046,.024,.04,.003);for(let r=0;r<Math.round(h*1.5);r++)for(const s of [-1,1])k.box(corps,0xeafaff,s*.03,.02+r*.035,.046,.02,.02,.003);yeux(k,corps,0,.07*h-.035,.047,.011);k.fondre(corps,'maison'+n)
    const p=P.pion(g,{r:.07,droit:false,ecartMax:.03,prise(){bruit(p.lot?'boing':'hihi',.4,g.position.x);p.bas=0},bouge:secouer,depose});p.n=n;p.prix=prix;p.loyer=loyer;p.caisse=0;p.t=k.tag(k.props,fmt(prix),x,Y+.004,-.275,.16,.04,'#ffffff',null,true,'#2a1b4d');return p
  }
  let magasin=[0,1,2].map(boutique)
  function secouer(p,h,dt){
    // Chaque aller-retour assez vif fait tomber des sous.
    if(!p.lot)return;const v=h.v.x+h.v.y;if(Math.abs(v)>.3&&Math.sign(v)!==p.sens){p.sens=Math.sign(v);if(p.caisse>=p.loyer*.2){const s=Math.min(p.caisse,p.loyer*.6);p.caisse-=s;argent+=s;bruit('piece',.7,p.g.position.x);k.mains.sentir(h,.5,35);f.eclat(p.g.position,{nombre:7,couleur:0xffd23f,taille:1.4,haut:.2});vc.humeur('rire',.8);mot='Ding ! '+fmt(s)+' dans la tirelire'}else bruit('papier',.3)}
  }
  function depose(p){
    if(p.lot){p.place.set(p.lot.x,Y+.05,p.lot.z);if(p.drame&&p.g.position.y<Y+.1)return;return}
    const l=LOTS.find(l=>!l.p&&Math.hypot(l.x-p.g.position.x,l.z-p.g.position.z)<.115);if(!l)return
    if(argent<p.prix){mot='Pas assez de sous · secoue tes maisons !';bruit('oups',.5);vc.humeur('triste',1.5);return}
    argent-=p.prix;l.p=p;p.lot=l;p.place.set(l.x,Y+.05,l.z);p.t.removeFromParent();maisons++;bruit('bois',1,l.x);bruit('bravo',.5);f.eclat(p.place,{nombre:24});magasin[p.n]=boutique(p.n);mot='Bienvenue aux locataires !';p.drameA=k.time+au(14,30);p.bulle=k.group(k.props,l.x,Y+.2,l.z)
  }
  function drame(p){const d=pick(DRAMES);p.drame=d;mot='Oh non ! '+d[0]+' · touche la bulle';bruit(d[1],.9,p.lot.x);dire('Oh non ! Il y a '+d[0]);const b=p.bulle;k.orb(b,0xffffff,0,0,0,1).scale.set(.05,.04,.03);const t=k.group(b,0,0,.03);k.orb(t,d[2],0,0,0,.024);yeux(k,t,0,.005,.021,.008);k.fondre(b);const go=()=>{if(!p.drame)return;p.drame=null;b.clear();argent+=5000;bruit('pop');bruit('rire',.6);f.eclat(b.position,{nombre:20});mot='Merci ! Prime de 5 000 $';p.drameA=k.time+au(18,36)};b.userData.action=go}
  k.tick=dt=>{
    P.tick(dt);f.tick(dt);vc.tick(dt,premiere(k));let valeur=argent
    for(const l of LOTS){const p=l.p;if(!p)continue;valeur+=p.prix;if(!p.drame)p.caisse=Math.min(p.loyer*3,p.caisse+p.loyer*dt/4);if(!p.drame&&k.time>p.drameA)drame(p);p.bulle.position.y=Y+.19+PRIX[p.n][3]*.04+Math.sin(k.time*3+l.x*7)*.006
      const plein=p.caisse/(p.loyer*3);p.g.children[0].scale.set(.8*(1+plein*.14),.8*(1+plein*.08+(plein>.95?Math.sin(k.time*12)*.03:0)),.8*(1+plein*.14));if(p.drame&&!p.main)p.g.position.x=l.x+Math.sin(k.time*34)*.003}
    for(const h of P.mains){if(!h.vue)continue;for(const l of LOTS)if(l.p?.drame&&!h.tient&&(h.p.distanceTo(l.p.bulle.position)<.06||h.pointe.distanceTo(l.p.bulle.position)<.05)){k.mains.sentir(h,.5,40);l.p.bulle.userData.action()}}
    if(!fini&&valeur>=1e6&&maisons){fini=k.time+9;bruit('fete');f.eclat({x:0,y:0,z:-.6},{nombre:110,force:2});dire('Bravo, tu es millionnaire !');vc.humeur('rire',8)}
    k.msg((fini&&k.time<fini?'MILLIONNAIRE ! Tu peux continuer':mot)+' · tirelire '+fmt(argent)+' · fortune '+fmt(valeur))
  }
}
