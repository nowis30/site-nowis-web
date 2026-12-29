import { z } from 'zod';

// Partie de Smash 50 gardée dans le compte du joueur : une ligne par personne.
// Énoncés fixes seulement; les valeurs sont toujours liées par Prisma.
export const smashSchema = [
  'CREATE SCHEMA IF NOT EXISTS nowis_games',
  'REVOKE ALL ON SCHEMA nowis_games FROM PUBLIC',
  `CREATE TABLE IF NOT EXISTS nowis_games.smash_saves(
    player uuid PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
    data jsonb NOT NULL, version integer NOT NULL DEFAULT 1,
    updated timestamptz NOT NULL DEFAULT clock_timestamp()
  )`,
  'ALTER TABLE nowis_games.smash_saves ENABLE ROW LEVEL SECURITY',
];
export const readSave = 'SELECT data,version FROM nowis_games.smash_saves WHERE player=$1::uuid';
// Deux appareils ouverts en même temps : on n'écrit que par-dessus la version qu'on a lue.
// Version 0 : première sauvegarde du compte.
export const createSave = `INSERT INTO nowis_games.smash_saves(player,data) VALUES($1::uuid,$2::jsonb)
  ON CONFLICT(player) DO NOTHING RETURNING version`;
export const updateSave = `UPDATE nowis_games.smash_saves SET data=$2::jsonb,version=version+1,updated=clock_timestamp()
  WHERE player=$1::uuid AND version=$3::int RETURNING version`;

const int = (min: number, max: number) => z.number().int().min(min).max(max);
const owned = (count: number) => z.array(int(0, count - 1)).min(1).max(count)
  .refine((list) => list.includes(0) && new Set(list).size === list.length);
const titles = z.record(z.string().regex(/^(?:\d|1[0-4])$/), int(1, 100000));
export const saveSchema = z.object({
  argent: int(0, 1_000_000_000),
  a: z.object({ pal: owned(9), sou: owned(7), tab: owned(7) }).strict(),
  eq: z.object({ pal: int(0, 8), sou: int(0, 6), tab: int(0, 6) }).strict(),
  battus: z.array(int(1, 50)).max(50).refine((list) => new Set(list).size === list.length),
  cup: z.object({ id: int(0, 14), rondes: z.array(z.array(int(0, 50)).min(1).max(16)).min(1).max(5), fini: z.boolean() }).strict().nullable(),
  titres: titles,
  arc: z.object({ diff: int(0, 3), balle: z.string().max(20), engin: z.string().max(20), victoires: int(0, 1_000_000) }).strict(),
}).strict().refine((s) => (['pal', 'sou', 'tab'] as const).every((k) => s.a[k].includes(s.eq[k])), 'Équipement invalide.');
export type SmashSave = z.infer<typeof saveSchema>;
export const requestSchema = z.object({ version: int(0, 2_000_000_000), save: saveSchema }).strict();
