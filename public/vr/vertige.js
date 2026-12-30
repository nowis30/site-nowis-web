// Vertige : laveur de vitres au 88e étage. Un monde à part, réaliste, à l'échelle réelle.
// Le corps ne ment jamais : le plancher est le vrai plancher, la tête et les mains sont celles du joueur.
// On se déplace en se tirant avec les mains; rien ne tourne jamais à la place du joueur.
import {ville,HAUT,ETAGE,FACE} from './vertige-ville.js'
import {matieres,atelier} from './vertige-corps.js'
import {mains as creerMains} from './mains.js'
import {contexte,dire} from './sons.js'
const borne=(n,a,b)=>Math.max(a,Math.min(b,n)),doux=u=>{u=borne(u,0,1);return u*u*(3-2*u)}
export const ARRETS=[29,58,88].map(n=>n*ETAGE+.35),NY=ARRETS[2],LIGNES={fil:{a:-1.12,b:-14.02},planche:{a:2.05,b:5.5}}
export const SOL_JEU=.35

/* Le vent, la ville au loin et le cœur : plus on se penche, plus il bat fort. */
function ambiance(){
  const A=contexte();if(!A)return {regler(){},battre(){},vent(){},fermer(){},helico(){}}
  const n=A.createBuffer(1,A.sampleRate*3,A.sampleRate),d=n.getChannelData(0);let b=0;for(let i=0;i<d.length;i++){b=b*.985+(Math.random()*2-1)*.12;d[i]=b*1.6+(Math.random()*2-1)*.1}
  const sortie=A.createGain();sortie.gain.value=.55;sortie.connect(A.destination)
  const voie=(type,f,q)=>{const s=A.createBufferSource(),x=A.createBiquadFilter(),g=A.createGain();s.buffer=n;s.loop=true;x.type=type;x.frequency.value=f;x.Q.value=q;g.gain.value=0;s.connect(x).connect(g).connect(sortie);s.start(0,Math.random()*2);return {x,g,s}}
  const vent=voie('bandpass',420,.7),siffle=voie('bandpass',1500,5),ville=voie('lowpass',260,.4),pales=voie('lowpass',150,1),hache=A.createOscillator(),hg=A.createGain();hache.type='sawtooth';hache.frequency.value=11;hg.gain.value=0;hache.connect(hg).connect(pales.g.gain);hache.start()
  const vers=(p,v,t=.35)=>p.setTargetAtTime(v,A.currentTime,t)
  return {
    regler(haut,rafale,chute){const h=borne(haut/316,0,1);vers(vent.g.gain,.10+h*.34+rafale*.8+chute*1.1);vers(vent.x.frequency,300+h*260+rafale*520+chute*900);vers(siffle.g.gain,h*.03+rafale*.16+chute*.2);vers(siffle.x.frequency,1100+rafale*900+chute*900);vers(ville.g.gain,.85*(1-h)+.16)},
    helico(f){vers(pales.g.gain,f*.5);vers(hg.gain,f*.5)},
    battre(f){for(const [q,v] of [[0,1],[.16,.7]]){const o=A.createOscillator(),g=A.createGain(),t=A.currentTime+q;o.frequency.setValueAtTime(72,t);o.frequency.exponentialRampToValueAtTime(38,t+.13);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(f*v,t+.012);g.gain.exponentialRampToValueAtTime(.001,t+.17);o.connect(g).connect(sortie);o.start(t);o.stop(t+.2)}},
    fermer(){vers(sortie.gain,0,.2);setTimeout(()=>{for(const v of [vent,siffle,ville,pales])v.s.stop();hache.stop();sortie.disconnect()},900)}
  }
}

export async function play(k,bruit){
  const {T}=k,{renderer,controllers,session}=k.host,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
  k.msg('On monte la ville… un instant')
  await new Promise(r=>setTimeout(r,60));if(!k.alive)return
  const avant={tone:renderer.toneMapping,expo:renderer.toneMappingExposure},S=new T.Scene(),cam=new T.PerspectiveCamera(75,1,.04,1500)
  const v=ville(T,renderer),m=matieres(T),at=atelier(T,m),J=x=>(m.jeter.push(x),x)
  S.add(v.scene)
  const local=renderer.xr.getReferenceSpace(),solReel=await session.requestReferenceSpace?.('local-floor').catch(()=>null)
  if(!k.alive)return
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;renderer.xr.setFoveation?.(.7)
  const lumiere=new T.HemisphereLight(0x9fb2e4,0xb06a58,2.3),couchant=new T.DirectionalLight(0xffa468,2.6);couchant.position.set(35,16,94);S.add(lumiere,couchant,couchant.target)
  // Le métal a besoin d'un miroir préparé d'avance : sinon le moteur le calcule au milieu d'une image, et l'image saute.
  const petit=J(new T.WebGLRenderTarget(4,4)),essai=new T.Scene(),bille=new T.Mesh(J(new T.SphereGeometry(1,4,3)),m.acier),oe=new T.PerspectiveCamera(60,1,.1,10);bille.position.z=-3;essai.add(bille)
  const refleter=(x,y,z)=>{
    v.photo(v.scene,x,y,z);v.texture.needsPMREMUpdate=true;S.environment=essai.environment=v.texture;S.environmentIntensity=1.5
    const cible=renderer.getRenderTarget(),xr=renderer.xr.enabled;renderer.xr.enabled=false;renderer.setRenderTarget(petit);renderer.render(essai,oe);renderer.setRenderTarget(cible);renderer.xr.enabled=xr
  }
  refleter(0,2.2,3)

  // ---------- Le joueur : l'origine est au plancher, sous la tête ----------
  const repere=new T.Group(),joueur=new T.Group(),porteur=new T.Group();porteur.matrixAutoUpdate=false;S.add(joueur,porteur);porteur.add(cam);joueur.position.set(0,SOL_JEU,0)
  const main=creerMains(T,repere,{gant:0x5b6068,lueur:0xff9a2e,poignets:[0xe9601a,0xe9601a],fini:{roughness:.82,metalness:.02}});main.racine.visible=true;joueur.add(main.racine)
  for(const h of main.cotes)h.prise=null
  const tp=V(0,1.62,0),tq=new T.Quaternion(),oeil=V(0,2,0),M=new T.Matrix4(),E=new T.Euler(),a=V(),b=V(),c=V(),q=new T.Quaternion();let recentrer=true,cap=0

  // ---------- La nacelle et la vitre miroir ----------
  const N=at.nacelle(),nacelle=N.g,racl=at.raclette();S.add(nacelle,racl);nacelle.position.y=SOL_JEU
  const rx0=-2.56,rx1=2.56,trou=v.u.uTrou.value
  const fond=new T.Mesh(J(new T.PlaneGeometry(5.2,4.6)),J(new T.ShaderMaterial({uniforms:v.u,depthWrite:false,vertexShader:'varying vec3 vP;void main(){vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader:v.COMMUN+v.FACADE+`varying vec3 vP;void main(){vec3 d=normalize(vP-uOeil);vec2 q=vec2((vP.x+2.55)/1.7,vP.y/${ETAGE.toFixed(1)}),id=floor(q);float F=.60+.40*pow(1.-max(-d.z,0.),5.);
      vec3 dedans=piece(fract(q)*vec2(1.7,${ETAGE.toFixed(1)}),vec2(1.7,${ETAGE.toFixed(1)}),vec3(d.x,d.y,max(-d.z,.02)),id+4.,.55);vec3 c=dedans*(1.-F)*.7+miroir(reflect(d,vec3(0.,0.,1.)))*F*vec3(.84,.94,1.);gl_FragColor=vec4(c,1.);${v.FIN}}`})))
  fond.position.set(0,0,FACE-.004);fond.renderOrder=3;S.add(fond)
  // L'autre côté du miroir : la même nacelle, le même laveur, retournés derrière la vitre.
  const miroir=new T.Group();miroir.position.z=2*FACE;miroir.scale.z=-1;S.add(miroir)
  const nacelleM=nacelle.clone(),raclM=racl.clone(),joueurM=new T.Group();miroir.add(nacelleM,raclM,joueurM);const porteM=nacelleM.children[nacelle.children.indexOf(N.porte)]
  const mainsM=new T.Group();joueurM.add(mainsM);for(const o of main.racine.children){const x=new T.InstancedMesh(o.geometry,o.material,o.count);x.instanceMatrix=o.instanceMatrix;x.instanceColor=o.instanceColor;x.frustumCulled=false;mainsM.add(x)}
  function corps(parent,entier){
    const g=new T.Group();parent.add(g);const bras=[0,1].map(()=>[at.capsule(.052,m.toile),at.capsule(.043,m.toile)]),jambes=[0,1].map(()=>[at.capsule(.068,m.pantalon),at.capsule(.058,m.pantalon)]),bottes=[at.botte(),at.botte()],tete=entier&&at.tete(),torse=entier&&at.torse()
    for(const l of [...bras,...jambes])g.add(...l);g.add(...bottes);if(entier)g.add(tete,torse);else for(const l of bras)l[0].visible=false
    const segment=(o,p,r)=>{a.copy(r).sub(p);const L=Math.max(a.length(),.01);o.position.copy(p).addScaledVector(a,.5);o.quaternion.setFromUnitVectors(b.set(0,1,0),a.divideScalar(L));o.scale.set(o.userData.r,L*.36,o.userData.r)}
    const ep=V(),co=V(),ha=V(),ge=V(),ch=V(),dr=V(),av=V()
    return {g,maj(p){
      av.set(-Math.sin(p.cap),0,-Math.cos(p.cap));dr.set(Math.cos(p.cap),0,-Math.sin(p.cap));const hy=Math.max(.45,tp.y-.70),by=tp.y-.36
      if(entier){tete.position.copy(tp).addScaledVector(av,-.02);tete.quaternion.copy(tq);torse.position.set(tp.x,by-.10,tp.z).addScaledVector(av,-.09);torse.rotation.set(0,p.cap,0)}
      for(const i of [0,1]){
        const s=i?1:-1,pied=p.pieds[i];bottes[i].position.copy(pied);bottes[i].rotation.set(0,p.capPieds,0)
        ha.set(tp.x,hy,tp.z).addScaledVector(av,-.18).addScaledVector(dr,s*.09);ch.copy(pied).add(c.set(0,.2,0)).addScaledVector(av,-.03);ge.copy(ha).lerp(ch,.5).addScaledVector(av,.05);segment(jambes[i][0],ha,ge);segment(jambes[i][1],ge,ch)
        const h=main.cotes[i];for(const o of bras[i])o.visible=h.vue&&(entier||o!==bras[i][0]);if(!h.vue)continue
        ep.set(tp.x,by+.09,tp.z).addScaledVector(av,-.09).addScaledVector(dr,s*.2);co.copy(ep).lerp(h.poignet,.5);const L=ep.distanceTo(h.poignet),plie=Math.sqrt(Math.max(0,.0784-L*L/4));co.y-=plie*.8;co.addScaledVector(dr,s*plie*.6)
        segment(bras[i][0],ep,co);if(!entier)co.copy(h.poignet).lerp(co,.8);segment(bras[i][1],co,h.poignet)
      }
    }}
  }
  const corpsMoi=corps(joueur,false),corpsMiroir=corps(joueurM,true),pose={cap:0,capPieds:0,pieds:[V(-.11,0,.05),V(.11,0,.05)]}
  miroir.traverse(o=>{if(o.isMesh)o.renderOrder=4});const voile=new T.Mesh(fond.geometry,J(new T.MeshBasicMaterial({color:0x27405c,transparent:true,opacity:.16,depthWrite:false})));voile.position.z=FACE-.002;voile.renderOrder=5;S.add(voile)
  // La saleté : une image qu'on efface pour vrai, là où passe la lame.
  const LV=1.66,HV=1.2,CY=1.28,toile=document.createElement('canvas');toile.width=512;toile.height=370;const px=toile.getContext('2d'),texSale=J(new T.CanvasTexture(toile));texSale.colorSpace=T.SRGBColorSpace
  const sale=new T.Mesh(J(new T.PlaneGeometry(LV,HV)),J(new T.MeshBasicMaterial({map:texSale,transparent:true,depthWrite:false,color:0xa9a7a2})));sale.renderOrder=7;S.add(sale);sale.visible=false
  const GX=24,GY=18,grille=new Uint8Array(GX*GY);let net=0,vitre=-1
  function salir(){
    grille.fill(0);net=0;px.globalCompositeOperation='source-over';px.clearRect(0,0,512,370);px.fillStyle='rgba(96,99,96,.82)';px.fillRect(0,0,512,370)
    for(let i=0;i<2600;i++){const g=70+Math.random()*90|0;px.fillStyle=`rgba(${g+4},${g+4},${g-6},${.1+Math.random()*.25})`;px.beginPath();px.arc(Math.random()*512,Math.random()*370,1+Math.random()*7,0,7);px.fill()}
    for(let i=0;i<46;i++){const x=Math.random()*512,l=60+Math.random()*300;const g=px.createLinearGradient(0,0,0,l);g.addColorStop(0,'rgba(40,42,40,.42)');g.addColorStop(1,'rgba(40,42,40,0)');px.fillStyle=g;px.fillRect(x,Math.random()*80,2+Math.random()*7,l)}
    // Un farceur a écrit dans la poussière.
    px.globalCompositeOperation='destination-out';px.font='700 46px "Comic Sans MS",cursive';px.textAlign='center';px.fillText(['LAVE-MOI !','Allo maman','Regarde en bas 😉'][vitre]||'LAVE-MOI !',256,195);px.globalCompositeOperation='source-over';texSale.needsUpdate=true
  }
  function essuyer(x,y,l,ang,x0,y0){
    const X=x=>(x/LV+.5)*512,Y=y=>(.5-y/HV)*370;px.save();px.globalCompositeOperation='destination-out';px.lineCap='butt';px.fillStyle='rgba(0,0,0,.96)'
    const n=Math.max(1,Math.ceil(Math.hypot(x-x0,y-y0)/.012));let neuf=0
    for(let i=1;i<=n;i++){const u=i/n,cx=x0+(x-x0)*u,cy=y0+(y-y0)*u;px.save();px.translate(X(cx),Y(cy));px.rotate(-ang);px.fillRect(-l/2/LV*512,-13,l/LV*512,26);px.restore()
      for(let j=-6;j<=6;j++){const gx=((cx+Math.cos(ang)*l*j/13)/LV+.5)*GX|0,gy=(.5-(cy+Math.sin(ang)*l*j/13)/HV)*GY|0;if(gx<0||gy<0||gx>=GX||gy>=GY)continue;const c=gy*GX+gx;if(!grille[c]){grille[c]=1;neuf++}}}
    px.restore();texSale.needsUpdate=true;net+=neuf/(GX*GY);return neuf
  }

  // ---------- Le fil, la terrasse et le grand néon ----------
  const cable=(p,r,mat)=>{const o=new T.Mesh(J(new T.TubeGeometry(new T.CatmullRomCurve3(p),48,r,8)),mat);S.add(o);return o}
  const creux=(x0,x1,y,z,f)=>Array.from({length:9},(_,i)=>{const u=i/8;return V(x0+(x1-x0)*u,y-f*4*u*(1-u),z)})
  const F=LIGNES.fil,P=LIGNES.planche,XP=-15.1,fils=[cable(creux(F.a,F.b,NY-.022,0,.06),.022,m.acier),cable(creux(F.a+.12,F.b-.04,NY+1.06,-.43,.03),.013,m.acier),cable(creux(F.a+.12,F.b-.04,NY+1.06,.43,.03),.013,m.acier)]
  const terrasse=new T.Group();terrasse.position.set(0,NY,0);S.add(terrasse)
  at.piece(terrasse,[at.B(-18.4,-.18,0,4.6,.36,4.4)],m.beton)
  const T_=at.tuyau;at.piece(terrasse,[at.B(-15.05,-.05,2.12,2.1,.1,.08),at.B(-15.05,-.05,-2.12,2.1,.1,.08),at.B(-14.04,-.05,0,.08,.1,4.3),at.B(-15.05,-.05,0,2.1,.1,.05),...[-14.06,-16.1,-18.2,-20.4].flatMap(x=>[T_([x,0,-2.12],[x,1.08,-2.12]),...(x>-14.1||x<-17?[T_([x,0,2.12],[x,1.08,2.12])]:[])]),T_([-14.06,1.08,-2.12],[-20.4,1.08,-2.12]),T_([-16.1,1.08,2.12],[-20.4,1.08,2.12]),T_([-14.06,1.08,-2.12],[-14.06,1.08,-.5]),T_([-14.06,1.08,.5],[-14.06,1.08,2.12]),T_([-14.06,0,-.5],[-14.06,1.08,-.5]),T_([-14.06,0,.5],[-14.06,1.08,.5]),T_([-16.1,0,2.12],[-16.1,1.08,2.12])],m.acier)
  const vitres=at.piece(terrasse,[at.B(-15.07,-.02,-1.06,1.98,.03,2.06),at.B(-15.07,-.02,1.06,1.98,.03,2.06),at.B(-17.2,.54,-2.12,6.2,1,.012),at.B(-18.3,.54,2.12,4.3,1,.012),at.B(-14.06,.54,-1.3,.012,1,1.6),at.B(-14.06,.54,1.3,.012,1,1.6)],m.verre);vitres.renderOrder=8
  // La planche du grand saut, avec ses deux câbles.
  at.piece(terrasse,[at.B(XP,-.03,3.9,.36,.05,3.6)],J(new T.MeshStandardMaterial({color:0x9a6b3f,roughness:.8})));at.piece(terrasse,[at.B(XP,-.0,5.55,.36,.012,.22)],m.rouge)
  at.piece(terrasse,[T_([XP-.42,1.06,2.12],[XP-.42,1.06,5.6],.013),T_([XP+.42,1.06,2.12],[XP+.42,1.06,5.6],.013),T_([XP-.42,-.1,5.6],[XP-.42,1.06,5.6],.02),T_([XP+.42,-.1,5.6],[XP+.42,1.06,5.6],.02),T_([XP-.42,-.1,5.6],[XP+.42,-.1,5.6],.02),T_([XP-.42,-.1,5.6],[XP-.2,-1.6,2.2],.02),T_([XP+.42,-.1,5.6],[XP+.2,-1.6,2.2],.02)],m.jaune)
  // Le pupitre : un gros levier et le bouton du saut.
  const X0=-17.35;at.piece(terrasse,[at.B(X0-.12,.5,0,.22,1,.9),at.B(X0-.02,1.03,0,.34,.07,.98,0,0,-.35)],m.noir)
  const levier=new T.Group();levier.position.set(X0+.05,1.06,-.24);terrasse.add(levier);at.piece(levier,[T_([0,0,-.07],[0,.36,-.07],.012),T_([0,0,.07],[0,.36,.07],.012)],m.acier);at.piece(levier,[T_([0,.36,-.1],[0,.36,.1],.022)],m.rouge);levier.rotation.z=.45;let angle=.45
  const cartel=(t,x,y,z,l,h,o)=>{const p=new T.Mesh(J(new T.PlaneGeometry(l,h)),J(new T.MeshBasicMaterial({map:m.texte(t,o)})));p.position.set(x,y,z);return p}
  const c1=cartel('⚡ NÉON GÉANT',X0+.10,.93,-.24,.42,.09);c1.rotation.y=Math.PI/2;terrasse.add(c1)
  const lettres=m.image(2048,640,(c,w,h)=>{c.clearRect(0,0,w,h);c.font='900 520px Arial,sans-serif';c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';for(const [l,s] of [[60,'rgba(255,255,255,.10)'],[30,'rgba(255,255,255,.35)'],[16,'#fff']]){c.lineWidth=l;c.strokeStyle=s;c.strokeText('NOWIS',w/2,h/2+20,1900)}})
  const neon=new T.Mesh(J(new T.PlaneGeometry(17,5.3)),J(new T.MeshBasicMaterial({map:lettres,transparent:true,depthWrite:false,color:0x33363d,side:T.DoubleSide})));neon.position.set(-27,NY+5.4,0);neon.rotation.y=Math.PI/2;neon.renderOrder=8;S.add(neon)
  at.piece(S,[...Array.from({length:9},(_,i)=>T_([-27.2,NY-.4,-8+i*2],[-27.2,NY+8,-8+i*2],.06)),T_([-27.2,NY+2.9,-8.2],[-27.2,NY+2.9,8.2],.05),T_([-27.2,NY+7.9,-8.2],[-27.2,NY+7.9,8.2],.05)],m.acier)
  const aura=new T.Mesh(J(new T.PlaneGeometry(34,17)),J(new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{f:{value:0}},vertexShader:'varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float f;varying vec2 q;void main(){float r=length(max(abs(q)-vec2(.35,.1),0.)/vec2(.65,.9));gl_FragColor=vec4(vec3(1.,.12,.42)*pow(max(1.-r,0.),2.3)*f,1.);}'})));aura.position.copy(neon.position).x+=.4;aura.rotation.y=Math.PI/2;aura.renderOrder=9;S.add(aura)
  const lampe=new T.PointLight(0xff3a78,0,40,1.4);lampe.position.set(-23,NY+4.5,0);S.add(lampe)

  // ---------- Ce qui vole ----------
  const dirigeable=new T.Group();S.add(dirigeable);const ballon=new T.Mesh(J(new T.SphereGeometry(1,36,24)),J(new T.MeshStandardMaterial({color:0xc9ced8,metalness:.55,roughness:.32})));ballon.scale.set(17,5.2,5.2);dirigeable.add(ballon)
  at.piece(dirigeable,[at.B(-14.5,0,0,6,.25,9),at.B(-14.5,0,0,6,9,.25),at.B(1,-5.6,0,6,1.4,2)],m.rouge)
  for(const s of [-1,1]){const t=cartel('REGARDE PAS EN BAS',0,.1,s*5.05,20,3.3,{fond:'#07070c',encre:'#ffd94a',w:1024,h:168,taille:96});t.rotation.y=s>0?0:Math.PI;t.rotation.x=0;t.material.color.setScalar(1.9);dirigeable.add(t)}
  const helico=new T.Group();S.add(helico);at.piece(helico,[{g:new T.SphereGeometry(1,18,12),m:new T.Matrix4().makeScale(2.1,1.05,1)},at.B(-3.6,.35,0,4.4,.28,.24),at.B(-5.7,.9,0,.5,1.3,.1),at.B(0,-1.25,.8,2.8,.07,.07),at.B(0,-1.25,-.8,2.8,.07,.07),at.B(0,1.2,0,.14,.5,.14)],m.noir)
  const rotor=at.piece(helico,[at.B(0,1.45,0,9.4,.04,.26),at.B(0,1.45,0,.26,.04,9.4)],m.acier),feu=new T.Mesh(J(new T.SphereGeometry(.16,8,6)),J(new T.MeshBasicMaterial({color:0xff2a1a})));feu.position.set(-5.8,1.6,0);feu.material.color.multiplyScalar(4);helico.add(feu)
  const oiseaux=[],aile=J(new T.BufferGeometry());aile.setAttribute('position',new T.Float32BufferAttribute([0,0,-.16,0,0,.13,.62,0,.05],3));aile.setAttribute('normal',new T.Float32BufferAttribute([0,1,0,0,1,0,0,1,0],3));const plume=J(new T.MeshStandardMaterial({color:0xd8dbe2,roughness:.9,side:T.DoubleSide}))
  for(let i=0;i<9;i++){const g=new T.Group(),e=[1,-1].map(s=>{const o=new T.Mesh(aile,plume);o.scale.x=s;g.add(o);return o}),t=new T.Mesh(ballon.geometry,plume);t.scale.set(.07,.06,.24);g.add(t);S.add(g);oiseaux.push({g,e,r:9+i*2.3,h:-9-i*2.1,p:i*.72})}
  // Roger, le pigeon qui n'aime pas les vitres propres.
  const roger=new T.Group();S.add(roger);roger.visible=false
  const gris=J(new T.MeshStandardMaterial({color:0x6d7686,roughness:.8})),cou=J(new T.MeshStandardMaterial({color:0x2f6b5c,roughness:.35,metalness:.5}))
  const mm=(x,y,z,sx,sy,sz,rx=0)=>new T.Matrix4().compose(V(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,0,0)),V(sx,sy,sz));const B1=()=>new T.SphereGeometry(1,16,12)
  at.piece(roger,[{g:B1(),m:mm(0,.095,0,.056,.055,.095,.35)},{g:B1(),m:mm(0,.105,.10,.03,.012,.07,.2)}],gris);const teteR=new T.Group();teteR.position.set(0,.15,-.065);roger.add(teteR);at.piece(teteR,[{g:B1(),m:mm(0,.0,.01,.03,.05,.034,-.3)},{g:B1(),m:mm(0,.052,-.008,.027,.027,.032)}],cou);at.piece(teteR,[{g:new T.ConeGeometry(.008,.032,8),m:mm(0,.047,-.05,1,1,1,-1.6)},...[-1,1].map(s=>({g:new T.CylinderGeometry(.004,.004,.05,6),m:mm(s*.02,-.125,.075,1,1,1)}))],m.jaune);at.piece(teteR,[-1,1].map(s=>({g:B1(),m:mm(s*.023,.057,-.018,.006,.007,.007)})),m.noir)
  const ailesR=[1,-1].map(s=>{const o=new T.Mesh(aile,gris);o.scale.set(s*.42,.4,.55);o.position.set(s*.04,.12,0);roger.add(o);return o})
  let vol=null
  // Traits de vent et feux d'artifice.
  const NT=70,traits=new T.InstancedMesh(J(new T.BoxGeometry(.004,.004,1)),J(new T.MeshBasicMaterial({color:0xcfe0ff,transparent:true,opacity:.28,depthWrite:false})),NT);traits.frustumCulled=false;traits.renderOrder=9;traits.visible=false;S.add(traits);const semis=Array.from({length:NT},()=>[(Math.random()-.5)*9,(Math.random()-.4)*5,Math.random()*24,14+Math.random()*12])
  const NF=16*90,fp=new Float32Array(NF*3),fd=new Float32Array(NF*4),fc=new Float32Array(NF*3);for(let i=0;i<16;i++){const x=-60+Math.random()*120,y=NY+10+Math.random()*50,z=70+Math.random()*90,k=[[1,.15,.4],[.1,.7,1],[1,.6,.1],[.4,1,.3],[.8,.3,1]][i%5];for(let j=0;j<90;j++){const n=i*90+j;a.randomDirection();fp.set([x,y,z],n*3);fd.set([a.x,a.y,a.z,i*.75],n*4);fc.set(k,n*3)}}
  const feux=new T.Points(J(new T.BufferGeometry()),J(new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{t:{value:-1}},vertexShader:'attribute vec4 d;attribute vec3 k;uniform float t;varying vec3 c;void main(){float x=mod(t-d.w,12.);float v=x>0.&&x<3.2&&t>d.w?1.:0.;vec3 p=position+d.xyz*24.*(1.-exp(-1.9*x));p.y-=x*x*2.1;c=k*3.*pow(max(1.-x/3.2,0.),1.4)*v;vec4 e=viewMatrix*vec4(p,1.);gl_PointSize=v*clamp(620./-e.z,1.,11.);gl_Position=projectionMatrix*e;}',fragmentShader:'varying vec3 c;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*max(1.-r,0.),1.);}'})));feux.geometry.setAttribute('position',new T.BufferAttribute(fp,3));feux.geometry.setAttribute('d',new T.BufferAttribute(fd,4));feux.geometry.setAttribute('k',new T.BufferAttribute(fc,3));feux.frustumCulled=false;feux.visible=false;feux.renderOrder=9;S.add(feux)
  const voileP=new T.Group();S.add(voileP);voileP.visible=false;{const g=J(new T.SphereGeometry(4.6,24,8,0,Math.PI*2,0,1.05)),k=[],p=g.attributes.position,u=g.attributes.uv,col=[[.95,.25,.1],[1,.8,.15],[.1,.55,.95]];for(let i=0;i<p.count;i++)k.push(...col[Math.floor(u.getX(i)*12)%3]);g.setAttribute('color',new T.Float32BufferAttribute(k,3));const o=new T.Mesh(g,J(new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.8})));o.position.y=1.1;voileP.add(o);at.piece(voileP,Array.from({length:12},(_,i)=>{const t=i/12*6.283;return T_([Math.cos(t)*.22,-3.3,Math.sin(t)*.12],[Math.cos(t)*3.98,3.4,Math.sin(t)*3.98],.006)}),m.noir)}
  const harnais=new T.Mesh(J(new T.CylinderGeometry(.009,.009,1,8)),m.rouge);S.add(harnais);harnais.visible=false
  // Un cache doux au bord des yeux pendant les grands mouvements : moins de mal de cœur.
  const cache=new T.Mesh(J(new T.PlaneGeometry(2,2)),J(new T.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,uniforms:{f:{value:0},n:{value:0}},vertexShader:'varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform float f,n;varying vec2 q;void main(){float r=length(q)/.62;gl_FragColor=vec4(0.,0.,0.,max(n,smoothstep(1.25-f*.8,1.75-f*.8,r)*step(.01,f)));}'})));cache.position.z=-.5;cache.renderOrder=50;const tetiere=new T.Group();tetiere.add(cache);joueur.add(tetiere);cache.visible=false

  // ---------- Boutons, montre et radio ----------
  const boutons=[],laser=controllers.map(()=>{const g=J(new T.BufferGeometry().setFromPoints([V(),V(0,0,-1)])),o=new T.Line(g,J(new T.LineBasicMaterial({color:0xffb060,transparent:true,opacity:.7})));o.visible=false;o.matrixAutoUpdate=false;S.add(o);return o})
  function bouton(parent,x,y,z,texte,mat,action,{l=.16,h=.07,ry=0,rx=0}={}){
    const g=new T.Group();g.position.set(x,y,z);g.rotation.set(rx,ry,0,'YXZ');parent.add(g);const o=new T.Mesh(J(new T.BoxGeometry(l,h,.035)),mat);g.add(o);const t=new T.Mesh(J(new T.PlaneGeometry(l*.94,h*.9)),J(new T.MeshBasicMaterial({map:m.texte(texte,{fond:'rgba(0,0,0,0)',encre:'#fff',w:512,h:Math.round(512*h/l),taille:Math.min(150,400*h/l)}),transparent:true})));t.position.z=.0185;g.add(t)
    const r={g,o,t,l,h,action,actif:true,enfonce:0,repos:0,bouge:false};boutons.push(r);return r
  }
  // Le boîtier de commande, accroché au garde-corps de droite.
  const boitier=new T.Group();boitier.position.set(.80,1.05,-.20);boitier.rotation.y=-.75;nacelle.add(boitier);at.piece(boitier,[at.B(0,0,-.03,.26,.34,.05)],m.jaune)
  const monter=bouton(boitier,0,.075,.012,'▲ MONTER',m.vert,()=>partir(),{l:.21,h:.13}),bMenu=bouton(boitier,0,-.085,.012,'MENU',m.noir,()=>ouvrirMenu(),{l:.21,h:.08})
  const choix=new T.Group();choix.position.set(0,1.30,-.50);nacelle.add(choix);const cd=bouton(choix,-.21,0,0,'😊 DOUX',m.vert,()=>choisir(false),{l:.36,h:.16}),ct=bouton(choix,.21,0,0,'😱 VERTIGE',m.rouge,()=>choisir(true),{l:.36,h:.16})
  const saut=bouton(terrasse,X0+.09,1.10,.22,'🪂 SAUTER',m.rouge,()=>versPlanche(),{l:.34,h:.17,ry:Math.PI/2,rx:-.5});saut.actif=false
  const menu=new T.Group();menu.visible=false;joueur.add(menu);const panneau=new T.Mesh(J(new T.PlaneGeometry(.62,.46)),J(new T.MeshBasicMaterial({color:0x0b0d14,transparent:true,opacity:.86})));panneau.position.z=-.02;menu.add(panneau)
  bouton(menu,0,.13,0,'Continuer',m.vert,()=>{menu.visible=false},{l:.5,h:.10});bouton(menu,0,0,0,'Recommencer',m.noir,()=>{menu.visible=false;recommencer()},{l:.5,h:.10});bouton(menu,0,-.13,0,'← Retour au salon',m.rouge,()=>k.gallery(),{l:.5,h:.10})
  function devant(o,d,y){a.set(0,0,-1).applyQuaternion(tq).setY(0).normalize();o.position.copy(tp).addScaledVector(a,d);o.position.y=tp.y+y;o.rotation.set(0,Math.atan2(-a.x,-a.z),0)}
  function ouvrirMenu(){menu.visible=true;radio.visible=false;devant(menu,.55,-.18)}
  const ecranM=document.createElement('canvas');ecranM.width=ecranM.height=128;const mc=ecranM.getContext('2d'),mt=J(new T.CanvasTexture(ecranM));mt.colorSpace=T.SRGBColorSpace;const montre=new T.Group();joueur.add(montre);at.piece(montre,[at.B(0,0,-.006,.05,.05,.012)],m.noir);const cadran=new T.Mesh(J(new T.PlaneGeometry(.044,.044)),J(new T.MeshBasicMaterial({map:mt})));cadran.position.z=.001;montre.add(cadran);let montreA=0
  const plaque=document.createElement('canvas');plaque.width=1024;plaque.height=160;const pc=plaque.getContext('2d'),pt=J(new T.CanvasTexture(plaque));pt.colorSpace=T.SRGBColorSpace;const radio=new T.Mesh(J(new T.PlaneGeometry(.92,.144)),J(new T.MeshBasicMaterial({map:pt,transparent:true,depthTest:false,toneMapped:false})));radio.renderOrder=40;radio.visible=false;joueur.add(radio);let finRadio=0
  function parler(t,d=4.5){
    pc.clearRect(0,0,1024,160);pc.fillStyle='rgba(8,10,18,.82)';pc.beginPath();pc.roundRect(4,4,1016,152,34);pc.fill();pc.textBaseline='middle';pc.fillStyle='#ffb347';pc.font='800 34px Arial';pc.fillText('📻 BOULON',34,40);pc.fillStyle='#fff'
    let s=50;const mots=t.split(' ');let l;do{pc.font=`600 ${s}px Arial`;l=[''];for(const w of mots){if(pc.measureText(l.at(-1)+w).width>940)l.push('');l[l.length-1]+=w+' '}s-=2}while(l.length>2);l.forEach((x,i)=>pc.fillText(x,34,l.length>1?82+i*46:104));pt.needsUpdate=true;radio.visible=true;devant(radio,1.1,-.56);finRadio=temps+d;dire(t.replace(/[^\p{L}\p{N}\s.,!?'’…-]/gu,''))
  }

  // ---------- Le déroulement ----------
  const son=ambiance();let temps=0,etape='choix',total=true,vy=0,rafale=0,prochaine=0,avance=0,sansPrise=0,glisse=null,lien_=null,secousse=0,chuteV=0,noir=0,onde=-1,artifice=-1,coeur=0,lent=0,mesures=0,penche=0,roulis=0,descente=0,fini=false,lame={x:0,y:0,ok:false},photoA=-1,vuBas=false,pigeonFait=false,glissade=false,parle={}
  const une=(cle,t,d)=>{if(parle[cle])return;parle[cle]=true;parler(t,d)}
  function choisir(t){total=t;choix.visible=false;cd.actif=ct.actif=false;etape='pret';monter.actif=true;parler('Bienvenue dans l’équipe ! Pèse sur le bouton vert, à ta droite. On monte.',6)}
  function partir(){if(etape==='pret'&&vitre<2){etape='monte';vitre++;sale.visible=false;depart=nacelle.position.y;bruit('metal',.7);son.battre(.3);if(vitre===0)parler('Tiens-toi bien !',2.5);if(vitre===2)parler('On traverse les nuages. Prochain arrêt : le 88e.',4)}else if(etape==='lave')parler('Lave la vitre avant de monter !',3)}
  let depart=0,bas_=0 // la vitre à laver se place à la hauteur du joueur, grand ou petit
  function arriver(){
    etape='lave';salir();sale.visible=true;bas_=borne(tp.y-1.55,-.35,.12);sale.position.set(0,nacelle.position.y+CY+bas_,FACE+.006);bruit('metal',.8);main.cotes.forEach(h=>main.vibrer(h,.6,90));photoA=temps+.35
    parler(['Prends la raclette devant toi, puis frotte la vitre.','Encore une ! Fais attention aux pigeons.','Le 88e étage. La dernière vitre. Et regarde pas en bas…'][vitre],5.5)
  }
  function propre(){
    sale.visible=false;bruit('verre',1);bruit('bravo',.7);main.cotes.forEach(h=>main.vibrer(h,.4,120));lacherTout('raclette')
    if(vitre<2){etape='pret';parler(vitre?'Elle brille ! Pèse sur le bouton vert.':'Beau travail ! Regarde : c’est toi, dans la vitre. Maintenant, retourne-toi…',6)}
    else{etape='fil';avance=0;prochaine=3.2;harnais.visible=true;aller(-.66,NY,0,2.2,()=>{});parler('Il manque juste une chose : le grand néon, sur l’autre tour. Tourne-toi à gauche. Attrape les câbles et tire-toi.',9)}
  }
  const lacherTout=t=>{for(const h of main.cotes)if(!t||h.prise===t)h.prise=null}
  function recommencer(){
    lacherTout();etape='choix';vitre=-1;choix.visible=true;cd.actif=ct.actif=true;nacelle.position.y=SOL_JEU;joueur.position.set(0,SOL_JEU,0);sale.visible=harnais.visible=voileP.visible=feux.visible=traits.visible=roger.visible=false;vol=null;saut.actif=false;angle=.45;onde=artifice=-1;v.u.uOnde.value=-1e4;neon.material.color.setHex(0x33363d);aura.material.uniforms.f.value=0;lampe.intensity=0;rafale=0;chuteV=0;glisse=null;pigeonFait=glissade=vuBas=false;parle={};noir=1;N.porte.rotation.y=0;roulis=descente=0;photoA=temps+.05;parler('Choisis : doux, ou vertige total ?',5)
  }
  /* On déplace le joueur en ligne droite, à vitesse douce. */
  const aller=(x,y,z,d,fin)=>{glisse={de:joueur.position.clone(),a:V(x-tp.x*0,y,z),d,t:0,fin}}
  function terrasseOui(){lacherTout();etape='terrasse';harnais.visible=false;bruit('fete',.7);aller(X0+.72,NY,0,2.4,()=>{});parler('Tu l’as fait ! Sous tes pieds, c’est du verre. Avance, puis baisse le gros levier rouge.',7)}
  function allumer(){if(onde>=0)return;onde=0;artifice=0;feux.visible=true;bruit('metal',1);bruit('fete',1);main.cotes.forEach(h=>main.vibrer(h,1,250));lacherTout();setTimeout(()=>{if(k.alive){saut.actif=true;parler('Wow ! Toute la ville te voit ! Pour redescendre : le menu à ton poignet… ou ce gros bouton rouge.',8)}},4200)}
  function versPlanche(){if(etape!=='terrasse')return;saut.actif=false;etape='vers';harnais.visible=false;aller(XP,NY,1.2,2.2,()=>{etape='planche';avance=0});parler('Le parachute est attaché. Tourne-toi à gauche, vers la planche, et tire-toi jusqu’au bout.',8)}
  function sauter(){lacherTout();etape='saut';chuteV=0;bruit('zip',1);parler('Yahouuuu !',2)}
  /* Glisser du fil : le harnais retient toujours. */
  function tomber(){lacherTout();etape='pendu';chuteV=0;pendu={y:0,t:0};bruit('oups',1);bruit('fouet',1);main.cotes.forEach(h=>main.vibrer(h,1,300))}
  let pendu=null
  function envoler(){if(!vol||vol.part)return;vol.part=temps;bruit('fouet',.6);bruit('couac',.6)}

  // ---------- Les mains ----------
  const monde=(p,o)=>o.copy(p).applyMatrix4(joueur.matrixWorld)
  function ligneActive(){return etape==='fil'?{axe:'x',s:-1,L:F.a-F.b,o:F.a,cy:NY+1.05,lat:'z',c:0}:etape==='planche'?{axe:'z',s:1,L:P.b-P.a,o:P.a,cy:NY+1.06,lat:'x',c:XP}:null}
  function saisir(h){
    monde(h.p,a)
    if(etape==='lave'&&main.cotes.every(x=>x.prise!=='raclette')){racl.getWorldPosition(b);if(a.distanceTo(b)<.24||Math.hypot(a.x,a.z+.5)<.42&&Math.abs(a.y-nacelle.position.y-.75)<.5){h.prise='raclette';main.sentir(h,.5,40);bruit('prendre',.6);return}}
    const l=ligneActive();if(l){const lat=a[l.lat]-l.c,u=(a[l.axe]-l.o)*l.s;if(Math.abs(Math.abs(lat)-.43)<.24&&Math.abs(a.y-l.cy)<.28&&u>-.6&&u<l.L+.5){h.prise='cable';h.ancre=a[l.axe];h.lat=l.c+Math.sign(lat)*.43;main.sentir(h,.55,35);bruit('metal',.25,Math.sign(lat));return}}
    if(etape==='terrasse'&&angle>-1){levier.localToWorld(b.set(0,.36,0));if(a.distanceTo(b)<.2){h.prise='levier';main.sentir(h,.5,40);bruit('prendre',.6)}}
  }
  function manier(dt){
    for(const h of main.cotes){
      if(!h.vue||!h.ferme){if(h.prise){if(h.prise==='cable')bruit('effleure',.5);h.prise=null}h.serre=false;continue}
      if(!h.serre){h.serre=true;saisir(h)}
    }
    // Tirer sur les câbles : la main reste accrochée, c'est nous qui avançons.
    const l=ligneActive();if(l){
      let somme=0,n=0;for(const h of main.cotes)if(h.prise==='cable'){somme+=h.ancre-monde(h.p,a)[l.axe];n++}
      if(n){const d=borne(somme/n,-2.4*dt,2.4*dt),avant_=joueur.position[l.axe];joueur.position[l.axe]+=d;const u=(joueur.position[l.axe]-l.o)*l.s;joueur.position[l.axe]=l.o+l.s*borne(u,Math.min(0,(avant_-l.o)*l.s),l.L+.2);avance+=Math.abs(d);if(avance>.5){avance=0;bruit('effleure',.8);if(Math.random()<.25)bruit('metal',.12)}}
      joueur.updateMatrixWorld(true);const u=(monde(tp,a)[l.axe]-l.o)*l.s
      l.u=u;l.n=n;return l
    }
    const h=main.cotes.find(h=>h.prise==='levier');if(h){monde(h.p,a);levier.parent.worldToLocal(a).sub(levier.position);angle=borne(Math.min(angle,Math.atan2(-a.x,a.y)*-1<9?-Math.atan2(a.x,a.y):angle),-1.25,.45);main.vibrer(h,.15,12);if(angle<-.95){angle=-1.25;allumer()}}
    return null
  }
  const mq=new T.Matrix4(),zz=V(),bz=V(),by_=V()
  function laver(dt){
    const h=main.cotes.find(h=>h.prise==='raclette')
    if(!h){racl.position.lerp(a.set(0,nacelle.position.y+.72,-.47),1-Math.exp(-dt*9));racl.quaternion.slerp(q.setFromEuler(E.set(Math.PI/2+.25,0,0)),1-Math.exp(-dt*9));lame.ok=false;return}
    monde(h.p,racl.position);racl.quaternion.copy(joueur.quaternion).multiply(h.q)
    b.set(0,0,-.19).applyQuaternion(racl.quaternion).add(racl.position);const loin=b.z-(FACE+.012)
    if(loin<.2){
      // La lame se pose à plat sur la vitre, comme la vraie : elle glisse, elle ne traverse pas.
      zz.copy(b).sub(racl.position);bz.set(1,0,0).applyQuaternion(racl.quaternion);const ang=Math.atan2(bz.y,bz.x);b.z=FACE+.012;racl.position.z=Math.max(racl.position.z,FACE+.07)
      if(etape==='lave'){const x=b.x-sale.position.x,y=b.y-sale.position.y;let g=ang;if(Math.abs(g)>Math.PI/2)g-=Math.sign(g)*Math.PI
        if(!lame.ok){lame.x=x;lame.y=y}const d=Math.hypot(x-lame.x,y-lame.y);if(d>.006||!lame.ok){const neuf=essuyer(x,y,.44,g,lame.x,lame.y);main.vibrer(h,.10+Math.min(.35,d*4),18);if(neuf&&temps>(lame.son||0)){lame.son=temps+.32;bruit(Math.random()<.3?'couine':'papier',.35)}lame.x=x;lame.y=y}lame.ok=true
        if(vitre===1&&net>.45&&!pigeonFait){pigeonFait=true;roger.visible=true;vol={de:V(-6,nacelle.position.y+5,7),a:V(.42,nacelle.position.y+.64,-.52),t:0}}
        if(vitre===2&&net>.5&&!glissade){glissade=true;if(total){secousse=1;bruit('metal',1);bruit('boing',.6);main.cotes.forEach(h=>main.vibrer(h,1,260));parler('Oups… un câble a glissé. C’est rien. Je pense.',5)}}
        if(net>.9)propre()}
    }else lame.ok=false
  }
  /* Les gants cartonnés du salon passent par la même lecture; ici on ajoute les boutons. */
  let menuAvant=false
  function presser(){
    for(const r of boutons){r.enfonce*=.8;r.o.position.z=r.t.position.z-.0185-0;const p=-.012*r.enfonce;r.o.position.z=p;r.t.position.z=p+.0185}
    const visible=r=>{let o=r.g;while(o){if(!o.visible)return false;o=o.parent}return r.actif}
    for(const h of main.cotes)if(h.vue)for(const r of boutons){if(!visible(r))continue;monde(h.pointe,a);r.g.worldToLocal(a);const dedans=Math.abs(a.x)<r.l/2+.012&&Math.abs(a.y)<r.h/2+.012&&a.z<.034&&a.z>-.09;const cle='b'+h.cote;if(dedans&&!r[cle]&&temps>r.repos&&!h.prise){r.repos=temps+.8;r.enfonce=1;main.sentir(h,.7,50);bruit('clic',.8);r.action();r[cle]=true;return}r[cle]=dedans}
    // La montre : l'autre index dessus ouvre le menu.
    const g=main.cotes[0],d=main.cotes[1];if(g.vue&&d.vue){const p=montre.position.distanceTo(d.pointe)<.035;if(p&&!menuAvant&&!d.prise&&!g.prise){ouvrirMenu();bruit('clic')}menuAvant=p}
  }
  const rayon=new T.Raycaster();rayon.far=2.6
  function viser(i){const c0=controllers[i];if(!c0.visible)return null;mq.multiplyMatrices(porteur.matrixWorld,c0.matrix);rayon.ray.origin.setFromMatrixPosition(mq);rayon.ray.direction.set(0,0,-1).transformDirection(mq);let mieux=null;for(const r of boutons){let o=r.g,vu=r.actif;while(o&&vu){vu=o.visible;o=o.parent}if(!vu)continue;const h=rayon.intersectObject(r.o,false)[0];if(h&&(!mieux||h.distance<mieux.h.distance))mieux={r,h}}return mieux}
  const off=controllers.map((c0,i)=>{const f=()=>{const x=viser(i);if(x&&temps>x.r.repos&&x.h.distance>.12){x.r.repos=temps+.8;x.r.enfonce=1;bruit('clic',.8);x.r.action()}};c0.addEventListener('selectstart',f);return()=>c0.removeEventListener('selectstart',f)})

  // ---------- Chaque image ----------
  function lire(t,fr,dt){
    const p=fr.getViewerPose(local);if(!p)return false
    const o=p.transform
    if(recentrer){recentrer=false;let y=o.position.y-1.62;const s=solReel&&fr.getPose(solReel,local);if(s)y=s.transform.position.y;if(o.position.y-y<1.22||o.position.y-y>2.3)y=o.position.y-1.5;repere.position.set(o.position.x,y,o.position.z);repere.rotation.set(0,Math.atan2(o.matrix[8],o.matrix[10])-cap,0);repere.updateMatrixWorld(true)}
    M.copy(repere.matrixWorld).invert();mq.fromArray(o.matrix).premultiply(M).decompose(tp,tq,a)
    main.lire(fr,local,session.inputSources,dt);main.racine.visible=true
    for(const s of session.inputSources)if(s.handedness==='left'&&s.gamepad?.buttons[5]?.pressed)recentrer=true
    return true
  }
  function corpsMaj(dt){
    E.setFromQuaternion(tq,'YXZ');let d=E.y-pose.cap;d=Math.atan2(Math.sin(d),Math.cos(d));if(Math.abs(d)>.35||pose.tourne){pose.tourne=Math.abs(d)>.06;pose.cap+=d*Math.min(1,dt*4)}
    const l=ligneActive(),av=a.set(-Math.sin(pose.cap),0,-Math.cos(pose.cap)),dr=b.set(Math.cos(pose.cap),0,-Math.sin(pose.cap));pose.capPieds=pose.cap
    if(l&&l.u!==undefined||l){
      // Sur le fil : un pied devant l'autre, posés à des endroits fixes du câble.
      const w=monde(tp,c)[l.axe],u=(w-l.o)*l.s,pas=.34;pose.capPieds=l.axe==='x'?Math.PI/2:Math.PI
      pose.pieds.forEach((p,i)=>{const n=(Math.floor((u/pas+i)/2)*2-i+.55)*pas,but=l.o+l.s*n-joueur.position[l.axe];p[l.axe]+=(but-p[l.axe])*Math.min(1,dt*7);const lat=l.c-joueur.position[l.lat]+(etape==='planche'?(i?-.08:.08):(i?-.012:.012));p[l.lat]+=(lat-p[l.lat])*Math.min(1,dt*9);const e=Math.abs(but-p[l.axe]);p.y=Math.min(.12,e*.4)+(etape==='fil'?.004:0)})
    }else pose.pieds.forEach((p,i)=>{const s=i?1:-1,x=tp.x-av.x*.06+dr.x*s*.11,z=tp.z-av.z*.06+dr.z*s*.11,e=Math.hypot(x-p.x,z-p.z);const libre=['pendu','saut','voile'].includes(etape);if(e>.13||p.va||libre){p.va=e>.02;p.x+=(x-p.x)*Math.min(1,dt*9);p.z+=(z-p.z)*Math.min(1,dt*9)}p.y=libre?.05+Math.sin(temps*7+i*3)*.06:Math.min(.07,e*.35)})
    corpsMoi.maj(pose)
    const reflet=etape!=='saut'&&etape!=='voile'&&joueur.position.x>-6&&joueur.position.z<3;miroir.visible=reflet;if(reflet){joueurM.position.copy(joueur.position);nacelleM.position.copy(nacelle.position);nacelleM.rotation.copy(nacelle.rotation);porteM.rotation.copy(N.porte.rotation);raclM.position.copy(racl.position);raclM.quaternion.copy(racl.quaternion);raclM.visible=racl.visible;corpsMiroir.maj(pose)}
  }
  function deroule(dt){
    const jp=joueur.position,l=manier(dt);laver(dt)
    if(glisse){glisse.t+=dt;jp.lerpVectors(glisse.de,glisse.a,doux(glisse.t/glisse.d));if(glisse.t>=glisse.d){const f=glisse.fin;glisse=null;f()}}
    if(etape==='monte'){
      const but=ARRETS[vitre],y=nacelle.position.y,reste=but-y,fait=y-depart,max=vitre===2?8.5:7;vy=Math.min(max,vy+dt*1.6,Math.sqrt(Math.max(.02,2*1.7*reste)),.5+fait*3);nacelle.position.y=Math.min(but,y+vy*dt);if(but-nacelle.position.y<.004){nacelle.position.y=but;vy=0;arriver()}
    }
    // Un treuil qui lâche un cran : la nacelle descend et penche, jamais la tête du joueur.
    if(secousse>0){secousse=Math.max(0,secousse-dt*.55)}const vise=etape==='lave'&&vitre===2&&glissade&&total?1:0;descente+=((vise*.24)-descente)*Math.min(1,dt*(vise?9:1.2));roulis+=(vise*.045-roulis)*Math.min(1,dt*(vise?8:1));const tangue=Math.sin(temps*1.1)*.004*borne(nacelle.position.y/200,0,1);nacelle.rotation.z=roulis+tangue+Math.sin(temps*21)*secousse*.012
    if(['choix','pret','monte','lave'].includes(etape))jp.y=nacelle.position.y-descente
    if(sale.visible)sale.position.y=ARRETS[vitre]+CY+bas_;const Y=['fil','terrasse','planche','vers','pendu','saut','voile','sol'].includes(etape)?NY:nacelle.position.y;fond.position.y=voile.position.y=Y+1.6;trou.set(rx0,rx1,Y-.6,Y+3.8);nacelle.position.x=0;N.cable.scale.y=Math.max(1,HAUT+14-nacelle.position.y);N.cable.position.y=1.7
    N.porte.rotation.y+=((['fil','pendu'].includes(etape)?1.75:0)-N.porte.rotation.y)*Math.min(1,dt*2.5)
    // ---------- Sur le fil ----------
    let force=0
    if(etape==='fil'&&l){
      const u=l.u;if(u>1&&!vuBas){vuBas=true;parler(total?'Un câble. Trois cent seize mètres de vide. Lâche pas les deux mains en même temps !':'Un pas après l’autre. Le harnais te tient, prends ton temps.',6)}
      if(u>prochaine&&prochaine<11){prochaine+=3.6;rafale=-1.6;parler('Rafale ! Tiens-toi à deux mains !',3)}
      if(rafale<0){rafale=Math.min(0,rafale+dt);if(rafale===0)rafale=.001}else if(rafale>0){rafale+=dt;force=Math.sin(Math.min(1,rafale/2.8)*Math.PI);if(rafale>2.8)rafale=0;main.cotes.forEach(h=>{if(Math.random()<.4)main.vibrer(h,force*.6,30)});if(Math.random()<dt*2.5)bruit('metal',.2)}
      const tient=l.n;sansPrise=u>.9&&u<l.L-.9&&tient<(force>.55?1:0)+ (tient?0:1)?sansPrise+dt:0
      if(sansPrise>.7&&sansPrise-dt<=.7)parler('Attrape un câble !',2)
      if(total&&(sansPrise>2.4||force>.55&&!tient&&sansPrise>.9))tomber()
      if(u>l.L-.15)terrasseOui()
    }
    if(etape==='pendu'){pendu.t+=dt;if(pendu.t<4.2){const s=pendu.y+7.5;chuteV+=(s>0?-9.8:-s*16-chuteV*3.2)*dt;pendu.y+=chuteV*dt;if(s<=0&&!pendu.sec){pendu.sec=true;bruit('corde',1);bruit('boing',.7);main.cotes.forEach(h=>main.vibrer(h,1,300));parler('Je te tiens ! Le harnais, c’est fait pour ça. Je te remonte.',5)}}else pendu.y=Math.min(0,pendu.y+dt*2.6);jp.y=NY+pendu.y;if(pendu.t>4.2&&pendu.y>=0){jp.y=NY;etape='fil';sansPrise=-3;rafale=0;chuteV=0}}
    if(etape==='planche'&&l){if(l.u>l.L-.42&&!parle.bord){une('bord','Regarde en bas… puis lâche tout et saute, un pas en avant !',5);bruit('tambour1')}if(l.u>l.L-.25&&l.n===0||l.u>l.L+.05)sauter()}
    if(etape==='saut'){chuteV=Math.min(42,chuteV+9.2*dt);jp.y-=chuteV*dt;jp.z+=(9-jp.z)*dt*.35;if(jp.y<128){etape='voile';voileP.visible=true;voileP.scale.setScalar(.1);bruit('fouet',1);bruit('corde',1);main.cotes.forEach(h=>main.vibrer(h,1,400));parler('Parachute ! Profite de la vue.',4)}}
    if(etape==='voile'){const but=jp.y<14?2.2:9.5;chuteV+=(but-chuteV)*Math.min(1,dt*2.2);jp.y-=chuteV*dt;const u=doux((128-jp.y)/118);jp.x+=((XP+(0-XP)*u)-jp.x)*Math.min(1,dt*1.2);jp.z+=((9+(1.15-9)*u)-jp.z)*Math.min(1,dt*1.2);voileP.scale.lerp(a.setScalar(1),Math.min(1,dt*4));voileP.position.set(jp.x+tp.x+Math.sin(temps)*.12,jp.y+tp.y+4.4,jp.z+tp.z+Math.cos(temps*.8)*.12);if(jp.y<=.02){jp.y=0;etape='sol';chuteV=0;voileP.visible=false;bruit('mousse',1);bruit('fete',1);parler('Atterrissage parfait ! Demain, même heure ?',6);setTimeout(()=>{if(k.alive&&etape==='sol')ouvrirMenu()},3500)}}
    levier.rotation.z=angle
    // ---------- Le grand néon et la ville qui s'allume ----------
    if(onde>=0){onde+=dt;v.u.uOnde.value=onde<1.6?-1e4:(onde-1.6)*95;const f=onde<1.6?(Math.random()<.35?.9:.1):1,p=.92+.08*Math.sin(temps*9);neon.material.color.setRGB(3.4*f*p,.42*f,1.25*f);aura.material.uniforms.f.value=.55*f*p;lampe.intensity=60*f*p}
    if(artifice>=0){artifice+=dt;feux.material.uniforms.t.value=artifice-2.5;if(artifice>2.5&&Math.random()<dt*1.3)bruit('pop',.4)}
    // ---------- Le ciel vit ----------
    const w=temps*.045;dirigeable.position.set(-9+Math.sin(w)*85,NY-34+Math.sin(temps*.2)*2,78);dirigeable.rotation.y=Math.cos(w)>0?0:Math.PI
    const th=temps%46,hx=-190+th*13;helico.visible=th<30;helico.position.set(hx,NY-62+Math.sin(temps*.7)*2,34+Math.sin(th*.2)*8);helico.rotation.set(0,0,-.1);rotor.rotation.y=temps*26;feu.visible=temps%1<.5;son.helico(helico.visible&&jp.y>80?Math.max(0,1-helico.position.distanceTo(oeil)/130):0)
    for(const o of oiseaux){const t=temps*.24+o.p;o.g.position.set(-7+Math.cos(t)*o.r,Math.max(20,Math.max(jp.y,60)+o.h),9+Math.sin(t)*o.r*.8);o.g.rotation.set(0,-t,.25);const f=Math.sin(temps*7+o.p*5)*.5*(Math.sin(temps*.6+o.p)>-.2?1:.15)+.12;o.e[0].rotation.z=f;o.e[1].rotation.z=-f}
    if(vol){const r=roger;if(vol.part){const u=temps-vol.part;r.position.set(vol.a.x-u*2.6,vol.a.y+u*1.3,vol.a.z+u*u*2.6);r.rotation.set(0,1.9,0);ailesR.forEach((o,i)=>o.rotation.z=(i?-1:1)*Math.sin(temps*32)*1.1);if(u>5){r.visible=false;vol=null}}
      else{vol.t+=dt;const u=doux(vol.t/1.7);r.position.lerpVectors(vol.de,vol.a,u);r.position.y+=Math.sin(u*Math.PI)*.5;const bat=u<1;r.rotation.set(0,bat?-2.4:2.7+Math.sin(temps*.7)*.5,0);ailesR.forEach((o,i)=>{o.visible=bat;o.rotation.z=(i?-1:1)*Math.sin(temps*30)*1.1});teteR.position.z=-.065-Math.max(0,Math.sin(temps*6))*.014
        if(!bat&&!vol.dit){vol.dit=true;bruit('couac',.7);parler('Ah non, pas Roger ! Approche ta main pour le faire partir.',4.5)}
        if(!bat&&!vol.sale&&vol.t>3.4){vol.sale=true;bruit('prout',.8);const X=256+150,Y=150;px.globalCompositeOperation='source-over';for(const [x,y,r2,c] of [[0,0,30,'#f3f1e6'],[8,24,17,'#efeee4'],[-3,46,11,'#f3f1e6'],[2,2,12,'#9aa06a']]){px.fillStyle=c;px.beginPath();px.arc(X+x,Y+y,r2,0,7);px.fill()}texSale.needsUpdate=true;for(let gy=3;gy<12;gy++)for(let gx=16;gx<23;gx++){const c=gy*GX+gx;if(grille[c]){grille[c]=0;net-=1/(GX*GY)}}if(etape==='pret'){etape='lave';sale.visible=true}}
        if(!bat)for(const h of main.cotes)if(h.vue&&monde(h.p,a).distanceTo(r.position)<.3&&vol.t>2.4)envoler()
        if(vol&&!vol.part&&(etape==='monte'||vol.t>16))envoler()}}
    if(force>.05){traits.visible=true;for(let i=0;i<NT;i++){const s=semis[i];s[2]-=s[3]*dt*(1+force);if(s[2]<-12)s[2]+=24;mq.makeScale(1,1,.5+force*1.6).setPosition(oeil.x+s[0],oeil.y+s[1],oeil.z+s[2]);traits.setMatrixAt(i,mq)}traits.instanceMatrix.needsUpdate=true;traits.material.opacity=.3*force}else traits.visible=false
    fils.forEach((f,i)=>{f.position.z=Math.sin(temps*(2.2+i*.4)+i)*(.006+force*.035)*(i?1:.4);f.position.y=Math.sin(temps*(3.1+i))*(.003+force*.012)})
    if(harnais.visible){a.set(tp.x,tp.y-.62,tp.z).add(jp);b.set(a.x-.12,etape==='pendu'?NY+1.05:NY+1.05,.43);c.copy(b).sub(a);const L=c.length();harnais.position.copy(a).addScaledVector(c,.5);harnais.scale.y=L;harnais.quaternion.setFromUnitVectors(by_.set(0,1,0),c.divideScalar(L))}
    racl.visible=['pret','monte','lave','choix'].includes(etape)
    return force
  }
  k.external=(t,fr)=>{
    if(!k.alive)return
    const brut=(t-(k.vieux??t))/1000,dt=Math.min(.05,Math.max(0,brut));k.vieux=t;temps+=dt
    if(!lire(t,fr,dt))return
    joueur.updateMatrixWorld(true);presser();if(!k.alive||!S.children.length)return
    const force=deroule(dt),tombe=['pendu','saut'].includes(etape)?Math.min(1,Math.abs(chuteV)/30):etape==='voile'?.15:0
    joueur.updateMatrixWorld(true);corpsMaj(dt)
    porteur.matrix.copy(joueur.matrixWorld).multiply(M.copy(repere.matrixWorld).invert());porteur.matrixWorldNeedsUpdate=true
    monde(tp,oeil)
    // La montre au poignet : l'altitude, en vrai.
    const g=main.cotes[0];montre.visible=g.vue;if(g.vue){mq.makeBasis(a.set(0,-1,0),b.set(0,0,1),c.set(-1,0,0));montre.quaternion.setFromRotationMatrix(mq).premultiply(g.q);montre.position.copy(g.poignet).add(a.set(-.034,.012,0).applyQuaternion(g.q));if(temps>montreA){montreA=temps+.25;mc.fillStyle='#05070b';mc.fillRect(0,0,128,128);mc.textAlign='center';mc.fillStyle='#ffb347';mc.font='800 46px Arial';mc.fillText(Math.max(0,Math.round(joueur.position.y)),64,62);mc.fillStyle='#fff';mc.font='600 20px Arial';mc.fillText('mètres',64,86);mc.fillStyle='#4dd2ff';mc.fillText('menu',64,114);mt.needsUpdate=true}}
    if(radio.visible){if(temps>finRadio)radio.visible=false;else{const y=radio.position,av=a.set(0,0,-1).applyQuaternion(tq).setY(0).normalize();y.lerp(b.copy(tp).addScaledVector(av,1.1).setY(tp.y-.56),Math.min(1,dt*2.2));radio.lookAt(monde(tp,b))}}
    // Le cœur s'emballe quand on regarde en bas de haut.
    a.set(0,0,-1).applyQuaternion(tq);const bas=borne((-a.y-.25)*1.6,0,1),peur=borne(oeil.y/300,0,1)*(.25+bas*.75);penche+=(peur-penche)*Math.min(1,dt*1.4);coeur-=dt;if(coeur<=0&&penche>.18){coeur=1.05-penche*.5;son.battre(.12+penche*.6);if(penche>.45)main.cotes.forEach(h=>main.vibrer(h,.12*penche,45))}
    son.regler(oeil.y,force,tombe)
    v.u.uBrume.value=1+16*Math.exp(-(((oeil.y-168)/8)**2))*(etape==='saut'?.2:1)
    if(photoA>0&&temps>photoA){photoA=-1;const y=oeil.y;setTimeout(()=>{if(k.alive)refleter(0,y,1.4)})} // entre deux images, jamais pendant
    noir=Math.max(0,noir-dt*1.3);const f=Math.max(tombe*.75,glisse?.3:0,etape==='monte'?0:0),cu=cache.material.uniforms;cu.f.value+=(f-cu.f.value)*Math.min(1,dt*5);cu.n.value=noir;cache.visible=cu.f.value>.02||noir>0;tetiere.position.copy(tp);tetiere.quaternion.copy(tq)
    v.tick(temps,oeil)
    laser.forEach((o,i)=>{const x=viser(i);o.visible=!!x&&x.h.distance>.12;if(o.visible)o.matrix.multiplyMatrices(porteur.matrix,controllers[i].matrix).scale(a.set(1,1,x.h.distance)),o.matrixWorldNeedsUpdate=true})
    // Si le casque peine, on simplifie les pièces derrière les vitres lointaines.
    if(brut>0&&brut<.2){lent+=(brut-lent)*.02;if(++mesures>240&&lent>.0168&&v.u.uDetail.value){v.u.uDetail.value=0;renderer.xr.setFoveation?.(1)}}
    renderer.render(S,cam)
  }
  k.dispose=()=>{off.forEach(f=>f());son.fermer();main.fermer();renderer.toneMapping=avant.tone;renderer.toneMappingExposure=avant.expo;renderer.xr.setFoveation?.(.35);S.environment=null;globalThis.speechSynthesis?.cancel?.();v.fermer();for(const x of m.jeter)x.dispose?.()}
  k.vertige={get etape(){return etape},get net(){return net},joueur,nacelle,main,tp,get u(){return ligneActive()},get angle(){return angle},v,boutons,renderer}
  parler('Choisis : doux, ou vertige total ?',6)
}
