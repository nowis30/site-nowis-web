import {readFileSync} from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../public/jeux/mecafab/three.js'
import {partie,avecHasard,DUELS,PAGES,genre,enRang} from '../public/vr/duo.js'
import {creerLien} from '../public/vr/lien.js'
import {poseValide} from '../public/vr/compagnons.js'
import {supports} from '../public/vr/studio.js'
import {kit} from '../public/vr/kit.js'
import {chess,parch} from '../public/vr/royal.js'
import {atelier} from '../public/vr/atelier.js'
import {adresse} from '../public/vr/adresse.js'
import {voyage} from '../public/vr/voyage.js'
import {mots} from '../public/vr/mots.js'
import {photographe,copie,tasser,deplier,feuilles,relieur} from '../public/vr/miroir.js'
import {creerHall,enCercle,lireLieu,MUET_MS} from '../public/vr/hall.js'
import {casse} from '../public/vr/casse.js'
import {Match} from '../public/jeux/smash-50/engine.js'
globalThis.document??={createElement:()=>({getContext:()=>({beginPath(){},roundRect(){},fill(){},fillText(){}})})}
const JEU={chess,parchesi:parch,poker:voyage,quiz:mots,'combien-de-oui':mots,'rock-paper-scissors':adresse,'ping-pong':adresse}
/* Une table de n casques reliés par un fil instantané. */
function table(id,n,graine=7,tour=1){
  const liens=[],ids=Array.from({length:n},(_,i)=>String(i+1)),D=[],K=[]
  for(let i=0;i<n;i++)liens.push({moi:ids[i],relies:ids.filter(x=>x!==ids[i]),membres:ids.map(x=>({id:x,animal:'chat'})),dire(t,d,a){const x=JSON.parse(JSON.stringify(d));ids.forEach((q,j)=>{if(j!==i&&(!a||a===q))D[j]?.recevoir(ids[i],x)})}})
  const asseoir=(i,etat)=>{const cotes=[0,1].map(cote=>({cote,p:new T.Vector3(),q:new T.Quaternion(),v:new T.Vector3(),w:new T.Vector3(),pointe:new T.Vector3(),vue:false,plis:[0,0,0,0,0]})),k=kit(T,new T.Group(),{cotes,sentir(){},vibrer(){}})
    D[i]=k.duo=partie(liens[i],{id,tour,ids,graine,etat},{tous:new Map(),placer(){},objet:()=>false,bulle(){}});K[i]=k;avecHasard(graine,()=>(JEU[id]||atelier)(k,id));return k}
  for(let i=0;i<n;i++)asseoir(i)
  return {K,D,asseoir,avancer(s){for(let t=0;t<s;t+=1/30)for(const k of K)k.step(1/30,[])}}
}
test('chaque jeu à adversaire démarre à deux et à trois, et un ami peut revenir en pleine partie',async()=>{
  for(const id of Object.keys(DUELS)){
    assert.ok(supports(id),id)
    // Smash now owns a full scene and uses the host XR frame instead of kit.step.
    // Its complete game and peer protocol are exercised by smash-salon-original.test.mjs.
    if(id==='smash-50')continue
    for(const n of [2,Math.min(3,DUELS[id])]){
      const t=table(id,n);t.avancer(3);await null
      const photo=t.D[0].photo();if(photo)JSON.stringify(photo)
      t.asseoir(1,photo&&JSON.parse(JSON.stringify(photo)));await null;t.avancer(1)
      assert.ok(t.K[1].texte,id+' : '+n);assert.equal(genre(id),'duel')
      if(id==='memory-card'||photo&&id!=='ping-pong')assert.deepEqual(norme(id,t.D[1].photo()?.e),norme(id,photo?.e),id)
    }
  }
})
const norme=(id,e)=>e&&JSON.parse(JSON.stringify(id==='poker'?{...e,m:e.m.map(x=>[...x].sort())}:id==='parchesi'?{...e,g:{...e.g,players:e.g.players.map(({name,...p})=>p)}}:e))
test('le même tirage pour tous, sans toucher au hasard du reste du jeu',()=>{
  const vrai=Math.random,a=avecHasard(5,()=>[Math.random(),Math.random()]);assert.deepEqual(a,avecHasard(5,()=>[Math.random(),Math.random()]));assert.notDeepEqual(a,avecHasard(6,()=>[Math.random(),Math.random()]));assert.equal(Math.random,vrai)
  assert.throws(()=>avecHasard(1,()=>{throw Error('x')}));assert.equal(Math.random,vrai)
  assert.deepEqual(Object.keys(PAGES),[]);assert.equal(genre('snake'),'course');assert.equal(enRang(1,0).length,3)
})
test('une pose reçue est vérifiée avant de bouger un ami',()=>{
  const m=Array(67).fill(0);assert.ok(poseValide({t:[0,0,0,0,0,0,10000],m:[0,m]}))
  for(const x of [null,{},{t:[1],m:[0,0]},{t:[0,0,0,0,0,0,NaN],m:[0,0]},{t:Array(7).fill(0),m:[0,[1,2]]},{t:Array(7).fill(0),m:[0,0],o:Array(20).fill(null)}])assert.ok(!poseValide(x))
})
test('sans réseau direct, le salon relaie les messages, dans l’ordre et une seule fois',async()=>{
  // Un petit salon en mémoire, comme le service du site.
  const boites={1:[],2:[]},insts={},vrai=globalThis.fetch;let perdu=0
  globalThis.fetch=async(_,{body})=>{
    const x=JSON.parse(body),ok=d=>({ok:true,json:async()=>d}),id=x.jeton==='j1'?'1':'2'
    if(x.action==='creer'){insts[1]=x.inst;return ok({jeton:'j1',id:'1',salon:{code:'0123',membres:[{id:'1',animal:'ours',inst:x.inst,page:'salon'}],demandes:[]}})}
    if(x.action==='entrer'){insts[2]=x.inst;return ok({jeton:'j2',id:'2'})}
    for(const s of x.signaux||[])boites[s.a].push({de:id,inst:x.inst,d:s.d})
    if(x.signaux&&perdu++===1)throw Error('réponse perdue') // le message est passé, mais l'envoyeur ne le sait pas
    return ok({salon:{code:'0123',membres:[1,2].filter(i=>insts[i]).map(i=>({id:String(i),animal:'ours',inst:insts[i],page:'salon'})),demandes:[]},signaux:boites[id].splice(0)})
  }
  try{
    const a=creerLien({RTC:null}),b=creerLien({RTC:null}),recu=[];b.sur('message',(de,t,d)=>recu.push(d));await a.creer();await b.entrer('0123')
    const attendre=async f=>{for(let i=0;i<100&&!f();i++)await new Promise(r=>setTimeout(r,100));assert.ok(f())}
    await attendre(()=>a.ensemble&&b.ensemble);for(let i=0;i<6;i++){a.dire('x',i);await new Promise(r=>setTimeout(r,150))}
    await attendre(()=>recu.length>=6);assert.deepEqual(recu,[0,1,2,3,4,5]);a.quitter();b.quitter()
  }finally{globalThis.fetch=vrai}
})
test('on arrive en privé, et changer d’idée ne laisse qu’une seule place',async()=>{
  const vrai=globalThis.fetch,vus=[],vue=code=>({code,membres:[{id:'1',animal:'ours',inst:'x',page:'salon'}],demandes:[]});let n=0
  globalThis.fetch=async(_,{body})=>{const x=JSON.parse(body),i=++n;vus.push(x.action+(x.quitter?'-quitter':''));if(x.action==='creer')await new Promise(r=>setTimeout(r,60));return {ok:true,json:async()=>({jeton:'j'+i,id:'1',salon:vue(x.action==='hall'?'0000':'0123'),signaux:[]})}}
  try{
    const l=creerLien({RTC:null});assert.equal(l.public,false);const p=l.chezMoi();await l.dehors();await p
    assert.ok(l.commun&&l.public&&l.code==='0000');assert.ok(vus.includes('tour-quitter'),'le salon arrivé trop tard est rendu')
    await l.chezMoi();assert.ok(!l.commun&&!l.public&&l.code==='0123');l.quitter()
  }finally{globalThis.fetch=vrai}
})
test('Smash 50 à deux : les deux tables racontent la même partie',()=>{
  const file=[],faire=(i)=>new Match({niveau:24,cible:3,vr:true,premier:i,duel:{x:0,mx:0,my:1,mz:-1.6,balle:null},sur:(e,x)=>{
    if(e==='frappe'&&x.qui===0)file.push([1-i,'recevoirFrappe',{p:{...M[i].p},v:{...M[i].v},w:{...M[i].w},service:!!x.service,force:.3,score:[...M[i].score]}])
    if(e==='point'&&!x.recu)file.push([1-i,'recevoirPoint',{gagne:x.gagne,raison:x.raison,coups:x.coups,score:[...M[i].score]}])}}),M=[]
  M[0]=faire(0);M[1]=faire(1);let coups=0
  for(let n=0;n<60*240&&!M.every(m=>m.phase==='fini');n++){
    for(const m of M){m.pas(1/60);if(m.phase==='service'&&m.qui===0&&m.t>.5)m.monCoup({x:0,force:.3,effet:0});else if(m.versMoi&&m.arrivee&&m.attend==='pris'&&m.p.z>=m.arrivee.z-.05&&m.vu!==m.temps-m.t&&(m===M[0]||m.coups<4)){coups++;m.monCoup({x:.2,force:.3,effet:.1})}}
    for(const [i,f,x] of file.splice(0))M[i][f](x)
  }
  assert.ok(coups>4);assert.ok(M.every(m=>m.phase==='fini'));assert.deepEqual(M[0].score,[...M[1].score].reverse());assert.equal(M[0].gagnant,1-M[1].gagnant)
})

test('la copie d’un observateur suit la table, sans aucune action à presser',async()=>{
  const jeux={chess,snake:voyage,'pac-man':voyage,'flappy-bird':voyage,tetris:casse,'candy-crush':casse,wordle:mots,'tower-blocks':atelier}
  for(const id in jeux){
    const cotes=[0,1].map(cote=>({cote,p:new T.Vector3(),q:new T.Quaternion(),v:new T.Vector3(),w:new T.Vector3(),pointe:new T.Vector3(),vue:false,plis:[0,0,0,0,0]})),rig=new T.Group(),k=kit(T,rig,{cotes,sentir(){},vibrer(){}})
    rig.position.set(2,1,3);rig.rotation.y=.7;jeux[id](k,id);const cam=photographe(T),k2=kit(T,new T.Group()),g=k2.group(k2.root),c=copie(T,k2,g),passer=async f=>deplier(await tasser(f))
    cam.prendre(k.props,rig);c.entier(await passer(cam.entier()))
    for(let i=0;i<40;i++){k.step(1/30,[]);if(i%4===0)c.image(await passer(cam.prendre(k.props,rig)))}
    c.image(await passer(cam.prendre(k.props,rig)));for(let i=0;i<60;i++)c.tick(1/30)
    const compter=(r,f)=>{const l=[];const v=o=>{if(!o.visible||o.userData.sansMiroir)return;if(o.isMesh)l.push(f(o));o.children.forEach(v)};r.updateMatrixWorld(true);v(r);return l.sort()}
    const inv=rig.matrixWorld.clone().invert(),pos=(o,m)=>{const e=(m?m.clone().multiply(o.matrixWorld):o.matrixWorld).elements;return [e[12],e[13],e[14]].map(x=>Math.round(x*50)).join()+(o.isInstancedMesh?'x':'')}
    const A=compter(k.props,o=>pos(o,inv)),B=compter(g,o=>o.isInstancedMesh?null:pos(o));assert.equal(A.length,B.length,id)
    const lot=[];g.traverse(o=>{if(o.isInstancedMesh)lot.push(o.count)});if(['snake','pac-man','flappy-bird','tetris'].includes(id))assert.ok(lot.length,id)
    g.traverse(o=>{assert.ok(!o.userData.action,id);if(o.isMesh)assert.ok(o.position.toArray().every(Number.isFinite))})
    c.vider();assert.equal(c.nombre,0)
  }
})
test('une image trafiquée ne casse rien chez l’observateur',()=>{
  const k=kit(T,new T.Group()),c=copie(T,k,k.group(k.root)),un=[0,0,0,0,0,0,1000,10000,10000,10000]
  for(const f of [null,{},{g:[['Function',['x']],['constructor',[]],['SphereGeometry',[1,1e9]],['s',[[5,0,Array(16).fill(0)]]],['BoxGeometry',[1,1,1]]]},{o:[[1,0,['c',1],0,un,[]],[2,3,['v'],0,un,[]],[3,4,['c',255],0,[1,2],[]],[4,4,['c',255],999,un,[]],[5,4,['c',255],0,un,[]],'x']},{t:[[5,[0,...Array(10).fill(NaN)]],[5,[7,...un]],[99,[]]]},{x:[42]}])c.image(f)
  c.tick(.1);assert.equal(c.nombre,1)
})

test('un seul point d’entrée immersif pour tous les jeux du salon',()=>{
  const vr=name=>readFileSync(new URL('../public/vr/'+name,import.meta.url),'utf8')
  const games=JSON.parse(vr('games.json')).filter(g=>g.id!=='village')
  for(const g of games)assert.ok(supports(g.id),g.id)
  assert.equal(supports('village'),false)
  assert.equal(vr('club.js').match(/requestSession\('immersive-vr'/g)?.length,1)
  for(const name of ['club.js','room.js','studio.js','cinema.js','special.js','smash.js','ile.js','concert.js','atelier-vr.js']){
    const source=vr(name)
    assert.doesNotMatch(source,/location\.(assign|replace|href)|window\.open\(/)
    if(name!=='club.js')assert.doesNotMatch(source,/requestSession\(/)
    if(name!=='room.js')assert.doesNotMatch(source,/session\.end\(/)
  }
})

/* Des halls reliés par un fil instantané. */
function halls(n){
  let h=0;const L=[],ids=Array.from({length:n},(_,i)=>String(i+1)),oui=[],non=[]
  for(const id of ids){const f=new Map();L.push({moi:id,micro:false,entend:()=>false,f,membres:ids.map(x=>({id:x,animal:'chat',moi:x===id})),sur(t,g){f.set(t,g);return()=>f.delete(t)},entendre(g){this.entend=g},
    dire(t,d,a){for(const x of L)if(x.moi!==id&&(!a||x.moi===a))x.f.get('message')?.(id,t,JSON.parse(JSON.stringify(d??null)))}})}
  const H=L.map((l,i)=>creerHall(l,{horloge:()=>h,surOui:q=>oui.push([ids[i],q]),surNon:q=>non.push([ids[i],q])}))
  for(const l of L)for(const q of ids)if(q!==l.moi)l.f.get('relie')(q)
  return {H,L,oui,non,avancer:ms=>{h+=ms},fermer:()=>H.forEach(x=>x.fermer())}
}
test('hall : on se voit et on s’entend seulement au même endroit',()=>{
  const {H:[a,b,c],L,fermer}=halls(3);assert.equal(a.gens.length,2);assert.ok(L[0].entend('2')&&L[1].entend('1'))
  a.aller({t:'s1-1',j:'chess',v:true});assert.equal(b.gens[0].j,'chess');assert.ok(!L[1].entend('1')&&!L[0].entend('2')&&L[1].entend('3'))
  b.aller({t:'s1-1',j:'chess',y:true});assert.ok(L[0].entend('2')&&L[1].entend('1')&&!L[2].entend('1'))
  a.couperSon('2');assert.ok(!L[0].entend('2'));a.couperSon('2');a.bloquer('2');assert.ok(!L[0].entend('2')&&!a.gens.some(g=>g.id==='2'))
  b.demander('1');assert.equal(a.appel,null,'une personne bloquée ne dérange plus');assert.ok(c.gens.length===2);fermer()
})
test('hall : rien ne se passe sans un oui, dans un sens comme dans l’autre',()=>{
  const {H:[a,b],oui,non,avancer,fermer}=halls(2)
  b.demander('1');assert.deepEqual(non,[['2','1']],'personne ne joue : la réponse est non tout de suite')
  a.aller({t:'s1-1',j:'chess',v:true});b.demander('1');b.demander('1');assert.equal(a.appel.genre,'demande');assert.ok(b.attend('1'))
  a.repondre(a.appel,true);assert.deepEqual(oui,[['1','2']]);assert.ok(b.permis('1'));assert.ok(!b.permis('1'),'une seule fois')
  assert.ok(!a.permis('2'),'l’autre ne peut pas m’emmener');b.aller({t:'hall',j:''})
  a.inviter('2');assert.equal(b.appel.jeu,'chess');b.repondre(b.appel,true);assert.equal(oui.length,2);assert.ok(b.permis('1'))
  a.inviter('2');b.repondre(b.appel,false);assert.equal(non.length,2);a.inviter('2');assert.equal(b.appel,null,'on n’insiste pas');avancer(21000);a.inviter('2');assert.ok(b.appel);fermer()
})
test('hall : en cercle, chacun voit tout le monde devant lui et les regards se croisent',()=>{
  for(let n=2;n<9;n++)for(let i=1;i<n;i++){const [x,z,r]=enCercle(i,0,n),[x2,z2,r2]=enCercle(0,i,n);assert.ok(z<0&&Math.hypot(x,z)>.8,n+':'+i)
    // Ma place, vue par lui, est exactement l'inverse de la sienne vue par moi.
    assert.ok(Math.abs(-x*Math.cos(r)+z*Math.sin(r)-x2)<1e-9&&Math.abs(-x*Math.sin(r)-z*Math.cos(r)-z2)<1e-9);assert.ok(Math.abs(Math.sin(r+r2))<1e-9)}
  assert.deepEqual(lireLieu({t:'<b>',j:9,y:1}),{t:'hall',j:'',y:false,v:false,m:false});assert.ok(MUET_MS>8000)
})
test('une photo de table voyage en feuilles et se recolle, même après une perte',()=>{
  const lu=[],lire=relieur(x=>lu.push(x)),d='A'.repeat(25000),f=feuilles(4,true,d);assert.equal(f.length,3);lire(f[1]);f.forEach(lire);assert.deepEqual(lu,[{n:4,cle:true,d}])
  feuilles(5,false,d).filter((_,i)=>i!==1).forEach(lire);assert.equal(lu.length,1);feuilles(6,false,'QQ').forEach(lire);lire({n:7,i:0,k:1,d:'<x>'});lire(null);assert.equal(lu.length,2)
})
