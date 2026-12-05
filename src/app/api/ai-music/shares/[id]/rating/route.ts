import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getRadioUser, radioError, radioJson, readRadioJson } from '@/lib/radio-api';
import { approvedShare, musicRatingSummary, assertCommunityOrigin, communityLimit, communityUser, ratingSchema } from '@/lib/ai-community-api';
import { enqueueCommunityActivityNotification, scheduleCommunityActivityNotifications } from '@/lib/community-activity-notifications';

type Props = { params: Promise<{ id: string }> };
async function creation(props: Props) {
  const id = z.string().uuid().parse((await props.params).id);
  return prisma.aiMusicShare.findFirst({ where: { id, ...approvedShare }, select: { id: true, artistProfileId: true, artistProfile: { select: { userId: true } } } });
}
export async function GET(request: NextRequest, props: Props) {
  try {
    const share = await creation(props);
    if (!share) return radioJson({ message: 'Création introuvable.' }, 404);
    const user = await getRadioUser(request);
    return radioJson(await musicRatingSummary(share.id, user?.id));
  } catch (error) { return radioError(error); }
}
export async function PUT(request: NextRequest, props: Props) {
  try {
    assertCommunityOrigin(request);
    const user = await communityUser(request);
    const { rating } = ratingSchema.parse(await readRadioJson(request));
    const share = await creation(props);
    if (!share) return radioJson({ message: 'Création introuvable.' }, 404);
    if (share.artistProfile?.userId === user.id) return radioJson({ message: 'Vous ne pouvez pas noter votre propre création.' }, 403);
    await communityLimit(user.id, 'rating', 60);
    await prisma.$transaction(async (tx) => {
      const first = await tx.aiMusicRating.createMany({ data: { shareId: share.id, userId: user.id, rating }, skipDuplicates: true });
      if (!first.count) await tx.aiMusicRating.update({ where: { shareId_userId: { shareId: share.id, userId: user.id } }, data: { rating } });
      else if (share.artistProfileId) await enqueueCommunityActivityNotification(tx, {
        kind: 'SONG_RATING', sourceId: share.id, actorId: user.id, artistProfileId: share.artistProfileId,
      });
    });
    scheduleCommunityActivityNotifications();
    return radioJson(await musicRatingSummary(share.id, user.id));
  } catch (error) { return radioError(error); }
}
