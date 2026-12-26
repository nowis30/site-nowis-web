import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { consumeContactRateLimit } from '@/lib/contact-rate-limit';
import { getRadioUser, radioError, radioJson, readRadioJson } from '@/lib/radio-api';
import { approvedShare, assertCommunityOrigin, participatingArtist } from '@/lib/ai-community-api';
import { communityModerationReason } from '@/lib/ai-community-policy';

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
      max: 40,
      windowMs: 10 * 60 * 1000,
    });
    if (!rateLimit.allowed) return radioJson({ message: 'Trop de commentaires envoyés. Réessayez un peu plus tard.' }, 429);

    const profile = await participatingArtist(user.id);
    const comment = await prisma.aiMusicComment.create({
      data: {
        shareId,
        userId: user.id,
        displayName: profile.displayName,
        message: payload.message,
        moderationStatus: 'APPROVED',
        moderationReason: communityModerationReason(`${profile.displayName} ${payload.message}`),
      },
      select: { id: true, displayName: true, message: true, createdAt: true },
    });
    return radioJson({ pending: false, comment, artistProfile: { displayName: profile.displayName, slug: profile.slug }, message: 'Commentaire publié.' }, 201);
  } catch (error) {
    return radioError(error);
  }
}
