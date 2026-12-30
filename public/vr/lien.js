// Le fil entre les casques d'un même salon. Aucun affichage ici.
// Le site sert à se trouver (/api/vr/salon); ensuite les casques se parlent directement (WebRTC).
// Si un réseau bloque le direct, les messages passent par le site, plus lentement : « relais ».
export const ANIMAUX=[['renard','🦊','Renard'],['grenouille','🐸','Grenouille'],['cochon','🐷','Cochon'],['lapin','🐰','Lapin'],['chat','🐱','Chat'],['ours','🐻','Ours'],['poule','🐔','Poule'],['lion','🦁','Lion'],['vache','🐮','Vache'],['mouton','🐑','Mouton']]
export const nomDe=a=>(ANIMAUX.find(x=>x[0]===a)||ANIMAUX[0])[2]
export const imageDe=a=>(ANIMAUX.find(x=>x[0]===a)||ANIMAUX[0])[1]
const STUN=[{urls:['stun:stun.cloudflare.com:3478','stun:stun.l.google.com:19302']}]
const hasard=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>'abcdefghijklmnopqrstuvwxyz234567'[b&31]).join('')
const garde=(boite,cle,v)=>{try{if(v===undefined)return JSON.parse(boite().getItem(cle)||'null');if(v===null)boite().removeItem(cle);else boite().setItem(cle,JSON.stringify(v))}catch{return null}}
const L=()=>localStorage,S=()=>sessionStorage

/* Une édition sans multijoueur (Meta Horizon) : le salon reste en solo. */
export const SEUL={etat:'seul',ensemble:false,membres:[],demandes:[],relies:[],sur:()=>()=>{}}

export function creerLien({page='salon',url='/api/vr/salon',RTC=globalThis.RTCPeerConnection,delaiDirect=12000}={}){
  const inst=hasard(10),ecoute=new Map(),pairs=new Map()
  let secret=garde(L,'nowis-vr-casque');if(typeof secret!=='string'||secret.length<20){secret=hasard(32);garde(L,'nowis-vr-casque',secret)}
  let animal=garde(L,'nowis-vr-animal')||ANIMAUX[Math.random()*ANIMAUX.length|0][0],amis=garde(L,'nowis-vr-amis')||[]
  let place=null,vue=null,etat='seul',sortie=[],ordres={},minuterie=0,enCours=false,erreurs=0,dernier=0,micro=null,monAmi='',presse=false,audible=()=>true,veutPublic=false
  const emettre=(t,...a)=>{for(const f of [...(ecoute.get(t)||[])])try{f(...a)}catch(e){console.warn('Salon',t,e)}}
  const poster=async corps=>{
    const r=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(corps),keepalive:!!corps.quitter,signal:AbortSignal.timeout?.(12000)})
    const d=await r.json().catch(()=>({}));if(!r.ok)throw Object.assign(Error(d.error||'Le salon ne répond pas. Réessaie dans un instant.'),{statut:r.status});return d
  }
  const base=()=>({ami:secret,animal,inst,page})

  // ---------- Se trouver ----------
  function poser(p,e){place=p;etat=e;if(p.ami)monAmi=p.ami;garde(S,'nowis-vr-salon',{...p,etat:e,t:Date.now()});erreurs=0}
  /* Prendre une place, en quittant proprement l'ancienne. Si on a changé d'idée entre-temps, seule la dernière demande compte. */
  let demande=0
  async function prendre(corps,plus,suite){
    const n=++demande;quitter();const r=await poster({...corps,...base()}),p={code:r.salon?.code||corps.code,jeton:r.jeton,id:r.id,...plus}
    if(n!==demande){poster({action:'tour',code:p.code,jeton:p.jeton,inst,page,quitter:true}).catch(()=>{});return false}
    poser(p,r.salon?'ensemble':'attente');if(r.salon)lireVue(r.salon);else emettre('membres');prochain(suite);return p.code
  }
  const creer=()=>prendre({action:'creer'},{},600),entrer=code=>prendre({action:'entrer',code},{},700)
  /* Le hall public : on y entre sans code, avec sa maison et ses amis d'abord. */
  const hall=()=>prendre({action:'hall',amis},{hall:true},400)
  const proches=async()=>(await poster({action:'proches',ami:secret,amis})).salons
  /* Une autre page du site (Smash 50, MécaFab) reprend la place gardée dans l'onglet. */
  function reprendre(){const p=garde(S,'nowis-vr-salon');if(!p?.jeton||p.hall||Date.now()-p.t>120000)return false;poser(p,p.etat==='attente'?'attente':'ensemble');prochain(10);return true}
  function fermer(){
    clearTimeout(minuterie);for(const p of pairs.values())couper(p);pairs.clear()
    place=vue=null;etat='seul';sortie=[];ordres={};garde(S,'nowis-vr-salon',null)
  }
  function quitter(){const p=place;if(!p)return;for(const x of pairs.values())if(x.etat==='direct')try{x.sur.send(JSON.stringify([0,'_adieu']))}catch{/* déjà fermé */}
    fermer();poster({action:'tour',code:p.code,jeton:p.jeton,inst,page,quitter:true}).catch(()=>{});emettre('membres')}
  function rythme(){
    if(etat==='attente')return 1500
    const l=[...pairs.values()]
    if(l.some(p=>p.etat==='relais'))return 700
    if(l.some(p=>p.etat!=='direct'))return 900
    return !l.length?place.hall?2200:3500:vue?.membres[0]?.id===place.id?place.hall?3000:4500:12000
  }
  function prochain(ms){clearTimeout(minuterie);if(place)minuterie=setTimeout(battre,ms)}
  const vider=()=>{if(!presse&&!enCours){presse=true;prochain(Math.max(20,260-(Date.now()-dernier)))}}
  async function battre(){
    if(!place||enCours)return
    enCours=true;presse=false;dernier=Date.now();const ici=place,envoi=sortie.splice(0,30),o=ordres;ordres={}
    try{
      let budget=72000
      // Les messages relayés partent groupés, un paquet par joueur.
      for(const p of pairs.values())if(p.etat==='relais')for(let tours=0;budget>0&&tours<(p.file.length||p.pose?6:0);tours++){
        // Une lettre a une taille limite : on en remplit quelques-unes, dans l'ordre.
        const m=[];let taille=0;while(p.file.length&&m.length<60){const l=JSON.stringify(p.file[0]).length+1;if(m.length&&taille+l>12800)break;taille+=l;m.push(p.file.shift())}
        budget-=taille
        const v=!tours&&p.pose||undefined;p.pose=null;if(!m.length&&!v)break
        envoi.push({a:p.id,d:{k:'relais',pour:p.inst,m,v}})
      }
      const r=await poster({action:'tour',code:ici.code,jeton:ici.jeton,inst,page,animal,...o,...(envoi.length?{signaux:envoi}:{})})
      if(place!==ici)return
      erreurs=0;garde(S,'nowis-vr-salon',{...ici,etat,t:Date.now()})
      if(r.attente){etat='attente';return}
      if(etat==='attente'){etat='ensemble';emettre('entre')}
      lireVue(r.salon);for(const s of r.signaux||[])await recevoirSignal(s).catch(e=>console.warn('Salon signal',e))
    }catch(e){
      if(place!==ici)return
      sortie.unshift(...envoi);ordres={...o,...ordres}
      // Place perdue, salon fermé ou refus : on revient seul, avec la raison.
      if([403,404].includes(e.statut)){fermer();emettre('fini',e.message);emettre('membres')}
      else if(++erreurs===4)emettre('panne',e.message)
    }finally{enCours=false;if(place)prochain(sortie.length?120:Math.min(9000,rythme()*(erreurs?1+erreurs:1)))}
  }
  function lireVue(v){
    const avant=JSON.stringify([vue?.membres,vue?.demandes,vue?.aller]);vue=v
    // Un ami déjà accepté entre tout de suite.
    const connu=v.demandes.find(d=>amis.includes(d.ami));if(connu&&!ordres.accepter)repondre(connu.id,true)
    for(const m of v.membres){if(m.id===place.id)continue;const p=pairs.get(m.id);if(!p||p.inst!==m.inst){if(p)couper(p);ouvrir(m)}else if(p.animal!==m.animal)p.animal=m.animal}
    for(const [id,p] of pairs)if(!v.membres.some(m=>m.id===id)){couper(p);pairs.delete(id);emettre('parti',id,p.animal)}
    if(avant!==JSON.stringify([v.membres,v.demandes,v.aller]))emettre('membres')
  }
  function repondre(id,oui){ordres[oui?'accepter':'refuser']=id;if(vue)vue.demandes=vue.demandes.filter(d=>d.id!==id);emettre('membres');vider()}

  // ---------- Se parler ----------
  function ouvrir(m){
    const p={id:m.id,inst:m.inst,animal:m.animal,etat:'cherche',file:[],n:0,vu:0,offre:+place.id<+m.id};pairs.set(m.id,p)
    p.patience=setTimeout(()=>{if(p.etat==='cherche'){p.etat='relais';salut(p);emettre('membres');vider()}},delaiDirect)
    if(!RTC){p.etat='relais';salut(p);return}
    if(p.offre)negocier(p)
  }
  function couper(p){clearTimeout(p.patience);clearTimeout(p.reprise);p.mort=true;p.son?.pause?.();if(p.son)p.son.srcObject=null;try{p.pc?.close()}catch{/* déjà fermé */}p.pc=null}
  function brancher(p){
    try{p.pc?.close()}catch{/* rien */}
    const pc=p.pc=new RTC({iceServers:STUN}),actif=()=>p.pc===pc&&!p.mort
    p.sur=pc.createDataChannel('sur',{negotiated:true,id:0});p.vite=pc.createDataChannel('vite',{negotiated:true,id:1,ordered:false,maxRetransmits:0})
    p.sur.onopen=()=>{if(!actif())return;const avant=p.etat;p.etat='direct';clearTimeout(p.patience);if(avant!=='relais')salut(p);ecouler(p);emettre('membres')}
    p.sur.onmessage=e=>{if(actif())recevoir(p,e.data)};p.vite.onmessage=e=>{if(actif())try{emettre('pose',p.id,JSON.parse(e.data))}catch{/* paquet abîmé */}}
    const perdu=()=>{if(!actif()||p.reprise)return;p.reprise=setTimeout(()=>{p.reprise=0;if(!actif())return;if(pc.connectionState==='connected'&&p.sur.readyState==='open')return
      p.etat='relais';emettre('membres');if(p.offre)negocier(p);else{sortie.push({a:p.id,d:{k:'refaire',pour:p.inst}});vider()}},pc.connectionState==='failed'?400:4000)}
    p.sur.onclose=perdu;pc.onconnectionstatechange=()=>{if(['failed','disconnected'].includes(pc.connectionState))perdu()}
    pc.ontrack=e=>{p.son??=Object.assign(new Audio(),{autoplay:true});p.son.srcObject=e.streams[0]||new MediaStream([e.track]);p.son.muted=!audible(p.id);p.son.play?.().catch(()=>{})}
    return pc
  }
  // On attend toutes les adresses du casque avant d'envoyer : un aller, un retour, c'est tout.
  const adresses=pc=>new Promise(r=>{if(pc.iceGatheringState==='complete')return r();const t=setTimeout(r,2500);pc.addEventListener('icegatheringstatechange',()=>{if(pc.iceGatheringState==='complete'){clearTimeout(t);r()}})})
  const voix=(p,pc)=>{const t=pc.getTransceivers()[0];if(t){t.direction='sendrecv';p.voix=t.sender;t.sender.replaceTrack(ma(p)).catch(()=>{})}}
  // Ma voix ne part que vers ceux qui sont au même endroit que moi.
  const ma=p=>micro&&audible(p.id)?micro:null
  async function negocier(p){
    const pc=brancher(p);pc.addTransceiver('audio',{direction:'sendrecv'});voix(p,pc)
    await pc.setLocalDescription(await pc.createOffer());await adresses(pc);if(p.pc!==pc)return
    sortie.push({a:p.id,d:{k:'offre',pour:p.inst,sdp:pc.localDescription.sdp}});vider()
  }
  async function recevoirSignal({de,inst:i,d}){
    const p=pairs.get(de);if(!p||p.inst!==i||d?.pour!==inst)return
    if(d.k==='relais'){for(const m of d.m)recevoir(p,m);if(d.v)emettre('pose',p.id,d.v);return}
    if(!RTC)return
    if(d.k==='refaire'&&p.offre)return void negocier(p)
    if(d.k==='offre'&&!p.offre){
      const pc=brancher(p);await pc.setRemoteDescription({type:'offer',sdp:d.sdp});voix(p,pc)
      await pc.setLocalDescription(await pc.createAnswer());await adresses(pc);if(p.pc!==pc)return
      sortie.push({a:de,d:{k:'reponse',pour:p.inst,sdp:pc.localDescription.sdp}});vider()
    }else if(d.k==='reponse'&&p.offre&&p.pc?.signalingState==='have-local-offer')await p.pc.setRemoteDescription({type:'answer',sdp:d.sdp})
  }
  const salut=p=>{envoyerA(p,'_salut',place.hall?{}:{ami:monAmi}) ;emettre('relie',p.id) // dans le hall commun, on ne laisse aucune trace
    // Un nouveau : on le dit aux autres, qui le chercheront tout de suite.
    if(!p.dit){p.dit=true;for(const x of pairs.values())if(x!==p&&x.etat==='direct')envoyerA(x,'_neuf',p.id)}}
  function envoyerA(p,t,d){p.file.push(JSON.stringify([++p.n,t,d]));if(p.file.length>200)p.file.shift();ecouler(p)}
  function ecouler(p){
    if(p.etat==='direct'&&p.sur?.readyState==='open')while(p.file.length)try{p.sur.send(p.file[0]);p.file.shift()}catch{return}
    else if(p.etat==='relais'&&p.file.length)vider()
  }
  function recevoir(p,brut){
    let m;try{m=JSON.parse(brut)}catch{return}
    const [n,t,d]=m;if(t==='_adieu'){couper(p);pairs.delete(p.id);if(vue)vue.membres=vue.membres.filter(x=>x.id!==p.id);emettre('parti',p.id,p.animal);emettre('membres');return}
    if(n<=p.vu)return;p.vu=n
    if(t==='_salut'){if(!place?.hall&&/^[a-f0-9]{24}$/.test(d?.ami)&&!amis.includes(d.ami)){amis=[d.ami,...amis].slice(0,30);garde(L,'nowis-vr-amis',amis)}return}
    if(t==='_neuf'){if(!pairs.has(String(d)))vider();return}
    emettre('message',p.id,t,d)
  }
  // ---------- Voix ----------
  async function parler(oui){
    if(!oui){micro?.stop();micro=null}
    else if(!micro){const f=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});micro=f.getAudioTracks()[0]}
    for(const p of pairs.values())p.voix?.replaceTrack(ma(p)).catch(()=>{});emettre('membres');return !!micro
  }
  crypto.subtle?.digest('SHA-256',new TextEncoder().encode('ami:'+secret)).then(b=>{monAmi=Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('').slice(0,24)}).catch(()=>{})

  return {
    sur(t,f){if(!ecoute.has(t))ecoute.set(t,new Set());ecoute.get(t).add(f);return()=>ecoute.get(t).delete(f)},
    creer,entrer,hall,proches,reprendre,quitter,repondre,parler,
    get etat(){return etat},get code(){return place?.code||''},get moi(){return place?.id||''},get animal(){return animal},get micro(){return !!micro},get aller(){return vue?.aller||null},
    choisir(a){animal=a;garde(L,'nowis-vr-animal',a);if(place)vider();emettre('membres')},
    get demandes(){return vue?.demandes||[]},
    /* Tout le monde, moi compris, dans l'ordre d'arrivée. etat : moi, cherche, direct ou relais. */
    get membres(){return (vue?.membres||[]).map(m=>({id:m.id,animal:m.id===place.id?animal:m.animal,page:m.page,moi:m.id===place.id,etat:m.id===place.id?'moi':pairs.get(m.id)?.etat||'cherche'}))},
    get relies(){return [...pairs.values()].filter(p=>p.etat!=='cherche').map(p=>p.id)},
    get ensemble(){return etat==='ensemble'&&[...pairs.values()].some(p=>p.etat!=='cherche')},
    get lent(){return [...pairs.values()].some(p=>p.etat==='relais')},
    dire(t,d,a){for(const p of pairs.values())if(!a||p.id===a)envoyerA(p,t,d)},
    vite(d,a){let s;for(const p of pairs.values())if(a&&!a.includes(p.id))continue;else if(p.etat==='relais')p.pose=d;else if(p.etat==='direct'&&p.vite?.readyState==='open'&&p.vite.bufferedAmount<8000)p.vite.send(s??=JSON.stringify(d))},
    annoncer(x){ordres.aller=x;vider()},
    get commun(){return !!place?.hall},
    /* Qui m'entend et que j'entends : f(id) dit vrai pour ceux qui sont au même endroit. */
    entendre(f){audible=f;for(const p of pairs.values()){if(p.son)p.son.muted=!f(p.id);const t=ma(p);if(p.voix&&p.voix.track!==t)p.voix.replaceTrack(t).catch(()=>{})}},
    /* On arrive toujours chez soi, en privé. Le hall public se choisit à chaque visite, jamais tout seul. */
    get public(){return veutPublic},
    chezMoi(){veutPublic=false;return creer()},dehors(){veutPublic=true;return hall()},
    get amis(){return amis.length},oublier(){amis=[];garde(L,'nowis-vr-amis',null);emettre('membres')},
    /* Attendre que les derniers messages soient partis avant de changer de page. */
    async partir(){const t=Date.now();while(Date.now()-t<1500&&[...pairs.values()].some(p=>p.file.length||p.sur?.bufferedAmount))await new Promise(r=>setTimeout(r,60));await new Promise(r=>setTimeout(r,250))}
  }
}
