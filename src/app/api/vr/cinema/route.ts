import { CINEMA_MAX_BYTES, CINEMA_UPLOAD_SECONDS } from '@/lib/cinema-limits';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import imports from '@/lib/cinema-imports.json';
import catalog from '../../../../../public/vr/clips.json';
import { requireApiPermission } from '@/features/crm/auth/api-guard';
import { authRequestErrorResponse, readAuthJson } from '@/lib/auth-request-security';
import { consumeContactRateLimit } from '@/lib/contact-rate-limit';
import { getMaxUploadSizeBytes } from '@/lib/file-documents';
import { claimFileUploadIntent, getUploadFolder, issueFileUploadIntent, InvalidUploadIntent } from '@/lib/file-upload-intent';
import { prepareCinemaUpload, abortCinemaUpload, completeCinemaUpload, createPresignedUploadUrl, finalizeUploadedFile, getObjectForProxy, listCinemaObjects } from '@/lib/file-storage';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 120;
const mimeType = 'video/mp4';
const valid = new Set([...catalog.videos, ...imports].map(v => v.id));
const video = z.string().length(11).refine(id => valid.has(id));
const fields = { id: video, size: z.number().int().min(4096).max(CINEMA_MAX_BYTES) };
const receipt = { ...fields, storageKey:z.string().max(500), intent:z.string().max(4096) };
const uploadId = z.string().min(1).max(2048);
const requestSchema = z.discriminatedUnion('action', [
  z.object({action:z.literal('prepare'), ...fields, multipart:z.boolean().optional()}).strict(),
  z.object({action:z.literal('publish'), ...receipt, uploadId:uploadId.optional()}).strict(),
  z.object({action:z.literal('abort'), ...receipt, uploadId}).strict(),
]);
const json = (data:object, status=200) => NextResponse.json(data, {status, headers:{'Cache-Control':'private, no-store'}});
const fail = (error:string,status:number) => json({error},status);

async function published() {
  const result = new Map<string,string>();
  for (const key of await listCinemaObjects()) {
    const match = /^nowis-cinema\/public-v1\/([\w-]{11})\/\d{4}\/\d{2}\/\d{13}-[0-9a-f-]{36}-film\.mp4$/.exec(key);
    if (match && valid.has(match[1]) && !result.has(match[1])) result.set(match[1],key);
  }
  return result;
}

export async function GET(request: NextRequest) {
  try {
    if (request.nextUrl.searchParams.has('admin')) {
      const guard=await requireApiPermission(request,'documents','create');
      if (guard.error) return guard.error;
      if (guard.session.role !== 'ADMIN') return fail('Accès administrateur requis.',403);
      return json({ids:[...(await published()).keys()],imports});
    }
    const id = request.nextUrl.searchParams.get('id');
    if (id !== null && !valid.has(id)) return fail('Titre inconnu.',404);
    const available = await published();
    if (id === null) return NextResponse.json({ids:[...available.keys()],limit:CINEMA_MAX_BYTES,
      extras:imports.filter(song => available.has(song.id)).map(({id,title}) => ({id,title}))},{
      headers:{'Cache-Control':'public, max-age=0, s-maxage=30, stale-while-revalidate=30'}
    });
    const key=available.get(id);
    if (!key) return fail('Film absent.',404);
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
    const guard=await requireApiPermission(request,'documents','create');
    if (guard.error) return guard.error;
    if (guard.session.role !== 'ADMIN') return fail('Accès administrateur requis.',403);
    const draft=requestSchema.parse(await readAuthJson(request));
    const actor={actorType:'crm' as const,actorId:guard.session.sub};
    const folder=getUploadFolder(actor)+'/staging/cinema/'+draft.id;
    const budget=await consumeContactRateLimit({scope:'file-upload:crm',identifier:'cinema:'+draft.action+':'+actor.actorId,max:120,windowMs:3600000});
    if (!budget.allowed) return fail('Limite de dépôts atteinte. Réessaie dans une heure.',429);
    if (draft.action==='prepare' && (await published()).has(draft.id)) return fail('Ce titre est déjà disponible en VR.',409);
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
      if (!(error instanceof InvalidUploadIntent) || draft.uploadId || file.size>getMaxUploadSizeBytes()) throw error;
      await claimFileUploadIntent(draft.intent,actor,file);
    }
    if (draft.action==='abort') {
      await abortCinemaUpload(file.storageKey,draft.uploadId);
      return json({aborted:true});
    }
    let pending=draft.uploadId;
    try {
      if ((await published()).has(draft.id)) return fail('Ce titre est déjà disponible en VR.',409);
      if (pending) {
        await completeCinemaUpload(file.storageKey,pending,draft.size);
        pending=undefined;
      }
      await finalizeUploadedFile(file,'nowis-cinema/public-v1/'+draft.id);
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
