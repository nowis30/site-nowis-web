import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getRadioUser, radioError, radioJson, readRadioJson } from '@/lib/radio-api';
import { assertCommunityOrigin, communityLimit, communityUser, messageSchema, participatingArtist } from '@/lib/ai-community-api';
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
    await communityLimit(user.id, 'chat', 100);
    const { displayName } = await participatingArtist(user.id);
    await prisma.aiCommunityChatMessage.create({ data: { userId: user.id, displayName, message, moderationStatus: 'APPROVED',
      moderationReason: communityModerationReason(`${displayName} ${message}`) } });
    return radioJson({ pending: false, message: 'Message publié dans le salon.' }, 201);
  } catch (error) { return radioError(error); }
}
