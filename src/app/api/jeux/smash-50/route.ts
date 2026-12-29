import type { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { assertCommunityOrigin, communityLimit } from '@/lib/ai-community-api';
import { radioError, radioJson, readRadioJson } from '@/lib/radio-api';
import { currentPlayer, ensurePodium, submitScore } from '@/lib/podium-server';
import { createSave, readSave, requestSchema, smashSchema, updateSave, type SmashSave } from '@/lib/smash-save';

let ready: Promise<void> | undefined;
async function init() {
  await ensurePodium();
  const [row] = await prisma.$queryRaw<
    { ok: boolean }[]
  >`SELECT to_regclass('nowis_games.smash_saves') IS NOT NULL AS ok`;
  if (row.ok) return;
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(12341782)`;
    for (const sql of smashSchema) await tx.$executeRawUnsafe(sql);
  });
}
const ensure = () =>
  (ready ??= init().catch((e) => {
    ready = undefined;
    throw e;
  }));

type Row = { data: SmashSave; version: number };
const load = async (player: string) => (await prisma.$queryRawUnsafe<Row[]>(readSave, player))[0] ?? null;

// Sans compte, rien n'est gardé : le jeu repart à zéro à chaque visite.
export async function GET(request: NextRequest) {
  try {
    const user = await currentPlayer(request);
    if (!user) return radioJson({ connected: false });
    await ensure();
    const [row, alias] = await Promise.all([
      load(user.id),
      prisma.$queryRaw<
        { nickname: string }[]
      >`SELECT nickname FROM nowis_games.players WHERE player=${user.id}::uuid`,
    ]);
    return radioJson({
      connected: true,
      name: user.fullName.trim().split(/\s+/)[0].slice(0, 24),
      nickname: alias[0]?.nickname ?? null,
      version: row?.version ?? 0,
      save: row?.data ?? null,
    });
  } catch (e) {
    return radioError(e);
  }
}

export async function POST(request: NextRequest) {
  try {
    assertCommunityOrigin(request);
    const { version, save } = requestSchema.parse(await readRadioJson(request, 8192));
    const user = await currentPlayer(request);
    if (!user) return radioJson({ message: 'Connecte-toi avec Google pour garder ta partie.' }, 401);
    await ensure();
    await communityLimit(user.id, 'smash-save', 300);
    const json = JSON.stringify(save);
    const [written] = version
      ? await prisma.$queryRawUnsafe<{ version: number }[]>(updateSave, user.id, json, version)
      : await prisma.$queryRawUnsafe<{ version: number }[]>(createSave, user.id, json);
    if (!written) {
      const row = await load(user.id);
      return radioJson({ version: row?.version ?? 0, save: row?.data ?? null }, 409);
    }
    // Le podium suit la partie sauvegardée. Sans pseudo public, rien n'y est inscrit.
    if (save.battus.length) await submitScore(user.id, 'smash-50', save.battus.length).catch(() => {});
    return radioJson({ version: written.version });
  } catch (e) {
    return radioError(e);
  }
}
