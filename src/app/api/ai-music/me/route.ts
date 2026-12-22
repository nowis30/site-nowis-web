import { randomUUID } from 'crypto';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getRadioUser, radioError, RadioHttpError, radioJson, readRadioJson } from '@/lib/radio-api';
import { assertCommunityOrigin, communityLimit } from '@/lib/ai-community-api';
import { communityModerationReason } from '@/lib/ai-community-policy';
import { ARTIST_BIO_MAX, ARTIST_PROFILE_JSON_MAX } from '@/lib/artist-portfolio';

const httpsUrl = z.string().trim().url().max(1200).refine((value) => new URL(value).protocol === 'https:', 'Le lien doit utiliser HTTPS.');

const profileSchema = z.object({
  displayName: z.string().trim().min(2, 'Indiquez un nom d’artiste.').max(80),
  bio: z.string().trim().max(ARTIST_BIO_MAX, 'La biographie dépasse 64 000 caractères.').nullable().optional(),
  avatarUrl: httpsUrl.nullable().optional(),
  bannerUrl: httpsUrl.nullable().optional(),
  contactEmail: z.string().trim().email().max(254).nullable().optional(),
  contactEmailPublic: z.boolean().optional().default(false),
  allowMessages: z.boolean().optional().default(true),
  contactByNowis: z.boolean().optional().default(false),
}).strict().refine((profile) => !(profile.contactEmailPublic || profile.contactByNowis) || Boolean(profile.contactEmail),
  'Ajoutez un courriel de contact pour autoriser son affichage ou le contact par NOWIS.');

const profileSelect = { id: true, slug: true, displayName: true, bio: true, avatarUrl: true, bannerUrl: true,
  contactEmail: true, contactEmailPublic: true, allowMessages: true, contactByNowis: true, moderationStatus: true } as const;

function makeSlug(displayName: string) {
  const base = displayName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'artiste';
  return `${base}-${randomUUID().slice(0, 6)}`;
}

export async function GET(request: NextRequest) {
  try {
    const user = await getRadioUser(request);
    if (!user) return radioJson({ authenticated: false, user: null, profile: null });

    const profile = await prisma.aiArtistProfile.findUnique({
      where: { userId: user.id },
      select: { ...profileSelect, _count: { select: { shares: true } } },
    });

    const account = await prisma.user.findUnique({ where: { id: user.id }, select: { role: true } });
    return radioJson({ authenticated: true, user, profile, canModerate: account?.role === 'ADMIN' });
  } catch (error) {
    return radioError(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    assertCommunityOrigin(request);
    const user = await getRadioUser(request);
    if (!user) return radioJson({ message: 'Connectez-vous pour créer votre profil d’artiste.' }, 401);

    const payload = profileSchema.parse(await readRadioJson(request, ARTIST_PROFILE_JSON_MAX));
    await communityLimit(user.id, 'profile', 10);
    const existing = await prisma.aiArtistProfile.findUnique({ where: { userId: user.id }, select: { ...profileSelect, moderationReason: true, updatedAt: true } });
    // New and edited profiles publish immediately, including legacy pending
    // profiles on their next save. An explicit moderator removal is different:
    // only a moderator may restore it, never a member editing their biography.
    const moderationStatus: 'REJECTED' | 'APPROVED' = existing?.moderationStatus === 'REJECTED' ? 'REJECTED' : 'APPROVED';
    const moderationReason = moderationStatus === 'REJECTED' ? existing!.moderationReason
      : communityModerationReason(`${payload.displayName} ${payload.bio || ''} ${payload.contactEmailPublic ? payload.contactEmail || '' : ''}`);

    const data = {
      displayName: payload.displayName,
      bio: payload.bio || null,
      avatarUrl: payload.avatarUrl || null,
      bannerUrl: payload.bannerUrl || null,
      contactEmail: payload.contactEmail || null,
      contactEmailPublic: payload.contactEmailPublic,
      allowMessages: payload.allowMessages,
      contactByNowis: payload.contactByNowis,
      moderationStatus,
      moderationReason,
    };
    const profile = existing
      ? await prisma.$transaction(async (tx) => {
          // A preference save must not restore an approval withdrawn after our
          // read. Keep the comparison, write and returned profile consistent.
          const updated = await tx.aiArtistProfile.updateMany({
            where: { id: existing.id, userId: user.id, updatedAt: existing.updatedAt, moderationStatus: existing.moderationStatus },
            data,
          });
          if (!updated.count) throw new RadioHttpError(409, 'Votre profil a changé pendant l’enregistrement. Rechargez-le avant de réessayer.');
          return tx.aiArtistProfile.findUniqueOrThrow({ where: { id: existing.id }, select: profileSelect });
        })
      : await prisma.aiArtistProfile.create({
          data: {
            ...data,
            userId: user.id,
            slug: makeSlug(payload.displayName),
          },
          select: profileSelect,
        });

    return radioJson({ profile, pending: false, message: moderationStatus === 'REJECTED'
      ? 'Profil enregistré. Il reste masqué à la suite d’une décision de modération.' : 'Profil enregistré et publié immédiatement.' });
  } catch (error) {
    return radioError(error);
  }
}
