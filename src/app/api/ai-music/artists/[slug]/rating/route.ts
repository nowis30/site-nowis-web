import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getRadioUser, radioError, radioJson, readRadioJson } from '@/lib/radio-api';
import { approvedArtist, artistRatingSummary, assertCommunityOrigin, communityLimit, communityUser, ratingSchema } from '@/lib/ai-community-api';
import { enqueueCommunityActivityNotification, scheduleCommunityActivityNotifications } from '@/lib/community-activity-notifications';

type Props = { params: Promise<{ slug: string }> };
async function artist(props: Props) {
  const slug = z.string().min(1).max(100).parse((await props.params).slug);
  return prisma.aiArtistProfile.findFirst({ where: { slug, ...approvedArtist }, select: { id: true, userId: true } });
}
export async function GET(request: NextRequest, props: Props) {
  try {
    const profile = await artist(props);
    if (!profile) return radioJson({ message: 'Artiste introuvable.' }, 404);
    const user = await getRadioUser(request);
    return radioJson(await artistRatingSummary(profile.id, user?.id));
  } catch (error) { return radioError(error); }
}
export async function PUT(request: NextRequest, props: Props) {
  try {
    assertCommunityOrigin(request);
    const user = await communityUser(request);
    const { rating } = ratingSchema.parse(await readRadioJson(request));
    const profile = await artist(props);
    if (!profile) return radioJson({ message: 'Artiste introuvable.' }, 404);
    if (profile.userId === user.id) return radioJson({ message: 'Vous ne pouvez pas noter votre propre profil.' }, 403);
    await communityLimit(user.id, 'rating', 60);
    await prisma.$transaction(async (tx) => {
      const first = await tx.aiArtistRating.createMany({ data: { artistProfileId: profile.id, userId: user.id, rating }, skipDuplicates: true });
      if (!first.count) await tx.aiArtistRating.update({ where: { artistProfileId_userId: { artistProfileId: profile.id, userId: user.id } }, data: { rating } });
      else await enqueueCommunityActivityNotification(tx, {
        kind: 'ARTIST_RATING', sourceId: profile.id, actorId: user.id, artistProfileId: profile.id,
      });
    });
    scheduleCommunityActivityNotifications();
    return radioJson(await artistRatingSummary(profile.id, user.id));
  } catch (error) { return radioError(error); }
}
