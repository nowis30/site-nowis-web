// Moteur du match : balle, règles et adversaire. Aucun affichage ici, donc testable tout seul.
// Unités : mètres et secondes. Moi : côté z positif. Adversaire : côté z négatif.
import { BALLE } from './data.js';

export const DL = 1.37, DW = .7625, H = .76, FILET = .1525, G = 9.81;
const lerp = (a, b, t) => a + (b - a) * t;
const borne = (v, a, b) => Math.max(a, Math.min(b, v));
export const V = (x = 0, y = 0, z = 0) => ({ x, y, z });

export function chanceVictoire(a, b) { return 1 / (1 + Math.exp((b - a) * .22)); }

export class Match {
  // opt : { niveau, style, cible, palette, tempoSoulier, balle, vr, premier, alea, sur }
  constructor(opt) {
    Object.assign(this, { cible: 7, style: 'equi', palette: { vit: .3, ctl: .5, eff: .3, taille: 1 }, tempoSoulier: 0, allure: 1, balle: BALLE, vr: false, alea: Math.random, sur: () => {} }, opt);
    this.s = (this.niveau - 1) / 49;
    this.score = [0, 0];
    this.premier = opt.premier ?? 0;
    this.p = V(); this.v = V(); this.a = V(); this.top = 0; this.cote = 0;
    this.lui = { x: 0, vx: 0, mx: 0, my: 1, mz: -1.6 };
    this.folie = null; this.temps = 0; this.coups = 0; this.gagnant = null; this.meilleur = 0;
    this.prochainPoint();
  }
  get tempo() {
    const base = this.vr ? lerp(.74, .98, this.s) : lerp(.74, 1, this.s);
    const k = base * this.allure * (1 + Math.min(.45, Math.max(0, this.coups - 6) * .022)); // les longs échanges s'accélèrent
    return this.versMoi ? k * (1 - this.tempoSoulier) : k;
  }
  get r() { return this.balle.r; }
  get filet() { return FILET + (this.folie === 'filet' ? .11 * (1 + Math.sin(this.temps * 2.2)) : 0); }
  get gravite() { return G * this.balle.g * (this.folie === 'lune' ? .5 : 1); }
  get serveur() {
    const n = this.score[0] + this.score[1], egal = Math.min(...this.score) >= this.cible - 1;
    return (this.premier + (egal ? n : Math.floor(n / 2))) % 2;
  }
  prochainPoint() {
    this.coups = 0; this.versMoi = false; this.plan = null; this.meche = 0; this.arrivee = null;
    this.phase = 'service'; this.t = 0; this.qui = this.serveur;
    this.top = this.cote = 0;
    this.p = this.qui === 0 ? V(.18, .98, 1.5) : V(.15, .98, -1.55);
    this.v = V(); this.sur('service', { qui: this.qui });
  }
  accel() {
    this.a.y = -this.gravite - this.top * 2.6;
    this.a.x = this.cote * 1.5 + (this.folie === 'vent' ? 1.3 * Math.sin(this.temps * .7) : 0);
  }
  // Vitesse pour que la balle, partie de p, touche la table en (tx, tz), au plus vite T secondes, au-dessus du filet.
  viser(tx, tz, T, top, cote, marge = .035) {
    this.top = top; this.cote = cote; this.accel();
    const { p, a } = this, y = H + this.r;
    for (let t = T; ; t += .015) {
      const v = V((tx - p.x) / t - a.x * t / 2, (y - p.y) / t - a.y * t / 2, (tz - p.z) / t);
      const n = -p.z / v.z;
      if (t > 2 || n <= 0 || p.y + v.y * n + a.y * n * n / 2 > H + this.filet + this.r + marge) return v;
    }
  }
  // Service : un rebond chez soi, puis un chez l'autre.
  viserService(tx, tz, sens) {
    this.top = 0; this.cote = 0; this.accel();
    const { p } = this, g = -this.a.y, y = H + this.r;
    let bon = null, cout = 1e9;
    for (let z1 = .35; z1 <= 1.1; z1 += .05) for (let t = .12; t < .7; t += .02) {
      const vz = (z1 * sens - p.z) / t, vy = (y - p.y) / t + g * t / 2, choc = -(vy - g * t);
      if (choc < 0 || vz * sens > 0) continue;
      const vy2 = choc * this.balle.e, vz2 = vz * .97, n = Math.abs(z1 / vz2), t2 = 2 * vy2 / g;
      const h = y + vy2 * n - g * n * n / 2, z2 = z1 * sens + vz2 * t2;
      if (h < H + this.filet + this.r + .02 || z2 * sens > -.25 || z2 * sens < -DL + .08) continue;
      const c = Math.abs(z2 - tz) + Math.abs(h - H - this.filet) * .8;
      if (c < cout) { cout = c; bon = V((tx - p.x) / (t + t2) - this.a.x * (t + t2) / 2, vy, vz); }
    }
    return bon || this.viser(tx, tz, .8, 0, 0);
  }
  frappe(qui, v, info = {}) {
    this.v = v; this.phase = 'jeu'; this.qui = qui; this.coups++;
    this.attend = info.service ? 'chezSoi' : 'autre'; this.versMoi = qui === 1;
    if (this.balle.accel) { const k = 1 + Math.min(.35, this.coups * .025); this.a_fast = k; } else this.a_fast = 1;
    if (this.balle.meche && this.coups === 1) this.meche = 5 + this.alea() * 7;
    this.sur('frappe', { qui, ...info });
    this.prevoir();
  }
  // Où et quand la balle sera bonne à frapper par celui qui la reçoit.
  prevoir() {
    const sauve = [this.p, this.v, this.a, this.top, this.cote];
    this.p = { ...this.p }; this.v = { ...this.v }; this.a = { ...this.a };
    const sens = this.qui === 0 ? -1 : 1, att = this.attend, ligne = 1.5;
    let attend = att, t = 0, rebond = null, prise = null, dernier = null;
    for (; t < 4; t += 1 / 120) {
      const ev = this.avance(1 / 120, true);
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
    [this.p, this.v, this.a, this.top, this.cote] = sauve;
    this.arrivee = prise && { ...prise, rebond, quand: this.temps + prise.t };
    if (this.qui === 0) this.planifier();
  }
  planifier() {
    const a = this.arrivee, s = this.s;
    if (!a) { this.plan = null; return; }
    const vite = lerp(1.1, 4.7, s), reac = lerp(.34, .06, s), bras = .3;
    const dist = Math.max(0, Math.abs(a.x - this.lui.x) - bras);
    const effort = dist / Math.max(.05, a.t - reac) / vite;
    this.plan = { ...a, vite, depart: this.temps + reac, effort, rate: effort > 1 };
  }
  // Avance la balle. Rend 'table', 'filet', 'sol' ou null.
  avance(dt, essai = false) {
    const { p, v } = this; this.accel();
    const z0 = p.z, y0 = p.y;
    v.x += this.a.x * dt; v.y += this.a.y * dt;
    p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
    if (z0 * p.z < 0 && Math.abs(p.x) < DW + .15) {
      const haut = H + this.filet, bas = p.y - this.r * .8;
      if (bas < haut && p.y > H - .02) {
        if (bas > haut - .022) { v.z *= .75; v.y = Math.max(v.y, .9); }
        else { p.z = z0; v.z *= -.08; v.x *= .3; v.y *= .2; }
        if (!essai) this.sur('filet', { p });
        return 'filet';
      }
    }
    const sol = H + this.r;
    if (v.y < 0 && y0 >= sol - .012 && p.y <= sol && Math.abs(p.x) <= DW + this.r * .5 && Math.abs(p.z) <= DL + this.r * .5) {
      p.y = sol; v.y = -v.y * this.balle.e;
      const f = this.folie === 'glace' ? 1.18 : .97;
      v.x = v.x * f + this.cote * .55; v.z *= f * (1 + this.top * .16);
      this.top *= .45; this.cote *= .45;
      if (this.balle.fou && !essai) {
        const k = this.balle.fou;
        v.x += (this.alea() - .5) * k * 1.5; v.z *= 1 + (this.alea() - .5) * k * .22; v.y *= 1 + (this.alea() - .4) * k * .2;
      }
      if (this.balle.saut && !essai && this.alea() < .35) { v.y += .9; this.sur('saut', { p }); }
      return 'table';
    }
    return p.y < this.r ? 'sol' : null;
  }
  point(gagne, raison) {
    if (this.phase !== 'jeu') return;
    this.phase = 'point'; this.t = 0; this.score[gagne]++; this.meilleur = Math.max(this.meilleur, this.coups);
    this.versMoi = false; this.plan = null; this.arrivee = null;
    const [a, b] = this.score;
    if (Math.max(a, b) >= this.cible && Math.abs(a - b) >= 2) this.gagnant = a > b ? 0 : 1;
    this.sur('point', { gagne, raison, coups: this.coups });
  }
  // Coup du joueur. x vise (-1 à 1), force (0 à 1), effet (-1 coupé à 1 lifté), cote (-1 à 1), qualite (0 à 1).
  monCoup({ x, force, effet, cote = 0, qualite = 1 }) {
    const { vit, ctl, eff } = this.palette, z = () => (this.alea() + this.alea() + this.alea() - 1.5) / 1.5;
    if (this.phase === 'service') {
      if (this.qui !== 0) return false;
      const v = this.viserService(borne(x, -1, 1) * .55, -lerp(.7, 1.05, force), 1);
      this.frappe(0, v, { service: true, force: .3 });
      return true;
    }
    if (this.phase !== 'jeu' || !this.versMoi || this.attend !== 'pris') return false;
    const flou = (1 - qualite) * lerp(.55, .22, ctl) + Math.max(0, force - lerp(.45, .85, ctl)) * .55;
    const tx = borne(x, -1.15, 1.15) * .62 + z() * flou * .8;
    const tz = -lerp(.82, 1.08, force) + z() * flou * .75;
    const T = lerp(.62, lerp(.44, .27, vit), force) * (effet < -.2 ? 1.2 : 1);
    const v = this.viser(tx, tz, T, effet * lerp(.35, 1, eff), cote * lerp(.3, 1, eff), .035 - flou * .09);
    this.frappe(0, v, { force, effet });
    return true;
  }
  // Coup direct en VR : vitesse déjà calculée.
  coupLibre(v, top, cote, force) {
    this.top = top; this.cote = cote; this.accel(); this.frappe(0, v, { force, effet: top });
  }
  coupAdverse() {
    const s = this.s, st = this.style, al = this.alea, pl = this.plan, a = this.arrivee;
    const vit = pl ? pl.vit : 0;
    let faute = lerp(.13, .022, s) + Math.max(0, vit - lerp(3.6, 9, s)) * .11 + Math.min(1, pl.effort) ** 2 * lerp(.34, .10, s) + (Math.abs(this.top) + Math.abs(this.cote)) * lerp(.16, .02, s);
    if (st === 'mur') faute *= .6; if (st === 'attaque') faute *= 1.15;
    faute *= 1 + this.balle.fou * .3;
    faute += Math.max(0, this.coups - 8) * .012;
    this.p.x = a.x; this.p.y = Math.max(a.y, H + this.r + .02); this.p.z = a.z;
    const haute = a.y > 1.22 && s > .15, agr = lerp(.15, .9, s);
    let tx = (al() * 2 - 1) * lerp(.22, .6, s);
    if (al() < agr && this.moiX !== undefined) tx = -Math.sign(this.moiX || al() - .5) * lerp(.2, .64, s) * (.7 + al() * .3);
    let T = lerp(.80, .43, s) * (.92 + al() * .16), top = lerp(0, .5, s) * al(), cote = 0, tz = lerp(.75, 1.1, al() * (.4 + s * .6));
    if (st === 'attaque') T *= .88; if (st === 'mur') T *= 1.12;
    if (st === 'lob' && al() < .55) { T = 1.05; tz = 1.15; }
    if ((st === 'coupe' && al() < .7) || (st === 'roi' && al() < .25)) { top = -lerp(.3, 1, s); T *= 1.12; }
    if (st === 'effet' || st === 'roi') { cote = (al() < .5 ? -1 : 1) * lerp(.3, 1.1, s); }
    if (haute) { T *= .74; top = .3; }
    if (al() < faute) {
      const v = al() < .5 ? this.viser(tx, tz, .3, 0, 0, -.12 - al() * .06) : this.viser(tx * 1.2, DL + .25 + al() * .5, T, 0, 0);
      return this.frappe(1, v, { force: .5, faute: true });
    }
    this.frappe(1, this.viser(tx, tz, T, top, cote), { force: haute ? 1 : lerp(.2, .8, s), effet: top });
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
      if (this.qui === 1) {
        this.p.x = this.lui.x - .1; this.p.y = .98 + Math.max(0, Math.sin(borne((this.t - .7) / .55, 0, 1) * Math.PI)) * .3;
        if (this.t > 1.3) {
          const s = this.s; this.p.y = .98;
          this.frappe(1, this.viserService((this.alea() * 2 - 1) * lerp(.2, .55, s), lerp(.7, 1.05, this.alea()), -1), { service: true, force: .3 });
        }
      } else this.p.y = .98 + Math.sin(this.t * 3) * .02;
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
