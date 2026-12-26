import { NextRequest } from 'next/server';
import { listenLinks } from '@/lib/community-links';
import { listeningLinks } from '@/lib/community-media';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { assertCommunityOrigin, communityLimit, communityUser, participatingArtist } from '@/lib/ai-community-api';
import { radioError, radioJson, readRadioJson } from '@/lib/radio-api';
import { communityModerationReason } from '@/lib/ai-community-policy';
import { SONG_DESCRIPTION_MAX, SONG_DESCRIPTION_JSON_MAX } from '@/lib/artist-portfolio';

const descriptionSchema = z.object({ listenUrls: listenLinks.optional(), description: z.string().trim().max(SONG_DESCRIPTION_MAX).nullable(), expectedUpdatedAt: z.string().datetime() }).strict();

export async function PATCH(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  try {
    assertCommunityOrigin(request);
    const user = await communityUser(request);
    const id = z.string().uuid().parse((await props.params).id);
    const payload = descriptionSchema.parse(await readRadioJson(request, SONG_DESCRIPTION_JSON_MAX));
    await communityLimit(user.id, 'edit-share', 20);
    const ownership = { id, artistProfile: { userId: user.id }, withdrawnAt: null };
    const existing = await prisma.aiMusicShare.findFirst({ where: ownership,
      select: { title: true, aiTool: true, genre: true, updatedAt: true, moderationStatus: true, rightsConfirmed: true } });
    if (!existing) return radioJson({ message: 'Cette création est introuvable dans votre compte.' }, 404);
    if (existing.moderationStatus === 'REJECTED' || !existing.rightsConfirmed) {
      return radioJson({ message: 'Cette création ne peut pas être remise en ligne par modification.' }, 403);
    }
    await participatingArtist(user.id);
    const result = await prisma.$transaction(async (tx) => {
      const changed = await tx.aiMusicShare.updateMany({
        where: { ...ownership, rightsConfirmed: true, moderationStatus: existing.moderationStatus, updatedAt: new Date(payload.expectedUpdatedAt) },
        data: { description: payload.description || null, ...(payload.listenUrls ? { listenUrl: payload.listenUrls } : {}),
          moderationStatus: 'APPROVED', isPublished: true,
          moderationReason: communityModerationReason(`${existing.title} ${existing.aiTool} ${existing.genre || ''} ${payload.description || ''}`) },
      });
      return changed.count ? tx.aiMusicShare.findFirst({ where: ownership, select: { id: true, title: true, aiTool: true, listenUrl: true, description: true, updatedAt: true, moderationStatus: true, moderationReason: true } }) : null;
    });
    if (!result) return radioJson({ message: 'Cette création a changé. Rechargez la page avant de réessayer.' }, 409);
    return radioJson({ share: { ...result, ...listeningLinks(result.listenUrl) }, message: 'Votre création est à jour et publiée.' });
  } catch (error) { return radioError(error); }
}

export async function DELETE(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  try {
    assertCommunityOrigin(request);
    const user = await communityUser(request);
    const id = z.string().uuid().parse((await props.params).id);
    const ownership = { id, artistProfile: { userId: user.id } };
    // Ownership and withdrawal are checked in the same database mutation. This
    // also wins safely against a concurrent moderator approval in either order.
    const result = await prisma.aiMusicShare.updateMany({
      where: { ...ownership, withdrawnAt: null },
      data: { withdrawnAt: new Date(), isPublished: false, moderationStatus: 'REJECTED' },
    });
    if (!result.count) {
      const alreadyWithdrawn = await prisma.aiMusicShare.findFirst({
        where: { ...ownership, withdrawnAt: { not: null } }, select: { id: true },
      });
      if (!alreadyWithdrawn) return radioJson({ message: 'Cette création est introuvable dans votre compte.' }, 404);
    }
    return radioJson({ ok: true, message: 'Votre création a été retirée de NOWIS.' });
  } catch (error) { return radioError(error); }
}
