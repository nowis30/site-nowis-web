import assert from 'node:assert/strict';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { yesNoSchemaSqlForTests } from '../src/lib/yes-no-game/prisma-db';
import type { RoomDb } from '../src/lib/yes-no-game/service';
import { MAX_HALL, PARTI_MS, creerSalon, entrerHall, empreinteAmi, empreinteMaison, frapper, salonsProches, tour } from '../src/lib/salon-vr/service';

async function base(): Promise<RoomDb> {
  const pg = new PGlite();
  for (const sql of yesNoSchemaSqlForTests) await pg.exec(sql);
  return { transaction: (fn) => pg.transaction(async (tx) => fn(async (sql, params) => (await tx.query(sql, params as never[])).rows as never)) as never };
}
const A = 'a'.repeat(24), B = 'b'.repeat(24), C = 'c'.repeat(24);
type Rep = { salon: { membres: { id: string; animal: string }[]; demandes: { id: string; ami: string }[]; aller: unknown }; signaux: { de: string; d: unknown }[]; attente?: boolean };

test('on frappe, l’hôte dit oui, et les messages vont au bon joueur', async () => {
  const db = await base();
  const a = await creerSalon(db, { ami: A, animal: 'ours', inst: 'aaaaaaaa' }, 'maison1');
  const code = a.salon.code;
  const b = await frapper(db, code, { ami: B, animal: 'chat', inst: 'bbbbbbbb' });
  assert.deepEqual(await tour(db, code, b.jeton, { inst: 'bbbbbbbb' }), { attente: true });
  let r = await tour(db, code, a.jeton, { inst: 'aaaaaaaa' }) as Rep;
  assert.equal(r.salon.demandes[0].ami, empreinteAmi(B));
  r = await tour(db, code, a.jeton, { inst: 'aaaaaaaa', accepter: b.id, signaux: [{ a: b.id, d: 'coucou' }, { a: '99', d: 'perdu' }] }) as Rep;
  assert.equal(r.salon.membres.length, 2);
  const rb = await tour(db, code, b.jeton, { inst: 'bbbbbbbb' }) as Rep;
  assert.deepEqual(rb.signaux.map((s) => [s.de, s.d]), [['1', 'coucou']]);
  assert.deepEqual(rb.salon.demandes, []);
  assert.deepEqual((await tour(db, code, b.jeton, { inst: 'bbbbbbbb' }) as Rep).signaux, [], 'un message est remis une seule fois');
  assert.ok(!JSON.stringify(rb).includes(a.jeton) && !JSON.stringify(rb.salon).includes('cle'));
});
test('un invité ne peut ni accepter quelqu’un ni entrer après un refus', async () => {
  const db = await base();
  const a = await creerSalon(db, { ami: A }, '');
  const b = await frapper(db, a.salon.code, { ami: B });
  await tour(db, a.salon.code, a.jeton, { accepter: b.id });
  const c = await frapper(db, a.salon.code, { ami: C });
  assert.equal((await tour(db, a.salon.code, b.jeton, { accepter: c.id }) as Rep).salon.membres.length, 2);
  await tour(db, a.salon.code, a.jeton, { refuser: c.id });
  await assert.rejects(tour(db, a.salon.code, c.jeton, {}), /a dit non/);
  await assert.rejects(tour(db, a.salon.code, 'z'.repeat(32), {}), /expiré/);
});
test('les salons de la maison et des amis s’affichent, pas ceux des inconnus', async () => {
  const db = await base();
  const a = await creerSalon(db, { ami: A, animal: 'lion' }, 'maison1');
  assert.deepEqual(await salonsProches(db, 'maison1', [], B), [{ code: a.salon.code, animal: 'lion', n: 1 }]);
  assert.deepEqual(await salonsProches(db, 'ailleurs', [empreinteAmi(A)], B), [{ code: a.salon.code, animal: 'lion', n: 1 }]);
  assert.deepEqual(await salonsProches(db, 'ailleurs', [], B), []);
  assert.deepEqual(await salonsProches(db, '', [], B), []);
  assert.deepEqual(await salonsProches(db, 'maison1', [], A), [], 'pas le sien');
});
test('huit places au plus, l’hôte change s’il disparaît, et le salon vide s’efface', async () => {
  const db = await base(), t = Date.now();
  const a = await creerSalon(db, { ami: A }, '', t);
  const autres = [];
  for (const x of 'bcdefgh') { const j = await frapper(db, a.salon.code, { ami: x.repeat(24) }, t); await tour(db, a.salon.code, a.jeton, { accepter: j.id }, t); autres.push(j); }
  await assert.rejects(frapper(db, a.salon.code, { ami: 'i'.repeat(24) }, t), /plein/);
  const tard = t + PARTI_MS - 1000;
  for (const j of autres) await tour(db, a.salon.code, j.jeton, {}, tard);
  const r = await tour(db, a.salon.code, autres[0].jeton, {}, t + PARTI_MS + 1000) as Rep;
  assert.equal(r.salon.membres[0].id, autres[0].id);
  for (const j of autres) await tour(db, a.salon.code, j.jeton, { quitter: true }, tard + 3000);
  await assert.rejects(frapper(db, a.salon.code, { ami: B }, tard + 3000), /fermé/);
});
test('l’adresse de la maison reste une empreinte, et l’IPv6 se compare par réseau', () => {
  const e = (ip: string | null) => empreinteMaison(ip, 's');
  assert.equal(e(null), ''); assert.notEqual(e('1.2.3.4'), e('1.2.3.5')); assert.ok(!e('1.2.3.4').includes('1.2'));
  assert.equal(e('2607:fa49:1:2::5'), e('2607:fa49:1:2:aaaa:bbbb:cccc:dddd')); assert.notEqual(e('2607:fa49:1:2::5'), e('2607:fa49:1:3::5'));
});

test('le hall commun : on entre sans code, ensemble, et un autre s’ouvre quand il est plein', async () => {
  const db = await base(), t = Date.now(), nom = (i: number) => String.fromCharCode(97 + i).repeat(24);
  // Deux arrivées en même temps tombent dans le même hall.
  const [a, b] = await Promise.all([entrerHall(db, { ami: nom(0), animal: 'ours' }, '', [], t), entrerHall(db, { ami: nom(1), animal: 'chat' }, '', [], t)]);
  assert.equal(a.salon.code, b.salon.code); assert.ok(b.salon.hall);
  for (let i = 2; i < MAX_HALL; i += 1) assert.equal((await entrerHall(db, { ami: nom(i) }, '', [], t)).salon.code, a.salon.code);
  const plein = await entrerHall(db, { ami: nom(20) }, 'chez-nous', [], t);
  assert.notEqual(plein.salon.code, a.salon.code);
  assert.equal((await tour(db, a.salon.code, a.jeton, {}, t) as Rep).salon.membres.length, MAX_HALL);
  // Le même casque qui revient ne prend pas deux places, et une place libérée resservira.
  assert.equal((await entrerHall(db, { ami: nom(1) }, '', [], t)).salon.membres.filter((m) => m.id === b.id).length, 0);
  await tour(db, a.salon.code, a.jeton, { quitter: true }, t);
  assert.equal((await entrerHall(db, { ami: nom(21) }, 'chez-nous', [], t)).salon.code, plein.salon.code, 'la même maison se retrouve');
  assert.equal((await entrerHall(db, { ami: nom(22) }, '', [], t)).salon.code, a.salon.code);
});
test('le hall ne se confond pas avec un salon privé et ne dit rien de personnel', async () => {
  const db = await base();
  const a = await entrerHall(db, { ami: A, animal: 'ours' }, 'maison1', []);
  await assert.rejects(frapper(db, a.salon.code, { ami: B }), /fermé/);
  assert.deepEqual(await salonsProches(db, 'maison1', [empreinteAmi(A)], B), []);
  const b = await entrerHall(db, { ami: B }, 'maison2', []);
  assert.ok(!/maison|ami|cle/.test(JSON.stringify(b.salon)), JSON.stringify(b.salon));
  assert.ok(!JSON.stringify(b).includes(empreinteAmi(A)));
  const r = await tour(db, a.salon.code, a.jeton, { signaux: [{ a: b.id, d: 'allo' }] }) as Rep; assert.equal(r.salon.membres.length, 2);
  assert.equal((await tour(db, a.salon.code, b.jeton, {}) as Rep).signaux[0].d, 'allo');
  const p = await creerSalon(db, { ami: C }, ''); assert.ok(Number(p.salon.code) >= 50);
});
