import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { radioError, radioJson, readRadioJson } from '@/lib/radio-api';
import { approvedArtist, artistIdentity, assertCommunityOrigin, communityLimit, communityUser, participatingArtist } from '@/lib/ai-community-api';
import { communityModerationReason, privateMessageVisibility } from '@/lib/ai-community-policy';

const schema = z.object({ recipientProfileId: z.string().uuid(), message: z.string().trim().min(2).max(1200) }).strict();
const select = { id: true, senderId: true, recipientId: true, message: true, moderationStatus: true, createdAt: true,
  sender: { select: { aiArtistProfile: { select: { ...artistIdentity, moderationStatus: true } } } },
  recipient: { select: { aiArtistProfile: { select: { ...artistIdentity, moderationStatus: true } } } } } as const;

export async function GET(request: NextRequest) {
  try {
    const user = await communityUser(request);
    const withId = request.nextUrl.searchParams.get('with');
    const recipient = withId ? await prisma.aiArtistProfile.findFirst({
      where: { id: z.string().uuid().parse(withId), user: { isActive: true } },
      select: { ...artistIdentity, userId: true, allowMessages: true, moderationStatus: true },
    }) : null;
    const visibility = privateMessageVisibility(user.id);
    if (withId && !recipient) return radioJson({ message: 'Artiste introuvable.' }, 404);
    if (recipient && recipient.moderationStatus !== 'APPROVED') {
      const previous = await prisma.aiCommunityMessage.findFirst({ where: { AND: [visibility,
        { OR: [{ senderId: user.id, recipientId: recipient.userId }, { recipientId: user.id, senderId: recipient.userId }] }] }, select: { id: true } });
      if (!previous) return radioJson({ message: 'Artiste introuvable.' }, 404);
    }
    const [rows, recent] = await Promise.all([
      recipient ? prisma.aiCommunityMessage.findMany({ where: { AND: [visibility,
        { OR: [{ senderId: user.id, recipientId: recipient.userId }, { recipientId: user.id, senderId: recipient.userId }] }] },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 100, select }) : [],
      prisma.aiCommunityMessage.findMany({ where: visibility, distinct: ['senderId', 'recipientId'],
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 100, select }),
    ]);
    const safeProfile = (profile: (typeof rows)[number]['sender']['aiArtistProfile']) => profile
      ? { id: profile.id, slug: profile.slug, displayName: profile.moderationStatus === 'APPROVED' ? profile.displayName : 'Membre NOWIS' }
      : null;
    const seen = new Set<string>();
    const conversations = recent.flatMap((row) => {
      const peer = row.senderId === user.id ? row.recipient.aiArtistProfile : row.sender.aiArtistProfile;
      if (!peer || seen.has(peer.id)) return [];
      seen.add(peer.id);
      return [{ profile: safeProfile(peer), lastMessage: row.message, createdAt: row.createdAt }];
    });
    return radioJson({ conversations, messages: rows.reverse().map((row) => ({ id: row.id, message: row.message,
      createdAt: row.createdAt, moderationStatus: row.moderationStatus, isMine: row.senderId === user.id,
      sender: safeProfile(row.sender.aiArtistProfile), recipient: safeProfile(row.recipient.aiArtistProfile) })),
      ...(recipient ? { recipient: { ...safeProfile(recipient), allowMessages: recipient.allowMessages && recipient.moderationStatus === 'APPROVED' } } : {}) });
  } catch (error) { return radioError(error); }
}

export async function POST(request: NextRequest) {
  try {
    assertCommunityOrigin(request);
    const user = await communityUser(request);
    const { recipientProfileId, message } = schema.parse(await readRadioJson(request));
    const recipient = await prisma.aiArtistProfile.findFirst({ where: { id: recipientProfileId, ...approvedArtist }, select: { userId: true, allowMessages: true } });
    if (!recipient) return radioJson({ message: 'Artiste introuvable.' }, 404);
    if (recipient.userId === user.id) return radioJson({ message: 'Choisissez un autre membre.' }, 400);
    if (!recipient.allowMessages) return radioJson({ message: 'Cet artiste a désactivé les messages privés.' }, 403);
    await communityLimit(user.id, 'message', 60);
    await participatingArtist(user.id);
    await prisma.aiCommunityMessage.create({ data: { senderId: user.id, recipientId: recipient.userId, message,
      moderationStatus: 'APPROVED', moderationReason: communityModerationReason(message) } });
    return radioJson({ pending: false, message: 'Message envoyé.' }, 201);
  } catch (error) { return radioError(error); }
}
