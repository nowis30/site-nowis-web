import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { Match, creerPyramide, finDeRonde, monAdversaire } from '../public/jeux/smash-50/engine.js';
import { JOUEURS, TOURNOIS, PALETTES, SOULIERS, BALLES, ENGINS } from '../public/jeux/smash-50/data.js';

// Hasard reproductible.
const hasard = (g) => () => { g |= 0; g = (g + 0x6d2b79f5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// Un joueur humain simplifié : il réagit en retard, bouge à vitesse limitée et vise un peu à côté.
function partie(niveau, graine, balle) {
  const al = hasard(graine), m = new Match({ niveau, style: JOUEURS[niveau - 1].style, cible: 7, palette: PALETTES[3], tempoSoulier: SOULIERS[2].tempo, premier: graine % 2, alea: al, ...(balle && { balle }) });
  let x = 0, t = 0, vu = 0, err = 0;
  m.sur = (e, i) => { if (e === 'frappe' && i.qui === 1) { vu = t; err = (al() - .5) * .2; } };
  while (m.phase !== 'fini' && t < 900) {
    t += 1 / 60; m.pas(1 / 60); m.moiX = x;
    if (m.phase === 'service' && m.qui === 0 && m.t > .4) m.monCoup({ x: al() - .5, force: .3, effet: 0 });
    const a = m.arrivee;
    if (m.phase !== 'jeu' || !m.versMoi || !a) continue;
    if (t - vu > .26) { const d = a.x + err - x; x += Math.sign(d) * Math.min(Math.abs(d), 2.3 / 60); }
    const q = Math.abs(m.p.x - x) / .21;
    if (m.attend === 'pris' && m.p.z >= a.z - .02 && q < 1) m.monCoup({ x: al() * 1.6 - .8, force: al() * .9, effet: .3, qualite: 1 - q * q * .8 });
  }
  assert.equal(m.phase, 'fini'); assert.ok(Math.max(...m.score) >= 7 && Math.abs(m.score[0] - m.score[1]) >= 2);
  return m.gagnant === 0;
}

test('50 joueurs, tous invités dans au moins un tournoi', () => {
  assert.equal(JOUEURS.length, 50); assert.equal(new Set(JOUEURS.map((j) => j.nom)).size, 50);
  for (const j of JOUEURS) assert.ok(TOURNOIS.some((t) => j.niveau >= t.de && j.niveau <= t.a), j.nom);
  for (const t of TOURNOIS) assert.ok(t.a - t.de + 1 >= t.taille - 1, t.nom);
});
test('la pyramide se rend toujours à un champion', () => {
  for (const t of TOURNOIS) for (const gagne of [true, false]) {
    const py = creerPyramide(t, JOUEURS, []); assert.equal(new Set(py.rondes[0]).size, t.taille); assert.ok(py.rondes[0].includes(t.a));
    let n = 0; while (!py.fini && n++ < 6) { assert.ok(monAdversaire(py)); finDeRonde(py, gagne); }
    assert.equal(py.rondes.at(-1).length, 1); assert.equal(py.rondes.at(-1)[0] === 0, gagne);
  }
});
test('les adversaires sont de plus en plus difficiles', () => {
  const taux = [1, 30, 50].map((n) => Array.from({ length: 24 }, (_, g) => partie(n, g + 1)).filter(Boolean).length);
  assert.ok(taux[0] >= 22, `niveau 1 trop dur : ${taux}`); assert.ok(taux[2] <= 4, `niveau 50 trop facile : ${taux}`); assert.ok(taux[0] >= taux[1] && taux[1] >= taux[2], String(taux));
});
test('une partie se termine avec chaque balle arcade', () => { for (const b of BALLES) partie(12, 5, b); });
test('la page est autonome et reliée à la section Jeux', async () => {
  const html = readFileSync('public/jeux/smash-50/index.html', 'utf8'); assert.doesNotMatch(html, /<script(?![^>]*src=)/);
  for (const [, f] of html.matchAll(/(?:src|href)="(\/jeux\/smash-50\/[^"]+)"/g)) assert.ok(existsSync(`public${f}`), f);
  assert.match(readFileSync('src/components/jeux/GamesScreen.tsx', 'utf8'), /href: '\/jeux\/smash-50'/);
  const { default: config } = await import('../next.config.js');
  assert.ok((await config.rewrites()).some((r) => r.source === '/jeux/smash-50' && r.destination === '/jeux/smash-50/index.html'));
  assert.ok(ENGINS.length >= 10);
});
