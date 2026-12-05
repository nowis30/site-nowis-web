import { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { consumeContactRateLimit } from '@/lib/contact-rate-limit';
import { publicInquiryOriginAllowed } from '@/lib/public-inquiry-security';
import { getRadioUser, RadioHttpError } from '@/lib/radio-api';
import { ratingSummary } from '@/lib/ai-community-policy';

export const ratingSchema = z.object({ rating: z.number().int().min(1).max(5) }).strict();
export const messageSchema = z.object({ message: z.string().trim().min(2, 'Écrivez quelques mots.').max(1200) }).strict();
export const artistIdentity = { id: true, slug: true, displayName: true } as const;
export const approvedArtist = { moderationStatus: 'APPROVED' as const, user: { isActive: true } };
export const approvedShare = { isPublished: true, withdrawnAt: null, rightsConfirmed: true, moderationStatus: 'APPROVED' as const,
  OR: [{ artistProfileId: null }, { artistProfile: approvedArtist }] };

export function assertCommunityOrigin(request: NextRequest) {
  if (!publicInquiryOriginAllowed(request.headers.get('origin')) || request.headers.get('sec-fetch-site') === 'cross-site') {
    throw new RadioHttpError(403, 'Cette demande doit provenir du site Nowis.');
  }
}

export async function communityUser(request: NextRequest) {
  const user = await getRadioUser(request);
  if (!user) throw new RadioHttpError(401, 'Connectez-vous à la communauté pour continuer.');
  return user;
}

export async function communityLimit(userId: string, action: string, max = 8) {
  const result = await consumeContactRateLimit({ scope: 'ai-music:comment', identifier: `${action}:${userId}`, max, windowMs: 10 * 60_000 });
  if (!result.allowed) throw new RadioHttpError(429, 'Trop de demandes. Réessayez dans quelques minutes.', result.retryAfterSeconds);
}

export async function artistRatingSummary(artistProfileId: string, userId?: string) {
  const [summary, own] = await Promise.all([
    prisma.aiArtistRating.aggregate({ where: { artistProfileId }, _avg: { rating: true }, _count: { rating: true } }),
    userId ? prisma.aiArtistRating.findUnique({ where: { artistProfileId_userId: { artistProfileId, userId } }, select: { rating: true } }) : null,
  ]);
  return ratingSummary(summary._avg.rating, summary._count.rating, own?.rating ?? null);
}

export async function musicRatingSummary(shareId: string, userId?: string) {
  const [summary, own] = await Promise.all([
    prisma.aiMusicRating.aggregate({ where: { shareId }, _avg: { rating: true }, _count: { rating: true } }),
    userId ? prisma.aiMusicRating.findUnique({ where: { shareId_userId: { shareId, userId } }, select: { rating: true } }) : null,
  ]);
  return ratingSummary(summary._avg.rating, summary._count.rating, own?.rating ?? null);
}
