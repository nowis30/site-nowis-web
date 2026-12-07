import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { ownershipClaimSelect, ownershipModerator } from '@/lib/ai-music-ownership';
import { radioError, radioJson } from '@/lib/radio-api';

export async function GET(request: NextRequest) {
  try {
    await ownershipModerator(request);
    const status = z.enum(['PENDING', 'APPROVED', 'REJECTED']).parse(request.nextUrl.searchParams.get('status') || 'PENDING');
    const page = z.coerce.number().int().min(1).max(10000).parse(request.nextUrl.searchParams.get('page') || 1);
    const rows = await prisma.aiMusicOwnershipClaim.findMany({ where: { status }, select: { ...ownershipClaimSelect,
      ipHintMatched: true, controlVerified: true, user: { select: { id: true, email: true, isActive: true, emailVerifiedAt: true,
        aiArtistProfile: { select: { displayName: true, moderationStatus: true } } } } },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], skip: (page - 1) * 24, take: 25 });
    const shareIds = rows.slice(0, 24).map(row => row.share.id);
    const groups = shareIds.length ? await prisma.aiMusicOwnershipClaim.groupBy({ by: ['shareId'], where: { shareId: { in: shareIds }, status: 'PENDING' }, _count: { _all: true } }) : [];
    const counts = new Map(groups.map(group => [group.shareId, group._count._all]));
    return radioJson({ claims: rows.slice(0, 24).map(row => ({ ...row, competingClaims: Math.max(0, (counts.get(row.share.id) || 0) - (row.status === 'PENDING' ? 1 : 0)) })),
      page, nextPage: rows.length > 24 ? page + 1 : null });
  } catch (error) { return radioError(error); }
}
