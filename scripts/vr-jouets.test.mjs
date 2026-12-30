import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import * as T from '../public/jeux/mecafab/three.js'
import {AIRS,composer} from '../public/vr/musique.js'
import {kit} from '../public/vr/kit.js'
import {jouets} from '../public/vr/jouets.js'
import {pions} from '../public/vr/prises.js'
import {MOTS5,BALLON,ENFANTS} from '../public/vr/mots-liste.js'
import {bruits} from '../public/vr/sons.js'
globalThis.document??={createElement:()=>({getContext:()=>({beginPath(){},roundRect(){},fill(){},fillText(){}})})}
const jeux=JSON.parse(readFileSync('public/vr/games.json')).map(g=>g.id)

test('Chaque jeu du salon a son propre air, dans un registre doux',()=>{
  const sansAir=['vertige','riposte','terre','village'] // musique, ambiance ou page à part
  for(const id of jeux)if(!sansAir.includes(id))assert.ok(AIRS[id],id+' n’a pas de musique')
  const vus=new Set(),titres=new Set()
  for(const id in AIRS){
    const a=composer(id),motif=a.melodie.slice(0,24).map(([,d,h],i,l)=>d+':'+(i?h-l[i-1][2]:0)).join()
    assert.ok(!vus.has(motif),id+' ressemble à un autre air');vus.add(motif)
    assert.ok(!titres.has(a.titre),a.titre);titres.add(a.titre)
    assert.ok(a.tempo>=66&&a.tempo<=114,id)
    for(const [t,d,h] of [...a.melodie,...a.fond]){assert.ok(t>=0&&t<a.total&&d>0,id);assert.ok(h>=36&&h<=93,id+' '+h)}
    assert.deepEqual(composer(id).melodie,a.melodie)
  }
})
const main=cote=>({cote,p:new T.Vector3(0,0,-.4),q:new T.Quaternion(),v:new T.Vector3(),w:new T.Vector3(),vue:true,ferme:false,plis:[0,0,0,0,0]})
function salle(){
  const cotes=[main(0),main(1)],k=kit(T,new T.Group(),{cotes,sentir(){},vibrer(){}}),j=jouets(k)
  const avancer=s=>{for(let t=0;t<s;t+=1/72)j.tick(1/72)}
  return {k,j,cotes,avancer}
}
test('Une main fermée près d’un jouet le prend, le garde, puis le lance',()=>{
  const {k,j,cotes,avancer}=salle(),g=k.group(k.props,.03,0,-.4),o=j.jouet(g,{demi:[.04,.04,.04]}),h=cotes[1]
  avancer(.02);assert.equal(h.pres,o)
  h.ferme=true;avancer(.05);assert.equal(h.tient,o)
  for(let i=0;i<30;i++){h.p.y+=.01;h.v.set(0,.7,-2);avancer(1/72)}
  avancer(.2);assert.ok(o.g.position.distanceTo(h.p)<.06,'le jouet suit la main')
  h.ferme=false;avancer(.02);assert.equal(h.tient,null)
  assert.ok(o.corps.velocity.z<-1.8,'le lancer garde la vitesse de la main')
})
test('Le poing fermé d’avance n’aspire rien au passage',()=>{
  const {k,j,cotes,avancer}=salle(),h=cotes[0];j.jouet(k.group(k.props,0,0,-.4),{demi:[.04,.04,.04]})
  h.p.set(1,0,0);h.ferme=true;avancer(1);h.p.set(0,-.02,-.4);avancer(.1);assert.ok(!h.tient)
})
test('Trois blocs empilés tiennent debout',()=>{
  const {k,j,avancer}=salle();j.table({y:-.5,z:-.5})
  const b=[0,1,2].map(i=>j.jouet(k.group(k.props,0,-.45+i*.085,-.5),{demi:[.05,.04,.05]}))
  avancer(4);b.forEach((o,i)=>{assert.ok(Math.abs(o.g.position.y-(-.46+i*.08))<.02,'bloc '+i+' '+o.g.position.y);assert.ok(Math.hypot(o.g.position.x,o.g.position.z+.5)<.02)})
})
test('Un jouet tombé par terre revient à sa place',()=>{
  const {k,j,avancer}=salle(),o=j.jouet(k.group(k.props,0,-.4,-.5),{demi:[.03,.03,.03]});j.table({y:-.5,z:-.5})
  j.poser(o,new T.Vector3(2,-1.4,0));avancer(3.2);assert.ok(o.g.position.distanceTo(o.maison)<.12)
})
test('L’aide au lancer ramène une balle trop forte dans la cible',()=>{
  const {k,j}=salle(),o=j.jouet(k.group(k.props,0,0,-.5),{type:'boule',demi:[.05]});o.corps.velocity.set(1.4,3,-6)
  j.aider(o,{z:-1.6,min:{x:-.4,y:-.6},max:{x:.4,y:-.2},force:1});const t=1.1/6
  assert.ok(Math.abs(o.corps.velocity.x*t)<=.41);assert.ok(o.corps.velocity.y*t-9.82*t*t/2<=-.19)
})
test('Tous les bruits demandés par les jeux existent',()=>{
  for(const f of ['atelier','adresse','studio','jouets'])for(const [,n] of readFileSync('public/vr/'+f+'.js','utf8').matchAll(/bruit\('([a-z0-9]+)'\s*[,)]/g))assert.ok(bruits.includes(n),f+' : '+n)
})

for(const moteur of ['jouets','pions'])test('À mains nues, la pièce allumée est prise même si le pincement déplace la main : '+moteur,()=>{
  const cotes=[main(0),main(1)],h=cotes[1],k=kit(T,new T.Group(),{cotes,sentir(){},vibrer(){}}),m=moteur==='jouets'?jouets(k):pions(k)
  const avancer=s=>{for(let t=0;t<s;t+=1/72)m.tick(1/72)},g=k.group(k.props,0,-.2,-.4);k.box(g,0xffffff,0,0,0,.04,.04,.04)
  const p=moteur==='jouets'?m.jouet(g,{masse:.1,r:.03}):m.pion(g,{r:.03})
  h.nue=true;h.p.copy(g.position);avancer(.05);assert.equal(h.pres,p)
  h.ferme=true;h.p.x+=.12;avancer(.05);assert.equal(h.tient,p)
  h.p.y+=.2;avancer(.4);assert.ok(g.position.y>-.1)
  h.ferme=false;avancer(.05);assert.ok(!h.tient)
})
test('Les listes de mots et de questions sont jouables',()=>{
  const mots=Array.isArray(MOTS5)?MOTS5:MOTS5.split(' ');assert.ok(mots.length>=60);assert.equal(new Set(mots).size,mots.length)
  for(const m of mots)assert.match(m,/^[A-Z]{5}$/)
  for(const l of BALLON)assert.match(Array.isArray(l)?l[0]:l.mot,/^[A-Z]+$/)
  for(const q of ENFANTS){const r=Array.isArray(q)?q.slice(1).flat():q.answers;assert.equal(new Set(r).size,r.length,String(q))}
})
test('Les lutins suivent la chanson de Nowis',async()=>{
  const {TEMPS,DOUX,FINALE,DUREE}=await import('../public/vr/lutins-rythme.js'),{battement,calme}=await import('../public/vr/lutins.js'),{CHANSONS}=await import('../public/vr/musique.js')
  assert.ok(existsSync('public'+CHANSONS['lutins-tannants'].url));for(let i=1;i<TEMPS.length;i++)assert.ok(TEMPS[i]>TEMPS[i-1]);assert.ok(TEMPS.at(-1)<=DUREE+1)
  for(const [a,b] of DOUX)assert.ok(a<b&&b<FINALE);assert.ok(calme(DOUX[0][0]+1)&&!calme(30));assert.equal(battement(TEMPS[10]+.01).n,10);assert.ok(battement(TEMPS[10]).pouls>.99)
  const texte=readFileSync('public/vr/lutins.js','utf8');for(const [,l] of texte.matchAll(/bruit\(([^;]*?),\.?\d/g))for(const [,n] of l.matchAll(/'([a-z]+)'/g))assert.ok(bruits.includes(n),n)
})
test('Vertige : la ville est à l’échelle, les arrêts et le fil tombent au bon endroit',async()=>{
  const {ARRETS,NY,LIGNES,SOL_JEU}=await import('../public/vr/vertige.js'),{HAUT,ETAGE,TOUR_A,TOUR_B,FACE,hasard}=await import('../public/vr/vertige-ville.js')
  assert.ok(HAUT>300&&Math.abs(HAUT-88*ETAGE)<1e-9);assert.ok(ARRETS.every((y,i)=>y>(ARRETS[i-1]||SOL_JEU)));assert.equal(NY,ARRETS[2])
  assert.ok(LIGNES.fil.b>TOUR_B.x1-1e-9&&LIGNES.fil.a<0&&TOUR_A.z1===FACE,'le fil relie la nacelle à la terrasse, au-dessus du vide')
  const a=hasard(88),b=hasard(88);for(let i=0;i<9;i++)assert.equal(a(),b(),'la même ville pour tout le monde')
  const t=readFileSync('public/vr/vertige.js','utf8');for(const [,l] of t.matchAll(/bruit\(([^;]*?),\.?\d/g))for(const [,n] of l.matchAll(/'([a-z]+)'/g))assert.ok(bruits.includes(n),n)
})
