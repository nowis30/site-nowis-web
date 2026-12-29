// Moteur du match : balle, règles et adversaire. Aucun affichage ici, donc testable tout seul.
// Unités réelles : mètres, secondes, radians par seconde. Moi : côté z positif. Adversaire : côté z négatif.
import { BALLE } from './data.js';

export const DL = 1.37, DW = .7625, H = .76, FILET = .1525, G = 9.81;
const lerp = (a, b, t) => a + (b - a) * t;
const borne = (v, a, b) => Math.max(a, Math.min(b, v));
export const V = (x = 0, y = 0, z = 0) => ({ x, y, z });
// Rotation maximale au doigt : environ 65 tours par seconde, comme un très bon joueur.
export const TOURS = 410;

export function chanceVictoire(a, b) { return 1 / (1 + Math.exp((b - a) * .22)); }

// ---------- Physique ----------
// Air : une balle de 2,7 g et 40 mm. La traînée freine; l'effet Magnus pousse la balle qui tourne.
const AIR = .5 * 1.2 * Math.PI * .02 * .02 / .0027, TRAINEE = .47;
export function forces(a, v, w, r, g, air = 1) {
  const n = Math.hypot(v.x, v.y, v.z), t = Math.hypot(w.x, w.y, w.z) * r; a.x = 0; a.y = -g; a.z = 0;
  if (n < .01) return a;
  const d = AIR * air * TRAINEE * n; a.x -= d * v.x; a.y -= d * v.y; a.z -= d * v.z;
  if (t > .02) { // portance d'une balle de ping-pong selon le rapport entre rotation et vitesse
    const cx = w.y * v.z - w.z * v.y, cy = w.z * v.x - w.x * v.z, cz = w.x * v.y - w.y * v.x, l = Math.hypot(cx, cy, cz);
    if (l > 1e-6) { const k = AIR * air * n * n / (2.02 + .98 * n / t) / l; a.x += k * cx; a.y += k * cy; a.z += k * cz; }
  }
  return a;
}
// Contact de la balle avec une surface (table ou caoutchouc). n : normale qui va de la surface vers la balle, vs : vitesse de la surface.
// e : rebond · mu : friction · grip : part du frottement que le caoutchouc rend. Une balle creuse a une inertie de 2/3 m r².
export function choc(v, w, n, vs, r, e, mu, grip = 0) {
  const rx = v.x - vs.x, ry = v.y - vs.y, rz = v.z - vs.z, un = rx * n.x + ry * n.y + rz * n.z;
  if (un >= 0) return false;
  // Vitesse du point de la balle qui touche : translation le long de la surface + rotation.
  const ux = rx - un * n.x - r * (w.y * n.z - w.z * n.y), uy = ry - un * n.y - r * (w.z * n.x - w.x * n.z), uz = rz - un * n.z - r * (w.x * n.y - w.y * n.x);
  const u = Math.hypot(ux, uy, uz), k = u > 1e-6 ? Math.min(.4 * (1 + grip), mu * (1 + e) * -un / u) : 0;
  const dx = -k * ux, dy = -k * uy, dz = -k * uz, q = -1.5 / r;
  v.x += dx - (1 + e) * un * n.x; v.y += dy - (1 + e) * un * n.y; v.z += dz - (1 + e) * un * n.z;
  w.x += q * (n.y * dz - n.z * dy); w.y += q * (n.z * dx - n.x * dz); w.z += q * (n.x * dy - n.y * dx);
  return true;
}
const HAUT = V(0, 1, 0), FIXE = V();
// Le caoutchouc selon la palette : la vitesse vient du bois, l'effet vient de l'adhérence.
export const caoutchouc = (p) => ({ e: lerp(.70, .88, p.vit), mu: lerp(.45, 1.5, p.eff), grip: lerp(.05, .6, p.eff) });

export class Match {
  // opt : { niveau, style, cible, palette, tempoSoulier, allure, balle, vr, premier, alea, sur }
  constructor(opt) {
    Object.assign(this, { cible: 7, style: 'equi', palette: { vit: .3, ctl: .5, eff: .3, taille: 1 }, tempoSoulier: 0, allure: 1, balle: BALLE, vr: false, alea: Math.random, sur: () => {} }, opt);
    this.s = (this.niveau - 1) / 49;
    this.score = [0, 0];
    this.premier = opt.premier ?? 0;
    this.p = V(); this.v = V(); this.w = V(); this.a = V();
    this.lui = { x: 0, vx: 0, mx: 0, my: 1, mz: -1.6 };
    this.folie = null; this.temps = 0; this.coups = 0; this.gagnant = null; this.meilleur = 0;
    this.prochainPoint();
  }
  // Les longs échanges s'accélèrent un peu.
  get ardeur() { return this.allure * (1 + Math.min(.45, Math.max(0, this.coups - 6) * .022)); }
  // Au casque, le temps est toujours réel : la gravité et la rotation sont les vraies. Seul l'adversaire frappe plus ou moins fort.
  // Au doigt, un léger ralenti laisse le temps de réagir.
  get tempo() { return this.vr || this.duel ? 1 : lerp(.74, 1, this.s) * this.ardeur; }
  get r() { return this.balle.r; }
  get filet() { return FILET + (this.folie === 'filet' ? .11 * (1 + Math.sin(this.temps * 2.2)) : 0); }
  get gravite() { return G * (this.folie === 'lune' ? .5 : 1); }
  get serveur() {
    const n = this.score[0] + this.score[1], egal = Math.min(...this.score) >= this.cible - 1;
    return (this.premier + (egal ? n : Math.floor(n / 2))) % 2;
  }
  prochainPoint() {
    this.coups = 0; this.versMoi = false; this.plan = null; this.meche = 0; this.arrivee = null; this.lance = false;
    this.phase = 'service'; this.t = 0; this.qui = this.serveur;
    this.p = this.qui === 0 ? V(.18, .98, 1.5) : V(.15, .98, -1.55);
    this.v = V(); this.w = V(); this.sur('service', { qui: this.qui });
  }
  accel() {
    forces(this.a, this.v, this.w, this.r, this.gravite, this.balle.air ?? 1);
    if (this.folie === 'vent') this.a.x += 1.3 * Math.sin(this.temps * .7);
  }
  // Rotation vue par celui qui frappe : dessus > 0 lifté, < 0 coupé; cote > 0 : palette passée vers +x.
  rotation(qui, dessus, cote) { const s = qui === 0 ? -1 : 1; return V(s * dessus * TOURS, -s * cote * TOURS * .85, 0); }
  // Effet de la balle dans le sens où elle voyage, entre -1 et 1 environ.
  get effetBalle() { const s = this.v.z < 0 ? -1 : 1; return { dessus: s * this.w.x / TOURS, cote: -s * this.w.y / (TOURS * .85) }; }
  // Simule un essai sans toucher au vrai match.
  essayer(v, w, fn) {
    const g = [this.p, this.v, this.w, this.a]; this.p = { ...g[0] }; this.v = { ...v }; this.w = { ...w }; this.a = V();
    const res = fn(); [this.p, this.v, this.w, this.a] = g; return res;
  }
  // Vitesse pour que la balle qui tourne à w touche la table en (tx, tz) après environ T secondes, au-dessus du filet.
  // On tire, on regarde où ça tombe, on corrige : la vraie trajectoire n'a pas de formule simple.
  viser(tx, tz, T, w, marge = .035) {
    const { p } = this, y = H + this.r, g = this.gravite; let v = null;
    for (let t = T; t < 1.9; t += .03) {
      v ||= V((tx - p.x) / t, (y - p.y) / t + g * t / 2, (tz - p.z) / t); let dessus = 9;
      for (let i = 0; i < 6; i++) {
        const f = this.essayer(v, w, () => {
          let h = 9; const n = Math.max(1, Math.round(t * 240)), dt = t / n;
          for (let k = 0; k < n; k++) { const z0 = this.p.z; this.accel(); this.vole(dt); if (z0 * this.p.z <= 0 && z0) h = this.p.y; }
          return { x: this.p.x, y: this.p.y, z: this.p.z, h };
        });
        const ex = tx - f.x, ey = y - f.y, ez = tz - f.z; dessus = f.h; v.x += ex / t; v.y += ey / t; v.z += ez / t;
        if (Math.abs(ex) + Math.abs(ey) + Math.abs(ez) < .004) break;
      }
      if (dessus > H + this.filet + this.r + marge) return v;
      const u = t + .03; v = V((tx - p.x) / u, (y - p.y) / u + g * u / 2, (tz - p.z) / u);
    }
    return v;
  }
  // Service : un rebond chez soi, puis un chez l'autre.
  viserService(tx, tz, sens, w = V()) {
    let bon = null, cout = 1e9;
    for (const vy of [-.5, -1, -1.5, 0, .6, -2.1, 1.2, 2, -3]) {
      let vz = -3.2 * sens, vx = (tx - this.p.x) * 1.4;
      for (let i = 0; i < 9; i++) {
        const f = this.essayer(V(vx, vy, vz), w, () => {
          let n = 0, h = 9, z1 = 0;
          for (let k = 0; k < 480; k++) {
            const z0 = this.p.z, ev = this.avance(1 / 240, true, true);
            if (z0 * this.p.z < 0) h = n ? this.p.y : 0;
            if (ev === 'table' && ++n === 1) z1 = this.p.z; else if (n === 2 || this.p.y < H - .1) break;
          }
          return { n, h, z1, x: this.p.x, z: this.p.z };
        });
        const ez = tz - f.z, ex = tx - f.x;
        if (f.n === 2 && f.z1 * sens > .12 && f.h > H + this.filet + this.r + .015 && -f.z * sens < DL - .05 && f.z * sens < -.2) { const c = Math.abs(ez) + Math.abs(ex) + (f.h - H - this.filet) * .5; if (c < cout) { cout = c; bon = V(vx, vy, vz); } }
        vz += borne(ez * 1.3, -1, 1); vx += borne(ex * 1.3, -1, 1);
      }
      if (cout < .12) break;
    }
    return bon || this.viser(tx, tz, .8, w);
  }
  frappe(qui, v, info = {}) {
    this.v = v; this.w = info.w || V(); this.phase = 'jeu'; this.qui = qui; this.coups++; this.lance = false;
    this.attend = info.service ? 'chezSoi' : 'autre'; this.versMoi = qui === 1;
    this.a_fast = this.balle.accel ? 1 + Math.min(.35, this.coups * .025) : 1;
    if (this.balle.meche && this.coups === 1) this.meche = 5 + this.alea() * 7;
    this.sur('frappe', { qui, ...this.effetBalle, ...info });
    this.prevoir();
  }
  // Où et quand la balle sera bonne à frapper par celui qui la reçoit.
  prevoir() {
    const sens = this.qui === 0 ? -1 : 1, ligne = 1.5;
    this.arrivee = this.essayer(this.v, this.w, () => {
      let attend = this.attend, t = 0, rebond = null, prise = null, dernier = null;
      for (; t < 4; t += 1 / 160) {
        const ev = this.avance(1 / 160, true);
        if (ev === 'table') {
          const chez = Math.sign(this.p.z) === sens;
          if (attend === 'chezSoi') { if (chez) break; attend = 'autre'; }
          else if (attend === 'autre') { if (!chez) break; attend = 'pris'; rebond = { ...this.p, t }; }
          else { prise = dernier; break; }
        }
        if (attend === 'pris') {
          dernier = { ...this.p, t, vit: Math.hypot(this.v.x, this.v.z) };
          if (this.p.z * sens >= ligne || (this.v.y < 0 && this.p.y < .9)) { prise = dernier; break; }
        }
        if (this.p.y < .3) break;
      }
      return prise && { ...prise, rebond, quand: this.temps + prise.t };
    });
    if (this.qui === 0) this.planifier();
  }
  planifier() {
    if (this.duel) { this.plan = null; return; }
    const a = this.arrivee, s = this.s;
    if (!a) { this.plan = null; return; }
    const vite = lerp(1.1, 4.7, s), reac = lerp(.34, .06, s), bras = .3;
    const dist = Math.max(0, Math.abs(a.x - this.lui.x) - bras);
    const effort = dist / Math.max(.05, a.t - reac) / vite;
    this.plan = { ...a, vite, depart: this.temps + reac, effort, rate: effort > 1 };
  }
  vole(dt) {
    const { p, v, a } = this; v.x += a.x * dt; v.y += a.y * dt; v.z += a.z * dt;
    p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
  }
  // Avance la balle. Rend 'table', 'filet', 'sol' ou null.
  avance(dt, essai = false, sansFilet = false) {
    const { p, v, w } = this; this.accel(); const z0 = p.z, y0 = p.y; this.vole(dt);
    if (!sansFilet && z0 * p.z < 0 && Math.abs(p.x) < DW + .15) {
      const haut = H + this.filet, bas = p.y - this.r * .8;
      if (bas < haut && p.y > H - .02) {
        if (bas > haut - .022) { v.z *= .75; v.y = Math.max(v.y, .9); }
        else { p.z = z0; v.z *= -.08; v.x *= .3; v.y *= .2; }
        w.x *= .4; w.y *= .4; w.z *= .4;
        if (!essai) this.sur('filet', { p });
        return 'filet';
      }
    }
    const sol = H + this.r;
    if (v.y < 0 && y0 >= sol - .012 && p.y <= sol && Math.abs(p.x) <= DW + this.r * .5 && Math.abs(p.z) <= DL + this.r * .5) {
      p.y = sol; choc(v, w, HAUT, FIXE, this.r, this.balle.e, this.folie === 'glace' ? .02 : .25);
      if (this.folie === 'glace') { v.x *= 1.15; v.z *= 1.15; }
      if (this.balle.fou && !essai) {
        const k = this.balle.fou;
        v.x += (this.alea() - .5) * k * 1.5; v.z *= 1 + (this.alea() - .5) * k * .22; v.y *= 1 + (this.alea() - .4) * k * .2;
      }
      if (this.balle.saut && !essai && this.alea() < .35) { v.y += .9; this.sur('saut', { p }); }
      return 'table';
    }
    return p.y < this.r ? 'sol' : null;
  }
  // ---------- Contre un ami ----------
  // Chacun est du côté z positif chez lui : ce que l'autre envoie se lit en faisant un demi-tour autour de la table.
  // Celui qui reçoit la balle décide s'il l'a eue; l'autre attend sa réponse.
  static tourner(o) { return { x: -o.x, y: o.y, z: -o.z }; }
  recevoirFrappe({ p, v, w, service, force, smash, score }) {
    if (this.phase === 'fini') return;
    if (this.phase === 'point') { this.gagnant = null; this.prochainPoint(); }
    if (Array.isArray(score)) this.score = [score[1], score[0]];
    Object.assign(this.p, Match.tourner(p)); this.frappe(1, Match.tourner(v), { service, force, smash, w: Match.tourner(w) });
  }
  recevoirPoint({ gagne, raison, coups, score }) {
    if (this.phase === 'service') this.phase = 'jeu';
    if (this.phase !== 'jeu') return;
    this.coups = coups; this.point(1 - gagne, raison, true);
    if (Array.isArray(score)) { this.score = [score[1], score[0]]; }
  }
  point(gagne, raison, recu = false) {
    if (this.phase !== 'jeu' || (this.duel && !recu && this.qui === 0)) return;
    this.phase = 'point'; this.t = 0; this.score[gagne]++; this.meilleur = Math.max(this.meilleur, this.coups);
    this.versMoi = false; this.plan = null; this.arrivee = null;
    const [a, b] = this.score;
    if (Math.max(a, b) >= this.cible && Math.abs(a - b) >= 2) this.gagnant = a > b ? 0 : 1;
    this.sur('point', { gagne, raison, coups: this.coups, recu });
  }
  // Coup au doigt. x vise (-1 à 1), force (0 à 1), effet (-1 coupé à 1 lifté), cote (-1 à 1), qualite (0 à 1).
  monCoup({ x, force, effet, cote = 0, qualite = 1 }) {
    const { vit, ctl, eff } = this.palette, al = this.alea, z = () => (al() + al() + al() - 1.5) / 1.5, m = lerp(.4, 1, eff);
    if (this.phase === 'service') {
      if (this.qui !== 0) return false;
      const w = this.rotation(0, effet * m * .5, cote * m * .7);
      this.frappe(0, this.viserService(borne(x, -1, 1) * .55, -lerp(.7, 1.05, force), 1, w), { service: true, force: .3, w });
      return true;
    }
    if (this.phase !== 'jeu' || !this.versMoi || this.attend !== 'pris') return false;
    const recu = this.effetBalle, haute = this.p.y > 1.12, smash = haute && force > .6;
    const flou = (1 - qualite) * lerp(.55, .22, ctl) + Math.max(0, force - lerp(.45, .85, ctl) - (smash ? .15 : 0)) * .55;
    // L'effet reçu fait dévier la balle si on ne répond pas avec le bon geste.
    const adresse = lerp(1, .45, ctl);
    let long = 0, devie = recu.cote * .26 * adresse;
    if (recu.dessus > .08) long = recu.dessus * (effet > .15 ? .06 : effet < -.15 ? .30 : .48) * adresse; // liftée : elle monte et sort
    const plonge = recu.dessus < -.05 ? -recu.dessus * (effet > .15 ? .05 : effet < -.15 ? .2 : 1) * adresse * 3.4 : 0; // coupée : elle plonge dans le filet
    if (cote * recu.cote < 0) devie *= .3; // geste contraire : effet annulé
    const tx = borne(x, -1.15, 1.15) * .62 + devie + z() * flou * .8;
    const tz = -lerp(.82, 1.08, force) - long + z() * flou * .75;
    const T = lerp(.62, lerp(.42, .26, vit), force) * (effet < -.2 ? 1.2 : 1) * (smash ? .85 : 1);
    const w = this.rotation(0, (smash ? effet * .25 : effet) * m, cote * m);
    const v = this.viser(tx, tz, T, w, .035 - flou * .09); v.y -= plonge;
    this.frappe(0, v, { force, w, smash });
    return true;
  }
  // Coup au casque : vitesse et rotation sorties du vrai contact.
  coupLibre(v, w, force) { this.frappe(0, v, { force, w, service: this.phase === 'service', smash: Math.hypot(v.x, v.y, v.z) > 11 }); }
  // Service au casque : la balle est dans la main libre, puis lancée.
  tenir(p) { if (this.phase === 'service' && this.qui === 0 && !this.lance) { Object.assign(this.p, p); this.v = V(); } }
  lancer(v) { if (this.phase === 'service' && this.qui === 0 && !this.lance) { this.lance = true; this.v = v; this.w = V(); } }
  coupAdverse() {
    const s = this.s, st = this.style, al = this.alea, pl = this.plan, a = this.arrivee, recu = this.effetBalle;
    let faute = lerp(.13, .016, s) + Math.max(0, pl.vit - lerp(3.6, 9, s)) * .11 + Math.min(1, pl.effort) ** 2 * lerp(.34, .10, s) + Math.min(1.4, Math.abs(recu.dessus) + Math.abs(recu.cote)) * lerp(.30, .045, s);
    if (st === 'mur') faute *= .6; if (st === 'attaque') faute *= 1.15;
    faute *= 1 + this.balle.fou * .3;
    faute += Math.max(0, this.coups - 8) * .012;
    this.p.x = a.x; this.p.y = Math.max(a.y, H + this.r + .02); this.p.z = a.z;
    const haute = a.y > 1.22 && s > .15, agr = lerp(.15, .9, s);
    let tx = (al() * 2 - 1) * lerp(.22, .6, s);
    if (al() < agr && this.moiX !== undefined) tx = -Math.sign(this.moiX || al() - .5) * lerp(.2, .64, s) * (.7 + al() * .3);
    let T = lerp(this.vr ? .88 : .80, .43, s) * (.92 + al() * .16) * (1 + this.tempoSoulier), dessus = lerp(.02, .55, s) * (.4 + al() * .6), cote = 0, tz = lerp(.75, 1.1, al() * (.4 + s * .6));
    if (this.vr) T /= this.ardeur;
    if (st === 'attaque') { T *= .88; dessus *= 1.35; } if (st === 'mur') { T *= 1.12; dessus *= .5; }
    if (st === 'lob' && al() < .55) { T = 1.05; tz = 1.15; dessus = s * .5; }
    if ((st === 'coupe' && al() < .75) || (st === 'roi' && al() < .3) || (st === 'equi' && al() < s * .25)) { dessus = -lerp(.22, .8, s); T *= 1.15; }
    if (st === 'effet' || (st === 'roi' && al() < .5)) cote = (al() < .5 ? -1 : 1) * lerp(.22, .8, s);
    if (haute) { T *= .74; dessus = .15; }
    const w = this.rotation(1, dessus, cote), info = { force: haute ? 1 : lerp(.2, .8, s), w, smash: haute };
    if (al() < faute) {
      const v = al() < .5 ? this.viser(tx, tz, .3, w, -.12 - al() * .06) : this.viser(tx * 1.2, DL + .25 + al() * .5, T, w);
      return this.frappe(1, v, { ...info, force: .5, faute: true });
    }
    this.frappe(1, this.viser(tx, tz, T, w), info);
  }
  serviceAdverse() {
    const s = this.s, al = this.alea, st = this.style; this.p.y = .98;
    const w = this.rotation(1, st === 'coupe' ? -lerp(.15, .55, s) : lerp(0, .3, s) * (al() < .5 ? 1 : -1), st === 'effet' || st === 'roi' ? (al() < .5 ? -1 : 1) * lerp(.2, .7, s) : 0);
    this.frappe(1, this.viserService((al() * 2 - 1) * lerp(.2, .55, s), lerp(.7, 1.05, al()), -1, w), { service: true, force: .3, w });
  }
  pas(dtReel) {
    const dt = Math.min(dtReel, .05) * this.tempo * (this.phase === 'jeu' ? this.a_fast || 1 : 1);
    this.t += dt; const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
    for (let i = 0; i < n; i++) this.petit(h);
    this.bougeAdversaire(dt);
  }
  petit(dt) {
    this.temps += dt;
    if (this.phase === 'service') {
      if (this.qui === 1 && this.duel) { const b = this.duel.balle; if (b) { this.p.x += (b.x - this.p.x) * .3; this.p.y += (b.y - this.p.y) * .3; this.p.z += (b.z - this.p.z) * .3; } }
      else if (this.qui === 1) {
        this.p.x = this.lui.x - .1; this.p.y = .98 + Math.max(0, Math.sin(borne((this.t - .7) / .55, 0, 1) * Math.PI)) * .3;
        if (this.t > 1.3) this.serviceAdverse();
      } else if (this.lance) { this.avance(dt, true); if (this.p.y < .45) this.lance = false; }
      else if (!this.enMain) this.p.y = .98 + Math.sin(this.t * 3) * .02;
      return;
    }
    if (this.phase === 'point') {
      if (this.p.y > this.r) { const e = this.avance(dt, true); if (e === 'sol') { this.p.y = this.r; this.v.y *= -.6; } }
      else { this.v.y = Math.abs(this.v.y) * .6; this.p.y = this.r + .001; }
      if (this.t > 1.7) { if (this.gagnant !== null) { this.phase = 'fini'; this.sur('fini', { gagnant: this.gagnant }); } else this.prochainPoint(); }
      return;
    }
    if (this.phase !== 'jeu') return;
    if (this.meche && (this.meche -= dt) <= 0) {
      this.sur('boum', { p: this.p }); const cote = this.p.z > 0 ? 1 : 0; this.p.y = -5; this.v = V();
      return this.point(cote, 'boum');
    }
    if (this.qui === 0 && this.plan && !this.plan.rate && this.attend === 'pris' && this.temps >= this.plan.quand) return this.coupAdverse();
    const ev = this.avance(dt), frappeur = this.qui, autre = 1 - frappeur, chezMoi = this.p.z > 0 ? 0 : 1;
    if (ev === 'table') {
      this.sur('rebond', { p: this.p, cote: chezMoi });
      if (this.attend === 'chezSoi') { if (chezMoi === frappeur) this.attend = 'autre'; else return this.point(autre, 'service'); }
      else if (this.attend === 'autre') {
        if (chezMoi !== autre) return this.point(autre, 'filet');
        this.attend = 'pris';
        if (this.balle.fou || this.balle.saut || this.folie === 'glace') this.prevoir();
      } else return this.point(frappeur, 'double');
    } else if (ev === 'filet') this.prevoir();
    if (this.p.y < .45 || Math.abs(this.p.z) > 4) this.point(this.attend === 'pris' ? frappeur : autre, this.attend === 'pris' ? 'rate' : 'dehors');
  }
  bougeAdversaire(dt) {
    if (this.duel) { // l'ami : sa tête et sa vraie palette
      const l = this.lui, d = this.duel, k = 1 - Math.exp(-dt * 18), x0 = l.x; l.x += (d.x - l.x) * k; l.vx = lerp(l.vx, dt ? (l.x - x0) / dt : 0, .2);
      l.mx += (d.mx - l.mx) * k; l.my += (d.my - l.my) * k; l.mz += (d.mz - l.mz) * k; return;
    }
    const l = this.lui, pl = this.plan; let but = 0, vite = lerp(1, 2.6, this.s);
    if (pl && this.phase === 'jeu') { but = this.temps >= pl.depart ? pl.x : l.x; vite = pl.vite; }
    const d = but - l.x, bras = pl ? .18 : 0;
    const x0 = l.x;
    if (Math.abs(d) > bras) l.x += Math.sign(d) * Math.min(Math.abs(d) - bras, vite * dt);
    l.vx = lerp(l.vx, dt ? (l.x - x0) / dt : 0, .2);
    // La palette adverse suit le point de frappe.
    const k = 1 - Math.exp(-dt * 11);
    let mx = l.x - .24, my = 1.0, mz = -1.62;
    if (pl && this.phase === 'jeu') { mx = borne(pl.x, l.x - .62, l.x + .62); my = pl.y; mz = pl.z - .04 - Math.max(0, pl.quand - this.temps) * .5; }
    l.mx += (mx - l.mx) * k; l.my += (my - l.my) * k; l.mz += (mz - l.mz) * k;
  }
}

// ---------- Pyramide ----------
export function creerPyramide(t, joueurs, battus, alea = Math.random) {
  const dispo = joueurs.filter((j) => j.niveau >= t.de && j.niveau <= t.a);
  // Les joueurs encore jamais battus passent en premier; le plus fort est toujours invité.
  const tri = dispo.map((j) => ({ n: j.niveau, k: (battus.includes(j.niveau) ? 1 : 0) + alea() * .9 - (j.niveau === t.a ? 9 : 0) })).sort((a, b) => a.k - b.k).slice(0, t.taille - 1).map((o) => o.n);
  tri.sort((a, b) => a - b);
  // Moi à la première place, le plus fort à l'autre bout, un adversaire faible pour commencer.
  const plusFort = tri.pop(), premier = tri.splice(Math.floor(alea() * Math.min(2, tri.length)), 1)[0];
  for (let i = tri.length - 1; i > 0; i--) { const j = Math.floor(alea() * (i + 1)); [tri[i], tri[j]] = [tri[j], tri[i]]; }
  return { id: t.id, rondes: [[0, premier, ...tri, plusFort]], fini: false };
}
export const monAdversaire = (py) => { const r = py.rondes.at(-1), i = r.indexOf(0); return i < 0 || r.length < 2 ? null : r[i ^ 1]; };
export function finDeRonde(py, gagne, alea = Math.random) {
  const r = py.rondes.at(-1), suite = [];
  for (let i = 0; i < r.length; i += 2) {
    const [a, b] = [r[i], r[i + 1]];
    if (a === 0 || b === 0) suite.push(gagne ? 0 : a || b);
    else suite.push(alea() < chanceVictoire(a, b) ? a : b);
  }
  py.rondes.push(suite);
  if (!gagne) { while (py.rondes.at(-1).length > 1) { const q = py.rondes.at(-1), s = []; for (let i = 0; i < q.length; i += 2) s.push(alea() < chanceVictoire(q[i], q[i + 1]) ? q[i] : q[i + 1]); py.rondes.push(s); } }
  py.fini = py.rondes.at(-1).length === 1;
  return py;
}
export const nomRonde = (n) => ({ 16: 'Huitième de finale', 8: 'Quart de finale', 4: 'Demi-finale', 2: 'Finale', 1: 'Champion' })[n];
export const cibleRonde = (n) => ({ 16: 5, 8: 5, 4: 7, 2: 11 })[n];
// Une partie de la bourse à chaque ronde gagnée, le gros lot en finale.
export const gainRonde = (bourse, n) => Math.round(bourse * ({ 16: .05, 8: .1, 4: .22, 2: 1 })[n] / 5) * 5;
