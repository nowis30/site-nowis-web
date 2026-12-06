import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { assertCommunityOrigin, communityLimit } from '@/lib/ai-community-api';
import { ownershipCandidate, ownershipClaimSelect, ownershipIpHint, ownershipShareSelect, ownershipUser, prepareOwnershipClaim } from '@/lib/ai-music-ownership';
import { radioError, radioJson, readRadioJson } from '@/lib/radio-api';

export async function GET(request: NextRequest) {
  try {
    const user = await ownershipUser(request);
    const hint = ownershipIpHint(request.headers);
    const page = z.coerce.number().int().min(1).max(10000).parse(request.nextUrl.searchParams.get('page') || 1);
    const [claims, suggestions, profile] = await Promise.all([
      prisma.aiMusicOwnershipClaim.findMany({ where: { userId: user.id }, select: ownershipClaimSelect,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (page - 1) * 24, take: 25 }),
      hint ? prisma.aiMusicShare.findMany({ where: { ...ownershipCandidate, ipHash: hint }, select: ownershipShareSelect,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 24 }) : Promise.resolve([]),
      prisma.aiArtistProfile.findUnique({ where: { userId: user.id }, select: { moderationStatus: true } }),
    ]);
    return radioJson({ claims: claims.slice(0, 24), suggestions, profileReady: profile?.moderationStatus === 'APPROVED',
      page, nextPage: claims.length > 24 ? page + 1 : null });
  } catch (error) { return radioError(error); }
}

export async function POST(request: NextRequest) {
  try {
    assertCommunityOrigin(request);
    const user = await ownershipUser(request);
    const { shareId } = z.object({ shareId: z.string().uuid() }).strict().parse(await readRadioJson(request));
    await communityLimit(user.id, 'ownership-prepare', 16);
    const claim = await prepareOwnershipClaim(user.id, shareId, ownershipIpHint(request.headers));
    return radioJson({ claim }, 201);
  } catch (error) { return radioError(error); }
}
