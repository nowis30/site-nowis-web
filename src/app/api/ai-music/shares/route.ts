import { NextRequest } from 'next/server';
import { z } from 'zod';
import { listenLink, listenLinks } from '@/lib/community-links';
import { listeningLinks } from '@/lib/community-media';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { consumeContactRateLimit } from '@/lib/contact-rate-limit';
import { getRadioUser, radioError, RadioHttpError, radioIpHash, radioJson, readRadioJson } from '@/lib/radio-api';
import { approvedShare, assertCommunityOrigin, participatingArtist } from '@/lib/ai-community-api';
import { communityModerationReason, ratingSummary } from '@/lib/ai-community-policy';
import { SONG_DESCRIPTION_MAX, SONG_DESCRIPTION_JSON_MAX } from '@/lib/artist-portfolio';

export const dynamic = 'force-dynamic';

const httpsUrl = z
  .string()
  .trim()
  .url('Ajoutez un lien valide vers votre chanson.')
  .max(1000, 'Le lien est trop long.')
  .refine((value) => {
    try {
      return new URL(value).protocol === 'https:';
    } catch {
      return false;
    }
  }, 'Le lien doit commencer par https://');

const shareSchema = z.object({
  artistName: z.string().trim().min(2, 'Indiquez votre nom d’artiste ou votre pseudo.').max(80).optional(),
  title: z.string().trim().min(1, 'Indiquez le titre de la chanson.').max(120),
  aiTool: z.string().trim().max(80).optional(),
  genre: z.string().trim().max(80).nullable().optional(),
  listenUrl: listenLink.optional(),
  listenUrls: listenLinks.optional(),
  coverUrl: httpsUrl.nullable().optional(),
  description: z.string().trim().max(SONG_DESCRIPTION_MAX).nullable().optional(),
  rightsConfirmed: z.boolean().refine(Boolean, 'Vous devez confirmer que vous avez le droit de partager cette création.'),
  website: z.string().max(0).optional(),
}).strict();

const searchSchema = z.object({ q: z.string().trim().max(80).default(''), tool: z.string().trim().max(80).default(''),
  sort: z.enum(['recent', 'rating']).default('recent'), page: z.coerce.number().int().min(1).max(10000).default(1) });

async function listPublicShares(userId: string | undefined, search: z.infer<typeof searchSchema>) {
  const queryTerm = search.q.replace(/[\\%_]/g, '\\$&');
  const where: Prisma.AiMusicShareWhereInput = { AND: [approvedShare,
    ...(search.tool ? [{ aiTool: search.tool }] : []),
    ...(search.q ? [{ OR: [
      { title: { contains: queryTerm, mode: 'insensitive' as const } },
      { artistName: { contains: queryTerm, mode: 'insensitive' as const } },
      { genre: { contains: queryTerm, mode: 'insensitive' as const } },
      { artistProfile: { displayName: { contains: queryTerm, mode: 'insensitive' as const } } },
    ] }] : []),
  ] };
  // Aggregate ordering must happen across the full matching catalogue before
  // pagination. All user values remain SQL parameters, including search text.
  const term = `%${queryTerm}%`;
  const ratingIds = search.sort === 'rating' ? await prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    SELECT s.id FROM ai_music_shares s
    LEFT JOIN ai_artist_profiles p ON p.id = s."artistProfileId"
    LEFT JOIN users u ON u.id = p."userId"
    LEFT JOIN ai_music_ratings r ON r."shareId" = s.id
    WHERE s."isPublished" = true AND s."rightsConfirmed" = true AND s."moderationStatus" = 'APPROVED'
      AND s."withdrawnAt" IS NULL
      AND (s."artistProfileId" IS NULL OR (p."moderationStatus" = 'APPROVED' AND u."isActive" = true))
      ${search.tool ? Prisma.sql`AND s."aiTool" = ${search.tool}` : Prisma.empty}
      ${search.q ? Prisma.sql`AND (s.title ILIKE ${term} OR s."artistName" ILIKE ${term} OR s.genre ILIKE ${term} OR p."displayName" ILIKE ${term})` : Prisma.empty}
    GROUP BY s.id ORDER BY COALESCE(AVG(r.rating), 0) DESC, COUNT(r.rating) DESC, s."createdAt" DESC, s.id DESC
    LIMIT 61 OFFSET ${(search.page - 1) * 60}
  `) : null;
  const rows = await prisma.aiMusicShare.findMany({
    where: ratingIds ? { AND: [where, { id: { in: ratingIds.map((row) => row.id) } }] } : where,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: 61,
    ...(!ratingIds ? { skip: (search.page - 1) * 60 } : {}),
    select: {
      id: true,
      artistName: true,
      title: true,
      aiTool: true,
      genre: true,
      listenUrl: true,
      coverUrl: true,
      description: true,
      createdAt: true,
      artistProfile: {
        select: {
          slug: true,
          displayName: true,
          avatarUrl: true,
        },
      },
      _count: { select: { likes: true, comments: { where: { moderationStatus: 'APPROVED' } } } },
      comments: {
        where: { moderationStatus: 'APPROVED' },
        orderBy: { createdAt: 'desc' },
        take: 3,
        select: { id: true, displayName: true, message: true, createdAt: true },
      },
    },
  });

  if (ratingIds) {
    const order = new Map(ratingIds.map((row, index) => [row.id, index]));
    rows.sort((a, b) => order.get(a.id)! - order.get(b.id)!);
  }

  const shares = rows.slice(0, 60);

  const likedIds = userId && shares.length
    ? new Set((await prisma.aiMusicLike.findMany({
        where: { userId, shareId: { in: shares.map((share) => share.id) } },
        select: { shareId: true },
      })).map((like) => like.shareId))
    : new Set<string>();

  const ids = shares.map((share) => share.id);
  const [ratings, ownRatings] = ids.length ? await Promise.all([
    prisma.aiMusicRating.groupBy({ by: ['shareId'], where: { shareId: { in: ids } }, _avg: { rating: true }, _count: { rating: true } }),
    userId ? prisma.aiMusicRating.findMany({ where: { userId, shareId: { in: ids } }, select: { shareId: true, rating: true } }) : [],
  ]) : [[], []];
  const ratingByShare = new Map(ratings.map((rating) => [rating.shareId, rating]));
  const ownByShare = new Map(ownRatings.map((rating) => [rating.shareId, rating.rating]));

  const tools = await prisma.aiMusicShare.findMany({ where: approvedShare, distinct: ['aiTool'], select: { aiTool: true }, orderBy: { aiTool: 'asc' }, take: 100 });
  return { hasMore: rows.length > 60, nextPage: rows.length > 60 ? search.page + 1 : null, page: search.page,
    tools: tools.map((tool) => tool.aiTool), shares: shares.map((share) => ({
    id: share.id,
    artistName: share.artistName,
    title: share.title,
    aiTool: share.aiTool,
    genre: share.genre,
    ...listeningLinks(share.listenUrl),
    coverUrl: share.coverUrl,
    description: share.description,
    createdAt: share.createdAt,
    artistProfile: share.artistProfile,
    likesCount: share._count.likes,
    commentsCount: share._count.comments,
    likedByMe: likedIds.has(share.id),
    comments: share.comments,
    ...ratingSummary(ratingByShare.get(share.id)?._avg.rating ?? null, ratingByShare.get(share.id)?._count.rating ?? 0, ownByShare.get(share.id) ?? null),
  })) };
}

export async function GET(request: NextRequest) {
  try {
    const user = await getRadioUser(request);
    const search = searchSchema.parse(Object.fromEntries(request.nextUrl.searchParams));
    return radioJson(await listPublicShares(user?.id, search));
  } catch (error) {
    return radioError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    assertCommunityOrigin(request);
    const payload = shareSchema.parse(await readRadioJson(request, SONG_DESCRIPTION_JSON_MAX));
    const user = await getRadioUser(request);
    if (!user) return radioJson({ message: 'Connectez-vous pour publier une création.' }, 401);
    const listenUrl = payload.listenUrls ?? payload.listenUrl;
    if (!listenUrl) return radioJson({ message: 'Ajoutez au moins un lien d’écoute.' }, 400);
    const rateLimit = await consumeContactRateLimit({
      scope: 'ai-music:share',
      identifier: user.id,
      max: 20,
      windowMs: 10 * 60 * 1000,
    });

    if (!rateLimit.allowed) {
      throw new RadioHttpError(
        429,
        'Vous avez publié plusieurs créations récemment. Réessayez dans quelques minutes.',
        rateLimit.retryAfterSeconds,
      );
    }

    const profile = await participatingArtist(user.id, payload.artistName);
    const share = await prisma.aiMusicShare.create({
      data: {
        artistName: profile.displayName,
        artistProfileId: profile.id,
        title: payload.title,
        aiTool: payload.aiTool || 'Non précisé',
        genre: payload.genre || null,
        listenUrl,
        coverUrl: payload.coverUrl || null,
        description: payload.description || null,
        rightsConfirmed: true,
        isPublished: true,
        moderationStatus: 'APPROVED',
        moderationReason: communityModerationReason(`${payload.title} ${payload.aiTool} ${payload.genre || ''} ${payload.description || ''}`),
        ipHash: radioIpHash(request),
      },
      select: {
        id: true,
        artistName: true,
        title: true,
        aiTool: true,
        genre: true,
        listenUrl: true,
        coverUrl: true,
        description: true,
        createdAt: true,
      },
    });

    return radioJson({
      pending: false,
      message: 'Votre chanson est publiée sur votre page artiste et dans la communauté.',
      share: {
        ...share,
        ...listeningLinks(share.listenUrl),
        artistProfile: { slug: profile.slug, displayName: profile.displayName, avatarUrl: profile.avatarUrl },
        likesCount: 0,
        commentsCount: 0,
        likedByMe: false,
        comments: [],
        averageRating: null,
        ratingsCount: 0,
        myRating: null,
        moderationStatus: 'APPROVED',
      },
    }, 201);
  } catch (error) {
    return radioError(error);
  }
}
