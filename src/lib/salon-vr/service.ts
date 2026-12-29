// Salons à plusieurs du Salon VR. Le site ne sert qu'à se trouver : une fois présentés,
// les casques se parlent directement (WebRTC). Si leur réseau l'empêche, les messages
// passent par ici au ralenti (assez pour un jeu à tour de rôle).
// Une ligne par salon dans la table des salles de jeu existante, sous une clé « VR-0000 ».
// Rien n'est gardé : le salon disparaît quand tout le monde est parti.

import { createHash, createHmac, randomBytes, randomInt } from 'node:crypto';
import { GameError } from '@/lib/yes-no-game/engine';
import type { RoomDb, SqlQuery } from '@/lib/yes-no-game/service';

export const MAX_MEMBRES = 4;
export const PARTI_MS = 75_000; // sans nouvelles depuis ce temps : le joueur est parti
const DEMANDE_MS = 90_000;
const MAX_SIGNAUX = 40;
const MAX_SIGNAL_OCTETS = 14_000;
const MAX_SALONS = 400;
const NOW_UTC = `(NOW() AT TIME ZONE 'UTC')`;
const EXPIRES_UTC = `(NOW() AT TIME ZONE 'UTC' + INTERVAL '20 minutes')`;

// Aucun nom libre : chaque joueur choisit un animal. Rien de personnel ne circule.
export const ANIMAUX = ['renard', 'grenouille', 'cochon', 'lapin', 'chat', 'ours', 'poule', 'lion', 'vache', 'mouton'] as const;

type Membre = { id: string; cle: string; ami: string; animal: string; inst: string; page: string; vu: number };
type Demande = Omit<Membre, 'page'>;
type Signal = { a: string; de: string; inst: string; d: unknown };
export type Salon = { v: 1; code: string; maison: string; hoteAmi: string; suivant: number; membres: Membre[]; demandes: Demande[]; refuses: string[]; signaux: Signal[]; aller: unknown; vitrine?: string; public?: boolean; jeu?: string };

const sha = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex');
const texte = (v: unknown, re: RegExp) => (typeof v === 'string' && re.test(v) ? v : '');
const animal = (v: unknown) => ((ANIMAUX as readonly unknown[]).includes(v) ? (v as string) : 'renard');
const instance = (v: unknown) => texte(v, /^[a-z0-9]{6,16}$/) || 'inconnue';
const page = (v: unknown) => texte(v, /^[a-z0-9-]{1,30}$/) || 'salon';
const jeu = (v: unknown) => texte(v, /^[a-z0-9-]{1,40}$/);
export const codeSalon = (v: unknown) => texte(v, /^\d{4}$/);

/** L'ami est l'empreinte d'un secret gardé dans son casque : on le reconnaît sans savoir qui il est. */
export const empreinteAmi = (secret: unknown) => {
  const s = texte(secret, /^[A-Za-z0-9_-]{20,64}$/);
  if (!s) throw new GameError(400, 'Requête invalide.');
  return sha('ami:' + s).slice(0, 24);
};

/** Deux casques sur le même Wi-Fi sortent par la même adresse. Seule une empreinte est gardée, le temps du salon. */
export function empreinteMaison(ip: string | null, secret: string): string {
  if (!ip) return '';
  const base = ip.includes(':') ? ipv6Prefixe(ip) : ip;
  return createHmac('sha256', secret).update('maison:' + base).digest('hex').slice(0, 24);
}
function ipv6Prefixe(ip: string): string {
  const [g, d] = ip.split('::');
  const debut = g ? g.split(':') : [];
  const fin = d ? d.split(':') : [];
  const trous = ip.includes('::') ? Array(Math.max(0, 8 - debut.length - fin.length)).fill('0') : [];
  return [...debut, ...trous, ...fin].slice(0, 4).map((x) => x.padStart(4, '0')).join(':');
}

function menage(s: Salon, t: number) {
  s.membres = s.membres.filter((m) => t - m.vu < PARTI_MS);
  s.demandes = s.demandes.filter((d) => t - d.vu < DEMANDE_MS);
  const la = new Set(s.membres.map((m) => m.id));
  s.signaux = s.signaux.filter((x) => la.has(x.a) && la.has(x.de)).slice(-MAX_SIGNAUX * MAX_MEMBRES);
  // Le premier arrivé encore présent devient l'hôte.
  if (s.membres[0]) s.hoteAmi = s.membres[0].ami;
}

function vue(s: Salon, moi: string, yeux = 0) {
  return {
    code: s.code,
    moi,
    membres: s.membres.map(({ id, animal: a, inst, page: p }) => ({ id, animal: a, inst, page: p })),
    demandes: s.membres[0]?.id === moi ? s.demandes.map(({ id, animal: a, ami }) => ({ id, animal: a, ami })) : [],
    aller: s.aller ?? null,
    public: !!s.public,
    yeux,
  };
}
export type Vue = ReturnType<typeof vue>;

async function lire(q: SqlQuery, code: string, verrou: boolean): Promise<Salon | null> {
  const rows = await q<{ state: Salon }>(
    `SELECT "state" FROM "yes_no_rooms" WHERE "code" = $1 AND "expiresAt" > ${NOW_UTC}${verrou ? ' FOR UPDATE' : ''}`, ['VR-' + code]);
  const s = rows[0]?.state;
  return s && s.v === 1 && Array.isArray(s.membres) ? s : null;
}
async function ecrire(q: SqlQuery, s: Salon) {
  if (!s.membres.length) {
    await q('WITH parti AS (DELETE FROM "yes_no_rooms" WHERE "code" = $1 RETURNING 1) SELECT COUNT(*)::int AS n FROM parti', ['VR-' + s.code]);
    return;
  }
  await q(`UPDATE "yes_no_rooms" SET "state" = $2::jsonb, "version" = "version" + 1, "updatedAt" = ${NOW_UTC}, "expiresAt" = ${EXPIRES_UTC} WHERE "code" = $1 RETURNING "version"`, ['VR-' + s.code, JSON.stringify(s)]);
}
const introuvable = () => new GameError(404, 'Ce salon est fermé ou le code est différent.');

type Entree = { ami: unknown; animal?: unknown; inst?: unknown; page?: unknown; public?: unknown };

export async function creerSalon(db: RoomDb, e: Entree, maison: string, t = Date.now()) {
  const ami = empreinteAmi(e.ami);
  const jeton = randomBytes(24).toString('base64url');
  return db.transaction(async (q) => {
    await q(`WITH removed AS (DELETE FROM "yes_no_rooms" WHERE "expiresAt" < ${NOW_UTC} RETURNING 1) SELECT COUNT(*)::int AS n FROM removed`, []);
    const [{ n }] = await q<{ n: number }>(`SELECT COUNT(*)::int AS n FROM "yes_no_rooms" WHERE "code" LIKE 'VR-%'`, []);
    if (Number(n) >= MAX_SALONS) throw new GameError(503, 'Tous les salons sont occupés. Réessaie dans quelques minutes.');
    for (let i = 0; i < 12; i += 1) {
      const code = String(randomInt(0, 10_000)).padStart(4, '0');
      const moi: Membre = { id: '1', cle: sha(jeton), ami, animal: animal(e.animal), inst: instance(e.inst), page: page(e.page), vu: t };
      const s: Salon = { v: 1, code, maison, hoteAmi: ami, suivant: 2, membres: [moi], demandes: [], refuses: [], signaux: [], aller: null, vitrine: randomBytes(9).toString('hex'), public: e.public === true, jeu: '' };
      const ok = await q(
        `INSERT INTO "yes_no_rooms" ("code", "state", "version", "createdAt", "updatedAt", "expiresAt") VALUES ($1, $2::jsonb, 1, ${NOW_UTC}, ${NOW_UTC}, ${EXPIRES_UTC}) ON CONFLICT ("code") DO NOTHING RETURNING "version"`,
        ['VR-' + code, JSON.stringify(s)]);
      if (ok[0]) return { jeton, id: '1', salon: vue(s, '1') };
    }
    throw new GameError(503, 'Impossible d’ouvrir un salon pour le moment. Réessaie.');
  });
}

/** Demander à entrer. L'hôte accepte ou refuse dans son casque. */
export async function frapper(db: RoomDb, rawCode: unknown, e: Entree, t = Date.now()) {
  const code = codeSalon(rawCode);
  const ami = empreinteAmi(e.ami);
  if (!code) throw introuvable();
  const jeton = randomBytes(24).toString('base64url');
  return db.transaction(async (q) => {
    const s = await lire(q, code, true);
    if (!s) throw introuvable();
    menage(s, t);
    if (!s.membres.length) { await ecrire(q, s); throw introuvable(); }
    // Le même casque revient (page rechargée, pile changée) : il reprend sa place.
    s.membres = s.membres.filter((m) => m.ami !== ami);
    s.demandes = s.demandes.filter((d) => d.ami !== ami);
    if (!s.membres.length) throw introuvable();
    if (s.membres.length >= MAX_MEMBRES || s.demandes.length >= 4) throw new GameError(409, 'Ce salon est plein.');
    const id = String(s.suivant++);
    s.demandes.push({ id, cle: sha(jeton), ami, animal: animal(e.animal), inst: instance(e.inst), vu: t });
    await ecrire(q, s);
    return { jeton, id };
  });
}

/** Les salons ouverts dans la même maison, ou par un ami déjà accepté. */
export async function salonsProches(db: RoomDb, maison: string, amisBruts: unknown, moiBrut: unknown, t = Date.now()) {
  const moi = empreinteAmi(moiBrut);
  const amis = (Array.isArray(amisBruts) ? amisBruts : []).filter((a) => texte(a, /^[a-f0-9]{24}$/)).slice(0, 30);
  return db.transaction(async (q) => {
    const rows = await q<{ state: Salon }>(
      `SELECT "state" FROM "yes_no_rooms" WHERE "code" LIKE 'VR-%' AND "expiresAt" > ${NOW_UTC} AND (("state"->>'maison' = $1 AND $1 <> '') OR "state"->>'hoteAmi' = ANY($2::text[])) ORDER BY "updatedAt" DESC LIMIT 8`,
      [maison, amis]);
    return rows.map((r) => r.state).flatMap((s) => {
      const la = (s.membres || []).filter((m) => t - m.vu < PARTI_MS && m.ami !== moi);
      return la.length ? [{ code: s.code, animal: la[0].animal, n: la.length }] : [];
    }).slice(0, 3);
  });
}

type Tour = { inst?: unknown; page?: unknown; animal?: unknown; signaux?: unknown; accepter?: unknown; refuser?: unknown; aller?: unknown; quitter?: unknown; public?: unknown; jeu?: unknown };

/** Le battement d'un joueur : il dit qu'il est là, dépose ses messages et ramasse les siens. */
export async function tour(db: RoomDb, rawCode: unknown, jeton: string | null, x: Tour, t = Date.now()) {
  const code = codeSalon(rawCode);
  if (!code || !jeton) throw introuvable();
  const cle = sha(jeton);
  const signaux = Array.isArray(x.signaux) ? x.signaux.slice(0, MAX_SIGNAUX) : [];
  const agit = signaux.length || x.accepter || x.refuser || x.aller !== undefined || x.quitter;
  return db.transaction(async (q) => {
    // La plupart du temps, il n'y a rien de neuf : une simple lecture suffit.
    let s = await lire(q, code, false);
    if (!s) throw introuvable();
    const place = (y: Salon) => y.membres.find((m) => m.cle === cle);
    let m = place(s);
    if (!m) {
      const d = s.demandes.find((y) => y.cle === cle);
      if (d && t - d.vu < DEMANDE_MS) return { attente: true as const };
      throw new GameError(403, s.refuses.includes(cle) ? 'Pas cette fois : l’hôte a dit non.' : 'Ta place dans ce salon a expiré.');
    }
    const id = m.id;
    const hote = s.membres[0].id === id;
    const yeux = s.public && s.vitrine ? (await regards(q, s.vitrine)).length : 0;
    const neuf = instance(x.inst) !== m.inst || page(x.page) !== m.page || (hote && ((typeof x.public === 'boolean' && x.public !== !!s.public) || (x.jeu !== undefined && jeu(x.jeu) !== (s.jeu || ''))));
    const depasse = s.membres.some((y) => t - y.vu > PARTI_MS);
    if (!agit && !neuf && !depasse && t - m.vu < 15_000 && !s.signaux.some((y) => y.a === id)) return { salon: vue(s, id, yeux), signaux: [] };

    s = await lire(q, code, true);
    m = s ? place(s) : undefined;
    if (!s || !m) throw introuvable();
    m.vu = t; m.inst = instance(x.inst); m.page = page(x.page); if (x.animal !== undefined) m.animal = animal(x.animal);
    menage(s, t);
    if (x.quitter) {
      s.membres = s.membres.filter((y) => y.id !== id);
      menage(s, t);
      await ecrire(q, s);
      return { parti: true as const };
    }
    if (s.membres[0].id === id) {
      if (typeof x.public === 'boolean') s.public = x.public;
      if (x.jeu !== undefined) s.jeu = jeu(x.jeu);
      const d = s.demandes.find((y) => y.id === x.accepter);
      if (d && s.membres.length < MAX_MEMBRES) s.membres.push({ ...d, page: 'salon', vu: t });
      const non = s.demandes.find((y) => y.id === x.refuser);
      if (non) s.refuses = [...s.refuses, non.cle].slice(-20);
      if (x.accepter || x.refuser) s.demandes = s.demandes.filter((y) => y.id !== x.accepter && y.id !== x.refuser);
    }
    if (x.aller !== undefined && JSON.stringify(x.aller).length < 300) s.aller = x.aller;
    for (const brut of signaux) {
      const y = brut as { a?: unknown; d?: unknown };
      if (typeof y?.a !== 'string' || y.a === id || !s.membres.some((z) => z.id === y.a)) continue;
      if (JSON.stringify(y.d ?? null).length > MAX_SIGNAL_OCTETS) continue;
      s.signaux.push({ a: y.a, de: id, inst: m.inst, d: y.d });
    }
    const pourMoi = s.signaux.filter((y) => y.a === id).map(({ de, inst, d }) => ({ de, inst, d }));
    s.signaux = s.signaux.filter((y) => y.a !== id);
    await ecrire(q, s);
    return { salon: vue(s, id, yeux), signaux: pourMoi };
  });
}

// ---------- Regarder sans toucher ----------
// Un observateur ne reçoit ni le code du salon, ni la voix, ni l'adresse des casques. La partie passe par ici,
// en petits paquets qui s'effacent d'eux-mêmes. Il ne laisse voir que ses yeux.
export const MAX_YEUX = 8;
const MAX_PAQUET = 90_000;
const HOTE_MUET_MS = 30_000; // un hôte donne signe de vie aux 15 secondes : passé ça, il n'y a plus rien à voir
const PLACES = 24; // paquets gardés par salon, réécrits en boucle
const MAX_PAQUETS_TOTAL = 960;
const YEUX_SECONDES = 12;
type Regard = { id: string; c: number; p: number[][] };
const vitrineValide = (v: unknown) => texte(v, /^[a-f0-9]{18}$/);

async function regards(q: SqlQuery, vitrine: string): Promise<Regard[]> {
  const rows = await q<{ state: Regard }>(
    `SELECT "state" FROM "yes_no_rooms" WHERE "code" LIKE $1 AND "expiresAt" > ${NOW_UTC} ORDER BY "createdAt" LIMIT ${MAX_YEUX}`, [`VO-${vitrine}-%`]);
  return rows.map((r) => r.state);
}
const deposer = (q: SqlQuery, code: string, etat: unknown, version: number, secondes: number) => q(
  `INSERT INTO "yes_no_rooms" ("code", "state", "version", "createdAt", "updatedAt", "expiresAt") VALUES ($1, $2::jsonb, $3, ${NOW_UTC}, ${NOW_UTC}, ${NOW_UTC} + INTERVAL '${secondes} seconds')
   ON CONFLICT ("code") DO UPDATE SET "state" = EXCLUDED."state", "version" = EXCLUDED."version", "updatedAt" = EXCLUDED."updatedAt", "expiresAt" = EXCLUDED."expiresAt" RETURNING "version"`,
  [code, JSON.stringify(etat), version]);

/** Les salons ouverts aux regards. Ni code, ni adresse : seulement des animaux et un jeu. */
export async function salonsOuverts(db: RoomDb, moiBrut: unknown, t = Date.now()) {
  const moi = empreinteAmi(moiBrut);
  return db.transaction(async (q) => {
    const rows = await q<{ state: Salon }>(
      `SELECT "state" FROM "yes_no_rooms" WHERE "code" LIKE 'VR-%' AND "expiresAt" > ${NOW_UTC} AND "state"->>'public' = 'true' ORDER BY "updatedAt" DESC LIMIT 30`, []);
    const la = rows.map((r) => r.state).map((s) => ({ s, m: s.membres.filter((m) => t - m.vu < PARTI_MS) }))
      .filter(({ s, m }) => s.vitrine && m.length && t - m[0].vu < HOTE_MUET_MS && m[0].page === 'salon' && !m.some((x) => x.ami === moi))
      .sort((a, b) => Number(!!b.s.jeu) - Number(!!a.s.jeu) || b.m.length - a.m.length).slice(0, 6);
    const salons = [];
    for (const { s, m } of la) salons.push({ vitrine: s.vitrine, animaux: m.map((x) => x.animal), jeu: s.jeu || '', yeux: (await regards(q, s.vitrine!)).length });
    return salons;
  });
}

/** Le battement d'un observateur : il dit où vont ses yeux et ramasse la suite de la partie. */
export async function regarder(db: RoomDb, x: { vitrine?: unknown; ami?: unknown; depuis?: unknown; oeil?: unknown; partir?: unknown }, t = Date.now()) {
  const vitrine = vitrineValide(x.vitrine);
  const ami = empreinteAmi(x.ami);
  const ferme = () => new GameError(404, 'Cette partie est terminée ou n’est plus ouverte aux regards.');
  if (!vitrine) throw ferme();
  const id = sha(vitrine + ami).slice(0, 8);
  const cle = `VO-${vitrine}-${id}`;
  return db.transaction(async (q) => {
    if (x.partir) { await q('WITH parti AS (DELETE FROM "yes_no_rooms" WHERE "code" = $1 RETURNING 1) SELECT COUNT(*)::int AS n FROM parti', [cle]); return { parti: true as const }; }
    const rows = await q<{ state: Salon }>(`SELECT "state" FROM "yes_no_rooms" WHERE "code" LIKE 'VR-%' AND "expiresAt" > ${NOW_UTC} AND "state"->>'vitrine' = $1`, [vitrine]);
    const s = rows[0]?.state;
    const la = s?.membres.filter((m) => t - m.vu < PARTI_MS) || [];
    if (!s?.public || !la.length || t - la[0].vu > HOTE_MUET_MS) throw ferme();
    const autres = (await regards(q, vitrine)).filter((r) => r.id !== id);
    if (autres.length >= MAX_YEUX) throw new GameError(409, 'Il y a déjà beaucoup d’yeux ici. Réessaie dans un instant.');
    const p = (Array.isArray(x.oeil) ? x.oeil : []).slice(-10).filter((o): o is number[] => Array.isArray(o) && o.length === 7 && o.every((n) => Number.isFinite(n) && Math.abs(n) <= 10_000)).map((o) => o.map(Math.round));
    await deposer(q, cle, { id, c: parseInt(id.slice(0, 4), 16) % 6, p }, 0, YEUX_SECONDES);
    const depuis = Number.isSafeInteger(x.depuis) ? (x.depuis as number) : -1;
    const paquets = await q<{ state: { n: number; cle: boolean; d: string } }>(
      `SELECT "state" FROM "yes_no_rooms" WHERE "code" LIKE $1 AND "expiresAt" > ${NOW_UTC} ORDER BY ("state"->>'n')::bigint DESC LIMIT ${PLACES}`, [`VD-${vitrine}-%`]);
    let suite = paquets.map((r) => r.state).reverse();
    const entier = suite.map((y) => y.cle).lastIndexOf(true);
    // Un nouvel arrivant commence à la dernière table entière; les autres reçoivent la suite.
    if (depuis < 0 || (suite.length && suite[0].n > depuis + 1) || (suite.length && suite[suite.length - 1].n < depuis)) suite = entier < 0 ? [] : suite.slice(entier);
    else suite = suite.filter((y) => y.n > depuis);
    return { paquets: suite, yeux: autres, animaux: la.map((m) => m.animal), jeu: s.jeu || '', page: la[0].page };
  });
}

/** L'hôte dépose un morceau de sa partie et apprend où sont les yeux. */
export async function diffuser(db: RoomDb, rawCode: unknown, jeton: string | null, x: { n?: unknown; cle?: unknown; d?: unknown }) {
  const code = codeSalon(rawCode);
  if (!code || !jeton) throw introuvable();
  const d = typeof x.d === 'string' && x.d.length <= MAX_PAQUET && /^[A-Za-z0-9+/=]+$/.test(x.d) ? x.d : '';
  if (!d || !Number.isSafeInteger(x.n) || (x.n as number) < 0) throw new GameError(400, 'Requête invalide.');
  const n = x.n as number;
  return db.transaction(async (q) => {
    const s = await lire(q, code, false);
    if (!s || s.membres[0]?.cle !== sha(jeton) || !s.public || !s.vitrine) throw new GameError(403, 'Ce salon n’est pas ouvert aux regards.');
    const yeux = await regards(q, s.vitrine);
    if (!yeux.length) return { yeux };
    if (x.cle) {
      const [{ n: total }] = await q<{ n: number }>(`SELECT COUNT(*)::int AS n FROM "yes_no_rooms" WHERE "code" LIKE 'VD-%'`, []);
      if (Number(total) >= MAX_PAQUETS_TOTAL) {
        await q(`WITH removed AS (DELETE FROM "yes_no_rooms" WHERE "code" LIKE 'V%-%' AND "expiresAt" < ${NOW_UTC} RETURNING 1) SELECT COUNT(*)::int AS n FROM removed`, []);
        throw new GameError(503, 'Beaucoup de parties sont regardées en ce moment.');
      }
    }
    await deposer(q, `VD-${s.vitrine}-${n % PLACES}`, { n, cle: x.cle === true, d }, 0, 40);
    return { yeux };
  });
}
