import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../public/jeux/mecafab/three.js';
import {salonAmi} from '../public/jeux/smash-50/salon-ami.js';
import {TOURNOIS} from '../public/jeux/smash-50/data.js';

const ctx=new Proxy({}, {get(o,k){if(k in o)return o[k];if(k==='createLinearGradient'||k==='createRadialGradient')return ()=>({addColorStop(){}});if(k==='measureText')return s=>({width:String(s).length*12});return ()=>{}}});
function element(){const children=new Map();return {dataset:{},style:{setProperty(){}},classList:{add(){},remove(){},toggle(){}},querySelector(s){if(!children.has(s))children.set(s,element());return children.get(s)},getContext(type){return type==='2d'?ctx:null},addEventListener(){},removeEventListener(){},replaceChildren(){},remove(){},setAttribute(){}}}
globalThis.document={createElement:element,fonts:{load:async()=>[],add(){}},body:element()};globalThis.window={};
globalThis.fetch=async()=>({ok:true,json:async()=>({connected:false})});

test('the real original Smash 50 runs inside the existing studio renderer with its complete menus and arcade',async()=>{
  const {createSmash}=await import('../public/jeux/smash-50/experience.js');
  const game=createSmash({embedded:true});game.S.opt.son=false;
  const session=new EventTarget(), space=new EventTarget(),floor={};let ending=0,rendered=0,returned=0,fov=.35;
  session.inputSources=[];session.end=()=>{ending++;return Promise.resolve()};session.requestReferenceSpace=async()=>floor;
  const renderer={xr:{getReferenceSpace:()=>space,getFoveation:()=>fov,setFoveation:x=>{fov=x},setSession(){throw Error('Must not replace the studio session')}},setAnimationLoop(){throw Error('Must not replace studio loop')},dispose(){throw Error('Must not dispose studio renderer')},render(scene,camera){assert.equal(scene,game.scene);assert.equal(camera,game.cam);rendered++;scene.updateMatrixWorld(true)}};
  const host={session,renderer};const attach=()=>game.attach({host,onExit:()=>{returned++;game.detach()}});
  assert.equal(await attach(),true);assert.equal(game.ecran.titre,'Smash 50');assert.equal(game.R,renderer);assert.equal(fov,.8);
  for(const l of ['Tournois','Arcade','Les 50 joueurs','Magasin','Retour au studio VR'])assert.ok(game.ecran.items.some(i=>i.l===l),l);
  const p=(x,y,z)=>({transform:{position:new T.Vector3(x,y,z),orientation:new T.Quaternion()}});
  const grip={},ray={};session.inputSources=[{handedness:'right',gripSpace:grip,targetRaySpace:ray,gamepad:{axes:[0,0,0,0],buttons:[]}}];
  const frame={getViewerPose:()=>p(.25,0,-.3),getPose:s=>s===floor?p(0,-1.62,0):s===grip||s===ray?p(.3,-.4,-.5):null};
  game.frame(100,frame);assert.equal(rendered,1);assert.ok(Math.abs(game.cam.parent.position.y-1.62)<.001);
  game.ecran.items.find(i=>i.l==='Tournois').a();assert.equal(game.ecran.onglets.length,5);assert.equal(TOURNOIS.length,15);game.ecran.items[0].a();assert.ok(game.ecran.pyr);game.accueil();
  // These are the real designer's arcade objects and physics, not a studio imitation.
  game.ecran.items.find(i=>i.l==='Arcade').a();game.arcade('balles');game.ecran.items.find(i=>i.l==='Canard de bain').a();game.arcade('engins');game.ecran.items.find(i=>i.l==='Poêle à frire').a();game.jouerArcade();
  assert.equal(game.match.balle.id,'canard');assert.equal(game.match.palette.id,'poele');assert.equal(game.monde.nomSalle,'arcade');assert.equal(game.match.vr,true);assert.ok(!game.panneau.visible);
  game.frame(116,frame);assert.equal(rendered,2);assert.ok(game.main.position.length()>0);game.suspend();assert.equal(game.ecran.titre,'Pause');game.accueil();game.ecran.items.find(i=>i.l==='Retour au studio VR').a();assert.equal(returned,1);assert.equal(ending,0);assert.equal(fov,.35);game.frame(132,frame);assert.equal(rendered,2);
  assert.equal(await attach(),true);assert.equal(game.S.arc.balle,'canard');assert.equal(game.S.arc.engin,'poele');game.detach();assert.equal(ending,0);
});

test('studio duel peers agree on starting side, exchange original hits, and leave',()=>{
  const recv=[new Map(),new Map()],queue=[],events=[[],[]];
  const peers=[0,1].map(i=>({joue:true,n:2,moi:i,arbitre:i===0,present:()=>true,nom:j=>'Joueur '+j,sur:(t,f)=>recv[i].set(t,f),envoyer:(t,d)=>queue.push(()=>recv[1-i].get(t)?.(d,i))}));
  const callbacks=i=>({surChange(){},surDuel:x=>events[i].push(x),surFrappe:x=>events[i].push(x),surPoint(){},surPose(){},surDepart(){events[i].push('depart')}});
  const a=salonAmi(peers[0],callbacks(0),()=>{}),b=salonAmi(peers[1],callbacks(1),()=>{});const drain=()=>{while(queue.length)queue.shift()()};
  a.pret();b.pret();drain();assert.equal(events[0].length,1);assert.equal(events[1].length,1);assert.notEqual(events[0][0].premier,events[1][0].premier);
  const v={x:1,y:2,z:3};a.dire('frappe',{p:v,v,w:v,score:[0,0]});drain();assert.equal(events[1][1].p,v);a.fermer();drain();assert.equal(events[1].at(-1),'depart');b.fermer();
});
