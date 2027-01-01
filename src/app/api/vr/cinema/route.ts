import { cinemaDevice } from '@/lib/cinema-devices';
import { randomUUID } from 'node:crypto';
import { autoId, safeTitle, cinemaIndex, newClips, publicationFolder, readPoster, DEPTH_MAX_BYTES, historicTitles, depthOriginalId, isDepthSource, hasDepthOriginal, publishedDepths } from '@/lib/cinema-publications';
import { CINEMA_MAX_BYTES, CINEMA_UPLOAD_SECONDS } from '@/lib/cinema-limits';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import imports from '@/lib/cinema-imports.json';
import catalog from '../../../../../public/vr/clips.json';
import { requireApiPermission } from '@/features/crm/auth/api-guard';
import { authRequestErrorResponse, AuthRequestError, assertAuthOrigin } from '@/lib/auth-request-security';
import { consumeContactRateLimit } from '@/lib/contact-rate-limit';
import { getMaxUploadSizeBytes } from '@/lib/file-documents';
import { claimFileUploadIntent, getUploadFolder, issueFileUploadIntent, InvalidUploadIntent } from '@/lib/file-upload-intent';
import { storeFileInPersistentStorage, deleteFileFromPersistentStorage, prepareCinemaUpload, abortCinemaUpload, completeCinemaUpload, createPresignedUploadUrl, finalizeUploadedFile, getObjectForProxy, listCinemaObjects } from '@/lib/file-storage';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 120;
const mimeType = 'video/mp4';
// SBS assets are not standalone 2D catalog entries. The explicit 3D player opts in.
const stereoIds = new Set(['nowis3DS001']);
const valid = new Set([...catalog.videos, ...imports].map(v => v.id));
const known = (id: string) => {
  const original = depthOriginalId(id);
  return valid.has(id) || autoId.test(id) || (original !== null && isDepthSource(original, valid));
};
const video = z.string().max(75).refine(known);
const fields = { id: video, size: z.number().int().min(4096).max(CINEMA_MAX_BYTES) };
const receipt = { ...fields, storageKey:z.string().max(500), intent:z.string().max(4096) };
const uploadId = z.string().min(1).max(2048);
const requestSchema = z.discriminatedUnion('action', [
  z.object({action:z.literal('prepare'), ...fields, multipart:z.boolean().optional()}).strict(),
  z.object({action:z.literal('publish'), ...receipt, uploadId:uploadId.optional(),
    title:z.string().trim().refine(safeTitle).optional(), poster:z.string().max(350000).optional()}).strict(),
  z.object({action:z.literal('abort'), ...receipt, uploadId}).strict(),
]);
const json = (data:object, status=200) => NextResponse.json(data, {status, headers:{'Cache-Control':'private, no-store'}});
const fail = (error:string,status:number) => json({error},status);

async function published() {
  return cinemaIndex(await listCinemaObjects(), valid);
}

const originalIds = (rows: Awaited<ReturnType<typeof published>>) =>
  [...rows.keys()].filter(id => !depthOriginalId(id));

function depthTargets(rows: Awaited<ReturnType<typeof published>>) {
  const candidates = [...catalog.videos, ...imports, ...newClips(rows)];
  const targets = new Map<string,{id:string;title:string;depthId:string}>();
  for (const {id,title} of candidates) {
    if (hasDepthOriginal(id,rows,valid)) targets.set(id,{id,title,depthId:'depth-'+id});
  }
  for (const [i,title] of historicTitles.entries()) {
    const id = 'nowis-film-'+i;
    targets.set(id,{id,title,depthId:'depth-'+id});
  }
  return [...targets.values()];
}

// A publication can include a small inline JPEG. Keep the general CRM limits unchanged.
async function readCinemaJson(request: NextRequest, device: boolean) {
  if (!device) assertAuthOrigin(request);
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new AuthRequestError(415, 'Format invalide.');
  }
  const reader=request.body?.getReader();
  if (!reader) throw new AuthRequestError(400, 'Données manquantes.');
  const chunks: Uint8Array[]=[];
  let total=0;
  try {
    for (;;) {
      const chunk=await reader.read();
      if (chunk.done) break;
      total+=chunk.value.byteLength;
      if (total>370000) {
        await reader.cancel().catch(()=>undefined);
        throw new AuthRequestError(413, 'Miniature trop lourde.');
      }
      chunks.push(chunk.value);
    }
  } finally { reader.releaseLock(); }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new AuthRequestError(400, 'Données invalides.'); }
}

export async function GET(request: NextRequest) {
  try {
    if (request.nextUrl.searchParams.has('admin')) {
      const guard=await requireApiPermission(request,'documents','create');
      if (guard.error) return guard.error;
      if (guard.session.role !== 'ADMIN') return fail('Accès administrateur requis.',403);
      const rows=await published();
      return json({ids:originalIds(rows),imports:[...imports,...newClips(rows).map(v=>({...v,files:[],matches:[]}))],
        depthTargets:depthTargets(rows),depths:publishedDepths(rows),depthLimit:DEPTH_MAX_BYTES});
    }
    const id = request.nextUrl.searchParams.get('id');
    if (id !== null && !known(id)) return fail('Titre inconnu.',404);
    if (id !== null && depthOriginalId(id) && request.nextUrl.searchParams.get('layout') !== 'depth') return fail('Titre inconnu.',404);
    const available = await published();
    if (id === null) return NextResponse.json({ids:originalIds(available),limit:CINEMA_MAX_BYTES,
      depths:publishedDepths(available),extras:[...newClips(available),...imports.filter(song => available.has(song.id) && !stereoIds.has(song.id)).map(({id,title}) => ({id,title}))]},{
      headers:{'Cache-Control':'public, max-age=0, s-maxage=30, stale-while-revalidate=30'}
    });
    const clip=available.get(id);
    if (request.nextUrl.searchParams.has('poster')) {
      if (!clip?.poster) return fail('Image absente.',404);
      const image=await getObjectForProxy(clip.poster);
      if (!image.body || image.contentType!=='image/jpeg') return fail('Image indisponible.',422);
      return new Response(image.body,{headers:{'Content-Type':'image/jpeg','X-Content-Type-Options':'nosniff',
        'Cache-Control':'public, max-age=86400, s-maxage=604800'}});
    }
    const key=clip?.key;
    if (!key) return fail('Film absent.',404);
    if (stereoIds.has(id) && request.nextUrl.searchParams.get('layout') !== 'sbs') {
      return NextResponse.redirect(new URL('/vr?film=party-3d',request.nextUrl), {status:307, headers:{'Cache-Control':'private, no-store'}});
    }
    const range=request.headers.get('range');
    if (range && !/^bytes=(?:\d{1,12}-\d{0,12}|-\d{1,12})$/.test(range)) return fail('Plage invalide.',416);
    const file=await getObjectForProxy(key,range);
    if (file.contentType !== mimeType || !file.body) return fail('Format invalide.',422);
    const headers=new Headers({'Content-Type':mimeType,'Accept-Ranges':'bytes','X-Content-Type-Options':'nosniff',
      'Cache-Control':'public, max-age=300','Content-Disposition':'inline'});
    if (file.contentLength!=null) headers.set('Content-Length',String(file.contentLength));
    if (file.contentRange) headers.set('Content-Range',file.contentRange);
    return new Response(file.body,{headers,status:file.status});
  } catch(error) {
    if(error instanceof Error && error.name==='InvalidRange')return fail('Plage invalide.',416);
    return fail('Catalogue cinéma temporairement inaccessible.',503);
  }
}

export async function POST(request: NextRequest) {
  try {
    const device=request.headers.has('authorization');
    let actorId:string;
    if (device) {
      const id=await cinemaDevice(request);
      if (!id) return fail('Autorisation du PC invalide ou expirée.',401);
      actorId=id;
    } else {
      const guard=await requireApiPermission(request,'documents','create');
      if (guard.error) return guard.error;
      if (guard.session.role !== 'ADMIN') return fail('Accès administrateur requis.',403);
      actorId=guard.session.sub;
    }
    const draft=requestSchema.parse(await readCinemaJson(request,device));
    const automatic=autoId.test(draft.id);
    const depthOriginal=depthOriginalId(draft.id);
    if (device && !automatic) return fail("Ce PC peut seulement ajouter de nouvelles vidéos.",403);
    if (depthOriginal) {
      if (draft.size>DEPTH_MAX_BYTES) return fail('Carte de relief trop volumineuse (maximum 64 Mio).',413);
      if (draft.action==='publish' && (draft.title || draft.poster)) return fail('Carte de relief invalide.',400);
    }
    const poster=automatic && draft.action==='publish' ? readPoster(draft.poster || '') : null;
    if (automatic && draft.action==='publish' && (!poster || !draft.title)) return fail('Titre ou miniature invalide.',400);
    const actor={actorType:'crm' as const,actorId};
    const folder=getUploadFolder(actor)+'/staging/cinema/'+draft.id;
    const budget=await consumeContactRateLimit({scope:'file-upload:crm',identifier:'cinema:'+draft.action+':'+actor.actorId,max:120,windowMs:3600000});
    if (!budget.allowed) return fail('Limite de dépôts atteinte. Réessaie dans une heure.',429);
    if (draft.action==='prepare') {
      const rows = await published();
      if (depthOriginal && !hasDepthOriginal(depthOriginal,rows,valid)) return fail('Le film original doit être publié avant sa carte de relief.',409);
      if (rows.has(draft.id)) return fail('Ce titre est déjà disponible en VR.',409);
    }
    const meta={mimeType,size:draft.size,originalName:'film.mp4'};
    if (draft.action==='prepare') {
      if (draft.multipart && draft.size > 128 * 1024 ** 2) {
        const parts=await prepareCinemaUpload(folder,draft.size);
        try {
          const intent=await issueFileUploadIntent(actor,{...meta,storageKey:parts.storageKey},'cinema-upload');
          return json({...parts,intent});
        } catch (error) {
          await abortCinemaUpload(parts.storageKey,parts.uploadId).catch(()=>undefined);
          throw error;
        }
      }
      const upload=await createPresignedUploadUrl(meta,{folder,expiresInSeconds:CINEMA_UPLOAD_SECONDS});
      const storageKey=upload.storageKey;
      const intent=await issueFileUploadIntent(actor,{...meta,storageKey},'cinema-upload');
      return json({uploadUrl:upload.uploadUrl,storageKey,intent});
    }
    if (!draft.storageKey.startsWith(folder+'/')) return fail('Dépôt invalide.',400);
    const file={...meta,storageKey:draft.storageKey};
    try {
      await claimFileUploadIntent(draft.intent,actor,file,'cinema-upload');
    } catch (error) {
      // Honour single PUTs started on the previous version until their original grant expires.
      if (depthOriginal || automatic || !(error instanceof InvalidUploadIntent) || draft.uploadId || file.size>getMaxUploadSizeBytes()) throw error;
      await claimFileUploadIntent(draft.intent,actor,file);
    }
    if (draft.action==='abort') {
      await abortCinemaUpload(file.storageKey,draft.uploadId);
      return json({aborted:true});
    }
    let pending=draft.uploadId;
    try {
      const rows = await published();
      if (depthOriginal && !hasDepthOriginal(depthOriginal,rows,valid)) return fail('Film original indisponible.',409);
      if (rows.has(draft.id)) return fail('Ce titre est déjà disponible en VR.',409);
      if (pending) {
        await completeCinemaUpload(file.storageKey,pending,draft.size);
        pending=undefined;
      }
      if (automatic && poster && draft.title) {
        const folder=publicationFolder(draft.id,draft.title,randomUUID());
        const image=await storeFileInPersistentStorage(poster,{folder});
        try { await finalizeUploadedFile(file,folder); }
        catch (error) {
          await deleteFileFromPersistentStorage(image.storageKey).catch(()=>undefined);
          throw error;
        }
      } else {
        await finalizeUploadedFile(file,'nowis-cinema/public-v1/'+draft.id);
      }
    } finally {
      if (pending) await abortCinemaUpload(file.storageKey,pending).catch(()=>undefined);
    }
    return json({id:draft.id},201);
  } catch(error) {
    const response=authRequestErrorResponse(error);
    if (response) return response;
    if (error instanceof z.ZodError || error instanceof InvalidUploadIntent) return fail('Fichier ou autorisation invalide.',400);
    return fail('Publication interrompue. Vérifie le fichier et ta connexion.',503);
  }
}
