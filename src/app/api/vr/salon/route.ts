import { NextRequest } from 'next/server';
import { GameError } from '@/lib/yes-no-game/engine';
import { errorResponse, json } from '@/lib/yes-no-game/http';
import { prismaRoomDb } from '@/lib/yes-no-game/prisma-db';
import { creerSalon, diffuser, empreinteMaison, frapper, regarder, salonsOuverts, salonsProches, tour } from '@/lib/salon-vr/service';
import { consumeRateLimit } from '@/lib/rate-limit';
import { getTrustedClientIp } from '@/lib/trusted-client-ip';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const runtime = 'nodejs';

const MAX_OCTETS = 100_000;
const LIMITES = {
  creer: { limit: 12, windowMs: 10 * 60_000 },
  entrer: { limit: 30, windowMs: 10 * 60_000 }, // un code se devine mal à ce rythme, et l'hôte doit dire oui
  proches: { limit: 60, windowMs: 60_000 },
  tour: { limit: 600, windowMs: 60_000 },
  ouverts: { limit: 60, windowMs: 60_000 },
  regarder: { limit: 360, windowMs: 60_000 },
  diffuser: { limit: 240, windowMs: 60_000 },
} as const;

/** Se rejoindre dans le Salon VR : creer, proches, entrer, puis tour (le battement de chaque casque). */
export async function POST(request: NextRequest) {
  try {
    if (Number(request.headers.get('content-length') || 0) > MAX_OCTETS) throw new GameError(413, 'Requête trop volumineuse.');
    const brut = await request.text();
    if (brut.length > MAX_OCTETS) throw new GameError(413, 'Requête trop volumineuse.');
    let corps: Record<string, unknown>;
    try { corps = JSON.parse(brut || '{}'); } catch { throw new GameError(400, 'Requête invalide.'); }
    if (!corps || typeof corps !== 'object') throw new GameError(400, 'Requête invalide.');
    const action = corps.action as keyof typeof LIMITES;
    if (!Object.prototype.hasOwnProperty.call(LIMITES, action)) throw new GameError(400, 'Action inconnue.');

    const ip = getTrustedClientIp(request.headers);
    const quota = consumeRateLimit(`salon-vr:${action}:${ip ?? 'unknown'}`, LIMITES[action].limit, LIMITES[action].windowMs);
    if (!quota.allowed) return json({ error: 'Trop de tentatives. Patiente un peu avant de réessayer.' }, 429);

    const secret = process.env.JWT_SECRET || process.env.DATABASE_URL || 'local';
    const maison = empreinteMaison(ip, secret);
    const entree = { ami: corps.ami, animal: corps.animal, inst: corps.inst, page: corps.page, public: corps.public };
    if (action === 'creer') return json(await creerSalon(prismaRoomDb, entree, maison), 201);
    if (action === 'entrer') return json(await frapper(prismaRoomDb, corps.code, entree));
    if (action === 'proches') return json({ salons: await salonsProches(prismaRoomDb, maison, corps.amis, corps.ami) });
    if (action === 'ouverts') return json({ salons: await salonsOuverts(prismaRoomDb, corps.ami) });
    if (action === 'regarder') return json(await regarder(prismaRoomDb, corps));
    const jeton = typeof corps.jeton === 'string' && /^[A-Za-z0-9_-]{20,64}$/.test(corps.jeton) ? corps.jeton : null;
    if (action === 'diffuser') return json(await diffuser(prismaRoomDb, corps.code, jeton, corps));
    return json(await tour(prismaRoomDb, corps.code, jeton, corps));
  } catch (error) {
    return errorResponse(error);
  }
}
