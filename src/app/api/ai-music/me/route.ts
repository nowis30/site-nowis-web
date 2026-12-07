import { randomUUID } from 'crypto';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getRadioUser, radioError, RadioHttpError, radioJson, readRadioJson } from '@/lib/radio-api';
import { assertCommunityOrigin, communityLimit } from '@/lib/ai-community-api';
import { communityModerationReason } from '@/lib/ai-community-policy';
import { scheduleCommunityActivityNotifications } from '@/lib/community-activity-notifications';

const httpsUrl = z.string().trim().url().max(1200).refine((value) => new URL(value).protocol === 'https:', 'Le lien doit utiliser HTTPS.');

const profileSchema = z.object({
  displayName: z.string().trim().min(2, 'Indiquez un nom d’artiste.').max(80),
  bio: z.string().trim().max(600).nullable().optional(),
  avatarUrl: httpsUrl.nullable().optional(),
  bannerUrl: httpsUrl.nullable().optional(),
  contactEmail: z.string().trim().email().max(254).nullable().optional(),
  contactEmailPublic: z.boolean().optional().default(false),
  allowMessages: z.boolean().optional().default(true),
  contactByNowis: z.boolean().optional().default(false),
  emailActivityNotifications: z.boolean().optional(),
}).strict().refine((profile) => !(profile.contactEmailPublic || profile.contactByNowis) || Boolean(profile.contactEmail),
  'Ajoutez un courriel de contact pour autoriser son affichage ou le contact par NOWIS.');

const profileSelect = { id: true, slug: true, displayName: true, bio: true, avatarUrl: true, bannerUrl: true,
  contactEmail: true, contactEmailPublic: true, allowMessages: true, contactByNowis: true,
  emailActivityNotifications: true, moderationStatus: true } as const;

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
    scheduleCommunityActivityNotifications();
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

    const payload = profileSchema.parse(await readRadioJson(request));
    await communityLimit(user.id, 'profile', 10);
    const existing = await prisma.aiArtistProfile.findUnique({ where: { userId: user.id }, select: { ...profileSelect, moderationReason: true, updatedAt: true } });
    const publicPresentationChanged = !existing || existing.displayName !== payload.displayName || (existing.bio || null) !== (payload.bio || null)
      || existing.avatarUrl !== (payload.avatarUrl || null) || existing.bannerUrl !== (payload.bannerUrl || null)
      || (!existing.contactEmailPublic && payload.contactEmailPublic)
      || (payload.contactEmailPublic && existing.contactEmail !== (payload.contactEmail || null));
    const moderationStatus = publicPresentationChanged ? 'PENDING' : existing!.moderationStatus;
    const moderationReason = publicPresentationChanged
      ? communityModerationReason(`${payload.displayName} ${payload.bio || ''} ${payload.contactEmailPublic ? payload.contactEmail || '' : ''}`)
      : existing!.moderationReason;

    const data = {
      displayName: payload.displayName,
      bio: payload.bio || null,
      avatarUrl: payload.avatarUrl || null,
      bannerUrl: payload.bannerUrl || null,
      contactEmail: payload.contactEmail || null,
      contactEmailPublic: payload.contactEmailPublic,
      allowMessages: payload.allowMessages,
      contactByNowis: payload.contactByNowis,
      // Older clients may omit this private preference; never undo an opt-out.
      emailActivityNotifications: payload.emailActivityNotifications ?? existing?.emailActivityNotifications ?? true,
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

    scheduleCommunityActivityNotifications();
    return radioJson({ profile, pending: moderationStatus === 'PENDING', message: moderationStatus === 'PENDING'
      ? 'Profil enregistré. Sa présentation sera visible après modération.' : 'Préférences enregistrées.' });
  } catch (error) {
    return radioError(error);
  }
}
