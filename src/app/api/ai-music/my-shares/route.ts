import { NextRequest } from 'next/server';
import { listeningLinks } from '@/lib/community-media';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { communityUser } from '@/lib/ai-community-api';
import { radioError, radioJson } from '@/lib/radio-api';

export async function GET(request: NextRequest) {
  try {
    const user = await communityUser(request);
    const page = z.coerce.number().int().min(1).max(10000).parse(request.nextUrl.searchParams.get('page') || 1);
    const rows = await prisma.aiMusicShare.findMany({
      where: { artistProfile: { userId: user.id }, withdrawnAt: null },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (page - 1) * 60, take: 61,
      select: { id: true, title: true, aiTool: true, genre: true, listenUrl: true, coverUrl: true, description: true,
        createdAt: true, updatedAt: true, moderationStatus: true, moderationReason: true, withdrawnAt: true },
    });
    const hasMore = rows.length > 60;
    return radioJson({ shares: rows.slice(0, 60).map(row => ({ ...row, ...listeningLinks(row.listenUrl) })), page, hasMore, nextPage: hasMore ? page + 1 : null });
  } catch (error) { return radioError(error); }
}
