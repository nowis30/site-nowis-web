import {metadata,transfer} from './transfer.mjs?v=8';
import {checkReceipt,checkDecodedMetadata,verifyPublishedSource,validTarget,DepthCheckError} from './depth-import-checks.mjs?v=1';
const $=id=>document.getElementById(id);
const API='/api/vr/cinema';
const WORKERS=['worker-1','worker-2'];
const POLL=8000;
let folder=null,checking=false,running=false,paused=false,stopRequested=false,authenticated=false,generation=0;
let targets=new Map(),online={},states=new Map(),rows=new Map(),wake=null;
const progress=$('progress');
const delay=ms=>new Promise(resolve=>{
  const timer=setTimeout(()=>{if(wake===done)wake=null;resolve()},ms);
  const done=()=>{clearTimeout(timer);if(wake===done)wake=null;resolve()};wake=done;
});
const signal=()=>{wake?.()};
function showStatus(message){$('status').textContent=message}
function setNotice(message){$('notice').textContent=message}
function controls(){
  $('choose').disabled=!authenticated||running||checking||!window.showDirectoryPicker;
  $('pause').disabled=!running||paused||stopRequested;
  $('resume').disabled=!running||!paused||stopRequested||!authenticated;
  $('stop').disabled=!running||stopRequested;
}
function updateRows(){
  for(const [id,target] of targets){
    let row=rows.get(id);
    if(!row){
      const el=document.createElement('div'),title=document.createElement('strong'),state=document.createElement('span');
      el.className='item'; title.textContent=target.title;state.textContent='En attente de calcul';el.append(title,state);$('titles').append(el);
      rows.set(id,row={el,state});
    }
    const value=online[id]?{message:'Publié et disponible en VR',tone:'success'}:states.get(id)||{message:'En attente de calcul'};
    row.state.textContent=value.message;row.el.dataset.tone=value.tone||'';
  }
  for(const [id,row] of rows){if(!targets.has(id)){row.el.remove();rows.delete(id)}}
  const published=[...targets.keys()].filter(id=>online[id]).length;
  const blocked=[...targets.keys()].filter(id=>!online[id]&&states.get(id)?.tone==='error').length;
  $('counts').textContent=published+' cartes publiées sur '+targets.size+' titres · '+blocked+' à vérifier';
}
function record(id,value){
  states.set(id,{...states.get(id),...value});
  updateRows();
}
async function adminCatalog(){
  let response;
  try{response=await fetch(API+'?admin=1',{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(20000)})}
  catch{throw new DepthCheckError('Catalogue administrateur temporairement indisponible.',{retry:true})}
  if(response.status===401||response.status===403){authenticated=false;throw new DepthCheckError('Reconnecte-toi comme administrateur pour reprendre.',{status:response.status})}
  if(!response.ok)throw new DepthCheckError('Catalogue administrateur indisponible.',{retry:response.status>=500||response.status===429,status:response.status})
  let data;
  try{data=await response.json()}catch{throw new DepthCheckError('Session administrateur introuvable. Reconnecte-toi.',{status:401})}
  if(!Array.isArray(data.depthTargets)||typeof data.depths!=='object'||data.depths===null)throw new DepthCheckError('Le serveur de relief doit être actualisé.');
  targets=new Map(data.depthTargets.filter(validTarget).map(t=>[t.id,t]));
  online=Object.fromEntries(Object.entries(data.depths).filter(([id,d])=>targets.get(id)?.depthId===d));
  authenticated=true;controls();updateRows();
}
async function post(payload){
  let response;
  // Only transfer()'s normal upload receipt and ID leave this browser.
  try{response=await fetch(API,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(payload),signal:AbortSignal.timeout(120000)})}
  catch{throw new DepthCheckError('Transfert interrompu.',{retry:true})}
  let data={};try{data=await response.json()}catch{}
  if(!response.ok)throw new DepthCheckError(typeof data.error==='string'?data.error:'Publication interrompue.',
    {retry:response.status>=500||response.status===429||response.status===408||response.status===409,status:response.status});
  return data;
}
async function folderEntries(dir,list){
  // Scan no other directory; do not recurse into arbitrary folders.
  for await(const handle of dir.values()){
    if(stopRequested||paused)return;
    if(handle.kind!=='file')continue;
    const match=/^nowis-depth-(.+)\.mp4$/.exec(handle.name);
    if(!match)continue;
    const id=match[1];if(!targets.has(id)||online[id])continue;
    const existing=list.get(id)||[];existing.push({dir,handle});list.set(id,existing);
  }
}
async function scan(){
  const list=new Map();await folderEntries(folder,list);
  for(const name of WORKERS){
    if(stopRequested||paused)break;
    let sub;
    try{sub=await folder.getDirectoryHandle(name)}
    catch(e){if(e?.name==='NotFoundError')continue;throw e}
    await folderEntries(sub,list);
  }
  return list;
}
async function candidate(id,entry){
  const file=await entry.handle.getFile();
  let receipt;
  try{receipt=await (await entry.dir.getFileHandle('nowis-depth-'+id+'.json')).getFile()}
  catch(e){if(e?.name==='NotFoundError')return null;throw e}
  if(receipt.size>131072)throw new DepthCheckError('Reçu local trop volumineux.');
  const sig=[file.size,file.lastModified,receipt.size,receipt.lastModified].join(':');
  return{file,receipt,sig};
}
function retryAfter(attempt,status){
  return status===429?Math.min(300000,60000*Math.pow(2,Math.min(attempt-1,3))):
    Math.min(300000,10000*Math.pow(2,Math.min(attempt-1,5)));
}
async function processOne(id,entry){
  let c;
  try{c=await candidate(id,entry)}catch(e){record(id,{tone:'error',message:'Fichier local temporairement inaccessible.'});return}
  if(!c){record(id,{tone:'',message:'Calcul en cours : reçu en attente.'});return}
  const prior=states.get(id);
  if(prior?.sig===c.sig&&(prior.terminal||prior.next>Date.now()))return;
  const attempts=prior?.sig===c.sig?(prior.attempts||0)+1:1;
  try{
    let receipt;try{receipt=JSON.parse(await c.receipt.text())}catch{throw new DepthCheckError('Reçu incomplet ou illisible.')}
    const check=checkReceipt(receipt,id,c.file.size);
    record(id,{sig:c.sig,attempts,terminal:false,next:0,tone:'',message:'Contrôle de la carte MP4…'});
    await checkDecodedMetadata(await metadata(c.file),check);
    if(stopRequested||paused)return;
    record(id,{message:'Vérification du film original publié…'});
    await verifyPublishedSource(id,check);
    if(stopRequested||paused)return;
    record(id,{message:'Envoi de la carte de relief…'});progress.value=0;
    await transfer(targets.get(id).depthId,c.file,post,message=>{
      record(id,{message:'Transfert : '+message});
      const percent=/^(\d+) %/.exec(String(message));if(percent)progress.value=Number(percent[1]);
    });
    online[id]=targets.get(id).depthId;progress.value=100;
    record(id,{sig:c.sig,tone:'success',message:'Publié et disponible en VR'});
  }catch(error){
    if(error?.status===401||error?.status===403){
      authenticated=false;paused=true;setNotice('Session expirée : reconnecte-toi comme administrateur puis reprends.');
      record(id,{sig:c.sig,attempts,terminal:false,next:0,tone:'error',message:'Session administrateur requise.'});
      controls();return;
    }
    const retry=!(error instanceof DepthCheckError)||error.retry;
    const message=error instanceof DepthCheckError?error.message:'Erreur temporaire pendant le transfert.';
    const next=retry?Date.now()+retryAfter(attempts,error.status):0;
    record(id,{sig:c.sig,attempts,terminal:!retry,next,tone:'error',message:message+(retry?' Nouvelle tentative automatique.':'')});
  }
}
async function watch(run){
  let failures=0;
  while(run===generation&&!stopRequested){
    if(paused){showStatus('En pause. Aucun nouvel envoi.');await delay(POLL);continue}
    try{
      await adminCatalog();failures=0;setNotice('');
      if(stopRequested||paused)continue;
      showStatus('Surveillance du dossier de sortie…');
      const list=await scan();
      for(const [id,entries] of list){
        if(stopRequested||paused)break;
        if(online[id])continue;
        if(entries.length!==1){record(id,{tone:'error',message:'Deux fichiers pour ce titre : garde une seule carte de relief dans le dossier.'});continue}
        await processOne(id,entries[0]);
      }
      if(!stopRequested&&!paused)await delay(POLL);
    }catch(e){
      if(e?.status===401||e?.status===403||!authenticated){
        authenticated=false;paused=true;showStatus('En pause : connexion administrateur requise.');setNotice(e?.message||'Reconnecte-toi.');controls();continue;
      }
      if(e?.name==='NotAllowedError'||e?.name==='SecurityError'){
        setNotice('Le navigateur n’autorise plus le dossier sélectionné. Choisis-le à nouveau.');break;
      }
      if(e instanceof DepthCheckError&&!e.retry){setNotice(e.message);break}
      showStatus('Surveillance interrompue temporairement. Réessai automatique…');
      setNotice(e instanceof DepthCheckError?e.message:'Accès temporairement indisponible.');
      await delay(retryAfter(++failures,e?.status));
    }
  }
  folder=null;running=false;paused=false;stopRequested=false;controls();
  showStatus('Surveillance arrêtée. Aucun accès au dossier conservé.');
}
$('choose').onclick=async()=>{
  if(!authenticated||running)return;
  setNotice('');
  try{
    const handle=await window.showDirectoryPicker({mode:'read'});
    folder=handle;paused=false;stopRequested=false;running=true;generation++;controls();
    watch(generation);
  }catch(e){
    if(e?.name!=='AbortError')setNotice('Sélection du dossier impossible : aucun envoi effectué.');
  }
};
$('pause').onclick=()=>{paused=true;controls();showStatus('Pause demandée après le transfert en cours…');signal()};
$('resume').onclick=async()=>{
  if(!running||!paused)return;
  try{await adminCatalog();paused=false;setNotice('');controls();signal()}
  catch(e){setNotice(e instanceof DepthCheckError?e.message:'Connexion administrateur indisponible.');controls()}
};
$('stop').onclick=()=>{stopRequested=true;controls();showStatus('Arrêt demandé après le transfert en cours…');signal()};
window.addEventListener('focus',async()=>{
  // A login in the adjoining tab may restore the admin session.
  if(authenticated||checking)return;
  checking=true;controls();
  try{await adminCatalog();if(!running)showStatus('Session administrateur vérifiée. Choisis le dossier de sortie.')}
  catch(e){setNotice(e instanceof DepthCheckError?e.message:'Connexion administrateur indisponible.')}
  finally{checking=false;controls()}
});
(async()=>{
  if(!window.showDirectoryPicker){showStatus('Ce navigateur ne permet pas la surveillance de dossier. Utilise Edge ou Chrome sur le PC.');return}
  checking=true;controls();
  try{await adminCatalog();showStatus('Session administrateur vérifiée. Choisis le dossier de sortie.')}
  catch(e){setNotice(e instanceof DepthCheckError?e.message:'Connexion administrateur indisponible.');showStatus('Connexion administrateur nécessaire.')}
  finally{checking=false;controls()}
})();
