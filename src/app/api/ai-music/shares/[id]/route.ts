import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { assertCommunityOrigin, communityUser } from '@/lib/ai-community-api';
import { radioError, radioJson } from '@/lib/radio-api';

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
