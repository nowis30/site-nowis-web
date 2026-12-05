import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { consumeContactRateLimit } from '@/lib/contact-rate-limit';
import { getRadioUser, radioError, radioJson, readRadioJson } from '@/lib/radio-api';
import { approvedShare, assertCommunityOrigin } from '@/lib/ai-community-api';
import { communityModerationReason } from '@/lib/ai-community-policy';
import { scheduleCommunityActivityNotifications } from '@/lib/community-activity-notifications';

const schema = z.object({
  message: z.string().trim().min(2, 'Écrivez au moins quelques mots.').max(500),
}).strict();

export async function POST(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    assertCommunityOrigin(request);
    const shareId = z.string().uuid().parse(params.id);
    const user = await getRadioUser(request);
    if (!user) return radioJson({ message: 'Connectez-vous pour commenter.' }, 401);

    const payload = schema.parse(await readRadioJson(request));
    const share = await prisma.aiMusicShare.findFirst({ where: { id: shareId, ...approvedShare }, select: { id: true } });
    if (!share) return radioJson({ message: 'Cette création est introuvable.' }, 404);

    const rateLimit = await consumeContactRateLimit({
      scope: 'ai-music:comment',
      identifier: user.id,
      max: 8,
      windowMs: 10 * 60 * 1000,
    });
    if (!rateLimit.allowed) return radioJson({ message: 'Trop de commentaires envoyés. Réessayez un peu plus tard.' }, 429);

    const profile = await prisma.aiArtistProfile.findUnique({ where: { userId: user.id }, select: { displayName: true, moderationStatus: true } });
    if (!profile || profile.moderationStatus !== 'APPROVED') {
      return radioJson({ message: 'Créez votre profil public et attendez son approbation avant de commenter.' }, 409);
    }
    await prisma.aiMusicComment.create({
      data: {
        shareId,
        userId: user.id,
        displayName: profile.displayName,
        message: payload.message,
        moderationStatus: 'PENDING',
        moderationReason: communityModerationReason(`${profile.displayName} ${payload.message}`),
      },
      select: { id: true, displayName: true, message: true, createdAt: true },
    });
    // No email event for pending text. Approval records it transactionally.
    scheduleCommunityActivityNotifications();
    return radioJson({ pending: true, message: 'Merci ! Votre commentaire sera visible après modération.' }, 202);
  } catch (error) {
    return radioError(error);
  }
}
