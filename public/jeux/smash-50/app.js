// Le jeu : sauvegarde, écrans, commandes au doigt, commandes du casque et boucle principale.
import * as T from './three.js';
import { JOUEURS, STYLES, CIRCUITS, TOURNOIS, PALETTES, SOULIERS, TABLES, RAYONS, BALLES, BALLE, ENGINS, FOLIES, BLAGUES } from './data.js';
import { Match, H, DL, DW, creerPyramide, monAdversaire, finDeRonde, nomRonde, cibleRonde, gainRonde } from './engine.js';
import * as W from './monde.js';
import { palette, engin, balle, soulier, miniTable } from './objets.js';
import { son, reveiller, reglage } from './sons.js';
import { afficher, cacher, peindre, panneau, survoler, cliquer, vignette, visage } from './menus.js';

const $ = (s) => document.querySelector(s), borne = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, hasard = (l) => l[Math.floor(Math.random() * l.length)];
const dollars = (n) => n.toLocaleString('fr-CA') + ' $';

// ---------- Sauvegarde, sur l'appareil ----------
const CLE = 'nowis-smash-50', neuf = () => ({ argent: 0, a: { pal: [0], sou: [0], tab: [0] }, eq: { pal: 0, sou: 0, tab: 0 }, battus: [], cup: null, titres: {}, arc: { diff: 0, balle: '', engin: '', victoires: 0 }, vu: {}, opt: { allure: 1, son: true, repere: true, main: 'right', aide: 0, angle: 0, vx: 0, vy: 0, vz: 0 } });
let S = neuf();
try { const d = JSON.parse(localStorage.getItem(CLE)); if (d && d.a) { const n = neuf(); S = { ...n, ...d, a: { ...n.a, ...d.a }, eq: { ...n.eq, ...d.eq }, arc: { ...n.arc, ...d.arc }, opt: { ...n.opt, ...d.opt } }; } } catch { /* première visite */ }
const garder = () => { try { localStorage.setItem(CLE, JSON.stringify(S)); } catch { /* navigation privée */ } };
reglage.son = S.opt.son;
const ouvert = (id) => id === 0 || !!S.titres[id - 1] || !!S.titres[id];
const rang = () => { let n = 0; while (S.battus.includes(n + 1)) n++; return n; };

// ---------- Rendu ----------
const R = new T.WebGLRenderer({ canvas: $('#vue'), antialias: true, powerPreference: 'high-performance' });
R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.xr.enabled = true; R.xr.setReferenceSpaceType('local-floor');
const cam = new T.PerspectiveCamera(60, 1, .05, 60), socle = new T.Group(); socle.add(cam); W.scene.add(socle);
const enVR = () => R.xr.isPresenting;

let match = null, mode = { type: 'demo' }, eux = null, laBalle = null, maPalette = null, ecran = null, pause = false, monEngin = null, sonEngin = null;
const main = new T.Group(); W.scene.add(main); // ma palette
W.poserTable(TABLES[S.eq.tab] || TABLES[0]);

function poserBalle(def) { if (laBalle) { W.scene.remove(laBalle); laBalle.maille.geometry.dispose(); } laBalle = balle(def); W.scene.add(laBalle); match.balle = def; }
function prendre(e) { // e : engin arcade ou null pour ma palette du magasin
  monEngin = e; main.clear(); maPalette = e ? engin(e.id) : palette(PALETTES[S.eq.pal]); main.add(maPalette); match.palette = e || PALETTES[S.eq.pal]; tailles();
}
function donner(e) { sonEngin = e; eux.armer(e ? engin(e.id) : palette({ rouge: '#2456c7', bois: '#c99a62' }), (e ? 1.15 : 1.35) * (match.folie === 'mini' ? 1.7 : 1)); }
function tailles() { const g = match?.folie === 'mini' ? 1.6 : 1; main.scale.setScalar((enVR() ? 1.12 : monEngin ? 1.6 : 1.8) * g * (monEngin ? 1 : Math.sqrt(PALETTES[S.eq.pal].taille))); }

function commencer(m) {
  mode = m; pause = false; const j = JOUEURS[m.niveau - 1]; mode.j = j;
  match = new Match({ niveau: m.force || m.niveau, style: j.style, cible: m.cible, tempoSoulier: m.type === 'demo' ? 0 : SOULIERS[S.eq.sou].tempo, allure: S.opt.allure, vr: enVR(), premier: Math.random() < .5 ? 0 : 1 });
  match.sur = evenement; W.entrer(m.salle); eux?.oter(); eux = W.personnage(j.look); poserBalle(BALLE); W.couperTrainee();
  match.moiX = 0; W.hauteurFilet(match.filet);
  if (m.type === 'arcade') { prendre(ENGINS.find((e) => e.id === S.arc.engin) || hasard(ENGINS)); donner(hasard(ENGINS)); poserBalle(BALLES.find((b) => b.id === S.arc.balle) || hasard(BALLES)); }
  else { prendre(null); donner(null); }
  if (m.type === 'demo') { document.body.dataset.jeu = ''; return; }
  document.body.dataset.jeu = m.type; fermer(); pointage(true);
  if (m.type === 'arcade') annoncer(match.balle.nom, match.balle.mot, 2.6); else annoncer(m.nomRonde || 'Défi', `${j.nom} : « ${j.phrase} »`, 2.6);
  if (!S.vu.aide && !enVR()) { S.vu.aide = 1; garder(); conseil('Glisse ton doigt pour bouger ta palette. Balaye vers le haut pour servir et pour frapper fort.', 9); }
}
const demo = () => { if (mode.type !== 'demo' || !match) commencer({ type: 'demo', niveau: 14 + Math.floor(Math.random() * 30), cible: 11, salle: hasard(['soussol', 'gymnase', 'arena', 'stade']) }); };

// ---------- Événements du match ----------
let annonceT = 0, conseilT = 0, vibre = 0;
function annoncer(a, b = '', t = 1.5) {
  if (mode.type === 'demo') return; annonceT = t; const e = $('#annonce'); e.replaceChildren(Object.assign(document.createElement('b'), { textContent: a }), Object.assign(document.createElement('span'), { textContent: b })); e.classList.remove('va'); void e.offsetWidth; e.classList.add('va');
  const c = cAnn.getContext('2d'); c.clearRect(0, 0, 1024, 220); c.textAlign = 'center'; c.lineJoin = 'round';
  for (const [t2, f, y, col] of [[a, '76px "Bowlby One",sans-serif', 90, '#ffd23f'], [b, '700 40px Barlow,sans-serif', 165, '#fff']]) { c.font = f; c.lineWidth = 14; c.strokeStyle = '#14161c'; c.strokeText(t2, 512, y, 1000); c.fillStyle = col; c.fillText(t2, 512, y, 1000); } tAnn.needsUpdate = true;
}
const cAnn = document.createElement('canvas'); cAnn.width = 1024; cAnn.height = 220; const tAnn = new T.CanvasTexture(cAnn); tAnn.colorSpace = T.SRGBColorSpace;
const annonce3d = new T.Mesh(new T.PlaneGeometry(2.2, .47), new T.MeshBasicMaterial({ map: tAnn, transparent: true, depthTest: false })); annonce3d.position.set(0, 1.9, -1.2); annonce3d.renderOrder = 5; annonce3d.visible = false; W.scene.add(annonce3d);
function conseil(t, d = 5) { conseilT = d; $('#conseil').textContent = t; $('#conseil').hidden = false; }
function pointage(debut) {
  const s = match.score; $('#moi b').textContent = s[0]; $('#lui b').textContent = s[1]; $('#lui span').textContent = mode.j.nom;
  $('#moi').classList.toggle('sert', match.serveur === 0); $('#lui').classList.toggle('sert', match.serveur === 1);
  if (!debut) { const e = $('#pointage'); e.classList.remove('tourne'); void e.offsetWidth; e.classList.add('tourne'); }
  const max = Math.max(...s), balleMatch = max >= mode.cible - 1 && s[0] !== s[1]; $('#info').textContent = balleMatch ? 'Balle de match' : mode.nomRonde ? `${mode.nomRonde} · en ${mode.cible}` : `Partie en ${mode.cible}`;
  W.ecrireTableau('TOI', mode.j.nom, s, match.serveur, $('#info').textContent);
}
const RAISONS = { rate: ['Point!', 'Manqué!'], dehors: ['Dehors!', 'Dehors!'], filet: ['Dans le filet!', 'Dans le filet!'], double: ['Deux bonds!', 'Deux bonds!'], service: ['Service raté!', 'Service raté!'], boum: ['BOUM! Chez lui!', 'BOUM! Chez toi!'] };
function evenement(e, i) {
  const muet = mode.type === 'demo', b = match.balle.id;
  if (e === 'frappe') { frappeT = i.qui === 0 ? .16 : 0; if (!muet) { son.coup((i.qui === 0 ? monEngin : sonEngin)?.son, i.force || .3, b); if (i.qui === 0 && navigator.vibrate && !enVR()) try { navigator.vibrate(12); } catch { /* rien */ } } }
  if (muet) return;
  if (e === 'rebond') son.rebond(b);
  if (e === 'saut') son.coup('pop', .2, b);
  if (e === 'filet') son.filet();
  if (e === 'boum') { son.boum(); W.confettis(i.p.x, i.p.y, i.p.z, 1.6); vibre = 1; }
  if (e === 'point') {
    const g = i.gagne === 0; son.point(g); W.animer(g ? 1 : .5); if (g) son.foule(Math.min(1, i.coups / 14)); else son.decu(); eux.reagir(g ? -1 : 1);
    let sous = i.coups > 9 ? `Échange de ${i.coups} coups` : ''; if (mode.type === 'arcade') sous = i.coups > 12 ? hasard(BLAGUES.long) : hasard(g ? BLAGUES.moi : BLAGUES.lui);
    annoncer(RAISONS[i.raison][g ? 0 : 1], sous); pointage(); if (mode.type === 'arcade') melanger();
  }
  if (e === 'fini') fin(i.gagnant === 0);
}
function melanger() {
  const n = match.score[0] + match.score[1]; if (match.gagnant !== null) return;
  setTimeout(() => {
    if (mode.type !== 'arcade' || !match || match.gagnant !== null) return;
    if (n % 3 === 0) { const f = match.folie ? null : hasard(FOLIES); match.folie = f && f.id; eux.grosse = match.folie === 'tete' ? 2.3 : 1; donner(sonEngin); tailles(); W.hauteurFilet(match.filet); if (f) return annoncer(f.nom, f.mot, 2.2); }
    if (n % 2 === 0 && !S.arc.balle) { poserBalle(hasard(BALLES.filter((x) => x !== match.balle))); annoncer(match.balle.nom, match.balle.mot, 2.2); }
    if (n % 4 === 0) { if (!S.arc.engin) prendre(hasard(ENGINS.filter((x) => x !== monEngin))); donner(hasard(ENGINS)); }
  }, 1100);
}
let envoye = 0;
function podium() { // le classement du site, comme les autres jeux
  const n = S.battus.length; if (!n || n === envoye) return; envoye = n;
  try { void fetch('/api/jeux/podium', { method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true, body: JSON.stringify({ action: 'score', game: 'smash-50', score: n }) }).catch(() => {}); } catch { /* hors du site */ }
}
function fin(gagne) {
  const { j } = mode, sc = `${match.score[0]} à ${match.score[1]}`; let gain = 0, premier = false, champion = null;
  if (gagne && mode.type !== 'arcade' && !S.battus.includes(j.niveau)) { S.battus.push(j.niveau); premier = true; }
  const bonus = 1 + TABLES[S.eq.tab].bonus;
  if (mode.type === 'coupe') { const t = TOURNOIS[S.cup.id], n = S.cup.rondes.at(-1).length; if (gagne) gain = gainRonde(t.bourse, n); finDeRonde(S.cup, gagne); if (S.cup.rondes.at(-1)[0] === 0 && S.cup.fini) { champion = t; mode.premierTitre = !S.titres[t.id]; S.titres[t.id] = (S.titres[t.id] || 0) + 1; } }
  if (mode.type === 'defi' && gagne) gain = premier ? 20 + j.niveau * 6 : 5 + j.niveau;
  if (mode.type === 'arcade') { gain = gagne ? [30, 90, 260, 800][S.arc.diff] : 5; if (gagne) S.arc.victoires++; }
  gain = Math.round(gain * bonus); S.argent += gain; garder(); podium();
  if (gagne) { son.victoire(); son.foule(1); W.confettis(0, 1.7, -.6, 1.4); W.animer(2.5); } else son.defaite(); eux.reagir(gagne ? -3 : 4); if (gain) setTimeout(son.argent, 900);
  const items = [];
  if (champion) items.push({ l: champion.nom, s: 'Le trophée est à toi!', ton: 'or', d: '1er' });
  if (gain) items.push({ l: 'Argent gagné', s: bonus > 1 ? `Avec le bonus de ta table (+${Math.round((bonus - 1) * 100)} %)` : 'Pour ton magasin', d: '+ ' + dollars(gain) });
  if (premier) items.push({ l: `Rayé de la liste : ${j.nom}`, s: `${S.battus.length} sur 50`, img: visage(j.niveau) });
  if (champion && mode.premierTitre && TOURNOIS[champion.id + 1]) items.push({ l: 'Nouveau tournoi ouvert', s: TOURNOIS[champion.id + 1].nom });
  if (champion?.id === 14) items.push({ l: 'Champion du monde', s: S.battus.length === 50 ? 'Et les 50 joueurs sont battus. Respect.' : `Il reste ${50 - S.battus.length} joueurs à rayer de ta liste.`, ton: 'or' });
  if (!gagne) items.push({ l: 'Un petit truc', s: hasard(['Une palette avec plus de contrôle pardonne les coups décentrés.', 'De meilleurs souliers ralentissent la balle qui arrive.', 'Vise le côté où ton adversaire n’est pas.', 'Trop de force sans contrôle, ça sort de la table.', 'Balaye vers le bas pour couper la balle et le ralentir.']) });
  const encore = { ...mode };
  if (mode.type === 'coupe') items.push({ l: S.cup.fini ? 'Voir la pyramide finale' : 'Continuer le tournoi', a: () => { quitter(); pyramide(); }, ton: 'rouge' });
  else if (mode.type === 'defi') { if (gagne && j.niveau < 50) items.push({ l: `Défier le niveau ${j.niveau + 1}`, s: JOUEURS[j.niveau].nom, a: () => defi(j.niveau + 1), ton: 'rouge' }); else items.push({ l: 'Prendre ma revanche', a: () => commencer(encore), ton: 'rouge' }); items.push({ l: 'Retour au classement', a: () => { quitter(); classement(); } }); }
  else items.push({ l: 'Encore une', a: jouerArcade, ton: 'rouge' }, { l: 'Changer les réglages', a: () => { quitter(); arcade(); } }, { l: 'Menu', a: () => { quitter(); accueil(); } });
  document.body.dataset.jeu = ''; montrer({ titre: gagne ? (champion ? 'Champion!' : 'Victoire!') : 'Défaite', sous: `${sc} contre ${j.nom}`, argent: dollars(S.argent), items, colonnes: 1, classe: 'fin' });
}
function quitter() { pause = false; match = null; demo(); }

// ---------- Écrans ----------
function montrer(m, garde) { ecran = m; annonceT = 0; $('#annonce').classList.remove('va'); W.tableau.visible = false; if (enVR()) { peindre(m); panneau.visible = true; cacher(); } else { panneau.visible = false; afficher(m, garde); } cadrer(); }
function fermer() { ecran = null; panneau.visible = false; cacher(); cadrer(); }
let vrPossible = false, session = null;
function accueil() {
  demo(); const r = rang(), items = [
    { l: S.cup && !S.cup.fini ? 'Continuer le tournoi' : 'Tournois', s: S.cup && !S.cup.fini ? TOURNOIS[S.cup.id].nom : 'Grimpe la pyramide, gagne la bourse', a: S.cup && !S.cup.fini ? pyramide : circuits, ton: 'rouge' },
    { l: 'Arcade', s: 'Canard, poêle à frire et autres niaiseries', a: arcade, ton: 'noir' },
    { l: 'Les 50 joueurs', s: r < 50 ? `Prochain : ${JOUEURS[r].nom}` : 'Tous battus!', a: classement, d: `${S.battus.length}/50` },
    { l: 'Magasin', s: 'Palettes, souliers, tables', a: () => magasin('pal') },
  ];
  if (S.cup && !S.cup.fini) items.splice(1, 0, { l: 'Tous les tournois', s: 'Choisir un autre circuit', a: circuits });
  if (vrPossible && !enVR()) items.push({ l: 'Jouer en VR', s: 'Mets ton casque, prends ta palette', a: entrerVR, ton: 'or' });
  if (enVR()) items.push({ l: 'Sortir de la VR', a: () => R.xr.getSession()?.end() });
  items.push({ l: 'Comment jouer', a: aide }, { l: 'Réglages', a: () => reglages(accueil) });
  montrer({ titre: 'Smash 50', sous: 'Le circuit de ping-pong de NOWIS', argent: dollars(S.argent), items, classe: 'accueil' });
}
let circ = null;
function circuits(k = circ) {
  if (typeof k !== 'number') { k = 0; TOURNOIS.forEach((t) => { if (ouvert(t.id)) k = t.circuit; }); } circ = k;
  montrer({
    titre: CIRCUITS[k].nom, sous: 'Gagne un tournoi pour ouvrir le suivant', argent: dollars(S.argent), retour: accueil, colonnes: 1,
    onglets: CIRCUITS.map((c, i) => ({ l: ['Sous-sol', 'Gym', 'Aréna', 'National', 'Mondial'][i], on: i === k, a: () => circuits(i) })),
    items: TOURNOIS.filter((t) => t.circuit === k).map((t) => ({ l: t.nom, s: ouvert(t.id) ? `${t.taille} joueurs · niveaux ${t.de} à ${t.a}${S.titres[t.id] ? ` · gagné ${S.titres[t.id]} fois` : ''}` : `Gagne d’abord : ${TOURNOIS[t.id - 1].nom}`, d: dollars(t.bourse), off: !ouvert(t.id), ton: S.titres[t.id] ? 'vert' : ouvert(t.id) ? 'or' : '', a: () => { if (S.cup && !S.cup.fini && S.cup.id === t.id) return pyramide(); if (S.cup && !S.cup.fini) return montrer({ titre: 'Tournoi en cours', sous: TOURNOIS[S.cup.id].nom, retour: () => circuits(k), colonnes: 1, items: [{ l: 'Continuer mon tournoi', a: pyramide, ton: 'rouge' }, { l: `L’abandonner pour : ${t.nom}`, s: 'Tu gardes l’argent déjà gagné', a: () => nouveau(t) }] }); nouveau(t); } })),
  });
}
function nouveau(t) { S.cup = creerPyramide(t, JOUEURS, S.battus); garder(); pyramide(); }
function pyramide() {
  const py = S.cup, t = TOURNOIS[py.id], n = py.rondes.at(-1).length, adv = monAdversaire(py), items = [];
  if (adv) {
    const j = JOUEURS[adv - 1];
    items.push({ l: `Jouer contre ${j.nom}`, s: `Niveau ${adv} · ${STYLES[j.style]} · partie en ${cibleRonde(n)}`, d: dollars(gainRonde(t.bourse, n)), img: visage(adv), ton: 'rouge', a: () => commencer({ type: 'coupe', niveau: adv, cible: cibleRonde(n), salle: t.salle, nomRonde: nomRonde(n) }) });
    items.push({ l: 'Magasin', s: 'Un petit ajustement avant le match?', a: () => magasin('pal', pyramide) });
  } else {
    const c = py.rondes.at(-1)[0];
    if (c) items.push({ l: `${JOUEURS[c - 1].nom} gagne le tournoi`, s: `« ${JOUEURS[c - 1].phrase} »`, img: visage(c) }); else items.push({ l: 'C’est toi le champion!', s: t.nom, ton: 'or' });
    items.push({ l: 'Rejouer ce tournoi', s: 'Nouveau tirage au sort', a: () => nouveau(t), ton: c ? 'rouge' : '' });
    if (!c && TOURNOIS[t.id + 1]) items.push({ l: 'Tournoi suivant', s: TOURNOIS[t.id + 1].nom, ton: 'rouge', a: () => nouveau(TOURNOIS[t.id + 1]) });
    items.push({ l: 'Magasin', s: `Tu as ${dollars(S.argent)}`, a: () => magasin('pal', pyramide) });
  }
  montrer({ titre: t.nom, sous: adv ? nomRonde(n) : 'Tournoi terminé', argent: dollars(S.argent), retour: accueil, pyr: py, items, colonnes: 1 });
}
function classement() {
  const r = rang();
  montrer({ titre: 'Les 50 joueurs', sous: `${S.battus.length} battus · touche un joueur pour le défier`, retour: accueil, argent: dollars(S.argent), items: JOUEURS.map((j) => { const b = S.battus.includes(j.niveau), ok = b || j.niveau <= r + 1; return { l: `${j.niveau}. ${j.nom}`, s: ok ? `${STYLES[j.style]} · « ${j.phrase} »` : 'Bats le joueur précédent pour le défier', img: visage(j.niveau), d: b ? 'Battu' : ok ? 'Défier' : '', ton: b ? 'vert' : ok ? 'or' : '', off: !ok, a: () => defi(j.niveau) }; }) });
  if (!enVR()) document.querySelectorAll('#liste .item')[Math.max(0, r - 1)]?.scrollIntoView({ block: 'start' });
}
const defi = (n) => commencer({ type: 'defi', niveau: n, cible: 7, nomRonde: `Niveau ${n}`, salle: ['soussol', 'gymnase', 'arena', 'stade', 'mondial'][Math.min(4, Math.floor((n - 1) / 10))] });
const sur100 = (v) => Math.round(v * 100);
let caisse = accueil;
function magasin(cle, retour) {
  if (typeof retour === 'function') caisse = retour; else if (retour === undefined && ecran?.titre !== 'Magasin') caisse = accueil;
  const { liste } = RAYONS.find((r) => r.cle === cle);
  montrer({
    titre: 'Magasin', sous: { pal: 'Vitesse, contrôle et effet', sou: 'Plus ils sont bons, plus la balle arrive lentement', tab: 'Une belle table attire les commanditaires' }[cle], argent: dollars(S.argent), retour: caisse,
    onglets: RAYONS.map((r) => ({ l: r.nom, on: r.cle === cle, a: () => magasin(r.cle, null) })),
    items: liste.map((o, i) => {
      const a = S.a[cle].includes(i), eq = S.eq[cle] === i;
      return {
        l: o.nom, s: cle === 'pal' ? `Vitesse ${sur100(o.vit)}, contrôle ${sur100(o.ctl)}, effet ${sur100(o.eff)}` : cle === 'sou' ? `${o.tempo ? `Balle ralentie de ${Math.round(o.tempo * 100)} % · ` : ''}${o.mot}` : `${o.bonus ? `+${Math.round(o.bonus * 100)} % d’argent · ` : ''}${o.mot}`,
        d: eq ? 'En main' : a ? 'Prendre' : dollars(o.prix), ton: eq ? 'or' : a ? 'vert' : '', off: !a && S.argent < o.prix,
        img: vignette(cle + i, () => cle === 'pal' ? palette(o) : cle === 'sou' ? soulier(o.col) : miniTable(o), cle === 'pal' ? 1.75 : cle === 'sou' ? 1.4 : 1.25, cle === 'pal' ? [0, -.35, -.5] : cle === 'sou' ? [.3, 1.05, 0] : [.65, .55, 0], cle === 'pal' ? .08 : 0),
        a: () => { if (!a) { S.argent -= o.prix; S.a[cle].push(i); son.argent(); } S.eq[cle] = i; garder(); if (cle === 'tab') { W.poserTable(o); if (match) W.hauteurFilet(match.filet); } if (cle === 'pal' && match && !monEngin) prendre(null); magasin(cle, null); },
      };
    }),
  }, true);
}
let coin = 'jeu';
function arcade(v = coin) {
  if (typeof v !== 'string') v = 'jeu'; coin = v; const DIFF = [['Relax', 'Du monde bien gentil', 7], ['Corsé', 'Ça commence à niaiser moins', 18], ['Malade', 'Attache ta poêle', 30], ['Absurde', 'Même le canard a peur', 44]];
  const b = BALLES.find((x) => x.id === S.arc.balle), e = ENGINS.find((x) => x.id === S.arc.engin), im = (x) => vignette('b' + x.id, () => balle(x), .16 / x.r, [.25, -.5, 0], 0), ie = (x) => vignette('e' + x.id, () => engin(x.id), 1, [0, -.3, -.45], .07);
  const items = v === 'jeu' ? [{ l: 'Jouer!', s: `Première à 7 · gain de ${dollars([30, 90, 260, 800][S.arc.diff])}`, ton: 'rouge', a: jouerArcade }, ...DIFF.map(([l, s], i) => ({ l, s, ton: S.arc.diff === i ? 'or' : '', d: S.arc.diff === i ? 'Choisi' : '', a: () => { S.arc.diff = i; garder(); arcade('jeu'); } })), { l: 'Balle', s: b ? b.nom : 'Roulette : ça change tout le temps', d: 'Changer', a: () => arcade('balles') }, { l: 'Engin', s: e ? e.nom : 'Roulette : prends ce qui vient', d: 'Changer', a: () => arcade('engins') }]
    : v === 'balles' ? [{ l: 'Roulette', s: 'Une nouvelle balle à tous les deux points', ton: S.arc.balle ? '' : 'or', a: () => { S.arc.balle = ''; garder(); arcade('balles'); } }, ...BALLES.map((x) => ({ l: x.nom, s: x.mot, img: im(x), ton: S.arc.balle === x.id ? 'or' : '', a: () => { S.arc.balle = x.id; garder(); arcade('balles'); } }))]
      : [{ l: 'Roulette', s: 'Un nouvel engin à tous les quatre points', ton: S.arc.engin ? '' : 'or', a: () => { S.arc.engin = ''; garder(); arcade('engins'); } }, ...ENGINS.map((x) => ({ l: x.nom, s: x.mot, img: ie(x), ton: S.arc.engin === x.id ? 'or' : '', a: () => { S.arc.engin = x.id; garder(); arcade('engins'); } }))];
  const meme = ecran?.titre === 'Arcade' && ecran.v === v;
  montrer({ titre: 'Arcade', v, sous: S.arc.victoires ? `${S.arc.victoires} victoire${S.arc.victoires > 1 ? 's' : ''} pas sérieuse${S.arc.victoires > 1 ? 's' : ''}` : 'Le règlement est resté chez lui', argent: dollars(S.argent), retour: accueil, onglets: [['jeu', 'Partie'], ['balles', 'Balles'], ['engins', 'Engins']].map(([k, l]) => ({ l, on: k === v, a: () => arcade(k) })), items }, meme);
}
function jouerArcade() { const f = [7, 18, 30, 44][S.arc.diff]; commencer({ type: 'arcade', niveau: borne(f + Math.floor(Math.random() * 11) - 5, 1, 50), force: f, cible: 7, salle: 'arcade' }); }
function reglages(retour) {
  const o = S.opt, suite = (k, l) => () => { o[k] = l[(l.findIndex(([v]) => v === o[k]) + 1) % l.length][0]; garder(); reglage.son = o.son; if (match) match.allure = o.allure; reglages(retour); }, nom = (k, l) => (l.find(([v]) => v === o[k]) || l[0])[1];
  const A = [[.85, 'Relax'], [1, 'Normale'], [1.12, 'Rapide']], B = [[true, 'Oui'], [false, 'Non']], M = [['right', 'Droite'], ['left', 'Gauche']], D = [[0, 'Facile'], [.45, 'Moyenne'], [1, 'Réaliste']], G = [[0, 'Droit'], [15, '15° vers l’avant'], [30, '30° vers l’avant'], [-15, '15° vers l’arrière'], [-30, '30° vers l’arrière']];
  montrer({ titre: 'Réglages', retour, colonnes: 1, items: [
    { l: 'Vitesse de la balle', s: 'Baisse-la si c’est trop vite pour toi', d: nom('allure', A), a: suite('allure', A) }, { l: 'Son', d: nom('son', B), a: suite('son', B) }, { l: 'Montrer où la balle va rebondir', d: nom('repere', B), a: suite('repere', B) },
    { l: 'VR : main qui tient la palette', s: 'Ou serre la poignée de l’autre manette', d: nom('main', M), a: suite('main', M) }, { l: 'VR : visée', s: 'Facile aide la balle à tomber sur la table', d: nom('aide', D), a: suite('aide', D) }, { l: 'VR : angle de la palette', d: nom('angle', G), a: suite('angle', G) },
    { l: 'Recommencer à zéro', s: 'Efface l’argent, les achats et les victoires', a: () => montrer({ titre: 'Tout effacer?', sous: 'On ne peut pas revenir en arrière', retour: () => reglages(retour), colonnes: 1, items: [{ l: 'Non, je garde tout', a: () => reglages(retour), ton: 'or' }, { l: 'Oui, tout effacer', a: () => { S = neuf(); garder(); W.poserTable(TABLES[0]); quitter(); accueil(); }, ton: 'noir' }] }) }] }, true);
}
function aide() {
  montrer({ titre: 'Comment jouer', retour: accueil, colonnes: 1, items: [
    { l: 'Bouger', s: 'Sur cellulaire, glisse ton doigt : la palette suit au-dessus. À l’ordinateur, bouge la souris. En VR, c’est ta vraie main.' }, { l: 'Frapper', s: 'La balle repart toute seule si ta palette est au bon endroit. Balaye vers le haut au contact pour frapper fort, vers les côtés pour viser, vers le bas pour la couper.' }, { l: 'Servir', s: 'Balaye vers le haut ou touche l’écran. En VR, frappe la balle qui flotte devant toi.' },
    { l: 'Gagner', s: 'Chaque tournoi est une pyramide. Tu affrontes ceux qui gagnent leur match. Deux points d’avance pour finir.' }, { l: 'En VR', s: `${vrPossible ? 'Touche « Jouer en VR » au menu.' : 'Ouvre nowis.store/jeux/smash-50 dans le navigateur de ton casque.'} Le bâton de la manette te déplace, les boutons A, B, X ou Y mettent en pause.` }] });
}
function mettrePause() { if (!match || mode.type === 'demo' || match.phase === 'fini' || pause) return; pause = true; montrer({ titre: 'Pause', sous: `${match.score[0]} à ${match.score[1]} contre ${mode.j.nom}`, colonnes: 1, classe: 'fin', items: [{ l: 'Continuer', a: () => { pause = false; fermer(); }, ton: 'rouge' }, { l: 'Réglages', a: () => reglages(() => { pause = false; mettrePause(); }) }, { l: 'Quitter le match', s: mode.type === 'coupe' ? 'Le match sera à recommencer, ta place reste gardée' : 'Sans gain', a: () => { const c = mode.type; quitter(); (c === 'coupe' ? pyramide : c === 'defi' ? classement : arcade)(); } }] }); }
$('#pause').onclick = mettrePause;
document.addEventListener('visibilitychange', () => { if (document.hidden) mettrePause(); });

// ---------- Cadrage ----------
let distance = 3, coince = false;
function cadrer() {
  if (enVR()) return; const l = innerWidth, h = innerHeight; R.setSize(l, h, false); cam.aspect = l / h; cam.fov = l < h ? 66 : 52;
  const t = Math.tan(cam.fov * Math.PI / 360); distance = borne(.84 / (t * cam.aspect), 1.75, 4.2);
  cam.clearViewOffset(); coince = false;
  const p = $('#panneau'); if (!p.hidden) { const r = p.getBoundingClientRect(); if (r.width >= l - 20) { coince = r.top < 40; if (!coince) cam.setViewOffset(l, h, 0, (h - r.top) / 2, l, h); } else cam.setViewOffset(l, h, -(r.width) / 2, 0, l, h); }
  cam.updateProjectionMatrix();
}
addEventListener('resize', cadrer);

// ---------- Doigt, souris et clavier ----------
const doigt = { x: 0, y: .35, bas: false, tactile: true, trace: [], depart: null }, vue = $('#vue');
const suivre = (e) => { doigt.x = e.clientX / innerWidth * 2 - 1; doigt.y = 1 - e.clientY / innerHeight * 2; doigt.tactile = e.pointerType !== 'mouse'; const t = performance.now(); doigt.trace.push({ t, x: e.clientX, y: e.clientY }); while (doigt.trace.length > 2 && t - doigt.trace[0].t > 120) doigt.trace.shift(); };
function geste() { const a = doigt.trace, n = a.at(-1), t = performance.now(); if (a.length < 2 || t - n.t > 110) return [0, 0]; const d = Math.max(.03, (n.t - a[0].t) / 1000), k = Math.min(innerHeight, innerWidth * 1.6); return [(n.x - a[0].x) / d / k, -(n.y - a[0].y) / d / k]; }
vue.addEventListener('pointerdown', (e) => { reveiller(); doigt.bas = true; doigt.trace = []; suivre(e); doigt.depart = { x: e.clientX, y: e.clientY }; try { vue.setPointerCapture(e.pointerId); } catch { /* rien */ } });
vue.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || doigt.bas) suivre(e); });
const leve = (e) => { if (doigt.bas && doigt.depart && Math.hypot(e.clientX - doigt.depart.x, e.clientY - doigt.depart.y) < 14) servir(0, .3); doigt.bas = false; };
vue.addEventListener('pointerup', leve); vue.addEventListener('pointercancel', () => { doigt.bas = false; });
addEventListener('pointerdown', reveiller); addEventListener('touchend', reveiller);
const touches = new Set();
addEventListener('keydown', (e) => { if (ecran) return; touches.add(e.key); if (e.key === ' ') { e.preventDefault(); servir(0, .4); } if (e.key === 'Escape' || e.key === 'p') mettrePause(); }); addEventListener('keyup', (e) => touches.delete(e.key));
function servir(x, f) { if (match && !pause && mode.type !== 'demo' && match.phase === 'service' && match.qui === 0 && match.t > .35) match.monCoup({ x, force: f, effet: 0 }); }

const rayon = new T.Raycaster(), ndc = new T.Vector2(), but = new T.Vector3(0, 1, 1.5); let frappeT = 0, zPal = 1.5, visBot = 0;
const rayonFrappe = () => .19 * match.palette.taille * (match.folie === 'mini' ? 1.5 : 1) + match.r * .6;
function jouerDoigt(dt) {
  const a = match.arrivee, vient = match.phase === 'jeu' && match.versMoi && a, bot = mode.type === 'demo';
  zPal += ((vient ? borne(a.z, .3, 1.9) : 1.5) - zPal) * Math.min(1, dt * 12);
  if (bot) { but.x += ((vient ? a.x + visBot : .1) - but.x) * Math.min(1, dt * 5); but.y += ((vient ? a.y : 1) - but.y) * Math.min(1, dt * 6); if (match.phase === 'service' && match.qui === 0 && match.t > .9) match.monCoup({ x: Math.random() - .5, force: .3, effet: 0 }); }
  else {
    const k = (touches.has('ArrowRight') || touches.has('d') ? 1 : 0) - (touches.has('ArrowLeft') || touches.has('q') || touches.has('a') ? 1 : 0); if (k) doigt.x = borne(doigt.x + k * dt * 2.4, -1, 1);
    ndc.set(doigt.x, borne(doigt.y + (doigt.tactile ? 120 / innerHeight : 0), -1, 1)); rayon.setFromCamera(ndc, cam); const o = rayon.ray.origin, d = rayon.ray.direction, t = (zPal - o.z) / d.z;
    let x = borne((o.x + d.x * t) * 1.3, -1.35, 1.35), y = borne(o.y + d.y * t, .8, 1.5); if (vient) y = lerp(y, a.y, .85); else if (match.phase === 'jeu') y = lerp(y, .92, .7); else if (match.phase === 'service' && match.qui === 0) { x = lerp(x, .18, .5); y = lerp(y, .95, .8); }
    but.x += (x - but.x) * Math.min(1, dt * 26); but.y += (y - but.y) * Math.min(1, dt * 18);
    const [gx, gy] = geste(); if (gy > .75 && doigt.trace.length > 2) servir(borne(gx / gy, -1, 1), borne(gy / 3, 0, 1));
  }
  match.moiX = but.x; const p = match.p;
  if (vient && match.attend === 'pris' && p.z >= a.z - .03 && p.z < a.z + .4) {
    const dx = p.x - but.x, dy = (p.y - but.y) * .45, r = rayonFrappe(), q = Math.hypot(dx, dy) / r;
    if (q < 1) {
      if (bot) { match.monCoup({ x: Math.random() * 1.8 - .9, force: Math.random() * .6, effet: .3, qualite: 1 }); visBot = (Math.random() - .5) * .22; }
      else {
        const [gx, gy] = geste(), haut = Math.max(0, gy), bas = Math.max(0, -gy), f = borne((Math.hypot(gx, haut) - .25) / 2.6, 0, 1);
        match.monCoup({ x: borne(gx * .75 + dx / r * .5 - p.x * .35, -1, 1), force: Math.max(.1, bas > .8 ? .2 : f), effet: bas > .8 ? -borne(bas / 2.2, .3, 1) : f * .9, cote: Math.abs(gx) > .7 ? borne(gx * .4, -1, 1) : 0, qualite: 1 - q * q * .8 });
      }
    }
  }
  frappeT = Math.max(0, frappeT - dt); const c = Math.sin(frappeT / .16 * Math.PI);
  main.position.set(but.x, but.y + c * .1, zPal + .05 - c * .3); main.rotation.set(-.35 - c * .5, borne(-but.x * .3, -.4, .4), borne(-but.x * .75, -.95, .95), 'ZYX');
}

// ---------- Casque ----------
const manettes = [0, 1].map((i) => {
  const c = R.xr.getController(i), g = R.xr.getControllerGrip(i); socle.add(c, g);
  const l = new T.Mesh(new T.CylinderGeometry(.003, .003, 1, 6), new T.MeshBasicMaterial({ color: '#ffd23f' })); l.geometry.translate(0, .5, 0); l.rotation.x = -Math.PI / 2; l.visible = false; c.add(l);
  const m = { c, g, l, cote: '', source: null, bouton: false };
  c.addEventListener('connected', (e) => { m.source = e.data; m.cote = e.data.handedness; }); c.addEventListener('disconnected', () => { m.source = null; });
  c.addEventListener('selectstart', () => { reveiller(); const uv = pointer(m); if (uv) cliquer(uv); });
  c.addEventListener('squeezestart', () => { if (m.cote && m.cote !== 'none' && m.cote !== S.opt.main) { S.opt.main = m.cote; garder(); frais = false; } });
  return m;
});
const rm = new T.Matrix4(), base = new T.Matrix4().makeBasis(new T.Vector3(0, -1, 0), new T.Vector3(0, 0, -1), new T.Vector3(1, 0, 0)), inc = new T.Matrix4();
function pointer(m) { if (!panneau.visible || !m.source) return null; rm.extractRotation(m.c.matrixWorld); rayon.ray.origin.setFromMatrixPosition(m.c.matrixWorld); rayon.ray.direction.set(0, 0, -1).applyMatrix4(rm); const h = rayon.intersectObject(panneau)[0]; m.l.scale.y = h ? h.distance : 1.5; return h?.uv || null; }
async function entrerVR() {
  try { session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'hand-tracking'] }); await R.xr.setSession(session); }
  catch { conseil('Le casque n’a pas répondu. Vérifie qu’il est allumé et réessaie.', 6); }
}
R.xr.addEventListener('sessionstart', () => { W.ombres(false); R.xr.setFoveation?.(.8); cam.clearViewOffset(); reveiller(); if (match) match.vr = true; frais = false; tailles(); if (ecran) (ecran.classe === 'accueil' ? accueil() : montrer(ecran)); });
R.xr.addEventListener('sessionend', () => { W.ombres(true); session = null; socle.position.set(0, 0, 0); if (match) match.vr = false; manettes.forEach((m) => { m.l.visible = false; }); annonce3d.visible = false; tailles(); if (mode.type !== 'demo' && !ecran) { cadrer(); mettrePause(); } else if (ecran?.classe === 'accueil') accueil(); else if (ecran) montrer(ecran); });
const pm = new T.Vector3(), n0 = new T.Vector3(), vp = new T.Vector3(), av = new T.Vector3(), avB = new T.Vector3(), loc = new T.Vector3(), qm = new T.Quaternion(), hist = []; let frais = false, avN = 0, delaiVR = 0;
function jouerVR(dt) {
  const o = S.opt; socle.position.set(o.vx, o.vy, DL + .62 + o.vz);
  for (const m of manettes) {
    const gp = m.source?.gamepad; if (gp) { const ax = gp.axes, x = ax[2] ?? ax[0] ?? 0, y = ax[3] ?? ax[1] ?? 0; if (Math.abs(x) > .25) o.vx = borne(o.vx + x * dt * .7, -1.2, 1.2); if (Math.abs(y) > .25) o.vz = borne(o.vz + y * dt * .7, -.5, 1.5); const b = !!(gp.buttons[4]?.pressed || gp.buttons[5]?.pressed); if (b && !m.bouton) { garder(); mettrePause(); } m.bouton = b; }
    m.l.visible = panneau.visible && !!m.source;
  }
  if (panneau.visible) { let uv = null; for (const m of manettes) uv = pointer(m) || uv; survoler(uv); }
  const mt = manettes.find((m) => m.source && m.cote === o.main) || manettes.find((m) => m.source); if (!mt) { frais = false; return; }
  mt.g.updateWorldMatrix(true, false); main.matrixAutoUpdate = true;
  inc.makeRotationY(-o.angle * Math.PI / 180); rm.copy(mt.g.matrixWorld).multiply(inc).multiply(base); rm.decompose(pm, qm, vp); n0.set(0, 0, 1).applyQuaternion(qm);
  pm.add(vp.set(0, .135 * main.scale.x, 0).applyQuaternion(qm)); main.position.copy(pm); main.quaternion.copy(qm);
  hist.push(pm.x, pm.y, pm.z, dt); if (hist.length > 16) hist.splice(0, 4);
  if (!frais) { hist.length = 0; hist.push(pm.x, pm.y, pm.z, dt); frais = true; avB.copy(match.p); av.copy(pm); return; }
  let som = 0; for (let i = 4; i < hist.length; i += 4) som += hist[i + 3]; vp.set(pm.x - hist[0], pm.y - hist[1], pm.z - hist[2]).divideScalar(som || 1);
  match.moiX = pm.x; delaiVR -= dt;
  // La balle a-t-elle traversé la palette depuis la dernière image?
  loc.copy(match.p).sub(pm); const d1 = loc.dot(n0), plan = loc.addScaledVector(n0, -d1).length(); const rel = av.sub(avB).multiplyScalar(-1), d0 = rel.dot(n0);
  const A = 1 - o.aide, zone = (.085 * match.palette.taille * main.scale.x / 1.12 + match.r + .035 * A), touche = plan < zone && (d0 * d1 < 0 || Math.abs(d1) < match.r + .02 + .02 * A);
  av.copy(pm); avB.copy(match.p); if (!touche || delaiVR > 0 || pause) return;
  const force = borne((vp.length() - .5) / 5, 0, 1), mienne = match.phase === 'service' && match.qui === 0;
  if (mienne) { if (vp.z > -.35 || match.t < .3) return; match.monCoup({ x: borne(vp.x / -vp.z, -1, 1), force, effet: 0 }); return pulse(mt, .5); }
  if (match.phase !== 'jeu' || !match.versMoi || match.attend !== 'pris') return;
  if (d1 < 0 ? true : false) n0.negate(); const vb = match.v, k = (1 + .8) * ((vb.x - vp.x) * n0.x + (vb.y - vp.y) * n0.y + (vb.z - vp.z) * n0.z);
  const brut = { x: vb.x - k * n0.x, y: vb.y - k * n0.y, z: vb.z - k * n0.z }; delaiVR = .25; pulse(mt, .4 + force * .6);
  const top = borne(vp.y / 3.2, -1, 1) * lerp(.35, 1, match.palette.eff), cote = borne(vp.x / 5, -1, 1) * match.palette.eff;
  if (brut.z > -.5 && A < .9) return match.coupLibre(brut, 0, 0, force);
  const pente = borne(brut.x / Math.max(.8, -brut.z), -2, 2); let tx = match.p.x + pente * (match.p.z + .95); tx = Math.abs(tx) < 1.25 ? tx * .52 : Math.sign(tx) * (Math.abs(tx) < 1.8 ? .66 : .95);
  const T0 = lerp(.64, lerp(.46, .3, match.palette.vit), force), v = match.viser(tx, -lerp(.72, 1.08, force), T0, top, cote), g = o.aide;
  match.coupLibre({ x: lerp(v.x, brut.x, g), y: lerp(v.y, brut.y, g), z: lerp(v.z, brut.z, g) }, top, cote, force);
}
function pulse(m, f) { try { m.source?.gamepad?.hapticActuators?.[0]?.pulse(f, 45); } catch { /* rien */ } }

// ---------- Boucle ----------
let avant = 0, tourne = 0; const oeil = new T.Vector3();
function image(t) {
  const dt = Math.min(.05, (t - avant) / 1000 || .016); avant = t; const vr = enVR(); tourne += dt;
  if (match) {
    if (!pause) { if (vr) { match.pas(dt); jouerVR(dt); if (mode.type === 'demo') autoVR(); } else { jouerDoigt(dt); if (match) match.pas(dt); } } else if (vr) jouerVR(dt);
  }
  if (match) {
    const { p, lui } = match, vis = match.phase !== 'fini' && p.y > -1; laBalle.visible = vis; laBalle.position.set(p.x, p.y, p.z);
    const s = match.balle.id === 'ping' ? 1 : 1; laBalle.scale.setScalar(s); if (match.phase === 'jeu' || match.phase === 'point') { laBalle.rotation.x += match.v.z * dt * 2.2; laBalle.rotation.y += match.v.x * dt * 2 + dt * match.cote * 4; } else laBalle.rotation.set(0, tourne, 0);
    if (match.meche && match.phase === 'jeu') { laBalle.scale.setScalar(1 + Math.max(0, Math.sin(tourne * (match.meche < 2 ? 34 : 12))) * .22); vibre -= dt; if (vibre <= 0) { son.tic(); vibre = match.meche < 2 ? .13 : .45; } }
    W.tracer(p, match.r, match.phase === 'jeu'); const sur = Math.abs(p.x) < DW && Math.abs(p.z) < DL && p.y > H - .05; W.ombreBalle.visible = vis; W.ombreBalle.position.set(p.x, sur ? H + .003 : .006, p.z); W.ombreBalle.scale.setScalar(match.r * (1.15 + Math.max(0, p.y - (sur ? H : 0)) * .5));
    const rb = match.arrivee?.rebond; W.cible.visible = !!(S.opt.repere && mode.type !== 'demo' && match.versMoi && rb && match.attend !== 'pris'); if (rb) { W.cible.position.x = rb.x; W.cible.position.z = rb.z; }
    if (match.folie === 'filet') W.hauteurFilet(match.filet);
    eux.maj(dt, lui.x, lui.vx, lui.mx, lui.my, lui.mz); main.visible = !(vr && panneau.visible);
    W.tableau.visible = vr && mode.type !== 'demo' && !ecran;
  }
  annonceT -= dt; if (annonceT < 0) $('#annonce').classList.remove('va'); annonce3d.visible = vr && annonceT > 0 && !panneau.visible; if (conseilT > 0 && (conseilT -= dt) <= 0) $('#conseil').hidden = true;
  W.majMonde(dt);
  if (!vr) {
    if (ecran && mode.type === 'demo') { const a = Math.sin(tourne * .13) * .75 + .55, d = innerWidth < innerHeight ? 5 : 4.1; cam.position.set(Math.sin(a) * d * .62, 2.15, Math.cos(a) * d * .8); cam.lookAt(0, .95, -.35); }
    else { oeil.set(but.x * .22, 1.34 + distance * .34, 1.5 + distance); cam.position.lerp(oeil, ecran ? 1 : Math.min(1, dt * 6)); cam.lookAt(but.x * .08, .72, -.35); }
    if (coince) return;
  }
  R.render(W.scene, cam);
}
function autoVR() { const a = match.arrivee; if (match.phase === 'service' && match.qui === 0 && match.t > .9) match.monCoup({ x: Math.random() - .5, force: .3, effet: 0 }); if (match.versMoi && a && match.attend === 'pris' && match.p.z >= a.z - .03) match.monCoup({ x: Math.random() * 1.6 - .8, force: .3, effet: .2 }); }

const polices = Promise.all(['40px "Bowlby One"', '600 20px Barlow', '700 20px Barlow'].map((f) => document.fonts.load(f, 'Aé50$'))).catch(() => {});
Promise.race([polices, new Promise((r) => setTimeout(r, 2500))]).then(() => { W.poserTable(TABLES[S.eq.tab] || TABLES[0]); accueil(); $('#charge')?.remove(); R.setAnimationLoop(image); podium(); });
navigator.xr?.isSessionSupported?.('immersive-vr').then((ok) => { vrPossible = ok; if (ok && ecran?.classe === 'accueil') accueil(); }).catch(() => {});
// Petite porte pour les essais automatiques.
window.smash50 = { get match() { return match; }, get S() { return S; }, get mode() { return mode; }, get ecran() { return ecran; }, commencer, montrer, accueil, circuits, classement, magasin, arcade, reglages, aide, defi, jouerArcade, main, R, scene: W.scene, peindre, panneau, monde: W, cam };
