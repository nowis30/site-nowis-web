import type { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
  activeCommunityUser,
  COMMUNITY_COOKIE,
  communityTokenHash,
  getCommunityUser,
} from '@/lib/community-auth';
import { podiumSchema, redeemPass, saveBest } from '@/lib/podium-sql';
import { rankingValue, validResult } from '@/lib/podium-rules';
import { communityLimit } from '@/lib/ai-community-api';
import { RadioHttpError } from '@/lib/radio-api';

let ready: Promise<void> | undefined;
async function init() {
  const [row] = await prisma.$queryRaw<
    { ok: boolean }[]
  >`SELECT to_regclass('nowis_games.passes') IS NOT NULL AS ok`;
  if (row.ok) return;
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(12341782)`;
    for (const sql of podiumSchema) await tx.$executeRawUnsafe(sql);
  });
}
export function ensurePodium() {
  return (ready ??= init().catch((e) => {
    ready = undefined;
    throw e;
  }));
}
export function currentPlayer(request: NextRequest) {
  return getCommunityUser(request.cookies.get(COMMUNITY_COOKIE)?.value);
}
export async function guestGamePlayer(pass: string, game: string) {
  const [row] = await prisma.$queryRawUnsafe<{ player: string; identity: string }[]>(
    redeemPass,
    communityTokenHash(pass),
    game,
  );
  if (!row) return null;
  const user = await prisma.user.findUnique({
    where: { id: row.player },
    include: { contact: { select: { deletedAt: true } } },
  });
  return user ? activeCommunityUser({ user, identityHash: row.identity }) : null;
}
export async function submitScore(id: string, game: string, value: number) {
  if (!validResult(game, value)) throw new RadioHttpError(400, 'Résultat invalide.');
  await communityLimit(id, 'game-results', 120);
  const count = await prisma.$executeRawUnsafe(saveBest, id, game, rankingValue(game, value));
  return { improved: count > 0 };
}
