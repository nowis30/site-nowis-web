import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { Match, V, H, DL, choc, caoutchouc, creerPyramide, finDeRonde, monAdversaire } from '../public/jeux/smash-50/engine.js';
import { Compte, partieNeuve, fusionner } from '../public/jeux/smash-50/compte.js';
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
  for (const [, f] of html.matchAll(/(?:src|href)="(\/jeux\/smash-50\/[^"]+)"/g)) assert.ok(existsSync(`public${f.split('?')[0]}`), f);
  assert.match(readFileSync('src/components/jeux/GamesScreen.tsx', 'utf8'), /href: '\/jeux\/smash-50'/);
  const { default: config } = await import('../next.config.js');
  assert.ok((await config.rewrites()).some((r) => r.source === '/jeux/smash-50' && r.destination === '/jeux/smash-50/index.html'));
  assert.ok(ENGINS.length >= 10);
});

// ---------- Physique réelle ----------
const m0 = () => new Match({ niveau: 20, alea: hasard(3) });
function vol(m, p, v, w) {
  return m.essayer(v, w, () => {
    m.p = { ...p }; let haut = p.y, t = 0;
    for (let i = 0; i < 2000; i++) { t += 1 / 480; const avant = { ...m.v }; const e = m.avance(1 / 480, true, true); haut = Math.max(haut, m.p.y); if (e === 'table') return { x: m.p.x, z: m.p.z, t, haut, avant, apres: { ...m.v }, w: { ...m.w } }; if (m.p.y < .3) return null; }
  });
}
test('gravité et rebond réglementaires : lâchée de 30 cm, la balle remonte d’environ 23 à 26 cm', () => {
  const m = m0(), f = vol(m, V(0, H + .02 + .30, .7), V(), V());
  assert.ok(Math.abs(f.t - .25) < .01, `chute ${f.t}`); const h = f.apres.y ** 2 / 2 / 9.81; assert.ok(h > .22 && h < .265, `remonte ${h}`);
});
test('au casque, le temps n’est jamais ralenti', () => { for (const niveau of [1, 50]) for (const allure of [.85, 1.12]) assert.equal(new Match({ niveau, vr: true, allure, tempoSoulier: .2 }).tempo, 1); });
test('liftée elle plonge, coupée elle flotte, latérale elle courbe', () => {
  const m = m0(), p = V(0, 1.1, 1.5), v = V(0, 2, -5), f = (d, c) => vol(m, p, v, m.rotation(0, d, c)), plat = f(0, 0), lifte = f(.7, 0), coupe = f(-.6, 0);
  assert.ok(lifte.z > plat.z + .15, 'liftée plus courte'); assert.ok(coupe.z < plat.z - .1, 'coupée plus longue'); assert.ok(coupe.t > plat.t && plat.t > lifte.t);
  const d = f(0, .8), g = f(0, -.8); assert.ok(d.x < -.1 && g.x > .1 && Math.abs(d.x + g.x) < 1e-6);
  const garde = (x) => x.apres.z / x.avant.z; assert.ok(garde(lifte) > garde(plat) && garde(plat) >= garde(coupe) - .02, 'le rebond lifté pousse vers l’avant');
});
test('viser tombe au bon endroit, peu importe l’effet', () => {
  const m = m0(); m.p = V(.3, 1, 1.5);
  for (const [d, c] of [[0, 0], [.8, 0], [-.6, 0], [.3, .9], [-.4, -.8]]) { const w = m.rotation(0, d, c), f = vol(m, m.p, m.viser(-.35, -1, .4, w), w); assert.ok(Math.hypot(f.x + .35, f.z + 1) < .03, `${d} ${c} ${f.x} ${f.z}`); }
});
test('l’angle et le mouvement de la palette créent l’effet', () => {
  const c = caoutchouc(PALETTES[4]), frappe = (n, vs, w = V()) => { const v = V(0, 0, 4), r = { ...w }; choc(v, r, n, vs, .02, c.e, c.mu, c.grip); return { v, w: r }; }, face = V(0, 0, -1);
  const plat = frappe(face, V(0, 0, -3)), lifte = frappe(face, V(0, 3, -3)), coupe = frappe(face, V(0, -3, -3)), cote = frappe(face, V(3, 0, -3));
  assert.ok(plat.v.z < -7 && Math.abs(plat.w.x) < 1e-6); assert.ok(lifte.w.x < -100 && lifte.v.y > 0); assert.ok(coupe.w.x > 100 && coupe.v.y < 0); assert.ok(cote.w.y > 100 && cote.v.x > 0);
  // Une balle coupée reçue à plat plonge; une liftée monte.
  const m = m0(); assert.ok(frappe(face, V(0, 0, -2), m.rotation(1, -.6, 0)).v.y < -.5); assert.ok(frappe(face, V(0, 0, -2), m.rotation(1, .6, 0)).v.y > .5);
  assert.ok(frappe(face, V(0, 0, -2), m.rotation(1, 0, .6)).v.x > .5, 'même sens que le conseil à l’écran');
});
test('mal répondre à une balle coupée coûte plus cher que balayer vers le haut', () => {
  const essai = (effet) => { let ok = 0; for (let g = 1; g <= 60; g++) { const m = new Match({ niveau: 30, alea: hasard(g), palette: PALETTES[1] }); m.phase = 'jeu'; m.versMoi = true; m.attend = 'pris'; m.p = V(0, .95, 1.5); m.v = V(0, 0, 4); m.w = m.rotation(1, -.55, 0); m.monCoup({ x: 0, force: .2, effet }); if (m.arrivee?.rebond) ok++; } return ok; };
  const haut = essai(.5), rien = essai(0); assert.ok(haut > 50 && rien < haut - 15, `${haut} contre ${rien}`);
});

// ---------- Compte ----------
function serveur(connecte = true) {
  const s = { data: null, version: 0, connecte, panne: false, appels: 0 }, rep = (status, corps) => ({ ok: status < 300, status, json: async () => structuredClone(corps) });
  s.fetch = async (_, o = {}) => {
    s.appels++; if (s.panne) throw Error('réseau');
    if (o.method !== 'POST') return rep(200, s.connecte ? { connected: true, name: 'Test', nickname: null, version: s.version, save: s.data } : { connected: false });
    if (!s.connecte) return rep(401, {}); const d = JSON.parse(o.body); if (d.version !== s.version) return rep(409, { version: s.version, save: s.data }); s.data = d.save; return rep(200, { version: ++s.version });
  };
  return s;
}
const appareil = (s) => { const a = { p: partieNeuve() }; a.c = new Compte({ lire: () => a.p, poser: (p) => { a.p = p; }, fetch: s.fetch, delai: 1e6 }); return a; };
test('sans compte, rien n’est envoyé ni gardé', async () => { const s = serveur(false), a = appareil(s); await a.c.ouvrir(); a.p.argent = 500; a.c.noter(); await a.c.envoyer(); assert.equal(s.appels, 1); assert.equal(s.data, null); const b = appareil(s); await b.c.ouvrir(); assert.equal(b.p.argent, 0); });
test('connecté, la partie se retrouve sur un autre appareil', async () => { const s = serveur(), a = appareil(s); await a.c.ouvrir(); a.p.argent = 500; a.p.battus = [1, 2]; a.c.noter(); await a.c.envoyer(); assert.ok(a.c.sauve); const b = appareil(s); await b.c.ouvrir(); assert.deepEqual(b.p, a.p); });
test('deux appareils en même temps : les gains s’additionnent', async () => {
  const s = serveur(), a = appareil(s), b = appareil(s); await a.c.ouvrir(); await b.c.ouvrir();
  a.p.argent = 300; a.p.battus = [1]; a.c.noter(); await a.c.envoyer(); b.p.argent = 200; b.p.battus = [2]; b.p.titres = { 0: 1 }; b.c.noter(); await b.c.envoyer(); await b.c.envoyer();
  assert.equal(s.data.argent, 500); assert.deepEqual(s.data.battus, [1, 2]); assert.deepEqual(s.data.titres, { 0: 1 }); clearTimeout(a.c.minuterie); clearTimeout(b.c.minuterie);
  const base = partieNeuve(); assert.deepEqual(fusionner(base, base, base), base);
});
test('réseau coupé : la partie part au retour; compte injoignable : elle n’écrase rien', async () => {
  const s = serveur(), a = appareil(s); await a.c.ouvrir(); s.panne = true; a.p.argent = 90; a.c.noter(); await a.c.envoyer(); assert.ok(!a.c.sauve); s.panne = false; await a.c.envoyer(); assert.equal(s.data.argent, 90); clearTimeout(a.c.minuterie);
  s.panne = true; const b = appareil(s); await b.c.ouvrir(); assert.equal(b.c.etat, 'panne'); s.panne = false; b.c.noter(); await b.c.envoyer(); assert.equal(s.data.argent, 90);
});
