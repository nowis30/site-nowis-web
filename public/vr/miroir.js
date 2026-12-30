// Regarder une partie sans y toucher. Le casque de l'hôte photographie sa table et n'envoie que ce qui change;
// celui qui regarde reçoit des formes et des positions, jamais les règles : il n'y a rien à toucher chez lui.
import {souder} from './kit.js'
export const PAS=125,PAR_PAQUET=5
const FORMES={BoxGeometry:6,SphereGeometry:7,CylinderGeometry:8,ConeGeometry:7,CapsuleGeometry:4,TorusGeometry:5,CircleGeometry:4,IcosahedronGeometry:2,OctahedronGeometry:2,PlaneGeometry:4}
const SEUIL=[2,2,2,6,6,6,6,8,8,8]

// ---------- Tasser et déplier ----------
const flux=async(b,F,max=Infinity)=>{
  const r=new Blob([b]).stream().pipeThrough(new F('deflate-raw')).getReader(),l=[];let n=0
  for(;;){const {done,value}=await r.read();if(done)break;n+=value.length;if(n>max){r.cancel();throw Error('Trop gros')}l.push(value)}
  const s=new Uint8Array(n);n=0;for(const x of l){s.set(x,n);n+=x.length}return s
}
export async function tasser(o){const b=await flux(new TextEncoder().encode(JSON.stringify(o)),CompressionStream);let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s)}
export async function deplier(s){return JSON.parse(new TextDecoder().decode(await flux(Uint8Array.from(atob(s),c=>c.charCodeAt(0)),DecompressionStream,3e6)))}

// ---------- Du côté de la table ----------
export function photographe(T){
  let suivant=1,geos=new Map(),ids=new WeakMap(),connus=new Map(),defs=[]
  const inv=new T.Matrix4(),M=new T.Matrix4(),N=new T.Matrix4(),p=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3(),C=new T.Color()
  function geo(g,nouveaux){
    let i=geos.get(g);if(i!==undefined)return i
    let d
    if(g.userData.recette){const l=g.userData.recette.map(([f,c,m])=>[geo(f,nouveaux),c,m]);if(l.some(x=>x[0]<0))return -1;d=['s',l]}
    else if(FORMES[g.type]&&g.parameters)d=[g.type,Object.values(g.parameters).map(x=>typeof x==='number'?+x.toFixed(4):x?1:0)]
    else return geos.set(g,-1),-1
    i=defs.length;defs.push(d);geos.set(g,i);nouveaux.push(d);return i
  }
  const matiere=m=>m.userData.etiquette?['e',...m.userData.etiquette]:m.vertexColors?['v']:['c',m.color.getHex(),m.transparent?+m.opacity.toFixed(2):1,m.wireframe?1:0]
  const nombres=m=>{m.decompose(p,q,s);const k=q.w<0?-1000:1000;return [p.x*1000,p.y*1000,p.z*1000,q.x*k,q.y*k,q.z*k,q.w*k,s.x*1e4,s.y*1e4,s.z*1e4].map(v=>Number.isFinite(v)?Math.round(v):0)}
  return {
    oublier(){suivant=1;geos=new Map();ids=new WeakMap();connus=new Map();defs=[]},
    /* Ce qui a changé depuis la dernière photo. g : formes neuves · o : objets neufs · x : disparus · t : bougés. */
    prendre(racine,rig){
      const f={g:[],o:[],x:[],t:[]},vus=new Set();rig.updateWorldMatrix(true,false);inv.copy(rig.matrixWorld).invert()
      const voir=o=>{
        if(!o.visible||o.userData.sansMiroir)return
        if(o.isMesh&&o.material&&vus.size<1500){
          const n=o.isInstancedMesh?Math.min(o.count,320):0;let id=ids.get(o);if(!id)ids.set(o,id=suivant++)
          const cle=JSON.stringify(matiere(o.material)),g=geo(o.geometry,f.g)
          if(g>=0){
            M.multiplyMatrices(inv,o.matrixWorld);const t=[],col=[]
            if(n)for(let i=0;i<n;i++){o.getMatrixAt(i,N);t.push(nombres(N.premultiply(M)));if(o.instanceColor){o.getColorAt(i,C);col.push(C.getHex())}}
            else t.push(nombres(M))
            const c=connus.get(id)
            if(!c||c.cle!==cle||c.g!==g||c.n!==n){connus.set(id,{cle,g,n,t,col});f.o.push([id,g,JSON.parse(cle),n,t.flat(),col])}
            else{
              const bouge=[];t.forEach((x,i)=>{if(x.some((v,j)=>Math.abs(v-c.t[i][j])>SEUIL[j])){bouge.push(i,...x);c.t[i]=x}})
              const teint=[];col.forEach((x,i)=>{if(x!==c.col[i]){teint.push(i,x);c.col[i]=x}})
              if(bouge.length||teint.length)f.t.push(teint.length?[id,bouge,teint]:[id,bouge])
            }
            vus.add(id)
          }
        }
        for(const e of o.children)voir(e)
      }
      if(racine){racine.updateMatrixWorld(true);voir(racine)}
      for(const id of [...connus.keys()])if(!vus.has(id)){connus.delete(id);f.x.push(id)}
      for(const k of ['g','o','x','t'])if(!f[k].length)delete f[k]
      return f
    },
    /* Toute la table, pour quelqu'un qui arrive. */
    entier:()=>({g:defs,o:[...connus].map(([id,c])=>[id,c.g,JSON.parse(c.cle),c.n,c.t.flat(),c.col])})
  }
}
/* Photographie, tasse et envoie tant qu'il y a des yeux pour regarder. public() : combien ils sont; envoyer(numéro, entier, données). */
export function diffuseur(T,{public:foule,envoyer,photo}){
  const cam=photographe(T);let actif=false,n=0,images=[],prochaine=0,neuve=true,cle=null,envoi=false,derniereInfo='',debut=0,dernierJeu=''
  // Table neuve ou nouveau venu : tout le monde repart d'une photo entière.
  const recommencer=()=>{images=[];cle=null;neuve=true;n+=2;cam.oublier()}
  return {
    recommencer,
    tick(t){
      if(!foule()){if(actif){actif=false;images=[]}return}
      if(!actif){actif=true;recommencer();prochaine=0;derniereInfo='';debut=t}
      if(t<prochaine)return
      prochaine=Math.max(prochaine+PAS,t+PAS*.5)
      const {racine,rig,info,gens}=photo(),i=JSON.stringify(info)
      if(info.jeu!==dernierJeu){dernierJeu=info.jeu;recommencer()}
      const f=cam.prendre(racine,rig)
      // La photo entière contient déjà cette première image : les nouveaux venus la sautent.
      if(neuve&&!images.length){neuve=false;cle=JSON.parse(JSON.stringify({...cam.entier(),i:info}))}
      f.h=Math.round(t-debut);f.a=gens;if(i!==derniereInfo||cle&&!images.length){derniereInfo=i;f.i=info}
      images.push(f)
      // La première photo part vite, la suite par petits paquets.
      if(images.length<(cle?2:PAR_PAQUET)||envoi){if(images.length>PAR_PAQUET*5)recommencer();return}
      const paquet={f:images,...(cle?{cle}:{})},num=n++,entier=!!cle;images=[];cle=null;envoi=true
      tasser(paquet).then(d=>envoyer(num,entier,d)).catch(recommencer).finally(()=>{envoi=false})
    }
  }
}
/* Un paquet voyage en feuilles assez petites pour tous les réseaux. */
export const FEUILLE=11000
export const feuilles=(n,cle,d)=>Array.from({length:Math.ceil(d.length/FEUILLE)||1},(_,i,k=Math.ceil(d.length/FEUILLE)||1)=>({n,c:cle?1:0,i,k,d:d.slice(i*FEUILLE,(i+1)*FEUILLE)}))
export function relieur(surPaquet){
  let en=null
  return x=>{
    if(![x?.n,x?.i,x?.k].every(Number.isSafeInteger)||typeof x.d!=='string'||x.d.length>FEUILLE||x.k<1||x.k>40||!/^[A-Za-z0-9+/=]*$/.test(x.d))return
    if(!en||en.n!==x.n||x.i===0)en=x.i===0?{n:x.n,k:x.k,l:[]}:null
    if(!en||x.i!==en.l.length)return
    en.l.push(x.d);if(en.l.length===en.k){const d=en.l.join('');en=null;surPaquet({n:x.n,cle:!!x.c,d})}
  }
}

// ---------- Du côté des yeux ----------
const fini=(l,n)=>Array.isArray(l)&&l.length===n&&l.every(Number.isFinite)
export function copie(T,k,parent){
  let defs=[],objets=new Map();const M=new T.Matrix4(),p=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3(),C=new T.Color(),jeter=[]
  function forme(i){
    const d=defs[i];if(!d)return null;if(d.geo!==undefined)return d.geo
    d.geo=null
    if(d[0]==='s'){
      if(!Array.isArray(d[1])||d[1].length>400)return null
      const l=[];for(const [g,c,m] of d[1]){const f=g<i&&forme(g);if(!f||!fini(m,16))return null;l.push([f,new T.Matrix4().fromArray(m),new T.Color(c>>>0)])}
      d.geo=souder(T,l)
    }else if(FORMES[d[0]]&&Array.isArray(d[1])&&d[1].length<=FORMES[d[0]]&&d[1].every(x=>Number.isFinite(x)&&Math.abs(x)<=100))d.geo=new T[d[0]](...d[1])
    if(d.geo)jeter.push(d.geo);return d.geo
  }
  function matiere(m,instance){
    if(!Array.isArray(m))return null
    if(m[0]==='e'){const [,str,w,h,bg,fg]=m;if(!(w>0&&h>0&&w<20&&h<20))return null;k.trim();return k.etiquette(String(str).slice(0,220),w,h,String(bg).slice(0,20),String(fg).slice(0,20))}
    const c=new T.MeshStandardMaterial({color:m[0]==='v'||instance?0xffffff:m[1]>>>0,vertexColors:m[0]==='v',roughness:.5,metalness:.03});if(m[0]==='c'&&m[2]<1){c.transparent=true;c.opacity=m[2];c.depthWrite=false}if(m[3])c.wireframe=true
    jeter.push(c);return c
  }
  function oter(id){const o=objets.get(id);if(o){o.m.removeFromParent();if(o.n)o.m.dispose();objets.delete(id)}}
  function ajouter(x){
    if(!Array.isArray(x)||objets.size>1600)return
    const [id,g,m,n,t,col]=x,nb=Math.max(1,n|0);if(!Number.isInteger(id)||nb>320||!fini(t,nb*10))return
    oter(id);const geo=forme(g),mat=geo&&matiere(m,n);if(!mat)return
    const o={n:n|0,m:n?new T.InstancedMesh(geo,mat,nb):new T.Mesh(geo,mat),b:Float32Array.from(t),c:Float32Array.from(t),vif:true};o.m.frustumCulled=!n;o.m.raycast=()=>{}
    if(n)for(let i=0;i<nb;i++)o.m.setColorAt(i,C.setHex((col?.[i]??0xffffff)>>>0))
    parent.add(o.m);objets.set(id,o);poser(o)
  }
  function poser(o){
    for(let i=0;i<o.c.length;i+=10){const c=o.c;p.set(c[i]/1000,c[i+1]/1000,c[i+2]/1000);q.set(c[i+3],c[i+4],c[i+5],c[i+6]).normalize();s.set(c[i+7]/1e4,c[i+8]/1e4,c[i+9]/1e4)
      if(o.n)o.m.setMatrixAt(i/10,M.compose(p,q,s));else{o.m.position.copy(p);o.m.quaternion.copy(q);o.m.scale.copy(s)}}
    if(o.n)o.m.instanceMatrix.needsUpdate=true
  }
  return {
    get nombre(){return objets.size},
    vider(){for(const id of [...objets.keys()])oter(id);for(const x of jeter)x.dispose();jeter.length=0;defs=[]},
    entier(e){this.vider();this.image(e)},
    image(f){
      if(!f)return
      for(const d of f.g||[])if(defs.length<3000)defs.push(Array.isArray(d)?d:[])
      for(const id of f.x||[])oter(id);for(const x of f.o||[])ajouter(x)
      for(const [id,b,teint] of f.t||[]){
        const o=objets.get(id);if(!o||!Array.isArray(b))continue
        for(let i=0;i+10<b.length;i+=11){const n=b[i]*10,v=b.slice(i+1,i+11);if(!(n>=0&&n<o.b.length)||!fini(v,10))continue
          o.b.set(v,n);let d=0;for(let j=3;j<7;j++)d+=o.c[n+j]*v[j];if(d<0)for(let j=3;j<7;j++)o.c[n+j]*=-1
          // Une pièce qui paraît ou qui saute d'un bord à l'autre ne traverse pas la salle.
          if(o.c[n+7]<1||Math.hypot(o.c[n]-v[0],o.c[n+1]-v[1],o.c[n+2]-v[2])>700)o.c.set(v,n)}
        if(o.n&&Array.isArray(teint)){for(let i=0;i+1<teint.length;i+=2)if(teint[i]>=0&&teint[i]<o.n)o.m.setColorAt(teint[i],C.setHex(teint[i+1]>>>0));o.m.instanceColor.needsUpdate=true}
        o.vif=true
      }
    },
    tick(dt){const e=1-Math.exp(-14*dt);for(const o of objets.values()){if(!o.vif)continue;let r=0;for(let i=0;i<o.c.length;i++){const d=o.b[i]-o.c[i];o.c[i]+=d*e;r=Math.max(r,Math.abs(d))}if(r<.4){o.c.set(o.b);o.vif=false}poser(o)}}
  }
}
/* Reçoit les paquets, garde une petite avance, et rejoue la partie d'un mouvement égal. */
export function spectateur(T,k,parent,{oeil,montrerYeux,redemander,surImage,surFin}){
  const c=copie(T,k,parent);let file=[],n=-1,tete=null,mort=false,vus=[],prochain=0,envoi=0,recu=0,essais=0,pret=false,suite=Promise.resolve()
  async function lire(x){
    if(mort||n>=0&&x.n!==n+1&&!x.cle||n<0&&!x.cle)return
    const d=await deplier(x.d);if(mort)return
    if(x.cle){if(!d.cle)return;const h=d.f?.[0]?.h??0;file=[{h,entier:d.cle}];tete=null;for(const k of ['g','o','x','t'])if(d.f?.[0])delete d.f[0][k]}
    n=x.n;essais=0;for(const f of d.f||[])if(Number.isFinite(f?.h))file.push(f)
  }
  const recevoir=relieur(x=>{suite=suite.then(()=>lire(x)).catch(()=>{n=-1})})
  return {
    get pret(){return pret},copie:c,
    recevoir(x){recu=0;recevoir(x)},
    tick(t,dt){
      if(mort)return
      if(t>prochain){prochain=t+PAS;const o=oeil();if(o)vus.push(o);if(vus.length>10)vus.shift()}
      if(t>envoi){envoi=t+900;if(vus.length)montrerYeux(vus.splice(0,10))}
      // Rien depuis un moment : on redemande la table; après trois fois, la partie est perdue.
      recu+=dt;if(recu>6){recu=0;n=-1;if(++essais>3){mort=true;surFin('On n’arrive pas à voir cette partie. Réessaie dans un instant.');return}redemander()}
      if(file.length){
        const fin=file.at(-1).h;tete??=file[0].h-150;tete+=dt*1000
        // On garde une petite seconde d'avance, sans jamais courir loin derrière.
        if(fin-tete>3000)tete=fin-1200;else if(fin-tete>1500)tete+=dt*250;if(tete>fin)tete=fin
        while(file.length&&file[0].h<=tete){const f=file.shift();if(f.entier){c.entier(f.entier);pret=true;surImage({i:f.entier.i})}else{c.image(f);surImage(f)}}
      }
      c.tick(dt)
    },
    fermer(){mort=true;c.vider()}
  }
}
