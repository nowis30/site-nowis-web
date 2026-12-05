import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getRadioUser, radioError, radioJson, readRadioJson } from '@/lib/radio-api';
import { assertCommunityOrigin, communityLimit, communityUser, messageSchema } from '@/lib/ai-community-api';
import { communityModerationReason } from '@/lib/ai-community-policy';

export async function GET(request: NextRequest) {
  try {
    const user = await getRadioUser(request);
    const messages = await prisma.aiCommunityChatMessage.findMany({
      where: { moderationStatus: 'APPROVED', user: { isActive: true } }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 60,
      select: { id: true, displayName: true, message: true, createdAt: true },
    });
    return radioJson({ messages: messages.reverse(), authenticated: Boolean(user) });
  } catch (error) { return radioError(error); }
}
export async function POST(request: NextRequest) {
  try {
    assertCommunityOrigin(request);
    const user = await communityUser(request);
    const { message } = messageSchema.parse(await readRadioJson(request));
    await communityLimit(user.id, 'chat', 15);
    const profile = await prisma.aiArtistProfile.findUnique({ where: { userId: user.id }, select: { displayName: true, moderationStatus: true } });
    if (!profile || profile.moderationStatus !== 'APPROVED') {
      return radioJson({ message: 'Créez votre profil public et attendez son approbation avant de participer au salon.' }, 409);
    }
    const displayName = profile.displayName;
    await prisma.aiCommunityChatMessage.create({ data: { userId: user.id, displayName, message, moderationStatus: 'PENDING',
      moderationReason: communityModerationReason(`${displayName} ${message}`) } });
    return radioJson({ pending: true, message: 'Message reçu. Il sera visible dans le salon après modération.' }, 202);
  } catch (error) { return radioError(error); }
}
