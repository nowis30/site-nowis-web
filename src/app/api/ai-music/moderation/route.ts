import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getApiSession } from '@/features/crm/auth/api-guard';
import { getRadioUser, radioError, radioJson, RadioHttpError, readRadioJson } from '@/lib/radio-api';
import { assertCommunityOrigin } from '@/lib/ai-community-api';
import { enqueueApprovedCommunityActivity, scheduleCommunityActivityNotifications } from '@/lib/community-activity-notifications';

async function requireModerator(request: NextRequest) {
  const user = await getRadioUser(request);
  if (user) {
    const account = await prisma.user.findUnique({ where: { id: user.id }, select: { role: true, isActive: true, emailVerifiedAt: true } });
    if (account?.role === 'ADMIN' && account.isActive && account.emailVerifiedAt) return;
  }
  const legacy = await getApiSession(request);
  if (legacy?.role === 'ADMIN') return;
  throw new RadioHttpError(user || legacy ? 403 : 401, 'Accès réservé à la modération NOWIS.');
}
const schema = z.object({ kind: z.enum(['profile', 'share', 'comment', 'chat', 'message']), id: z.string().uuid(),
  status: z.enum(['APPROVED', 'REJECTED']), expectedStatus: z.enum(['PENDING', 'APPROVED', 'REJECTED']).default('PENDING'),
  expectedUpdatedAt: z.string().datetime().optional() }).strict();
const moderationFields = { id: true, moderationStatus: true, moderationReason: true, createdAt: true } as const;

export async function GET(request: NextRequest) {
  try {
    await requireModerator(request);
    const moderationStatus = z.enum(['PENDING', 'APPROVED', 'REJECTED']).parse(request.nextUrl.searchParams.get('status') || 'PENDING');
    const page = z.coerce.number().int().min(1).max(10000).parse(request.nextUrl.searchParams.get('page') || 1);
    const pagination = { skip: (page - 1) * 100, take: 101 };
    const pending = { moderationStatus };
    const [profiles, shares, comments, chat, messages, contacts] = await Promise.all([
      prisma.aiArtistProfile.findMany({ where: pending, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], ...pagination,
        select: { ...moderationFields, updatedAt: true, displayName: true, bio: true, avatarUrl: true, bannerUrl: true, contactEmail: true, contactEmailPublic: true } }),
      prisma.aiMusicShare.findMany({ where: { ...pending, withdrawnAt: null }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], ...pagination,
        select: { ...moderationFields, artistName: true, title: true, aiTool: true, genre: true, description: true, listenUrl: true, coverUrl: true } }),
      prisma.aiMusicComment.findMany({ where: pending, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], ...pagination,
        select: { ...moderationFields, displayName: true, message: true } }),
      prisma.aiCommunityChatMessage.findMany({ where: pending, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], ...pagination,
        select: { ...moderationFields, displayName: true, message: true } }),
      prisma.aiCommunityMessage.findMany({ where: pending, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], ...pagination,
        select: { ...moderationFields, message: true, sender: { select: { fullName: true } } } }),
      prisma.aiArtistProfile.findMany({ where: { contactByNowis: true, contactEmail: { not: null }, user: { isActive: true } },
        orderBy: { displayName: 'asc' }, take: 200, select: { id: true, displayName: true, contactEmail: true } }),
    ]);
    const hasMore = [profiles, shares, comments, chat, messages].some((rows) => rows.length > 100);
    return radioJson({ page, hasMore, nextPage: hasMore ? page + 1 : null, items: [
      ...profiles.slice(0, 100).map(({ contactEmail, contactEmailPublic, ...p }) => ({ ...p, kind: 'profile',
        text: `${p.bio || ''}${contactEmailPublic && contactEmail ? `\nCourriel public : ${contactEmail}` : ''}`, urls: [p.avatarUrl, p.bannerUrl].filter(Boolean) })),
      ...shares.slice(0, 100).map((s) => ({ ...s, kind: 'share', displayName: s.artistName, text: `${s.title}\n${s.aiTool} · ${s.genre || ''}\n${s.description || ''}`, urls: [s.listenUrl, s.coverUrl].filter(Boolean) })),
      ...comments.slice(0, 100).map((c) => ({ ...c, kind: 'comment', text: c.message })),
      ...chat.slice(0, 100).map((c) => ({ ...c, kind: 'chat', text: c.message })),
      ...messages.slice(0, 100).map(({ sender, ...m }) => ({ ...m, kind: 'message', displayName: sender.fullName, text: m.message })),
    ].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()), contacts });
  } catch (error) { return radioError(error); }
}

export async function PATCH(request: NextRequest) {
  try {
    assertCommunityOrigin(request);
    await requireModerator(request);
    const { kind, id, status, expectedStatus, expectedUpdatedAt } = schema.parse(await readRadioJson(request));
    if (status === expectedStatus) return radioJson({ message: 'Cet élément possède déjà ce statut.' }, 409);
    if (kind === 'profile' && !expectedUpdatedAt) return radioJson({ message: 'Rechargez le profil avant de le modérer.' }, 400);
    const where = { id, moderationStatus: expectedStatus };
    const data = { moderationStatus: status };
    const result = await prisma.$transaction(async (tx) => {
      const updated = kind === 'profile' ? await tx.aiArtistProfile.updateMany({ where: { ...where, updatedAt: new Date(expectedUpdatedAt!) }, data })
        : kind === 'share' ? await tx.aiMusicShare.updateMany({ where: { ...where, withdrawnAt: null }, data: { ...data, isPublished: status === 'APPROVED' } })
          : kind === 'comment' ? await tx.aiMusicComment.updateMany({ where, data })
            : kind === 'chat' ? await tx.aiCommunityChatMessage.updateMany({ where, data })
              : await tx.aiCommunityMessage.updateMany({ where, data });
      if (updated.count && status === 'APPROVED' && (kind === 'comment' || kind === 'message')) {
        await enqueueApprovedCommunityActivity(tx, kind, id);
      }
      return updated;
    });
    if (!result.count) return radioJson({ message: 'Cet élément a déjà été traité ou est introuvable.' }, 409);
    scheduleCommunityActivityNotifications();
    return radioJson({ ok: true, message: status === 'APPROVED' ? 'Contenu approuvé.' : 'Contenu refusé.' });
  } catch (error) { return radioError(error); }
}
