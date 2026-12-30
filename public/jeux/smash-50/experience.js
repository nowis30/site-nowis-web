// Le jeu : sauvegarde, écrans, commandes au doigt, commandes du casque et boucle principale.
import * as T from '../mecafab/three.js';
import { JOUEURS, STYLES, CIRCUITS, TOURNOIS, PALETTES, SOULIERS, TABLES, RAYONS, BALLES, BALLE, ENGINS, FOLIES, BLAGUES } from './data.js';
import { Match, choc, caoutchouc, H, DL, DW, creerPyramide, monAdversaire, finDeRonde, nomRonde, cibleRonde, gainRonde } from './engine.js';
import * as W from './monde.js';
import { palette, engin, balle, soulier, miniTable } from './objets.js';
import { son, reveiller, reglage } from './sons.js';
import { Compte, partieNeuve } from './compte.js';
import { ami } from './ami.js';
import { salonAmi } from './salon-ami.js';
import { afficher, cacher as cacherMenu, peindre, panneau, survoler, cliquer, vignette, visage } from './menus.js';

// Both entry points use this exact game, world and menus. The studio owns its XR session.
export function createSmash({embedded=false}={}) {
let host=null, onExit=()=>{}, generation=0, active=false, anchor=null, floor=null, oldFoveation, cleanup=[];
const dom=embedded?document.createElement('div'):document;
if(embedded) dom.innerHTML='<canvas id="vue"></canvas><div id="pointage"><div id="moi"><b></b></div><div id="lui"><b></b><span></span></div><p id="info"></p></div><button id="pause"></button><div id="effet"></div><div id="annonce"></div><div id="conseil"></div><div id="panneau"></div><div id="charge"></div>';
const cacher=()=>{if(!embedded)cacherMenu()};
const jeu=v=>{(embedded?dom:document.body).dataset.jeu=v};
const $ = (s) => dom.querySelector(s), borne = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, hasard = (l) => l[Math.floor(Math.random() * l.length)];
const dollars = (n) => n.toLocaleString('fr-CA') + ' $';

// ---------- Partie et compte ----------
// La partie (argent, achats, victoires, tournoi) suit le compte Google. Sans compte, elle repart à zéro à chaque visite.
// Les réglages (son, main, angle de palette) restent sur l'appareil : le casque et le cellulaire n'ont pas les mêmes.
const CLE = 'nowis-smash-50-reglages', regles = () => ({ allure: 1, son: true, repere: true, main: 'right', aide: 1, angle: 0, vx: 0, vy: 0, vz: 0, aideVue: false });
let S = { ...partieNeuve(), opt: regles() };
try { Object.assign(S.opt, JSON.parse(localStorage.getItem(CLE)) || {}); localStorage.removeItem('nowis-smash-50'); } catch { /* navigation privée */ }
const compte = new Compte({
  lire: () => { const { opt, ...partie } = S; return partie; },
  poser: (p) => { S = { ...p, opt: S.opt }; },
  change: () => { if (ecran?.classe === 'accueil') accueil(); else if (ecran?.compte) ecran.compte(); else if (compte.etat === 'invite') conseil('Ta session est terminée. Reconnecte-toi pour garder ta partie.', 7); },
});
const garderReglages = () => { try { localStorage.setItem(CLE, JSON.stringify(S.opt)); } catch { /* navigation privée */ } };
const garder = () => { garderReglages(); compte.noter(); };
const connecter = () => { if(embedded){return montrer({titre:'Connexion Google',retour:accueil,colonnes:1,items:[{l:'Connexion au compte NOWIS',s:'Connecte-toi sur nowis.store avant d’entrer au studio. Ta progression sera conservée avec le même compte Google.'},{l:'Réessayer',a:async()=>{await compte.ouvrir();W.poserTable(TABLES[S.eq.tab]||TABLES[0]);accueil()}},{l:'Continuer en invité',a:accueil}]})} const va = () => { location.href = '/api/ai-music/account/google/start?next=%2Fjeux%2Fsmash-50'; }; const x = R.xr.getSession(); if (x) x.end().then(va, va); else va(); };
if(!embedded) addEventListener('pagehide', () => { compte.envoyer(true); });
reglage.son = S.opt.son;
const ouvert = (id) => id === 0 || !!S.titres[id - 1] || !!S.titres[id];
const rang = () => { let n = 0; while (S.battus.includes(n + 1)) n++; return n; };

// ---------- Rendu ----------
let R = embedded?null:new T.WebGLRenderer({ canvas: $('#vue'), antialias: true, powerPreference: 'high-performance' });
if(!embedded){R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.xr.enabled = true; R.xr.setReferenceSpaceType('local-floor');}
const cam = new T.PerspectiveCamera(60, 1, .05, 60), socle = new T.Group(); socle.add(cam); W.scene.add(socle);
const enVR = () => embedded || R.xr.isPresenting;

let match = null, mode = { type: 'demo' }, eux = null, laBalle = null, maPalette = null, ecran = null, pause = false, monEngin = null, sonEngin = null;
const main = new T.Group(); W.scene.add(main); // ma palette
W.poserTable(TABLES[S.eq.tab] || TABLES[0]);

function poserBalle(def) { if (laBalle) { W.scene.remove(laBalle); laBalle.maille.geometry.dispose(); } laBalle = balle(def); W.scene.add(laBalle); match.balle = def; }
function prendre(e) { // e : engin arcade ou null pour ma palette du magasin
  monEngin = e; main.clear(); maPalette = e ? engin(e.id) : palette(PALETTES[S.eq.pal]); main.add(maPalette); match.palette = e || PALETTES[S.eq.pal]; tailles();
}
function donner(e) { sonEngin = e; eux.armer(e ? engin(e.id) : palette({ rouge: '#2456c7', bois: '#c99a62' }), (e ? 1.15 : 1.35) * (match.folie === 'mini' ? 1.7 : 1)); }
function tailles() { const g = match?.folie === 'mini' ? 1.6 : 1; main.scale.setScalar((enVR() ? 1.12 : monEngin ? 1.6 : 1.8) * g * (monEngin ? 1 : Math.sqrt(PALETTES[S.eq.pal].taille))); }

// ---------- Contre un ami du Salon VR ----------
const mille = (o) => ({ x: +o.x.toFixed(4), y: +o.y.toFixed(4), z: +o.z.toFixed(4) });
const callbacks = {
  surChange: () => { if (ecran?.classe === 'accueil') accueil(); else if (ecran?.duel) ecran.duel(); },
  surDuel: ({ nom, premier }) => commencer({ type: 'duel', niveau: 24, cible: 7, salle: 'arena', nomRonde: 'Entre amis', nom, premier }),
  surFrappe: (d) => { if (mode.type === 'duel' && match) { match.recevoirFrappe(d); pointage(); } },
  surPoint: (d) => { if (mode.type === 'duel' && match) match.recevoirPoint(d); },
  surPose: ([x, mx, my, mz, bx, by, bz]) => { if (match?.duel) Object.assign(match.duel, { x: borne(-x, -1.6, 1.6), mx: borne(-mx, -2, 2), my: borne(my, .3, 2.4), mz: borne(-mz, -3, -.05), balle: bx === undefined ? null : { x: -bx, y: by, z: -bz } }); },
  surDepart: () => { if (mode.type === 'duel') { quitter(); montrer({ titre: 'Ton ami est parti', colonnes: 1, classe: 'fin', items: [{ l: 'Retour au Salon VR', a: () => copain.retour(), ton: 'or' }, { l: 'Continuer dans Smash 50', a: accueil }] }); } else if (ecran?.classe === 'accueil') accueil(); },
};
let copain=embedded?salonAmi(null,callbacks,()=>onExit()):ami(callbacks);
function salleAmi() {
  const nom = copain.autre(), attend = copain.attend(), items = [];
  if (nom && !attend) items.push({ l: `Jouer contre ${nom}`, s: copain.pretLui() ? `${nom} est prêt et t’attend` : vrPossible && !enVR() ? 'Mets ton casque et prends ta palette' : 'La partie commence quand vous êtes prêts tous les deux', ton: 'rouge', a: async () => { reveiller(); if (vrPossible && !enVR()) await entrerVR(); copain.pret(); } });
  else if (nom) items.push({ l: `On attend ${nom}…`, s: 'La partie commence dès que ton ami est prêt' });
  else items.push({ l: 'Ton ami arrive…', s: 'Il doit ouvrir Smash 50 depuis le Salon VR' });
  items.push({ l: 'Retour au Salon VR', a: () => copain.retour() }, { l: 'Jouer seul', a: accueil });
  montrer({ titre: 'Un contre un', sous: 'Première à 7, deux points d’avance', colonnes: 1, duel: salleAmi, items });
}

function commencer(m) {
  mode = m; pause = false; const j = m.nom ? { ...JOUEURS[m.niveau - 1], nom: m.nom, phrase: 'Bonne partie!' } : JOUEURS[m.niveau - 1]; mode.j = j;
  match = new Match({ niveau: m.force || m.niveau, style: j.style, cible: m.cible, tempoSoulier: m.type === 'demo' ? 0 : SOULIERS[S.eq.sou].tempo, allure: S.opt.allure, vr: enVR(), premier: m.premier ?? (Math.random() < .5 ? 0 : 1), duel: m.type === 'duel' ? { x: 0, mx: -.24, my: 1, mz: -1.62, balle: null } : null });
  match.sur = evenement; W.entrer(m.salle); eux?.oter(); eux = W.personnage(j.look); poserBalle(BALLE); W.couperTrainee();
  match.moiX = 0; W.hauteurFilet(match.filet);
  if (m.type === 'arcade') { prendre(ENGINS.find((e) => e.id === S.arc.engin) || hasard(ENGINS)); donner(hasard(ENGINS)); poserBalle(BALLES.find((b) => b.id === S.arc.balle) || hasard(BALLES)); }
  else { prendre(null); donner(null); }
  if (m.type === 'demo') { jeu(''); return; }
  jeu(m.type); fermer(); pointage(true);
  if (m.type === 'arcade') annoncer(match.balle.nom, match.balle.mot, 2.6); else annoncer(m.nomRonde || 'Défi', `${j.nom} : « ${j.phrase} »`, 2.6);
  if (!S.opt.aideVue && !enVR()) { S.opt.aideVue = true; garderReglages(); conseil('Glisse pour bouger ta palette. Balaye vers le haut : lifté et fort. Vers le bas : coupé. Sur le côté : effet latéral.', 10); }
}
const demo = () => { if (mode.type !== 'demo' || !match) commencer({ type: 'demo', niveau: 14 + Math.floor(Math.random() * 30), cible: 11, salle: hasard(['soussol', 'gymnase', 'arena', 'stade']) }); };

// ---------- Événements du match ----------
// Chaque effet a sa couleur de traînée et son nom à l'écran.
const EFFETS = { lifte: ['Lifté', '#ff9d1e'], coupe: ['Coupé', '#4cc9f0'], droite: ['Effet à droite', '#d68bff'], gauche: ['Effet à gauche', '#d68bff'], plat: ['', '#ffffff'] };
const nommer = (d, c) => Math.max(Math.abs(d), Math.abs(c)) < .16 ? 'plat' : Math.abs(c) > Math.abs(d) * 1.15 ? (c > 0 ? 'droite' : 'gauche') : d > 0 ? 'lifte' : 'coupe';
const couleurEffet = (d, c) => W.teinter(EFFETS[nommer(d, c)][1]);
let effetT = 0;
function direEffet(i) {
  const k = nommer(i.dessus, i.cote), b = $('#effet'), autre = Math.min(Math.abs(i.dessus), Math.abs(i.cote)) > .22 && (k === 'droite' || k === 'gauche') ? (i.dessus > 0 ? ' + lifté' : ' + coupé') : '';
  let t = i.smash ? 'Smash!' : EFFETS[k][0] + autre; if (i.smash && k !== 'plat') t += ` ${EFFETS[k][0]}`;
  if (i.qui === 1 && S.opt.repere && !i.service && !i.smash) t = { coupe: 'Balle coupée : balaye vers le haut', droite: 'Dévie à droite : balaye à gauche', gauche: 'Dévie à gauche : balaye à droite', lifte: i.dessus > .4 ? 'Balle liftée : balaye vers le haut' : '', plat: '' }[k];
  b.hidden = !t; b.textContent = t; b.style.setProperty('--c', EFFETS[k][1]); effetT = 1.1;
}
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
  if (mode.type === 'duel') {
    if (e === 'frappe' && i.qui === 0) copain.dire('frappe', { p: mille(match.p), v: mille(match.v), w: mille(match.w), service: !!i.service, force: +(i.force || .3).toFixed(2), smash: !!i.smash, score: [...match.score] });
    if (e === 'point' && !i.recu) copain.dire('point', { gagne: i.gagne, raison: i.raison, coups: i.coups, score: [...match.score] });
  }
  const muet = mode.type === 'demo', b = match.balle.id;
  if (e === 'frappe') { frappeT = i.qui === 0 ? .16 : 0; if (!muet) { son.coup((i.qui === 0 ? monEngin : sonEngin)?.son, i.force || .3, b); if (i.qui === 0 && navigator.vibrate && !enVR()) try { navigator.vibrate(12); } catch { /* rien */ } } }
  if (e === 'frappe') couleurEffet(i.dessus, i.cote);
  if (muet) return;
  if (e === 'frappe') direEffet(i);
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
  const n = match.score[0] + match.score[1], partie=match; if (match.gagnant !== null) return;
  setTimeout(() => {
    if (mode.type !== 'arcade' || match!==partie || match.gagnant !== null || (embedded&&!active)) return;
    if (n % 3 === 0) { const f = match.folie ? null : hasard(FOLIES); match.folie = f && f.id; eux.grosse = match.folie === 'tete' ? 2.3 : 1; donner(sonEngin); tailles(); W.hauteurFilet(match.filet); if (f) return annoncer(f.nom, f.mot, 2.2); }
    if (n % 2 === 0 && !S.arc.balle) { poserBalle(hasard(BALLES.filter((x) => x !== match.balle))); annoncer(match.balle.nom, match.balle.mot, 2.2); }
    if (n % 4 === 0) { if (!S.arc.engin) prendre(hasard(ENGINS.filter((x) => x !== monEngin))); donner(hasard(ENGINS)); }
  }, 1100);
}
function fin(gagne) {
  if (mode.type === 'duel') {
    const sous = `${match.score[0]} à ${match.score[1]} contre ${mode.j.nom}`; if (gagne) { son.victoire(); son.foule(1); W.confettis(0, 1.7, -.6, 1.4); W.animer(2.5); } else son.defaite(); eux.reagir(gagne ? -3 : 4); jeu('');
    const apres = () => montrer({ titre: gagne ? 'Victoire!' : 'Défaite', sous, colonnes: 1, duel: apres, items: [copain.attend() ? { l: `On attend ${mode.j.nom}…` } : { l: 'Revanche!', s: copain.pretLui() ? `${mode.j.nom} est déjà prêt` : '', a: () => copain.pret(), ton: 'rouge' }, { l: 'Retour au Salon VR', a: () => copain.retour(), ton: 'or' }, { l: 'Jouer seul', a: () => { quitter(); accueil(); } }] });
    return apres();
  }
  const { j } = mode, sc = `${match.score[0]} à ${match.score[1]}`; let gain = 0, premier = false, champion = null;
  if (gagne && mode.type !== 'arcade' && !S.battus.includes(j.niveau)) { S.battus.push(j.niveau); premier = true; }
  const bonus = 1 + TABLES[S.eq.tab].bonus;
  if (mode.type === 'coupe') { const t = TOURNOIS[S.cup.id], n = S.cup.rondes.at(-1).length; if (gagne) gain = gainRonde(t.bourse, n); finDeRonde(S.cup, gagne); if (S.cup.rondes.at(-1)[0] === 0 && S.cup.fini) { champion = t; mode.premierTitre = !S.titres[t.id]; S.titres[t.id] = (S.titres[t.id] || 0) + 1; } }
  if (mode.type === 'defi' && gagne) gain = premier ? 20 + j.niveau * 6 : 5 + j.niveau;
  if (mode.type === 'arcade') { gain = gagne ? [30, 90, 260, 800][S.arc.diff] : 5; if (gagne) S.arc.victoires++; }
  gain = Math.round(gain * bonus); S.argent += gain; garder(); compte.envoyer();
  if (gagne) { son.victoire(); son.foule(1); W.confettis(0, 1.7, -.6, 1.4); W.animer(2.5); } else son.defaite(); eux.reagir(gagne ? -3 : 4); if (gain) setTimeout(()=>{if(!embedded||active)son.argent()},900);
  const items = [];
  if (champion) items.push({ l: champion.nom, s: 'Le trophée est à toi!', ton: 'or', d: '1er' });
  if (gain) items.push({ l: 'Argent gagné', s: bonus > 1 ? `Avec le bonus de ta table (+${Math.round((bonus - 1) * 100)} %)` : 'Pour ton magasin', d: '+ ' + dollars(gain) });
  if (premier) items.push({ l: `Rayé de la liste : ${j.nom}`, s: `${S.battus.length} sur 50`, img: visage(j.niveau) });
  if (champion && mode.premierTitre && TOURNOIS[champion.id + 1]) items.push({ l: 'Nouveau tournoi ouvert', s: TOURNOIS[champion.id + 1].nom });
  if (champion?.id === 14) items.push({ l: 'Champion du monde', s: S.battus.length === 50 ? 'Et les 50 joueurs sont battus. Respect.' : `Il reste ${50 - S.battus.length} joueurs à rayer de ta liste.`, ton: 'or' });
  if (!gagne) items.push({ l: 'Un petit truc', s: hasard(['Une palette avec plus de contrôle pardonne les coups décentrés.', 'De meilleurs souliers te donnent plus de temps pour répondre.', 'Vise le côté où ton adversaire n’est pas.', 'Trop de force sans contrôle, ça sort de la table.', 'Balaye vers le bas pour couper la balle et le mêler.', 'Une balle coupée se relève en balayant vers le haut.', 'Un effet latéral s’annule en balayant du côté contraire.']) });
  if (compte.etat !== 'connecte') items.push({ l: 'Partie non sauvegardée', s: 'Sans compte, l’argent et les victoires s’effacent en quittant.' });
  const encore = { ...mode };
  if (mode.type === 'coupe') items.push({ l: S.cup.fini ? 'Voir la pyramide finale' : 'Continuer le tournoi', a: () => { quitter(); pyramide(); }, ton: 'rouge' });
  else if (mode.type === 'defi') { if (gagne && j.niveau < 50) items.push({ l: `Défier le niveau ${j.niveau + 1}`, s: JOUEURS[j.niveau].nom, a: () => defi(j.niveau + 1), ton: 'rouge' }); else items.push({ l: 'Prendre ma revanche', a: () => commencer(encore), ton: 'rouge' }); items.push({ l: 'Retour au classement', a: () => { quitter(); classement(); } }); }
  else items.push({ l: 'Encore une', a: jouerArcade, ton: 'rouge' }, { l: 'Changer les réglages', a: () => { quitter(); arcade(); } }, { l: 'Menu', a: () => { quitter(); accueil(); } });
  jeu(''); montrer({ titre: gagne ? (champion ? 'Champion!' : 'Victoire!') : 'Défaite', sous: `${sc} contre ${j.nom}`, argent: dollars(S.argent), items, colonnes: 1, classe: 'fin' });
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
  if (compte.etat === 'invite') items[enVR() ? 'push' : 'unshift']({ l: 'Se connecter avec Google', s: embedded?'Connexion sur le site avant d’entrer au studio':enVR() ? 'Sort de la VR pour ouvrir la connexion' : 'Pour garder ton argent et tes victoires. Sans compte, tu repars à zéro.', a: connecter, ton: 'or' });
  if (compte.etat === 'panne') items.unshift({ l: 'Compte impossible à joindre', s: 'Cette partie ne sera pas gardée. Touche pour réessayer.', a: async () => {if(!embedded)return location.reload();await compte.ouvrir();accueil()}, ton: 'or' });
  if (S.cup && !S.cup.fini) items.splice(items.findIndex((i) => i.ton === 'rouge') + 1, 0, { l: 'Tous les tournois', s: 'Choisir un autre circuit', a: circuits });
  if (copain.ensemble()) items.unshift({ l: copain.autre() ? `Jouer contre ${copain.autre()}` : 'Jouer contre un ami', s: 'Ton salon est ouvert', a: salleAmi, ton: 'or' });
  if (vrPossible && !enVR()) items.push({ l: 'Jouer en VR', s: 'Mets ton casque, prends ta palette', a: entrerVR, ton: 'or' });
  if (enVR()) items.push({ l: embedded?'Retour au studio VR':'Sortir de la VR', a: () => embedded?onExit():R.xr.getSession()?.end() });
  if (compte.etat === 'connecte') items.push({ l: 'Mon compte', s: compte.sauve ? 'Partie sauvegardée' : 'Sauvegarde en cours', d: '', a: monCompte });
  items.push({ l: 'Comment jouer', a: aide }, { l: 'Réglages', a: () => reglages(accueil) });
  montrer({ titre: 'Smash 50', sous: compte.etat === 'connecte' ? `Salut ${compte.nom}!` : 'Le circuit de ping-pong de NOWIS', argent: dollars(S.argent), items, classe: 'accueil' });
}
function monCompte() {
  montrer({ titre: 'Mon compte', sous: compte.nom, retour: accueil, colonnes: 1, compte: monCompte, items: [
    { l: compte.sauve ? 'Partie sauvegardée' : 'Sauvegarde en attente', s: compte.sauve ? 'Connecte-toi avec le même compte Google sur ton cellulaire et dans ton casque pour la retrouver.' : 'La connexion est lente. Le jeu réessaie tout seul, garde la page ouverte.' },
    { l: 'Podium public', s: compte.pseudo ? `Tu y joues sous le nom ${compte.pseudo}` : 'Choisis un pseudo sur la page Jeux pour y paraître', d: compte.pseudo ? '' : 'Choisir', a: compte.pseudo || embedded ? undefined : () => { compte.envoyer(); location.href = '/jeux#podium'; } },
    { l: 'Se déconnecter', s: 'Ta partie reste gardée dans ton compte', a: async () => { try { await compte.sortir(); } catch { /* la page se recharge de toute façon */ } if(embedded){S={...partieNeuve(),opt:S.opt};await compte.ouvrir();quitter();accueil()}else location.reload(); }, ton: 'noir' }] });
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
    titre: 'Magasin', sous: { pal: 'Vitesse, contrôle et effet', sou: 'Mieux placé, tu forces l’adversaire à frapper moins fort', tab: 'Une belle table attire les commanditaires' }[cle], argent: dollars(S.argent), retour: caisse,
    onglets: RAYONS.map((r) => ({ l: r.nom, on: r.cle === cle, a: () => magasin(r.cle, null) })),
    items: liste.map((o, i) => {
      const a = S.a[cle].includes(i), eq = S.eq[cle] === i;
      return {
        l: o.nom, s: cle === 'pal' ? `Vitesse ${sur100(o.vit)}, contrôle ${sur100(o.ctl)}, effet ${sur100(o.eff)}` : cle === 'sou' ? `${o.tempo ? `+${Math.round(o.tempo * 100)} % de temps · ` : ''}${o.mot}` : `${o.bonus ? `+${Math.round(o.bonus * 100)} % d’argent · ` : ''}${o.mot}`,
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
  const o = S.opt, suite = (k, l) => () => { o[k] = l[(l.findIndex(([v]) => v === o[k]) + 1) % l.length][0]; garderReglages(); reglage.son = o.son; if (match) match.allure = o.allure; reglages(retour); }, nom = (k, l) => (l.find(([v]) => v === o[k]) || l[0])[1];
  const A = [[.85, 'Relax'], [1, 'Normale'], [1.12, 'Rapide']], B = [[true, 'Oui'], [false, 'Non']], M = [['right', 'Droite'], ['left', 'Gauche']], D = [[1, 'Réaliste'], [.5, 'Coup de pouce'], [0, 'Facile']], G = [[0, 'Droit'], [15, '15° vers l’avant'], [30, '30° vers l’avant'], [-15, '15° vers l’arrière'], [-30, '30° vers l’arrière']];
  montrer({ titre: 'Réglages', retour, colonnes: 1, items: [
    { l: 'Rythme du jeu', s: 'En VR, la gravité reste vraie : c’est l’adversaire qui frappe moins fort', d: nom('allure', A), a: suite('allure', A) }, { l: 'Son', d: nom('son', B), a: suite('son', B) }, { l: 'Montrer où la balle va rebondir', d: nom('repere', B), a: suite('repere', B) },
    { l: 'VR : main qui tient la palette', s: 'Ou serre la poignée de l’autre manette', d: nom('main', M), a: suite('main', M) }, { l: 'VR : physique', s: 'Réaliste : aucun coup de pouce. L’effet reste toujours vrai', d: nom('aide', D), a: suite('aide', D) }, { l: 'VR : angle de la palette', d: nom('angle', G), a: suite('angle', G) },
    { l: 'Recommencer à zéro', s: 'Efface l’argent, les achats et les victoires, sur tous tes appareils', a: () => montrer({ titre: 'Tout effacer?', sous: 'On ne peut pas revenir en arrière', retour: () => reglages(retour), colonnes: 1, items: [{ l: 'Non, je garde tout', a: () => reglages(retour), ton: 'or' }, { l: 'Oui, tout effacer', a: () => { S = { ...partieNeuve(), opt: S.opt }; compte.recommencer(); W.poserTable(TABLES[0]); quitter(); accueil(); }, ton: 'noir' }] }) }] }, true);
}
function aide() {
  montrer({ titre: 'Comment jouer', retour: accueil, colonnes: 1, items: [
    { l: 'Bouger', s: 'Sur cellulaire, glisse ton doigt : la palette suit au-dessus. À l’ordinateur, bouge la souris. En VR, c’est ta vraie main.' }, { l: 'Lifté', s: 'Balaye vers le haut au contact. La balle plonge, puis part vite vers l’avant après le rebond.' }, { l: 'Coupé', s: 'Balaye vers le bas. La balle flotte, reste basse et tombe dans le filet de celui qui répond mal.' }, { l: 'Effet latéral', s: 'Balaye vers la droite ou la gauche. La balle courbe dans l’air et dévie sur la palette adverse. En diagonale, tu mélanges deux effets.' }, { l: 'Smash', s: 'Balle haute et gros coup vers le haut. L’effet dépend de l’endroit où la balle touche ta palette.' },
    { l: 'Répondre à un effet', s: 'Coupée : balaye vers le haut. Liftée : vers le haut aussi, sinon elle sort. Latérale : balaye du côté contraire. La traînée te le montre : orange liftée, bleue coupée, mauve latérale.' }, { l: 'Servir', s: 'Balaye ou touche l’écran, avec l’effet que tu veux. En VR, la balle est dans ton autre main : lève-la, lâche-la avec la gâchette et frappe.' },
    { l: 'Gagner', s: 'Chaque tournoi est une pyramide. Tu affrontes ceux qui gagnent leur match. Deux points d’avance pour finir.' }, { l: 'En VR', s: `La gravité, l’air et la rotation sont réels. Ferme ta palette sur une balle liftée, ouvre-la sous une balle coupée, frotte la balle pour lui donner de l’effet. ${vrPossible ? 'Touche « Jouer en VR » au menu.' : 'Ouvre nowis.store/jeux/smash-50 dans le navigateur de ton casque.'} Le bâton de la manette te déplace, les boutons A, B, X ou Y mettent en pause.` }] });
}
function mettrePause() { if (!match || mode.type === 'demo' || match.phase === 'fini' || pause) return;
  if (mode.type === 'duel') { if (!ecran) montrer({ titre: 'Un instant', sous: 'La partie continue pour ton ami', colonnes: 1, classe: 'fin', items: [{ l: 'Reprendre', a: fermer, ton: 'rouge' }, { l: 'Retour au Salon VR', a: () => copain.retour() }] }); return; }
  pause = true; montrer({ titre: 'Pause', sous: `${match.score[0]} à ${match.score[1]} contre ${mode.j.nom}`, colonnes: 1, classe: 'fin', items: [{ l: 'Continuer', a: () => { pause = false; fermer(); }, ton: 'rouge' }, { l: 'Réglages', a: () => reglages(() => { pause = false; mettrePause(); }) }, { l: 'Quitter le match', s: mode.type === 'coupe' ? 'Le match sera à recommencer, ta place reste gardée' : 'Sans gain', a: () => { const c = mode.type; quitter(); (c === 'coupe' ? pyramide : c === 'defi' ? classement : arcade)(); } }] }); }
if(!embedded) $('#pause').onclick = mettrePause;
if(!embedded) document.addEventListener('visibilitychange', () => { if (document.hidden) { if (mode.type !== 'duel') mettrePause(); compte.envoyer(true); } else if (ecran && mode.type === 'demo') compte.rafraichir(); });

// ---------- Cadrage ----------
let distance = 3, coince = false;
function cadrer() {
  if (enVR()) return; const l = innerWidth, h = innerHeight; R.setSize(l, h, false); cam.aspect = l / h; cam.fov = l < h ? 66 : 52;
  const t = Math.tan(cam.fov * Math.PI / 360); distance = borne(.84 / (t * cam.aspect), 1.75, 4.2);
  cam.clearViewOffset(); coince = false;
  const p = $('#panneau'); if (!p.hidden) { const r = p.getBoundingClientRect(); if (r.width >= l - 20) { coince = r.top < 40; if (!coince) cam.setViewOffset(l, h, 0, (h - r.top) / 2, l, h); } else cam.setViewOffset(l, h, -(r.width) / 2, 0, l, h); }
  cam.updateProjectionMatrix();
}
if(!embedded) addEventListener('resize', cadrer);

// ---------- Doigt, souris et clavier ----------
const doigt = { x: 0, y: .35, bas: false, tactile: true, trace: [], depart: null }, vue = $('#vue');
const suivre = (e) => { doigt.x = e.clientX / innerWidth * 2 - 1; doigt.y = 1 - e.clientY / innerHeight * 2; doigt.tactile = e.pointerType !== 'mouse'; const t = performance.now(); doigt.trace.push({ t, x: e.clientX, y: e.clientY }); while (doigt.trace.length > 2 && t - doigt.trace[0].t > 120) doigt.trace.shift(); };
function geste() { const a = doigt.trace, n = a.at(-1), t = performance.now(); if (a.length < 2 || t - n.t > 110) return [0, 0]; const d = Math.max(.03, (n.t - a[0].t) / 1000), k = Math.min(innerHeight, innerWidth * 1.6); return [(n.x - a[0].x) / d / k, -(n.y - a[0].y) / d / k]; }
vue.addEventListener('pointerdown', (e) => { reveiller(); doigt.bas = true; doigt.trace = []; suivre(e); doigt.depart = { x: e.clientX, y: e.clientY }; try { vue.setPointerCapture(e.pointerId); } catch { /* rien */ } });
vue.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || doigt.bas) suivre(e); });
const leve = (e) => { if (doigt.bas && doigt.depart) { if (Math.hypot(e.clientX - doigt.depart.x, e.clientY - doigt.depart.y) < 14) servir(0, .3); else servirGeste(.5); } doigt.bas = false; };
const servirGeste = (seuil) => { const c = lireGeste(); if (Math.hypot(c.gx, c.gy) > seuil) servir(borne(c.gx * .5, -1, 1), c.force, c.effet, c.cote); };
vue.addEventListener('pointerup', leve); vue.addEventListener('pointercancel', () => { doigt.bas = false; });
if(!embedded){addEventListener('pointerdown', reveiller); addEventListener('touchend', reveiller);}
const touches = new Set();
if(!embedded){addEventListener('keydown', (e) => { if (ecran) return; touches.add(e.key); if (e.key === ' ') { e.preventDefault(); servir(0, .4); } if (e.key === 'Escape' || e.key === 'p') mettrePause(); }); addEventListener('keyup', (e) => touches.delete(e.key));}
function servir(x, f, effet = 0, cote = 0) { if (match && !pause && mode.type !== 'demo' && match.phase === 'service' && match.qui === 0 && match.t > .35) match.monCoup({ x, force: f, effet, cote }); }
// Le geste devient force et effet : haut = lifté, bas = coupé, côté = effet latéral.
function lireGeste() {
  const [gx, gy] = geste(), haut = Math.max(0, gy), bas = Math.max(0, -gy);
  return { gx, gy, force: bas > .6 ? .22 : borne((Math.hypot(gx * .6, haut) - .25) / 2.6, .08, 1), effet: bas > .6 ? -borne(bas / 2, .3, 1) : borne(haut / 2.4, 0, 1) * .85, cote: Math.abs(gx) > .45 ? borne(gx / 1.8, -1, 1) : 0 };
}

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
    if (doigt.trace.length > 2 && geste()[1] > .75) servirGeste(.75);
  }
  match.moiX = but.x; const p = match.p;
  if (vient && match.attend === 'pris' && p.z >= a.z - .03 && p.z < a.z + .4) {
    const dx = p.x - but.x, dy = (p.y - but.y) * .45, r = rayonFrappe(), q = Math.hypot(dx, dy) / r;
    if (q < 1) {
      if (bot) { match.monCoup({ x: Math.random() * 1.8 - .9, force: Math.random() * .6, effet: Math.random() * 1.3 - .5, cote: Math.random() < .3 ? Math.random() * 1.6 - .8 : 0, qualite: 1 }); visBot = (Math.random() - .5) * .22; }
      else {
        const c = lireGeste(), smash = c.force > .6 && p.y > 1.12;
        // Sur un smash, l'effet vient de l'endroit où la balle touche la palette.
        match.monCoup({ x: borne(c.gx * .5 + dx / r * .5 - p.x * .35, -1, 1), force: c.force, effet: c.effet, cote: borne(c.cote + (smash ? dx / r * .7 : 0), -1, 1), qualite: 1 - q * q * .8 });
      }
    }
  }
  frappeT = Math.max(0, frappeT - dt); const c = Math.sin(frappeT / .16 * Math.PI);
  main.position.set(but.x, but.y + c * .1, zPal + .05 - c * .3); main.rotation.set(-.35 - c * .5, borne(-but.x * .3, -.4, .4), borne(-but.x * .75, -.95, .95), 'ZYX');
}

// ---------- Casque ----------
const manettes = [0, 1].map((i) => {
  const c = embedded?new T.Group():R.xr.getController(i), g = embedded?new T.Group():R.xr.getControllerGrip(i); socle.add(c, g);
  const l = new T.Mesh(new T.CylinderGeometry(.003, .003, 1, 6), new T.MeshBasicMaterial({ color: '#ffd23f' })); l.geometry.translate(0, .5, 0); l.rotation.x = -Math.PI / 2; l.visible = false; c.add(l);
  const m = { c, g, l, cote: '', source: null, bouton: false };
  c.addEventListener('connected', (e) => { m.source = e.data; m.cote = e.data.handedness; }); c.addEventListener('disconnected', () => { m.source = null; });
  c.addEventListener('selectstart', () => selection(m));
  c.addEventListener('squeezestart', () => serrer(m));
  return m;
});
function selection(m){reveiller();const uv=pointer(m);if(uv)cliquer(uv);else lancerBalle(m)}
function serrer(m){if(m.cote&&m.cote!=='none'&&m.cote!==S.opt.main){S.opt.main=m.cote;garderReglages();frais=false}}
const rm = new T.Matrix4(), base = new T.Matrix4().makeBasis(new T.Vector3(0, -1, 0), new T.Vector3(0, 0, -1), new T.Vector3(1, 0, 0)), inc = new T.Matrix4();
function pointer(m) { if (!panneau.visible || !m.source) return null; m.c.updateWorldMatrix(true,false); panneau.updateWorldMatrix(true,false); rm.extractRotation(m.c.matrixWorld); rayon.ray.origin.setFromMatrixPosition(m.c.matrixWorld); rayon.ray.direction.set(0, 0, -1).applyMatrix4(rm); const h = rayon.intersectObject(panneau)[0]; m.l.scale.y = h ? h.distance : 1.5; return h?.uv || null; }
async function entrerVR() {
  try { session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'hand-tracking'] }); await R.xr.setSession(session); }
  catch { conseil('Le casque n’a pas répondu. Vérifie qu’il est allumé et réessaie.', 6); }
}
if(!embedded){R.xr.addEventListener('sessionstart', () => { W.ombres(false); R.xr.setFoveation?.(.8); cam.clearViewOffset(); reveiller(); if (match) match.vr = true; frais = false; tailles(); if (ecran) (ecran.classe === 'accueil' ? accueil() : montrer(ecran)); });
R.xr.addEventListener('sessionend', () => { W.ombres(true); session = null; socle.position.set(0, 0, 0); if (match) match.vr = false; manettes.forEach((m) => { m.l.visible = false; }); annonce3d.visible = false; tailles(); if (mode.type !== 'demo' && !ecran) { cadrer(); mettrePause(); } else if (ecran?.classe === 'accueil') accueil(); else if (ecran) montrer(ecran); });}
const pm = new T.Vector3(), n0 = new T.Vector3(), vp = new T.Vector3(), loc = new T.Vector3(), qm = new T.Quaternion(), qi = new T.Quaternion(), pa = new T.Vector3(), qa = new T.Quaternion(), bA = new T.Vector3(), tp = new T.Vector3();
// Les dernières positions de la palette et de la main libre : la vitesse du point touché vient de là, poignet compris.
const passePal = [], passeMain = []; let frais = false, delaiVR = 0, horlogeVR = 0;
const libre = () => manettes.find((m) => m.source && m.cote !== S.opt.main && m.source.gripSpace);
function lancerBalle(m) {
  if (!match || pause || panneau.visible || m !== libre() || match.phase !== 'service' || match.qui !== 0 || match.lance || S.opt.aide === 0) return;
  const a = passeMain[0], b = passeMain.at(-1), t = b && a ? b.t - a.t : 0; // un lancer d'au moins 25 cm, comme au vrai jeu
  match.lancer(t > 0 ? { x: borne((b.p.x - a.p.x) / t, -1, 1), y: borne((b.p.y - a.p.y) / t, 2.3, 5), z: borne((b.p.z - a.p.z) / t, -1, 1) } : { x: 0, y: 2.3, z: 0 }); pulse(m, .3);
}
function jouerVR(dt) {
  const o = S.opt; horlogeVR += dt; placer();
  for (const m of manettes) {
    const gp = m.source?.gamepad; if (gp) { const ax = gp.axes, x = ax[2] ?? ax[0] ?? 0, y = ax[3] ?? ax[1] ?? 0; if (Math.abs(x) > .25) o.vx = borne(o.vx + x * dt * .7, -1.2, 1.2); if (Math.abs(y) > .25) o.vz = borne(o.vz + y * dt * .7, -.5, 1.5); const b = !!(gp.buttons[4]?.pressed || gp.buttons[5]?.pressed); if (b && !m.bouton) { garderReglages(); mettrePause(); } m.bouton = b; }
    m.l.visible = panneau.visible && !!m.source;
  }
  if (panneau.visible) { let uv = null; for (const m of manettes) uv = pointer(m) || uv; survoler(uv); }
  // La balle attend dans la main libre pour le service.
  const ml = libre(); match.enMain = !!ml && o.aide > 0;
  if (ml) { ml.g.updateWorldMatrix(true, false); tp.setFromMatrixPosition(ml.g.matrixWorld); passeMain.push({ p: tp.clone(), t: horlogeVR }); while (passeMain.length > 6) passeMain.shift(); if (match.enMain) match.tenir({ x: tp.x, y: tp.y + .06, z: tp.z - .03 }); }
  const mt = manettes.find((m) => m.source && m.cote === o.main) || manettes.find((m) => m.source); if (!mt) { frais = false; return; }
  mt.g.updateWorldMatrix(true, false);
  inc.makeRotationY(-o.angle * Math.PI / 180); rm.copy(mt.g.matrixWorld).multiply(inc).multiply(base); rm.decompose(pm, qm, vp); n0.set(0, 0, 1).applyQuaternion(qm);
  pm.add(vp.set(0, .135 * main.scale.x, 0).applyQuaternion(qm)); main.position.copy(pm); main.quaternion.copy(qm);
  if (!frais) { passePal.length = 0; frais = true; bA.copy(match.p); }
  const avant = passePal.at(-1); passePal.push({ p: pm.clone(), q: qm.clone(), t: horlogeVR }); while (passePal.length > 5) passePal.shift();
  match.moiX = pm.x; delaiVR -= dt; const b0 = loc.copy(bA); bA.copy(match.p); if (!avant || pause || delaiVR > 0) return;
  // La balle a-t-elle traversé la palette depuis la dernière image? On compare dans le repère de la palette.
  const d0 = tp.copy(b0).sub(avant.p).dot(vp.set(0, 0, 1).applyQuaternion(avant.q)); loc.copy(match.p).sub(pm); const d1 = loc.dot(n0);
  const pointX = loc.addScaledVector(n0, -d1), R0 = match.r, zone = .085 * match.palette.taille * main.scale.x / 1.12 + R0 * .6 + .035 * (1 - o.aide);
  if (pointX.length() > zone || !(d0 * d1 < 0 || Math.abs(d1) < R0 + .004)) return;
  const cote = d0 * d1 < 0 ? Math.sign(d0) : Math.sign(d1) || 1; n0.multiplyScalar(cote);
  // Vitesse du point exact du caoutchouc touché, avec le coup de poignet.
  const vieux = passePal[0], ecoule = horlogeVR - vieux.t; if (ecoule <= 0) return;
  pa.copy(pointX).applyQuaternion(qi.copy(qm).invert()); tp.copy(pa).applyQuaternion(qa.copy(vieux.q)).add(vieux.p); vp.copy(pointX).add(pm).sub(tp).divideScalar(ecoule);
  const force = borne((vp.length() - .5) / 6, 0, 1), service = match.phase === 'service' && match.qui === 0;
  if (service && o.aide === 0) { if (vp.z > -.35 || match.t < .3) return; match.monCoup({ x: borne(vp.x / -vp.z, -1, 1), force, effet: borne(vp.y / 4, -1, 1), cote: borne(vp.x / 5, -1, 1) }); delaiVR = .25; return pulse(mt, .5); }
  if (service ? match.t < .3 || (match.enMain && !match.lance) : match.phase !== 'jeu' || !match.versMoi || match.attend !== 'pris') return;
  // Contact réel : la balle repart selon l'angle, la vitesse et le frottement du caoutchouc, avec la rotation qu'elle avait déjà.
  const c = caoutchouc(match.palette), v = { ...match.v }, w = { ...match.w }; if (!choc(v, w, n0, vp, R0, c.e, c.mu, c.grip)) return;
  tp.copy(pm).add(pointX).addScaledVector(n0, R0 + .006); match.p.x = tp.x; match.p.y = tp.y; match.p.z = tp.z; bA.copy(match.p); delaiVR = .25; pulse(mt, .3 + force * .7);
  const A = service ? 0 : 1 - o.aide;
  if (A > 0 && v.z < -.8) { // coup de pouce : on rapproche la trajectoire de la table, sans toucher à la rotation
    const pente = borne(v.x / -v.z, -2, 2); let tx = match.p.x + pente * (match.p.z + .95); tx = Math.abs(tx) < 1.25 ? tx * .52 : Math.sign(tx) * (Math.abs(tx) < 1.8 ? .66 : .95);
    const u = match.viser(tx, -lerp(.72, 1.08, force), borne((match.p.z + .95) / Math.hypot(v.x, v.z), .24, .66), w); for (const k of ['x', 'y', 'z']) v[k] = lerp(v[k], u[k], A);
  }
  match.coupLibre(v, w, force);
}
function pulse(m, f) { try { m.source?.gamepad?.hapticActuators?.[0]?.pulse(f, 45); } catch { /* rien */ } }

// ---------- Boucle ----------
let avant = 0, tourne = 0; const oeil = new T.Vector3(), qRot = new T.Quaternion(), axe = new T.Vector3();
function image(t) {
  const dt = Math.min(.05, (t - avant) / 1000 || .016); avant = t; const vr = enVR(); tourne += dt;
  if (match) {
    if (!pause) { if (vr) { match.pas(dt); jouerVR(dt); if (mode.type === 'demo') autoVR(); } else { jouerDoigt(dt); if (match) match.pas(dt); } } else if (vr) jouerVR(dt);
  }
  if (match) {
    const { p, lui } = match, vis = match.phase !== 'fini' && p.y > -1; laBalle.visible = vis; laBalle.position.set(p.x, p.y, p.z);
    const gros = match.balle.id === 'ping' && !vr ? 1.35 : 1; laBalle.scale.setScalar(gros);
    // La vraie rotation, ralentie à l'affichage : à 60 tours par seconde, l'œil n'y verrait rien.
    if (match.phase !== 'service' || match.lance) { const { w } = match, k = Math.hypot(w.x, w.y, w.z); if (k > .1) laBalle.quaternion.premultiply(qRot.setFromAxisAngle(axe.set(w.x / k, w.y / k, w.z / k), Math.min(k * .11, 34) * dt)); }
    else laBalle.quaternion.setFromAxisAngle(axe.set(0, 1, 0), tourne);
    if (match.meche && match.phase === 'jeu') { laBalle.scale.setScalar(gros + Math.max(0, Math.sin(tourne * (match.meche < 2 ? 34 : 12))) * .22); vibre -= dt; if (vibre <= 0) { son.tic(); vibre = match.meche < 2 ? .13 : .45; } }
    W.tracer(p, match.r, match.phase === 'jeu'); const sur = Math.abs(p.x) < DW && Math.abs(p.z) < DL && p.y > H - .05; W.ombreBalle.visible = vis; W.ombreBalle.position.set(p.x, sur ? H + .003 : .006, p.z); W.ombreBalle.scale.setScalar(match.r * (1.15 + Math.max(0, p.y - (sur ? H : 0)) * .5));
    const rb = match.arrivee?.rebond; W.cible.visible = !!(S.opt.repere && mode.type !== 'demo' && match.versMoi && rb && match.attend !== 'pris'); if (rb) { W.cible.position.x = rb.x; W.cible.position.z = rb.z; }
    if (match.folie === 'filet') W.hauteurFilet(match.filet);
    if (match.duel) copain.pose(() => { const s = match.phase === 'service' && match.qui === 0; return [vr ? borne(cam.position.x, -1.6, 1.6) : match.moiX, main.position.x, main.position.y, main.position.z, ...(s ? [p.x, p.y, p.z] : [])]; });
    eux.maj(dt, lui.x, lui.vx, lui.mx, lui.my, lui.mz); main.visible = !(vr && panneau.visible);
    W.tableau.visible = vr && mode.type !== 'demo' && !ecran;
  }
  annonceT -= dt; if (annonceT < 0) $('#annonce').classList.remove('va'); annonce3d.visible = vr && annonceT > 0 && !panneau.visible; if (effetT > 0 && (effetT -= dt) <= 0) $('#effet').hidden = true; if (conseilT > 0 && (conseilT -= dt) <= 0) $('#conseil').hidden = true;
  W.majMonde(dt);
  if (!vr) {
    if (ecran && mode.type === 'demo') { const a = Math.sin(tourne * .13) * .75 + .55, d = innerWidth < innerHeight ? 5 : 4.1; cam.position.set(Math.sin(a) * d * .62, 2.15, Math.cos(a) * d * .8); cam.lookAt(0, .95, -.35); }
    else { oeil.set(but.x * .22, 1.34 + distance * .34, 1.5 + distance); cam.position.lerp(oeil, ecran ? 1 : Math.min(1, dt * 6)); cam.lookAt(but.x * .08, .72, -.35); }
    if (coince) return;
  }
  R.render(W.scene, cam);
}
function autoVR() { const a = match.arrivee; if (match.phase === 'service' && match.qui === 0 && match.t > .9) match.monCoup({ x: Math.random() - .5, force: .3, effet: 0 }); if (match.versMoi && a && match.attend === 'pris' && match.p.z >= a.z - .03) match.monCoup({ x: Math.random() * 1.6 - .8, force: .3, effet: .2 }); }

let demarre = false; const compteLu = compte.ouvrir().then(() => { if (demarre && ecran?.classe === 'accueil') accueil(); });
const fontReady=embedded&&typeof FontFace!=='undefined'?Promise.all([['Bowlby One','titre','400'],['Barlow','barlow-600','600'],['Barlow','barlow-700','700']].map(async ([name,file,weight])=>{try{const font=await new FontFace(name,`url(/jeux/smash-50/${file}.woff2)`,{weight}).load();document.fonts.add(font)}catch{}})):Promise.resolve();
const polices = fontReady.then(()=>Promise.all(['40px "Bowlby One"', '600 20px Barlow', '700 20px Barlow'].map((f) => document.fonts.load(f, 'Aé50$')))).catch(() => {});
const ready=Promise.all([Promise.race([polices, new Promise((r) => setTimeout(r, 2500))]), Promise.race([compteLu, new Promise((r) => setTimeout(r, 6000))])]).then(() => { demarre = true; W.poserTable(TABLES[S.eq.tab] || TABLES[0]); if (copain.reprendre()) { demo(); salleAmi(); } else accueil(); $('#charge')?.remove(); if(!embedded)R.setAnimationLoop(image); });
if(!embedded){navigator.xr?.isSessionSupported?.('immersive-vr').then((ok) => { vrPossible = ok; if (ok && ecran?.classe === 'accueil') accueil(); }).catch(() => {});
// On arrive du Salon VR sans quitter la réalité virtuelle : le casque nous rend la main ici.
navigator.xr?.addEventListener?.('sessiongranted', () => { const t = setInterval(() => { if (demarre) { clearInterval(t); if (!enVR()) entrerVR().then(() => { if (ecran?.duel) copain.pret(); }); } }, 100); });
}
// Bind only to the studio's existing session; never acquire, end, or reparent its controllers.
function placer(){const o=S.opt;if(!embedded){socle.position.set(o.vx,o.vy,DL+.62+o.vz);return}if(!anchor)return;socle.rotation.y=anchor.yaw;socle.position.set(o.vx-anchor.x,anchor.y+o.vy,DL+.62+o.vz-anchor.z);socle.updateMatrixWorld(true)}
function suivreXR(frame){const space=R.xr.getReferenceSpace();if(!space)return false;const viewer=frame?.getViewerPose(space);if(!viewer)return false;
  if(!anchor){const p=viewer.transform.position,q=viewer.transform.orientation,v=new T.Vector3(0,0,-1).applyQuaternion(new T.Quaternion(q.x,q.y,q.z,q.w));const yaw=Math.atan2(v.x,-v.z);const h=new T.Vector3(p.x,0,p.z).applyAxisAngle(new T.Vector3(0,1,0),yaw);anchor={yaw,x:h.x,z:h.z,y:1.6-p.y};}
  const f=floor&&frame.getPose(floor,space);if(f)anchor.y=-f.transform.position.y;placer();
  const sources=Array.from(host.session.inputSources||[]).filter(x=>x.gripSpace&&x.targetRaySpace);
  manettes.forEach((m,i)=>{const source=sources.find(x=>x.handedness===(i?'right':'left'));const grip=source&&frame.getPose(source.gripSpace,space),ray=source&&frame.getPose(source.targetRaySpace,space);if(!grip||!ray){if(m.source)frais=false;m.source=null;m.l.visible=false;return}if(m.source!==source){frais=false;passeMain.length=0;m.bouton=false}m.source=source;m.cote=source.handedness;for(const [o,p] of [[m.c,ray],[m.g,grip]]){const v=p.transform.position,q=p.transform.orientation;o.position.set(v.x,v.y,v.z);o.quaternion.set(q.x,q.y,q.z,q.w);o.updateWorldMatrix(true,false)}});return true;
}
function detach(){generation++;if(!active)return;active=false;cleanup.splice(0).forEach(f=>f());copain.fermer?.();compte.envoyer(true);garderReglages();if(R&&oldFoveation!==undefined)R.xr.setFoveation?.(oldFoveation);host=null;R=null;floor=null;anchor=null;manettes.forEach(m=>{m.source=null;m.l.visible=false});frais=false;passePal.length=0;passeMain.length=0;match=null;mode={type:'demo'};pause=false;ecran=null;}
async function attach({host:h,duo,onExit:sortie}){detach();const g=++generation;await ready;if(g!==generation)return false;host=h;R=h.renderer;onExit=sortie;active=true;anchor=null;floor=null;avant=0;oldFoveation=R.xr.getFoveation?.();R.xr.setFoveation?.(.8);W.ombres(false);cam.clearViewOffset();copain=salonAmi(duo,callbacks,()=>onExit());
  const listen=(target,type,fn)=>{target?.addEventListener?.(type,fn);cleanup.push(()=>target?.removeEventListener?.(type,fn))};
  for(const [type,fn] of [['selectstart',selection],['squeezestart',serrer]])listen(host.session,type,e=>{if(!active)return;const m=manettes.find(x=>x.source===e.inputSource);if(m)fn(m)});
  listen(R.xr.getReferenceSpace(),'reset',()=>{anchor=null;frais=false});
  h.session.requestReferenceSpace?.('local-floor').then(f=>{if(active&&g===generation)floor=f}).catch(()=>{});
  W.poserTable(TABLES[S.eq.tab]||TABLES[0]);accueil();if(copain.ensemble())salleAmi();compte.rafraichir();return true;
}
function frame(t,fr){if(active&&suivreXR(fr)){copain.tick?.();if(!avant)avant=t-16;image(t)}}
function suspend(){if(!active)return;frais=false;avant=0;passePal.length=0;passeMain.length=0;if(mode.type!=='duel')mettrePause();compte.envoyer(true)}
// The original debugging interface is also useful for regression tests.
return { compte, get copain(){return copain}, attach, detach, frame, suspend, ready, salleAmi, get match() { return match; }, get S() { return S; }, get mode() { return mode; }, get ecran() { return ecran; }, commencer, montrer, accueil, circuits, classement, magasin, arcade, reglages, aide, defi, jouerArcade, main, get R(){return R}, scene: W.scene, peindre, panneau, monde: W, cam };

}
