import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { assertCommunityOrigin, communityLimit } from '@/lib/ai-community-api';
import { radioError, radioJson, readRadioJson } from '@/lib/radio-api';
import { currentPlayer, ensurePodium, submitScore } from '@/lib/podium-server';
import { podiumQuery } from '@/lib/podium-sql';
import { destinations, type Boards } from '@/lib/podium-rules';

const input = z.discriminatedUnion('action', [
  z
    .object({
      action: z.literal('join'),
      nickname: z
        .string()
        .trim()
        .normalize()
        .regex(
          /^[\p{L}\d][\p{L}\d _-]{1,16}[\p{L}\d]$/u,
          'Choisis un pseudo de 3 à 18 caractères, sans courriel.',
        ),
    })
    .strict(),
  z.object({ action: z.literal('leave') }).strict(),
  z.object({ action: z.literal('score'), game: z.string().max(40), score: z.number().int() }).strict(),
]);
export async function GET(request: NextRequest) {
  try {
    await ensurePodium();
    const user = await currentPlayer(request);
    const alias = user
      ? (
          await prisma.$queryRaw<
            { nickname: string }[]
          >`SELECT nickname FROM nowis_games.players WHERE player=${user.id}::uuid`
        )[0]
      : null;
    const rows =
      await prisma.$queryRawUnsafe<{ game: string; nickname: string; score: number }[]>(podiumQuery);
    const boards: Boards = Object.create(null);
    for (const row of rows) (boards[row.game] ??= []).push({ name: row.nickname, score: row.score });
    return radioJson({ boards, connected: !!user, nickname: alias?.nickname ?? null });
  } catch (e) {
    return radioError(e);
  }
}
export async function POST(request: NextRequest) {
  try {
    assertCommunityOrigin(request);
    const data = input.parse(await readRadioJson(request, 512));
    const user = await currentPlayer(request);
    if (!user) return radioJson({ message: 'Connecte-toi avec Google.' }, 401);
    await ensurePodium();
    if (data.action === 'score') {
      if (destinations.has(data.game)) return radioJson({ message: 'Utilise le jeu associé.' }, 400);
      return radioJson(await submitScore(user.id, data.game, data.score));
    }
    await communityLimit(user.id, 'podium-profile', 12);
    if (data.action === 'leave') {
      await prisma.$transaction([
        prisma.$executeRaw`DELETE FROM nowis_games.passes WHERE session IN (SELECT id FROM public.ai_community_sessions WHERE "userId"=${user.id}::uuid)`,
        prisma.$executeRaw`DELETE FROM nowis_games.players WHERE player=${user.id}::uuid`,
      ]);
    } else {
      await prisma.$executeRaw`INSERT INTO nowis_games.players(player,nickname) VALUES (${user.id}::uuid,${data.nickname}) ON CONFLICT(player) DO UPDATE SET nickname=EXCLUDED.nickname`;
    }
    return radioJson({ ok: true });
  } catch (e) {
    if ((e as { meta?: { code?: string } })?.meta?.code === '23505')
      return radioJson({ message: 'Ce pseudo est déjà pris. Essaie un autre nom.' }, 409);
    return radioError(e);
  }
}
