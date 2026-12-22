import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getObjectForProxy } from '@/lib/file-storage';
import { ARTWORK_MAX_UPLOAD_BYTES, artistArtworkKey } from '@/lib/artist-artwork';
import { getRadioUser, radioError, radioJson } from '@/lib/radio-api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest, props: { params: Promise<{ parts: string[] }> }) {
  try {
    const artwork = artistArtworkKey((await props.params).parts);
    if (!artwork) return radioJson({ message: 'Image introuvable.' }, 404);
    const field = artwork.purpose === 'avatar' ? 'avatarUrl' : 'bannerUrl';
    const published = await prisma.aiArtistProfile.findFirst({ where: {
      userId: artwork.userId, moderationStatus: 'APPROVED', user: { isActive: true }, [field]: { endsWith: artwork.path },
    }, select: { id: true } });
    // A draft, replaced, or hidden profile image is visible only to its owner.
    if (!published && (await getRadioUser(request))?.id !== artwork.userId) return radioJson({ message: 'Image introuvable.' }, 404);
    const object = await getObjectForProxy(artwork.key);
    if (!object.body || object.contentType !== 'image/jpeg' || !object.contentLength || object.contentLength > ARTWORK_MAX_UPLOAD_BYTES) {
      await object.body?.cancel().catch(() => undefined);
      return radioJson({ message: 'Image introuvable.' }, 404);
    }
    return new Response(object.body, { headers: {
      'Content-Type': 'image/jpeg', 'Content-Length': String(object.contentLength), 'Content-Disposition': 'inline',
      'Cache-Control': published ? 'public, max-age=60' : 'private, no-store', 'X-Content-Type-Options': 'nosniff',
      Vary: 'Cookie',
    } });
  } catch (error) {
    if (error instanceof Error && (error.name === 'NoSuchKey' || error.name === 'NotFound')) return radioJson({ message: 'Image introuvable.' }, 404);
    return radioError(error);
  }
}
