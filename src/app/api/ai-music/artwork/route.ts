import { NextRequest } from 'next/server';
import { z } from 'zod';
import { storeFileInPersistentStorage } from '@/lib/file-storage';
import { assertFileContentSignature } from '@/lib/file-content-signature';
import { ARTWORK_MAX_UPLOAD_BYTES, artistArtworkKey } from '@/lib/artist-artwork';
import { assertCommunityOrigin, communityLimit, communityUser } from '@/lib/ai-community-api';
import { radioError, radioJson, RadioHttpError } from '@/lib/radio-api';

export const runtime = 'nodejs';

export async function POST(request: NextRequest) {
  try {
    assertCommunityOrigin(request);
    const user = await communityUser(request);
    const purpose = z.enum(['avatar', 'banner']).parse(request.nextUrl.searchParams.get('purpose'));
    if (request.headers.get('content-type') !== 'image/jpeg') throw new RadioHttpError(415, 'Le fichier recadré doit être une image JPEG.');
    if (Number(request.headers.get('content-length') || 0) > ARTWORK_MAX_UPLOAD_BYTES) throw new RadioHttpError(413, 'L’image recadrée est trop volumineuse.');
    await communityLimit(user.id, 'image', 15);
    const reader = request.body?.getReader();
    if (!reader) throw new RadioHttpError(400, 'Aucune image reçue.');
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > ARTWORK_MAX_UPLOAD_BYTES) { await reader.cancel(); throw new RadioHttpError(413, 'L’image recadrée est trop volumineuse.'); }
        chunks.push(value);
      }
    } finally { reader.releaseLock(); }
    if (!size) throw new RadioHttpError(400, 'Aucune image reçue.');
    const bytes = Buffer.concat(chunks);
    try { assertFileContentSignature(bytes, 'image/jpeg'); } catch { throw new RadioHttpError(400, 'L’image JPEG n’est pas valide.'); }
    const stored = await storeFileInPersistentStorage(new File([bytes], `${purpose}.jpg`, { type: 'image/jpeg' }), { folder: `ai-community/${user.id}/${purpose}` });
    const artwork = artistArtworkKey(stored.storageKey.split('/').slice(1));
    if (!artwork) throw new Error('Unexpected artwork key');
    // The origin was checked above. Use the same site for preview and delivery;
    // no browser-to-S3 CORS dependency or public bucket ACL is required.
    const url = new URL(artwork.path, request.headers.get('origin')!).href;
    return radioJson({ file: { url } }, 201);
  } catch (error) { return radioError(error); }
}
