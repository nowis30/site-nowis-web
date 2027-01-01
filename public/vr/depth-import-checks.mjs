// The receipt is local, untrusted metadata. Only explicit, fully verified
// depth-sidecar-v1 exports are eligible. Never pass source.path to the API.
export const EDGE = 65536;
export const MAX_DEPTH_BYTES = 64 * 1024 ** 2;
const HARD_SOURCE_LIMIT = 4 * 1024 ** 3;
const HISTORICAL_FULL_LIMIT = 16 * 1024 ** 2;
const history = [83,84,118];
const idPattern = /^(?:[\w-]{11}|nowis-film-[0-2]|auto-[a-f0-9]{64})$/;
const integer = n=>Number.isSafeInteger(n)&&n>0;
const duration = n=>Number.isFinite(n)&&n>0;
export class DepthCheckError extends Error {
  constructor(message,{retry=false,status=0}={}) {super(message);this.name='DepthCheckError';this.retry=retry;this.status=status}
}
const invalid = message=>{throw new DepthCheckError(message)};
export function originalUrl(id) {
  if (!idPattern.test(id)||/^nowis(?:360|3DS)/.test(id)) invalid('Identifiant du film original invalide.');
  const i=/^nowis-film-([0-2])$/.exec(id);
  return i?'/vr/film/'+history[Number(i[1])]+'.mp4':'/api/vr/cinema?id='+encodeURIComponent(id);
}
export function validTarget(target) {
  return typeof target?.id==='string' && idPattern.test(target.id) && !/^nowis(?:360|3DS)/.test(target.id)
    && target.depthId==='depth-'+target.id && typeof target.title==='string';
}
export function checkReceipt(receipt,id,fileSize) {
  const {source,source_metadata:meta,stats,config}=receipt||{};
  const v=stats?.verification;
  if(receipt?.id!==id||receipt?.publication_eligible!==true) invalid('Reçu absent, non admissible ou associé à un autre titre.');
  if(!source||!integer(source.bytes)||source.bytes<4096||source.bytes>HARD_SOURCE_LIMIT||typeof source.edge_sha256!=='string'||!/^[a-f0-9]{64}$/.test(source.edge_sha256)) invalid('Signature de source manquante.');
  if(!meta||!duration(meta.duration)||!integer(meta.width)||!integer(meta.height)) invalid('Métadonnées de source non vérifiées.');
  if(config?.version!=='depth-sidecar-v1'||config?.fps!==10||(config.test_seconds!==null&&config.test_seconds!==undefined)) invalid('Rendu incomplet ou format de profondeur inconnu.');
  if(!integer(fileSize)||fileSize<4096||fileSize>MAX_DEPTH_BYTES||stats?.bytes!==fileSize) invalid('Taille du MP4 différente du reçu (ou supérieure à 64 Mio).');
  const [width,height]=Array.isArray(config.dimensions)?config.dimensions:[];
  if(!integer(width)||!integer(height)||width<32||height<32||width>1024||height>1024||width%2||height%2||!v||v.width!==width||v.height!==height||
    v.codec!=='h264'||v.yuv420p!==true||v.audio!==false||v.fps!==10) invalid('Dimensions ou format du MP4 non vérifiés (H.264, 10 i/s, sans piste audio).');
  if(!duration(v.duration)||!duration(stats.duration)||!integer(stats.frames)||Math.abs(v.duration-meta.duration)>.35||
    Math.abs(v.duration-stats.duration)>.2||Math.abs(stats.frames/10-stats.duration)>.15) invalid('Durée de la carte incompatible avec le film complet.');
  // Return only the fields needed by verification, not the source file path.
  return {bytes:source.bytes,edge_sha256:source.edge_sha256,sourceDuration:meta.duration,depthDuration:v.duration,width,height};
}
export function checkDecodedMetadata(meta,check) {
  if(meta?.width!==check.width||meta.height!==check.height||!duration(meta.duration)||
    Math.abs(meta.duration-check.depthDuration)>.25||Math.abs(meta.duration-check.sourceDuration)>.5)
      invalid('Le MP4 lu par ce navigateur ne correspond pas au reçu.');
}
async function readBounded(response, expected) {
  if(!response.body) throw new DepthCheckError('Lecture du film original indisponible.',{retry:true});
  const reader=response.body.getReader(), out=new Uint8Array(expected);
  let size=0;
  try{
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      if(size+value.length>expected)invalid('La plage reçue dépasse la taille attendue.');
      out.set(value,size);size+=value.length;
    }
  }catch(e){
    if(e instanceof DepthCheckError)throw e;
    throw new DepthCheckError('Lecture du film original interrompue.',{retry:true});
  }finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
  if(size!==expected)throw new DepthCheckError('Lecture de plage incomplète.',{retry:true});
  return out;
}
async function getRange(url,start,end,expectedTotal,fetcher) {
  let response;
  try{
    response=await fetcher(url,{method:'GET',headers:{Range:'bytes='+start+'-'+end},cache:'no-store',
      credentials:'same-origin',redirect:'error',signal:AbortSignal.timeout(30000)});
  }catch{throw new DepthCheckError('Connexion au film original indisponible.',{retry:true})}
  if(response.status!==206){
    await response.body?.cancel().catch(()=>{});
    throw new DepthCheckError(response.status>=500||response.status===429?'Le film original ne répond pas (réessai prévu).':
      'Le serveur ne fournit pas les plages nécessaires : source non certifiée, aucun envoi.',
      {retry:response.status>=500||response.status===429,status:response.status});
  }
  const range=/^bytes (\d+)-(\d+)\/(\d+)$/.exec(response.headers.get('Content-Range')||'');
  if(!range||Number(range[1])!==start||Number(range[2])!==end||Number(range[3])!==expectedTotal){
    await response.body?.cancel().catch(()=>{});
    invalid('Taille ou plage différente du MP4 publié : source non certifiée.');
  }
  return readBounded(response,end-start+1);
}
export async function verifyPublishedSource(id,check,fetcher=fetch) {
  const url=originalUrl(id);
  let first,last;
  // The three legacy static videos are small files served without reliable
  // Range support. Download ONLY those explicit same-origin originals under
  // a strict 16 MiB cap, verify the exact byte count, and hash their edges.
  // All other originals retain the bounded Range verification.
  if(/^nowis-film-[0-2]$/.test(id)&&integer(check.bytes)&&check.bytes<=HISTORICAL_FULL_LIMIT){
    let response;
    try{
      response=await fetcher(url,{method:'GET',headers:{},cache:'no-store',credentials:'same-origin',redirect:'error',signal:AbortSignal.timeout(30000)});
    }catch{throw new DepthCheckError('Connexion au film historique indisponible.',{retry:true})}
    if(response.status!==200){
      await response.body?.cancel().catch(()=>{});
      throw new DepthCheckError('Lecture complète du film historique indisponible.',{retry:response.status>=500||response.status===429,status:response.status});
    }
    const declared=response.headers.get('Content-Length');
    if(declared!==null&&Number(declared)!==check.bytes){
      await response.body?.cancel().catch(()=>{});invalid('Taille du film historique différente du fichier utilisé au calcul.');
    }
    const complete=await readBounded(response,check.bytes);
    first=complete.subarray(0,Math.min(EDGE,check.bytes));
    last=check.bytes>EDGE?complete.subarray(check.bytes-EDGE):new Uint8Array(0);
  }else{
    first=await getRange(url,0,Math.min(EDGE,check.bytes)-1,check.bytes,fetcher);
    last=check.bytes>EDGE
      ?await getRange(url,check.bytes-EDGE,check.bytes-1,check.bytes,fetcher):new Uint8Array(0);
  }
  const pair=new Uint8Array(first.length+last.length);
  pair.set(first);pair.set(last,first.length);
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',pair)),n=>n.toString(16).padStart(2,'0')).join('');
  if(digest!==check.edge_sha256)invalid('Le MP4 publié est différent du fichier utilisé au calcul. Aucun envoi; refaire la carte depuis le film en ligne.');
  return true;
}
