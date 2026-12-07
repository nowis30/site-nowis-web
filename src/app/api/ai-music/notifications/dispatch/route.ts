import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { getApiSession } from '@/features/crm/auth/api-guard';
import { assertCommunityOrigin } from '@/lib/ai-community-api';
import { drainCommunityActivityNotifications } from '@/lib/community-activity-notifications';
import { getRadioUser, RadioHttpError, radioError, radioJson, readRadioJson } from '@/lib/radio-api';

export const maxDuration = 60;

async function requireModerator(request: NextRequest) {
  const user = await getRadioUser(request);
  if (user) {
    const account = await prisma.user.findUnique({ where: { id: user.id },
      select: { role: true, isActive: true, emailVerifiedAt: true, contact: { select: { deletedAt: true } } } });
    if (account?.role === 'ADMIN' && account.isActive && account.emailVerifiedAt && !account.contact?.deletedAt) return;
  }
  const legacy = await getApiSession(request);
  if (legacy?.role === 'ADMIN') {
    const account = await prisma.user.findUnique({ where: { id: legacy.sub },
      select: { role: true, isActive: true, emailVerifiedAt: true, contact: { select: { deletedAt: true } } } });
    if (account?.role === 'ADMIN' && account.isActive && account.emailVerifiedAt && !account.contact?.deletedAt) return;
  }
  throw new RadioHttpError(user || legacy ? 403 : 401, 'Accès réservé à la modération NOWIS.');
}

export async function GET(request: NextRequest) {
  try {
    await requireModerator(request);
    const rows = await prisma.aiCommunityEmailNotification.groupBy({ by: ['status'], _count: { _all: true } });
    const counts = { PENDING: 0, PROCESSING: 0, SENT: 0, CANCELLED: 0, REVIEW: 0 };
    for (const row of rows) counts[row.status] = row._count._all;
    return radioJson({ counts });
  } catch (error) { return radioError(error); }
}

export async function POST(request: NextRequest) {
  try {
    assertCommunityOrigin(request);
    await requireModerator(request);
    // No recipient, event identifier or force-resend override is accepted.
    z.object({}).strict().parse(await readRadioJson(request));
    return radioJson(await drainCommunityActivityNotifications({ limit: 5 }));
  } catch (error) { return radioError(error); }
}
