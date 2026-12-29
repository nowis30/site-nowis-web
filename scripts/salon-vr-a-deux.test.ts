import assert from 'node:assert/strict';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { yesNoSchemaSqlForTests } from '../src/lib/yes-no-game/prisma-db';
import type { RoomDb } from '../src/lib/yes-no-game/service';
import { MAX_YEUX, PARTI_MS, creerSalon, diffuser, regarder, salonsOuverts, empreinteAmi, empreinteMaison, frapper, salonsProches, tour } from '../src/lib/salon-vr/service';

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
test('quatre places au plus, l’hôte change s’il disparaît, et le salon vide s’efface', async () => {
  const db = await base(), t = Date.now();
  const a = await creerSalon(db, { ami: A }, '', t);
  const autres = [];
  for (const x of 'bcd') { const j = await frapper(db, a.salon.code, { ami: x.repeat(24) }, t); await tour(db, a.salon.code, a.jeton, { accepter: j.id }, t); autres.push(j); }
  await assert.rejects(frapper(db, a.salon.code, { ami: 'e'.repeat(24) }, t), /plein/);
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

test('regarder : la partie et les yeux passent, jamais le code ni les jetons', async () => {
  const db = await base();
  const a = await creerSalon(db, { ami: A, animal: 'ours', public: true }, 'maison1');
  await tour(db, a.salon.code, a.jeton, { jeu: 'chess' });
  const [o] = await salonsOuverts(db, B);
  assert.deepEqual([o.animaux, o.jeu, o.yeux], [['ours'], 'chess', 0]);
  assert.ok(!JSON.stringify(o).includes(a.salon.code)); assert.deepEqual(await salonsOuverts(db, A), [], 'pas le sien');
  assert.deepEqual((await diffuser(db, a.salon.code, a.jeton, { n: 8, cle: true, d: 'AAAA' })), { yeux: [] }, 'personne ne regarde : rien ne part');
  type R = { paquets: { n: number }[]; yeux: { p: number[][] }[] };
  let r = await regarder(db, { vitrine: o.vitrine, ami: B, depuis: -1, oeil: [[1, 2, 3, 0, 0, 0, 1000], ['x'], [1e9, 0, 0, 0, 0, 0, 0]] }) as R;
  assert.equal(r.paquets.length, 0);
  assert.deepEqual((await diffuser(db, a.salon.code, a.jeton, { n: 8, cle: true, d: 'AAAA' })).yeux[0].p, [[1, 2, 3, 0, 0, 0, 1000]]);
  for (let n = 9; n < 60; n += 1) await diffuser(db, a.salon.code, a.jeton, { n, cle: n % 8 === 0, d: 'BBBB' });
  r = await regarder(db, { vitrine: o.vitrine, ami: B, depuis: 57 }) as R; assert.deepEqual(r.paquets.map((p) => p.n), [58, 59]);
  r = await regarder(db, { vitrine: o.vitrine, ami: C, depuis: -1 }) as R; assert.deepEqual(r.paquets.map((p) => p.n), [56, 57, 58, 59], 'le nouveau part de la dernière table entière');
  assert.equal(r.yeux.length, 1, 'il voit les autres yeux, pas les siens'); assert.ok(!JSON.stringify(r).includes(a.salon.code));
  assert.equal(((await tour(db, a.salon.code, a.jeton, {})) as unknown as { salon: { yeux: number } }).salon.yeux, 2);
  await regarder(db, { vitrine: o.vitrine, ami: C, partir: true });
  await assert.rejects(diffuser(db, a.salon.code, 'z'.repeat(32), { n: 60, d: 'AAAA' }), /ouvert aux regards/);
  await assert.rejects(diffuser(db, a.salon.code, a.jeton, { n: 60, d: '<script>' }), /invalide/);
});
test('l’hôte ferme les regards : plus de liste, plus d’image, et les places sont comptées', async () => {
  const db = await base(), t = Date.now();
  const a = await creerSalon(db, { ami: A, public: true }, '');
  const v = (await salonsOuverts(db, B))[0].vitrine;
  for (let i = 0; i < MAX_YEUX; i += 1) await regarder(db, { vitrine: v, ami: String.fromCharCode(98 + i).repeat(24) });
  await assert.rejects(regarder(db, { vitrine: v, ami: 'y'.repeat(24) }), /beaucoup d’yeux/);
  assert.deepEqual(await salonsOuverts(db, B, t + 40_000), [], 'un hôte muet n’est plus proposé');
  await tour(db, a.salon.code, a.jeton, { public: false });
  assert.deepEqual(await salonsOuverts(db, B), []); await assert.rejects(regarder(db, { vitrine: v, ami: B }), /plus ouverte/);
  const ferme = await creerSalon(db, { ami: C }, ''); assert.equal(ferme.salon.public, false, 'fermé si le casque ne dit rien');
});
