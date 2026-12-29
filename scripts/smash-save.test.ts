import test from 'node:test';
import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { createSave, readSave, requestSchema, saveSchema, smashSchema, updateSave } from '../src/lib/smash-save';
import { BALLES, ENGINS, PALETTES, SOULIERS, TABLES, TOURNOIS, JOUEURS } from '../public/jeux/smash-50/data.js';
import { creerPyramide, finDeRonde } from '../public/jeux/smash-50/engine.js';
import { partieNeuve } from '../public/jeux/smash-50/compte.js';

test('la forme acceptée par le serveur couvre tout ce que le jeu produit', () => {
  const s = partieNeuve() as any;
  assert.ok(saveSchema.safeParse(s).success);
  s.a = { pal: PALETTES.map((_: unknown, i: number) => i), sou: SOULIERS.map((_: unknown, i: number) => i), tab: TABLES.map((_: unknown, i: number) => i) };
  s.eq = { pal: PALETTES.length - 1, sou: SOULIERS.length - 1, tab: TABLES.length - 1 };
  s.battus = JOUEURS.map((j: { niveau: number }) => j.niveau);
  s.titres = Object.fromEntries(TOURNOIS.map((t: { id: number }) => [t.id, 3]));
  for (const t of TOURNOIS) for (const win of [true, false]) {
    s.cup = creerPyramide(t, JOUEURS, []);
    while (!s.cup.fini) { assert.ok(saveSchema.safeParse(s).success, t.nom); finDeRonde(s.cup, win); }
    assert.ok(saveSchema.safeParse(s).success, t.nom);
  }
  for (const o of [...BALLES, ...ENGINS]) assert.ok(o.id.length <= 20);
  assert.ok(JSON.stringify({ version: 2e9, save: s }).length < 4000);
});
test('le serveur refuse une partie trafiquée ou mal formée', () => {
  const bad = (f: (s: any) => void) => { const s = partieNeuve() as any; f(s); assert.ok(!requestSchema.safeParse({ version: 0, save: s }).success); };
  bad((s) => { s.argent = -1; }); bad((s) => { s.argent = 1.5; }); bad((s) => { s.battus = [51]; }); bad((s) => { s.battus = [1, 1]; });
  bad((s) => { s.eq.pal = 8; }); bad((s) => { s.a.pal = [0, 99]; }); bad((s) => { s.titres = { 15: 1 }; }); bad((s) => { s.extra = 1; }); bad((s) => { s.cup = { id: 0, rondes: [], fini: false }; });
});
test('une partie par compte, sans écraser celle d’un autre appareil', async () => {
  const db = new PGlite();
  const [a, b] = ['11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222'];
  await db.exec(`CREATE TABLE public.users(id uuid PRIMARY KEY); INSERT INTO users VALUES('${a}'),('${b}')`);
  for (let i = 0; i < 2; i++) for (const sql of smashSchema) await db.exec(sql);
  const first = JSON.stringify(partieNeuve()), next = JSON.stringify({ ...partieNeuve(), argent: 70 });
  const q = async (sql: string, args: unknown[]) => (await db.query<any>(sql, args)).rows;
  assert.deepEqual(await q(createSave, [a, first]), [{ version: 1 }]);
  assert.deepEqual(await q(createSave, [a, next]), []);
  assert.deepEqual(await q(updateSave, [a, next, 1]), [{ version: 2 }]);
  assert.deepEqual(await q(updateSave, [a, first, 1]), []);
  const [row] = await q(readSave, [a]);
  assert.equal(row.version, 2); assert.equal(row.data.argent, 70);
  assert.deepEqual(await q(readSave, [b]), []);
  await db.exec(`DELETE FROM users WHERE id='${a}'`);
  assert.deepEqual(await q(readSave, [a]), []);
  await db.close();
});
