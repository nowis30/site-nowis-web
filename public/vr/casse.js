// Ranger, glisser, creuser : les casse-têtes refaits pour les mains.
import {pick,mix,colors} from './kit.js'
import {jouets,visage,confettis} from './jouets.js'
import {pions,meuble,essaim,yeux,bete,BETES,borne,au,premiere} from './prises.js'
import {bruit} from './sons.js'
export function casse(k,id){return {'candy-crush':berlingots,tetris:briques,'sliding-puzzle':grimaces,sudoku:nuages,minesweeper:mouffettes,solitaire:pyramide}[id](k)}

/* Berlingots : échanger deux bonbons à la main; un pot gourmand avale les trios. */
function berlingots(k){
  const {T}=k,P=pions(k),f=confettis(k),N=6,S=.086,Y=-.45,Z=-.5
  meuble(k,{l:.66,p:.62,y:Y-.01,z:Z,couleur:0xfff0fa,bord:0xb76bff})
  const C=[0xff4d6d,0xffc93c,0x3ddc97,0x3fa9ff,0xb76bff]
  const pot=k.group(k.props,0,-.28,-1.02);k.body(pot,'bol',0x7fe0e8,0,.05,0,.2,.2,.18);k.body(pot,'cerceau',0xffffff,0,.05,0,.2,.18,.2).rotation.x=Math.PI/2
  const v=visage(k,pot,0,-.02,.17,.045),lieu=(i,c)=>new T.Vector3((i-(N-1)/2)*S,Y+.03,Z+(c-(N-1)/2)*S)
  let A=[],score=0,manges=0,attente=0,indice=0,occupe=false
  function bonbon(c,r){
    const t=Math.random()*5|0,g=k.group(k.props);g.position.copy(lieu(c,r)).add({x:0,y:.35+au(0,.1),z:-.05})
    const s=.03,col=C[t]
    if(t===0){k.orb(g,col,0,0,0,s);for(const i of [-1,1])k.body(g,'cone',0xffffff,i*s*1.3,0,0,s*.6,s*.8,s*.6).rotation.z=i*Math.PI/2}
    if(t===1){k.disc(g,col,0,0,0,s*1.15,s*.9);k.disc(g,0xffffff,0,s*.46,0,s*.6,s*.05)}
    if(t===2)k.body(g,'gem',col,0,0,0,s*1.25,s*1.2,s*1.25)
    if(t===3){k.box(g,col,0,0,0,s*1.8,s*1.5,s*1.8);k.box(g,0xffffff,0,0,0,s*.5,s*1.54,s*1.84)}
    if(t===4){for(const i of [-1,1])k.orb(g,col,i*s*.45,0,-s*.3,s*.72);k.body(g,'cone',col,0,0,s*.45,s*1.02,s*1.5,s*.7).rotation.x=Math.PI/2}
    yeux(k,g,0,s*.95,s*.3,s*.36);k.fondre(g,'bonbon'+t)
    const b=P.pion(g,{r:.036,droit:true,ecartMax:.012,prise(){bruit('hihi',.3,g.position.x);indice=k.time},depose});b.t=t;b.c=c;b.l=r;b.place.copy(lieu(c,r));b.dispo=()=>!occupe;return b
  }
  const at=(c,r)=>c>=0&&c<N&&r>=0&&r<N?A[r*N+c]:null
  const poser=(b,c,r)=>{b.c=c;b.l=r;b.place.copy(lieu(c,r));A[r*N+c]=b}
  function trios(){
    const s=new Set()
    for(let r=0;r<N;r++)for(let c=0;c<N;c++)for(const [x,y] of [[1,0],[0,1]]){const l=[0,1,2].map(i=>at(c+x*i,r+y*i));if(l.every(b=>b&&b.t===l[0]?.t))l.forEach(b=>s.add(b))}
    return s
  }
  const echanger=(a,b)=>{const [c,r]=[a.c,a.l];poser(a,b.c,b.l);poser(b,c,r)}
  function possible(){for(const a of A)for(const [x,y] of [[1,0],[0,1]]){const b=at(a.c+x,a.l+y);if(!b)continue;echanger(a,b);const ok=trios().size;echanger(a,b);if(ok)return [a,b]}return null}
  function depose(b){
    let pres=null,d=S*.75;for(const a of A)if(a!==b){const e=Math.hypot(b.g.position.x-a.place.x,b.g.position.z-a.place.z);if(e<d&&Math.abs(a.c-b.c)+Math.abs(a.l-b.l)===1){d=e;pres=a}}
    if(!pres){bruit('boing',.25);return}
    echanger(b,pres)
    if(trios().size){occupe=true;attente=k.time+.22}else{const x=pres;setTimeout(()=>{if(k.alive&&!occupe){echanger(b,x);bruit('oups',.4);v.humeur('triste',.8)}},260)}
  }
  function avaler(){
    const s=trios()
    if(!s.size){occupe=false;if(!possible())melanger();return}
    for(const b of s){A[b.l*N+b.c]=null;b.fixe=true;b.vite=7;b.place.copy(pot.position).add({x:0,y:.12,z:0});b.mange=k.time+.42;f.eclat(b.g.position,{nombre:4,couleur:C[b.t],force:.7})}
    score+=s.size*(s.size>3?20:10);manges+=s.size;bruit(s.size>3?'fete':'bravo',.5);v.humeur('rire',1);for(const h of P.mains)if(h.vue)k.mains.vibrer(h,.4,50)
    if(Math.floor(manges/24)!==Math.floor((manges-s.size)/24))setTimeout(()=>{if(k.alive){bruit('prout',.7);v.humeur('oh',1.2)}},700)
    for(let c=0;c<N;c++){const col=[];for(let r=N-1;r>=0;r--)if(at(c,r))col.push(at(c,r));let r=N-1;for(const b of col)poser(b,c,r--);for(;r>=0;r--)A[r*N+c]=bonbon(c,r)}
    attente=k.time+.6
  }
  function melanger(){do{const l=mix(A);l.forEach((b,i)=>poser(b,i%N,i/N|0))}while(trios().size||!possible());bruit('zip')}
  for(let i=0;i<36;i++)A.push(bonbon(i%N,i/N|0))
  melanger()
  k.tick=dt=>{
    P.tick(dt);f.tick(dt);v.tick(dt,premiere(k))
    for(const b of [...P.liste])if(b.mange&&k.time>b.mange){bruit('pop',.4,0);P.enlever(b)}
    if(occupe&&k.time>attente)avaler()
    const x=pot.scale.x,g=1+(manges%24)/90;pot.scale.setScalar(x+(g-x)*dt*4)
    // Sans idée depuis un moment, deux bonbons font signe.
    if(!occupe&&k.time-indice>7){const p=possible();if(p)for(const b of p)b.g.rotation.y=Math.sin(k.time*9)*.5;if(k.time-indice>9)indice=k.time}
    k.msg('Prends un bonbon et pose-le sur son voisin : trois pareils, miam ! · '+score+' points')
  }
}

/* Les briques dansent : tenir la pièce, la tourner au poignet, l'enfoncer dans le mur. */
function briques(k){
  const {T}=k,P=pions(k),f=confettis(k),W=8,H=10,S=.05,Z=-.66,BAS=-.42
  meuble(k,{l:1.1,p:.34,y:-.46,z:-.5,couleur:0xffd6ec,bord:0x5b8cff})
  const cadre=k.group(k.props,0,BAS,Z);for(const s of [-1,1])k.box(cadre,0x5b3df5,s*(W*S/2+.014),H*S/2,0,.024,H*S+.05,.07);k.box(cadre,0x5b3df5,0,-.016,0,W*S+.052,.028,.07);k.box(cadre,0xe9e2ff,0,H*S/2,-.032,W*S,H*S,.006)
  for(let i=1;i<W;i++)k.box(cadre,0xcfc3ff,(i-W/2)*S,H*S/2,-.028,.002,H*S,.002);k.fondre(cadre)
  const juge=k.group(k.props,.31,BAS+H*S-.04,Z);k.orb(juge,0xffd23f,0,0,0,.07);const v=visage(k,juge,0,.005,.062,.026)
  const F=[[[0,0],[1,0],[2,0],[3,0]],[[0,0],[1,0],[0,1],[1,1]],[[0,0],[1,0],[2,0],[1,1]],[[0,0],[1,0],[2,0],[0,1]],[[0,0],[1,0],[2,0],[2,1]],[[0,0],[1,0],[1,1],[2,1]],[[1,0],[2,0],[0,1],[1,1]]]
  const C=[0x33c1ff,0xffd23f,0xb76bff,0xff9f43,0x4d7cff,0x35d07f,0xff4d6d]
  const mur=Array(W*H).fill(null),cubes=essaim(k,new T.BoxGeometry(1,1,1),W*H),ombre=essaim(k,new T.BoxGeometry(1,1,1),4),pos=new T.Vector3()
  const lieu=(c,r)=>pos.set((c-(W-1)/2)*S,BAS+(r+.5)*S,Z)
  let lignes=0,score=0,chute=null,effondre=0,flash=0
  const dessiner=()=>mur.forEach((c,i)=>c==null?cubes.cacher(i):cubes.mettre(i,lieu(i%W,i/W|0),S*.94,c))
  dessiner()
  const tourner=(f,n)=>{let l=f.map(p=>[...p]);for(let i=0;i<n;i++)l=l.map(([x,y])=>[-y,x]);const mx=Math.min(...l.map(p=>p[0])),my=Math.min(...l.map(p=>p[1]));return l.map(([x,y])=>[x-mx,y-my])}
  const bacs=[-.42,.42,-.42];let suivante=0
  function piece(i){
    const t=Math.random()*7|0,cote=i%2?1:-1,g=k.group(k.props,cote*(i>1?.4:.42),-.4+(i>1?.17:0),-.44),cx=(Math.max(...F[t].map(p=>p[0]))+1)/2,cy=(Math.max(...F[t].map(p=>p[1]))+1)/2
    for(const [x,y] of F[t])k.box(g,C[t],(x+.5-cx)*S,(y+.5-cy)*S,0,S*.94,S*.94,S*.94)
    yeux(k,g,0,cy>1?S*.1:0,S*.48,.013);k.fondre(g,'brique'+t)
    const p=P.pion(g,{r:.07,ecartMax:.03,prise(){bruit(pick(['hihi','couine','pouet']),.4,g.position.x)},bouge:viser,depose:lancer});p.t=t;p.n=i;return p
  }
  for(let i=0;i<4;i++)piece(i)
  const ax=new T.Vector3()
  function plan(p){
    const q=p.g.position;if(Math.abs(q.z-Z)>.15||Math.abs(q.x)>W*S/2+.06||q.y<BAS-.02||q.y>BAS+H*S+.2)return null
    ax.set(1,0,0).applyQuaternion(p.g.quaternion);const n=((Math.round(Math.atan2(ax.y,ax.x)/(Math.PI/2))%4)+4)%4,l=tourner(F[p.t],n),w=Math.max(...l.map(a=>a[0]))+1
    const c=borne(Math.round(q.x/S+W/2-w/2),0,W-w),libre=r=>l.every(([x,y])=>r+y>=0&&(r+y>=H||mur[(r+y)*W+c+x]==null))
    let r=H;while(libre(r-1))r--
    return {l,c,r}
  }
  function viser(p,h){
    const a=plan(p),cle=a&&a.c+'/'+a.r+'/'+a.l.join();if(cle!==p.cle){p.cle=cle;if(a)k.mains.sentir(h,.18,16,'effleure')}
    for(let i=0;i<4;i++)if(a&&a.r+a.l[i][1]<H)ombre.mettre(i,lieu(a.c+a.l[i][0],a.r+a.l[i][1]),S*.6,0xffffff);else ombre.cacher(i)
  }
  function lancer(p,h){
    for(let i=0;i<4;i++)ombre.cacher(i)
    const a=plan(p);if(!a)return
    if(a.l.some(([,y])=>a.r+y>=H)){effondre=k.time+1.6;bruit('oups');v.humeur('oh',1.6);for(let i=0;i<W*H;i++)if(mur[i]!=null)f.eclat(lieu(i%W,i/W|0),{nombre:1,couleur:mur[i],taille:2.4,force:1.8});mur.fill(null);dessiner();P.enlever(p);piece(p.n);setTimeout(()=>k.alive&&bruit('prout'),500);return}
    const w=(Math.max(...a.l.map(x=>x[0]))+1)/2,hh=(Math.max(...a.l.map(x=>x[1]))+1)/2;p.fixe=true;p.vite=16
    lieu(0,0);p.place.set((a.c+w-W/2)*S,BAS+(a.r+hh)*S,Z);p.pose.setFromAxisAngle(ax.set(0,0,1),Math.round(Math.atan2(...(()=>{const e=new T.Vector3(1,0,0).applyQuaternion(p.g.quaternion);return [e.y,e.x]})())/(Math.PI/2))*Math.PI/2);p.a=a;p.fini=k.time+.24;p.h=h
  }
  k.tick=dt=>{
    P.tick(dt);f.tick(dt);v.tick(dt,premiere(k))
    for(const p of [...P.liste])if(p.fini&&k.time>p.fini){
      for(const [x,y] of p.a.l)mur[(p.a.r+y)*W+p.a.c+x]=C[p.t]
      bruit('bois',.8,p.g.position.x);if(p.h)k.mains.sentir(p.h,.6,50);P.enlever(p);piece(p.n);score+=4
      const pleines=[];for(let r=0;r<H;r++)if(mur.slice(r*W,r*W+W).every(c=>c!=null))pleines.push(r)
      if(pleines.length){for(const r of pleines)for(let c=0;c<W;c++)f.eclat(lieu(c,r),{nombre:4,couleur:mur[r*W+c]});for(const r of pleines.reverse()){mur.splice(r*W,W);mur.push(...Array(W).fill(null))}lignes+=pleines.length;score+=[0,40,100,200,400][pleines.length];bruit(pleines.length>1?'fete':'bravo');v.humeur('rire',2);if(p.h)k.mains.sentir(p.h,.9,120)}
      dessiner()
    }
    juge.rotation.z=Math.sin(k.time*2.4)*.12
    k.msg(k.time<effondre?'Badaboum ! On recommence le mur':'Prends une brique, tourne-la et lâche-la devant le mur · '+lignes+(lignes>1?' lignes · ':' ligne · ')+score+' points')
  }
}

/* Tout glisse : pousser les tuiles du doigt; le portrait grimace tant que c'est mêlé. */
function grimaces(k){
  const {T}=k,f=confettis(k),Y=-.44,Z=-.5,mains=k.mains?.cotes||[]
  meuble(k,{l:.72,p:.66,y:Y-.02,z:Z,couleur:0x9be8dd,bord:0x5b8cff})
  let n=3,S=.17,A=[],coups=0,gagne=0,tuiles=[]
  const plateau=k.group(k.props),tete=k.group(k.props,0,-.02,-1.12);k.orb(tete,0xffa94d,0,0,0,.17);for(const s of [-1,1])k.orb(tete,0xffa94d,s*.12,.14,-.02,.06);k.fondre(tete);const v=visage(k,tete,0,.02,.15,.058)
  const lieu=i=>new T.Vector3((i%n-(n-1)/2)*S,Y+.02,Z+((i/n|0)-(n-1)/2)*S)
  const voisin=(a,b)=>Math.abs(a%n-b%n)+Math.abs((a/n|0)-(b/n|0))===1
  function bouger(t,h){const i=A.indexOf(t.v),z=A.indexOf(0);if(!voisin(i,z)||gagne)return false;A[z]=t.v;A[i]=0;t.but.copy(lieu(z));coups++;bruit('bois',.5,t.g.position.x);if(h)k.mains.sentir(h,.5,35);etat();return true}
  const bons=()=>A.filter((x,i)=>x&&x===i+1).length
  function etat(){const b=bons();if(b===n*n-1){gagne=k.time+4;bruit('fete');v.humeur('rire');f.eclat(tete.position,{nombre:80});for(const t of tuiles)t.saute=k.time+t.v*.07}else v.humeur(b>n*n/2?'content':b>1?'oh':'triste')}
  function neuf(){
    plateau.clear();tuiles=[];coups=0;gagne=0;S=.52/n;k.box(plateau,0x3c63c9,0,Y-.004,Z,.56,.012,.56)
    A=Array.from({length:n*n},(_,i)=>(i+1)%(n*n));for(let j=0,prec=-1;j<60*n;j++){const z=A.indexOf(0),l=[z-1,z+1,z-n,z+n].filter(i=>i>=0&&i<n*n&&voisin(i,z)&&i!==prec),i=pick(l);A[z]=A[i];A[i]=0;prec=z}
    A.forEach((x,i)=>{if(!x)return;const g=k.group(plateau);g.position.copy(lieu(i));const c=colors[(x-1)/n|0];k.box(g,c,0,0,0,S*.94,.036,S*.94);k.box(g,0xffffff,0,.019,0,S*.74,.002,S*.74);k.fondre(g);k.tag(g,x,0,.022,0,S*.6,S*.6,'#ffffff',null,true,'#3a2a78');const t={g,v:x,but:lieu(i),pousse:null,saute:0};g.userData.jouet=true;g.userData.action=()=>bouger(t);tuiles.push(t)});etat()
  }
  neuf()
  k.tag(k.props,'Plus difficile / plus facile',0,Y-.03,-.14,.4,.05,'#3c63c9',()=>{n=n===3?4:3;neuf()})
  const d=new T.Vector3()
  k.tick=dt=>{
    f.tick(dt);v.tick(dt,premiere(k));tete.rotation.z=Math.sin(k.time*1.5)*.06
    for(const t of tuiles){
      if(t.saute&&k.time>t.saute){const u=(k.time-t.saute)*3;t.g.position.y=Y+.02+Math.max(0,Math.sin(Math.min(u,3.14)))*.06}
      let tenue=null
      for(const h of mains){
        if(!h.vue||h.tient)continue
        const p=h.pointe;h.glisse??=null
        const dessus=Math.abs(p.x-t.g.position.x)<S*.5&&Math.abs(p.z-t.g.position.z)<S*.5&&p.y<Y+.062&&p.y>Y-.05
        if(!h.glisse&&dessus&&!h.retenu){h.glisse=t;h.d0=p.clone();h.g0=t.g.position.clone();k.mains.sentir(h,.2,20,'effleure')}
        if(h.glisse===t){
          if(p.y>Y+.09||gagne){h.glisse=null;continue}
          tenue=h;const i=A.indexOf(t.v),z=A.indexOf(0);h.occupe=true
          if(voisin(i,z)){d.copy(lieu(z)).sub(lieu(i));const l=d.length();d.divideScalar(l);const u=borne((p.x-h.d0.x)*d.x+(p.z-h.d0.z)*d.z,0,l);t.g.position.copy(h.g0).addScaledVector(d,u);if(Math.floor(u/.018)!==h.cran){h.cran=Math.floor(u/.018);k.mains.vibrer(h,.16,12)}if(u>l*.5){h.glisse=null;bouger(t,h);h.d0.copy(p);h.retenu=true}}
        }
      }
      if(!tenue)t.g.position.lerp(d.copy(t.but).setY(t.g.position.y),Math.min(1,dt*14))
    }
    for(const h of mains)if(h.vue&&h.retenu&&(h.pointe.y>Y+.075||!tuiles.some(t=>Math.abs(h.pointe.x-t.g.position.x)<S*.5&&Math.abs(h.pointe.z-t.g.position.z)<S*.5)))h.retenu=false
    if(gagne&&k.time>gagne)neuf()
    k.msg(gagne?'Bravo ! Le chat sourit · '+coups+' coups':'Pousse les tuiles du doigt, de 1 à '+(n*n-1)+' · '+bons()+' à leur place')
  }
}

/* Neuf nuages : poser des animaux (ou des chiffres) dans les trous. */
function nuages(k){
  const {T}=k,P=pions(k),f=confettis(k),Y=-.45,Z=-.56
  meuble(k,{l:1,p:.78,y:Y-.01,z:-.5,couleur:0xd7f0ff,bord:0x9b7bff})
  const plateau=k.group(k.props),N4=['vache','grenouille','cochon','canard']
  let n=4,S,A,trous,juste=0,fini=0,sourire
  const lieu=i=>new T.Vector3((i%n-(n-1)/2)*S,Y+.012,Z+((i/n|0)-(n-1)/2)*S)
  const bloc=i=>{const b=Math.sqrt(n);return ((i/n|0)/b|0)*b+((i%n)/b|0)}
  const lies=(i,j)=>i!==j&&(i%n===j%n||(i/n|0)===(j/n|0)||bloc(i)===bloc(j))
  function chose(p,v,s){const g=k.group(p);if(n===4)bete(k,g,N4[v-1],s);else{k.box(g,colors[(v-1)%6],0,0,0,s*1.7,s*.9,s*1.7);k.tag(g,v,0,s*.47,0,s*1.5,s*1.5,'#00000000',null,true,'#1b1030')}return g}
  function neuf(){
    while(P.liste.length)P.enlever(P.liste[0]);plateau.clear();fini=0;S=n===4?.13:.058
    const b=Math.sqrt(n),ordre=()=>mix(Array.from({length:b},(_,i)=>i)).flatMap(a=>mix(Array.from({length:b},(_,i)=>a*b+i))),R=ordre(),Co=ordre(),num=mix(Array.from({length:n},(_,i)=>i+1))
    A=Array.from({length:n*n},(_,i)=>num[(Co[i%n]+b*R[i/n|0]+Math.floor(R[i/n|0]/b))%n]);trous=new Set()
    // On n'enlève que ce qui se déduit d'un seul coup d'œil : toujours une seule réponse.
    for(const i of mix(A.map((_,i)=>i)))if(new Set(A.filter((_,j)=>!trous.has(j)&&lies(i,j))).size===n-1&&trous.size<(n===4?8:36))trous.add(i)
    A.forEach((v,i)=>{const p=lieu(i);k.box(plateau,(bloc(i)+(bloc(i)/b|0)*(b%2?0:1))%2?0xffffff:0xe3d9ff,p.x,Y,p.z,S*.95,.016,S*.95);if(!trous.has(i)){const g=chose(plateau,v,n===4?.04:.024);g.position.copy(p).add({x:0,y:n===4?.036:.012,z:0});if(n===4)g.rotation.x=-.7}})
    k.batch(plateau,o=>o.parent===plateau)
    for(let v=1;v<=n;v++){const g=chose(k.props,v,n===4?.046:.027);g.position.set((v-(n+1)/2)*(n===4?.17:.09),Y+(n===4?.05:.02),-.18);if(n===4)g.rotation.x=-.5;P.pion(g,{r:n===4?.06:.036,droit:true,ecartMax:.02,prise(){bruit(n===4?BETES[N4[v-1]][0]:'clic',.5,g.position.x)},bouge(p,h){const c=cible(g.position);if(c!==p.c){p.c=c;if(c>=0)k.mains.sentir(h,.2,16,'effleure')}},depose:p=>poser(p,v)})}
  }
  const cible=p=>{let m=-1,d=S*.7;for(const i of trous){const q=lieu(i),e=Math.hypot(p.x-q.x,p.z-q.z);if(e<d&&p.y<Y+.2){d=e;m=i}}return m}
  function poser(p,v){
    const i=cible(p.g.position);if(i<0)return
    if(A[i]!==v){bruit('boing',.6,p.g.position.x);sourire.humeur('triste',1);return}
    trous.delete(i);juste++;const q=lieu(i),g=chose(plateau,v,n===4?.04:.024);g.position.copy(q).add({x:0,y:n===4?.036:.012,z:0});if(n===4)g.rotation.x=-.7;p.g.position.copy(p.place).add({x:0,y:-.1,z:0});bruit('pop',.6,q.x);bruit(trous.size?'piece':'fete');sourire.humeur('rire',1);f.eclat(g.position,{nombre:trous.size?10:80});if(!trous.size)fini=k.time+4
  }
  const nuage=k.group(k.props,0,.0,-1.2);for(const [x,y,r] of [[-.13,0,.1],[0,.04,.14],[.13,0,.1],[0,-.03,.12]])k.orb(nuage,0xffffff,x,y,0,r);k.fondre(nuage);sourire=visage(k,nuage,0,.03,.135,.04)
  neuf()
  k.tag(k.props,'Animaux / chiffres',.0,Y-.05,-.09,.32,.05,'#5a3fb0',()=>{n=n===4?9:4;neuf()})
  k.tick=dt=>{P.tick(dt);f.tick(dt);sourire.tick(dt,premiere(k));nuage.position.y=Math.sin(k.time)*.02;if(fini&&k.time>fini)neuf();k.msg(fini?'Bravo ! Tout est à sa place':(n===4?'Un seul de chaque animal par ligne, colonne et coin':'Un seul de chaque chiffre par ligne, colonne et carré')+' · reste '+trous.size)}
}

/* La mouffette dort : creuser à la petite pelle, planter des drapeaux. */
function mouffettes(k){
  const {T}=k,j=jouets(k),f=confettis(k),N=7,S=.088,Y=-.46,Z=-.55,M=7
  j.table({l:1.06,p:.72,y:Y-.03,z:-.5,couleur:0x8a5a3c,bord:0x5f3d28});const jardin=k.group(k.props)
  const pg=k.group(k.props,.44,Y+.03,-.3);k.body(pg,'capsule',0xffd23f,0,0,.04,.013,.03,.013).rotation.x=Math.PI/2;k.disc(pg,0xc98a4b,0,0,-.04,.009,.12).rotation.x=Math.PI/2;k.box(pg,0x7fb7ff,0,0,-.13,.05,.012,.08);k.body(pg,'cone',0x7fb7ff,0,0,-.185,.027,.04,.007).rotation.x=-Math.PI/2
  const pelle=j.jouet(pg,{demi:[.04,.03,.12],outil:true,nom:'metal',portee:.09,place:{p:new T.Vector3()}})
  let A,vus,drap,vies,fini,dug,cases=[];const nuees=[],bout=new T.Vector3()
  const lieu=i=>new T.Vector3((i%N-(N-1)/2)*S,Y,Z+((i/N|0)-(N-1)/2)*S),autour=i=>{const l=[];for(let y=-1;y<2;y++)for(let x=-1;x<2;x++){const c=i%N+x,r=(i/N|0)+y;if((x||y)&&c>=0&&c<N&&r>=0&&r<N)l.push(r*N+c)}return l}
  function drapeau(p){const g=k.group(p);k.disc(g,0xffffff,0,.035,0,.004,.07);k.box(g,0xff3860,.018,.056,0,.034,.024,.004);k.orb(g,0xffd23f,0,.072,0,.006);return k.fondre(g,'drapeau')}
  function reserve(){for(let i=j.liste.filter(o=>o.drap).length;i<3;i++){const g=k.group(k.props,-.46+i*.05,Y+.0,-.26-i*.03),d=drapeau(g);d.position.y=-.035;const o=j.jouet(g,{demi:[.02,.035,.012],masse:.03,nom:'plastique',portee:.075,fondre:false,lache:()=>{o.pose=true}});o.drap=true}}
  function neuf(){
    jardin.clear();cases=[];A=Array(N*N).fill(0);vus=new Set();drap=new Map();vies=3;fini=0;dug=false
    for(let i=0;i<N*N;i++){const p=lieu(i),g=k.group(jardin,p.x,p.y,p.z);const h=k.box(g,(i%N+(i/N|0))%2?0x7ed957:0x6cc94a,0,0,0,S*.96,.03,S*.96);h.userData.action=()=>creuser(i);cases.push({g,h})}
    reserve()
  }
  function creuser(i,h,suite){
    if(fini||vus.has(i)||drap.has(i))return
    if(!dug){dug=true;mix(A.map((_,j)=>j).filter(j=>j!==i&&!autour(i).includes(j))).slice(0,M).forEach(j=>{A[j]=-1});A.forEach((v,j)=>{if(!v)A[j]=autour(j).filter(x=>A[x]<0).length})}
    vus.add(i);const {g,h:t}=cases[i];t.removeFromParent();k.box(g,0xb57a4d,0,-.012,0,S*.94,.008,S*.94)
    if(A[i]<0){
      const m=k.group(g,0,.015,0);k.orb(m,0x2b2433,0,0,0,1).scale.set(.034,.026,.03);k.box(m,0xffffff,0,.022,0,.01,.008,.05);k.orb(m,0x2b2433,0,.036,-.03,1).scale.set(.014,.034,.014);k.orb(m,0xffffff,0,.06,-.032,.01);yeux(k,m,0,.012,.027,.009);k.fondre(m,'mouffette')
      vies--;bruit('prout',1,g.position.x);setTimeout(()=>k.alive&&bruit('eternue',.7),500);f.eclat(g.position,{nombre:40,couleur:0x9be15d,taille:2,force:.9});if(h)k.mains.sentir(h,1,220);if(!vies){fini=k.time+4;bruit('oups')}
      return
    }
    if(!suite){bruit('carton',.6,g.position.x);if(h)k.mains.sentir(h,.5,45)}
    f.eclat(g.position,{nombre:suite?1:7,couleur:0x8a5a3c,force:.6})
    if(A[i])k.tag(g,A[i],0,-.006,0,S*.7,S*.7,'#00000000',null,true,['','#1457d9','#0c8a45','#d92b2b','#7a2be2','#a85b00','#a85b00','#a85b00','#a85b00'][A[i]]);else{k.orb(g,pick([0xff8fb8,0xffd23f,0xffffff]),0,.0,0,.01);autour(i).forEach(x=>creuser(x,null,true))}
    if(vus.size-A.filter((v,x)=>v<0&&vus.has(x)).length===N*N-M){fini=k.time+5;bruit('fete');f.eclat({x:0,y:-.2,z:Z},{nombre:90});A.forEach((v,x)=>{if(v<0&&!vus.has(x)){const c=cases[x].g;k.orb(c,0xffd23f,0,.03,0,.018);for(let q=0;q<6;q++)k.orb(c,0xff8fb8,Math.cos(q*1.047)*.024,.03,Math.sin(q*1.047)*.024,.013)}})}
  }
  neuf()
  k.tick=dt=>{
    j.tick(dt);f.tick(dt)
    if(pelle.main){
      bout.set(0,0,-.19).applyQuaternion(pg.quaternion).add(pg.position);const i=Math.round(bout.x/S+(N-1)/2)+N*Math.round((bout.z-Z)/S+(N-1)/2),dedans=Math.abs(bout.x)<N*S/2&&Math.abs(bout.z-Z)<N*S/2
      if(dedans&&bout.y<Y+.018&&pelle.haut){pelle.haut=false;creuser(i,pelle.main)}else if(bout.y>Y+.04)pelle.haut=true
    }
    for(const o of [...j.liste])if(o.drap&&o.pose&&!o.main){const p=o.g.position,c=Math.round(p.x/S+(N-1)/2),r=Math.round((p.z-Z)/S+(N-1)/2),i=r*N+c;o.pose=false;if(c>=0&&c<N&&r>=0&&r<N&&p.y<Y+.17&&!vus.has(i)&&!drap.has(i)){j.enlever(o);const d=drapeau(cases[i].g);d.position.y=.012;drap.set(i,d);bruit('pop',.5,p.x);reserve()}}
    // Un drapeau planté se reprend comme il s'est posé.
    for(const h of j.mains)if(h.vue&&h.ferme&&!h.plante&&!h.tient)for(const [i,d] of drap)if(h.p.distanceTo(bout.copy(lieu(i)).setY(Y+.05))<.05){d.removeFromParent();drap.delete(i);bruit('prendre',.5,h.p.x);k.mains.sentir(h,.4,30);break}
    for(const h of j.mains)h.plante=h.ferme
    if(fini&&k.time>fini)neuf()
    k.msg(fini?(vies?'Bravo ! Les mouffettes dorment encore':'Ça pue ! On change de jardin'):'Creuse à la pelle, évite les '+M+' mouffettes · '+'♥'.repeat(vies)+' · le chiffre dit combien il y en a autour')
  }
}

/* Thé au jardin : une carte sur l'autre, pour faire 13. */
function pyramide(k){
  const {T}=k,P=pions(k),f=confettis(k),Y=-.45
  meuble(k,{l:1.06,p:.78,y:Y-.01,z:-.52,couleur:0xbfeecb,bord:0xff9f6b})
  let cartes=[],pioche=[],talon=[],faits=0,fini=0
  const val=c=>c%13+1,nom=c=>['A',2,3,4,5,6,7,8,9,10,'V','D','R'][c%13],posTalon=new T.Vector3(.1,Y+.01,-.2)
  function carte(id,p,i){
    const g=k.group(k.props,0,Y+.3,-1),rouge=id<26;k.box(g,0xffffff,0,0,0,.092,.006,.124);k.box(g,rouge?0xffc7d1:0xc9d4ff,0,.0035,0,.082,.001,.114);k.fondre(g,'carte'+rouge)
    k.tag(g,nom(id),0,.0045,-.026,.062,.052,'#00000000',null,true,rouge?'#c21246':'#26348f');k.tag(g,val(id)>10?'vaut '+val(id):['♥','♦','♣','♠'][id/13|0],0,.0045,.03,.07,.036,'#00000000',null,true,rouge?'#c21246':'#26348f')
    const c=P.pion(g,{r:.05,droit:true,ecartMax:.03,place:p,dispo:libre,prise:pris,bouge(c,h){const d=dessous(c);if(d!==c.sur){c.sur=d;if(d)k.mains.sentir(h,val(d.id)+val(id)===13?.5:.12,20)}},depose});c.id=id;c.i=i;return c
  }
  const libre=c=>c.i<0?c===talon.at(-1):!fini&&!cartes[c.a]&&!cartes[c.b]
  const dessous=c=>P.liste.find(o=>o!==c&&!o.parti&&libre(o)&&Math.hypot(o.g.position.x-c.g.position.x,o.g.position.z-c.g.position.z)<.06)
  function partir(c){c.parti=true;c.fixe=true;if(c.i<0)talon.splice(talon.indexOf(c),1);else{cartes[c.i]=null;faits++}c.place.set(c.g.position.x+au(-.3,.3),.6,-1.3);c.vite=4;c.fin=k.time+.7}
  function pris(c){bruit('papier',.7,c.g.position.x);if(val(c.id)===13){P.lacher(c.main);partir(c);bruit('trompette',.5);f.eclat(c.g.position,{nombre:20,couleur:0xffd23f});verifier()}}
  function depose(c){if(c.parti)return;const d=dessous(c);if(d&&val(d.id)+val(c.id)===13){partir(c);partir(d);bruit('bravo');f.eclat(d.g.position,{nombre:18});verifier()}else bruit(d?'boing':'papier',.4)}
  function verifier(){if(faits===28){fini=k.time+5;bruit('fete');f.eclat({x:0,y:-.1,z:-.6},{nombre:90})}}
  function neuf(){
    while(P.liste.length)P.enlever(P.liste[0]);const t=mix(Array.from({length:52},(_,i)=>i));pioche=t.splice(28);talon=[];faits=0;fini=0;cartes=[];let i=0
    for(let r=0;r<7;r++)for(let c=0;c<=r;c++,i++){const x=carte(t[i],new T.Vector3((c-r/2)*.106,Y+.008+r*.0075,-.82+r*.066),i);x.a=r<6?i+r+1:-1;x.b=r<6?i+r+2:-1;cartes.push(x)}
  }
  const paquet=k.group(k.props,-.1,Y+.02,-.2);k.box(paquet,0xffffff,0,0,0,.092,.03,.124);k.box(paquet,0xff7ab8,0,.0155,0,.08,.002,.11);k.fondre(paquet);yeux(k,paquet,0,.02,0,.018)
  paquet.userData.action=()=>{
    if(!pioche.length){if(!talon.length)return;pioche=talon.map(c=>c.id).reverse();for(const c of [...talon])P.enlever(c);talon=[];bruit('zip');return}
    const c=carte(pioche.pop(),posTalon.clone(),-1);c.g.position.copy(paquet.position);c.place.y+=talon.length*.0015;talon.push(c);bruit('papier',.6)
  }
  neuf();k.tag(k.props,'Nouvelle pyramide',.38,Y+.005,-.2,.22,.05,'#d9566f',neuf,true)
  k.tick=dt=>{P.tick(dt);f.tick(dt);for(const c of [...P.liste])if(c.fin&&k.time>c.fin)P.enlever(c);if(fini&&k.time>fini)neuf();paquet.rotation.z=Math.sin(k.time*2)*.02
    k.msg(fini?'Pyramide terminée, bravo !':'Pose une carte sur une autre pour faire 13 · le roi part tout seul · '+faits+' / 28')}
}
