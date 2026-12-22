import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { approvedArtist } from '@/lib/ai-community-api';
import { radioError, radioJson } from '@/lib/radio-api';
import { portfolioExcerpt } from '@/lib/artist-portfolio';

const querySchema = z.object({ q: z.string().trim().max(80, 'Limitez la recherche à 80 caractères.'), page: z.coerce.number().int().min(1).max(10000) });
const PAGE_SIZE = 24;

export async function GET(request: NextRequest) {
  try {
    const { q, page } = querySchema.parse({ q: request.nextUrl.searchParams.get('q') || '', page: request.nextUrl.searchParams.get('page') || 1 });
    const where = { ...approvedArtist, ...(q ? { OR: [
      { displayName: { contains: q, mode: 'insensitive' as const } },
      { bio: { contains: q, mode: 'insensitive' as const } },
    ] } : {}) };
    const [profiles, total] = await Promise.all([
      prisma.aiArtistProfile.findMany({ where, orderBy: [{ displayName: 'asc' }, { id: 'asc' }], take: PAGE_SIZE, skip: (page - 1) * PAGE_SIZE,
        select: { id: true, slug: true, displayName: true, bio: true, avatarUrl: true,
          _count: { select: { shares: { where: { moderationStatus: 'APPROVED', isPublished: true, withdrawnAt: null, rightsConfirmed: true } } } } },
      }),
      prisma.aiArtistProfile.count({ where }),
    ]);
    return radioJson({ artists: profiles.map(({ _count, ...profile }) => ({ ...profile, bio: portfolioExcerpt(profile.bio), sharesCount: _count.shares })),
      page, totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)), total });
  } catch (error) { return radioError(error); }
}
