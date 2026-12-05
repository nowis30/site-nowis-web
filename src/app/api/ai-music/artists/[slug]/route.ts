import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getRadioUser, radioError, radioJson } from '@/lib/radio-api';
import { artistRatingSummary } from '@/lib/ai-community-api';
import { publicContactEmail } from '@/lib/ai-community-policy';

export async function GET(request: NextRequest, props: { params: Promise<{ slug: string }> }) {
  try {
    const slug = z.string().min(1).max(100).parse((await props.params).slug);
    const user = await getRadioUser(request);
    const profile = await prisma.aiArtistProfile.findFirst({ where: { slug, user: { isActive: true } },
      select: { id: true, userId: true, slug: true, displayName: true, bio: true, avatarUrl: true, bannerUrl: true,
        contactEmail: true, contactEmailPublic: true, allowMessages: true, moderationStatus: true } });
    if (!profile || (profile.moderationStatus !== 'APPROVED' && profile.userId !== user?.id)) {
      return radioJson({ message: 'Artiste introuvable.' }, 404);
    }
    const { userId, contactEmailPublic, ...publicProfile } = profile;
    return radioJson({ profile: { ...publicProfile, contactEmail: publicContactEmail({ contactEmail: profile.contactEmail, contactEmailPublic }) },
      ...await artistRatingSummary(profile.id, user?.id), isOwnProfile: userId === user?.id,
      canMessage: Boolean(user && user.id !== userId && profile.allowMessages && profile.moderationStatus === 'APPROVED') });
  } catch (error) { return radioError(error); }
}
