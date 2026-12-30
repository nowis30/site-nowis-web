// Le monde 3D : salles, table, personnages, balle, foule et confettis.
import * as T from '../mecafab/three.js';
import { piece, boite, boule, tube, pilule, anneau, dome, plaque, image, mat, fondre } from './formes.js';
import { DL, DW, H, FILET } from './engine.js';
const PI = Math.PI, TIT = '"Bowlby One",sans-serif';
export const scene = new T.Scene();
const ciel = new T.HemisphereLight('#ffffff', '#777788', 1.9), soleil = new T.DirectionalLight('#fff4e0', 2.1);
soleil.position.set(1.6, 6, 2.4); soleil.target.position.set(0, .6, 0); soleil.castShadow = true; soleil.shadow.mapSize.set(1024, 1024);
Object.assign(soleil.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 10 }); soleil.shadow.bias = -.0015; soleil.shadow.normalBias = .02;
scene.add(ciel, soleil, soleil.target);
export const ombres = (oui) => { soleil.castShadow = oui; };

// ---------- Table ----------
const gTable = new T.Group(); scene.add(gTable);
let filet;
export function poserTable(t) {
  gTable.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); for (const k of [].concat(o.material)) if (k !== mat) { k.map?.dispose(); k.dispose(); } } }); gTable.clear();
  const tex = image(512, 912, (c, l, h) => {
    c.fillStyle = t.dessus; c.fillRect(0, 0, l, h);
    for (let i = 0; i < 500; i++) { c.fillStyle = i % 2 ? '#ffffff08' : '#00000009'; c.fillRect(Math.random() * l, Math.random() * h, 2, 30); }
    c.strokeStyle = t.ligne; c.lineWidth = 14; c.strokeRect(4, 4, l - 8, h - 8); c.fillStyle = t.ligne; c.fillRect(l / 2 - 1.5, 0, 3, h);
    c.globalAlpha = .28; c.textAlign = 'center'; c.font = `46px ${TIT}`;
    c.fillText('NOWIS', l * .75, h - 34); c.fillText('SMASH 50', l * .27, 66);
  });
  const d = new T.Mesh(boite(DW * 2, .03, DL * 2), [0, 0, 1, 0, 0, 0].map((k) => k ? new T.MeshStandardMaterial({ map: tex, roughness: .5 }) : new T.MeshLambertMaterial({ color: t.dessus })));
  d.position.y = H - .015; d.receiveShadow = d.castShadow = true;
  const pieds = piece([
    ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].flatMap(([x, z]) => [[boite(.05, .72, .05), t.pied, [x * .58, .37, z * .95]], [tube(.045, .045, .03, 14), '#1a1a1d', [x * .58, .045, z * .95], [0, 0, PI / 2]]]),
    ...[-1, 1].flatMap((z) => [[boite(1.2, .04, .04), t.pied, [0, .3, z * .95]]]), [boite(.06, .05, 2.2), t.pied, [.5, .69, 0]], [boite(.06, .05, 2.2), t.pied, [-.5, .69, 0]],
    ...[-1, 1].map((x) => [boite(.03, FILET + .05, .05), '#22252b', [x * (DW + .14), H + FILET / 2 - .02, 0]]),
  ]);
  const mf = image(256, 32, (c, l, h) => { c.clearRect(0, 0, l, h); c.strokeStyle = '#ffffffcc'; c.lineWidth = 1; for (let i = 0; i <= l; i += 6) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, h); c.stroke(); } for (let i = 0; i <= h; i += 6) { c.beginPath(); c.moveTo(0, i); c.lineTo(l, i); c.stroke(); } c.fillStyle = '#fff'; c.fillRect(0, 0, l, 6); });
  filet = new T.Mesh(new T.PlaneGeometry(DW * 2 + .28, 1), new T.MeshBasicMaterial({ map: mf, transparent: true, side: T.DoubleSide, depthWrite: false }));
  gTable.add(d, pieds, filet); hauteurFilet(FILET);
}
export function hauteurFilet(h) { if (filet) { filet.scale.y = h; filet.position.y = H + h / 2; } }

// ---------- Aides visuelles ----------
const rond = (r, c, o) => { const m = new T.Mesh(new T.CircleGeometry(r, 24), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false })); m.rotation.x = -PI / 2; scene.add(m); return m; };
export const ombreBalle = rond(1, '#000000', .38);
export const cible = new T.Mesh(new T.RingGeometry(.075, .1, 32), new T.MeshBasicMaterial({ color: '#ffe14d', transparent: true, opacity: .85, depthWrite: false })); cible.rotation.x = -PI / 2; cible.position.y = H + .004; scene.add(cible);
const NT = 14, trainee = new T.InstancedMesh(boule(1, 8, 6), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .42, depthWrite: false }), NT); trainee.frustumCulled = false; scene.add(trainee);
const passe = [], M4 = new T.Matrix4();
export function tracer(p, r, vif) {
  passe.unshift(p.x, p.y, p.z); passe.length = Math.min(passe.length, NT * 3);
  for (let i = 0; i < NT; i++) { const k = i * 3, s = vif && passe[k] !== undefined ? r * .9 * (1 - i / NT) : 0; M4.makeScale(s, s, s).setPosition(passe[k] || 0, passe[k + 1] || 0, passe[k + 2] || 0); trainee.setMatrixAt(i, M4); }
  trainee.instanceMatrix.needsUpdate = true;
}
export const teinter = (c) => trainee.material.color.set(c);
export const couperTrainee = () => { passe.length = 0; };

// ---------- Confettis ----------
const NC = 160, conf = new T.InstancedMesh(new T.PlaneGeometry(.05, .03), new T.MeshBasicMaterial({ side: T.DoubleSide }), NC), cf = []; conf.frustumCulled = false; conf.visible = false; scene.add(conf);
{ const c = new T.Color(); for (let i = 0; i < NC; i++) { conf.setColorAt(i, c.set(['#ff3b5f', '#ffd23f', '#2fd0c8', '#fff', '#7a5cff', '#ff8a1f'][i % 6])); cf.push({ p: new T.Vector3(), v: new T.Vector3(), r: 0, t: 0 }); } }
export function confettis(x, y, z, f = 1) { conf.visible = true; for (const c of cf) { c.p.set(x, y, z); c.v.set((Math.random() - .5) * 4 * f, Math.random() * 4 * f, (Math.random() - .5) * 4 * f); c.t = 3 + Math.random(); } }
const q = new T.Quaternion(), e = new T.Euler(), un = new T.Vector3(1, 1, 1), zero = new T.Vector3(0, 0, 0);
function bougeConfettis(dt) {
  if (!conf.visible) return; let vie = false;
  cf.forEach((c, i) => { c.t -= dt; c.v.y -= 5 * dt; c.v.multiplyScalar(1 - 2.2 * dt); c.p.addScaledVector(c.v, dt); c.r += dt * 7; if (c.p.y < .02) c.p.y = .02; if (c.t > 0) vie = true; conf.setMatrixAt(i, M4.compose(c.p, q.setFromEuler(e.set(c.r + i, c.r * .7, i)), c.t > 0 ? un : zero)); });
  conf.instanceMatrix.needsUpdate = true; conf.visible = vie;
}

// ---------- Personnages ----------
const Y = new T.Vector3(0, 1, 0), va = new T.Vector3(), vb = new T.Vector3(), vc = new T.Vector3(), vd = new T.Vector3();
const entre = (m, a, b) => { m.position.copy(a).add(b).multiplyScalar(.5); vd.copy(b).sub(a); const d = vd.length(); m.scale.y = d; m.quaternion.setFromUnitVectors(Y, vd.divideScalar(d || 1)); };
export function tete(l) {
  const p = l.peau, c = l.cheveux, m = [
    [boule(.135, 24, 18), p, [0, 0, 0], [0, 0, 0], [.95, 1.1, 1]], [boule(.03), p, [0, -.01, .138], [0, 0, 0], [1, 1, 1.1]], [tube(.05, .06, .1), p, [0, -.16, 0]],
    ...[-1, 1].flatMap((s) => [[boule(.032), p, [s * .13, -.005, 0]], [boule(.03, 14, 10), '#fff', [s * .05, .035, .108], [0, 0, 0], [1, 1.15, .7]], [boule(.015, 10, 8), '#17181c', [s * .047, .035, .128]], [boite(.05, .012, .015), l.barbe || c === '#cfcfd2' ? c : '#2b1d14', [s * .05, .082, .118], [0, 0, s * -.12]]]),
    [anneau(.036, .008, PI, 14), '#8f2f2f', [0, -.052, .117], [0, 0, PI]],
  ];
  const calotte = (k = .5, s = 1.09) => [dome(.138 * s, k), c, [0, .012, -.012], [-.28, 0, 0], [.98, 1.1, 1.02]];
  if (l.barbe) m.push([dome(.142, .42), c, [0, -.022, .004], [PI - .35, 0, 0], [.97, 1.08, 1]], [boite(.075, .016, .02), c, [0, -.034, .132]]);
  if (l.lunettes) m.push(...[-1, 1].flatMap((s) => [[anneau(.035, .005), '#22252b', [s * .05, .035, .137]], [boite(.005, .005, .13), '#22252b', [s * .105, .04, .07]]]), [boite(.03, .005, .005), '#22252b', [0, .04, .14]]);
  const t = l.tete, k = l.maillot;
  ({
    casquette: () => m.push(calotte(.52), [dome(.15, .44), k, [0, .055, -.01], [-.14, 0, 0], [.98, 1, 1.03]], [tube(.098, .098, .012, 24), k, [0, .108, .115], [-.06, 0, 0], [1, 1, .9]], [boule(.012), '#fff', [0, .204, -.03]]),
    tuque: () => m.push([dome(.15, .5), k, [0, .07, -.01], [0, 0, 0], [1, 1.1, 1]], [anneau(.135, .022), '#f4f0e6', [0, .095, -.005], [PI / 2, 0, 0]], [boule(.045), '#f4f0e6', [0, .235, 0]]),
    permanente: () => { for (let i = 0; i < 26; i++) { const a = i * 2.4, h = 1 - i / 26 * 1.15, r = Math.sqrt(Math.max(0, 1 - h * h)); if (Math.sin(a) * r > .55 && h < .6) continue; m.push([boule(.055, 10, 8), c, [Math.cos(a) * r * .135, .035 + h * .135, Math.sin(a) * r * .135 - .015]]); } },
    couette: () => m.push(calotte(), ...[-1, 1].flatMap((s) => [[boule(.035), k, [s * .135, .05, -.06]], [pilule(.035, .11), c, [s * .185, -.02, -.075], [0, 0, s * .5]]])),
    bandeau: () => m.push(calotte(.55), [anneau(.14, .018), k, [0, .075, 0], [PI / 2 - .1, 0, 0], [1, 1.04, 1.6]], [pilule(.03, .12), c, [0, .02, -.18], [.5, 0, 0]]),
    toque: () => m.push(calotte(.54), [boule(.062), c, [0, .19, -.05]], [anneau(.035, .01), k, [0, .155, -.04], [PI / 2 - .3, 0, 0]]),
    mulet: () => m.push(calotte(.5), [boite(.2, .2, .06), c, [0, -.09, -.12], [.12, 0, 0]], [boite(.17, .035, .05), c, [0, .125, .09], [.3, 0, 0]]),
    chauve: () => m.push([anneau(.125, .026, PI, 18), c, [0, -.0, 0], [PI / 2, 0, PI], [1.02, 1.05, 1.5]]),
    chantier: () => m.push([dome(.158, .5), '#ffd11a', [0, .085, -.01], [0, 0, 0], [1, .85, 1.05]], [tube(.182, .182, .012, 28), '#ffd11a', [0, .088, .01], [0, 0, 0], [1, 1, 1.1]], [boite(.03, .02, .22), '#ffe25c', [0, .216, -.01]]),
    chef: () => m.push([tube(.125, .125, .11), '#fff', [0, .13, 0]], ...[0, 1, 2, 3, 4, 5].map((i) => [boule(.075), '#fff', [Math.cos(i * 1.05) * .08, .215, Math.sin(i * 1.05) * .08]])),
    afro: () => m.push([boule(.19), c, [0, .1, -.085], [0, 0, 0], [1.05, .95, .85]]),
    hautforme: () => m.push(calotte(.5), [tube(.115, .105, .2, 26), '#1c1a22', [0, .2, 0]], [tube(.19, .19, .012, 30), '#1c1a22', [0, .1, 0]], [tube(.108, .108, .035, 26), k, [0, .125, 0]]),
    couronne: () => m.push(calotte(.5), [tube(.135, .125, .06, 26), '#ffc928', [0, .12, 0]], ...[0, 1, 2, 3, 4, 5, 6].map((i) => [tube(0, .03, .08, 8), '#ffc928', [Math.cos(i * .9) * .115, .185, Math.sin(i * .9) * .115]]), ...[0, 1, 2, 3].map((i) => [boule(.014), '#e63946', [Math.cos(i * 1.57 + 1.57) * .134, .12, Math.sin(i * 1.57 + 1.57) * .134]])),
  })[t]?.();
  return piece(m);
}
export function personnage(l) {
  const g = new T.Group(), k = l.gros, noir = '#22252b';
  const corps = piece([[pilule(.155, .28), l.maillot, [0, 1.17, 0], [0, 0, 0], [k * 1.08, 1, k * .82]], [boite(.2, .035, .01), '#fff', [0, 1.24, .13 * k], [-.08, 0, 0], [1, 1, 1]], [tube(.06, .075, .05), '#fff', [0, 1.44, 0]], [tube(.15, .17, .2), noir, [0, .93, 0], [0, 0, 0], [k, 1, k * .85]], ...[-1, 1].map((s) => [boule(.065), l.maillot, [s * .185 * Math.max(1, k * .95), 1.36, 0]])]);
  const t = tete(l); t.position.y = 1.66;
  const jambe = (s) => { const j = piece([[tube(.085, .075, .26), noir, [0, -.12, 0]], [tube(.05, .042, .55), l.peau, [0, -.48, 0]], [tube(.048, .046, .16), '#fff', [0, -.74, 0]], [pilule(.055, .11), l.maillot, [0, -.83, .05], [PI / 2, 0, 0], [1, 1, .8]], [boite(.11, .025, .24), '#fff', [0, -.875, .05]]]); j.position.set(s * .095, .89, 0); return j; };
  const j1 = jambe(1), j2 = jambe(-1);
  const os = (r, c) => piece([[tube(r, r * .85, 1, 12), c]]);
  const bras = [-1, 1].map((s) => { const h = os(.045, l.maillot), b = os(.036, l.peau), m = piece([[boule(.05), l.peau], [boule(.03), l.peau, [.03, .02, .02]]]), c = piece([[boule(.043), l.peau]]); g.add(h, b, m, c); return { s, h, b, m, c }; });
  const main = new T.Group(); g.add(corps, t, j1, j2, main); g.position.z = -2.02; scene.add(g);
  let temps = Math.random() * 9, joie = 0; const lent = new T.Vector3(-.24, 1, .4);
  const poserBras = (b, cib) => {
    va.set(b.s * .185 * Math.max(1, k * .95) + corps.position.x, 1.36 + corps.position.y, 0); const L = .29, d = Math.min(va.distanceTo(cib), .575);
    vb.copy(va).add(cib).multiplyScalar(.5); const f = Math.sqrt(Math.max(0, L * L - d * d / 4)); vb.x += b.s * f * .75; vb.y -= f * .65;
    entre(b.h, va, vb); b.c.position.copy(vb); entre(b.b, vb, cib); b.m.position.copy(cib);
  };
  return {
    g, main, tete: t, grosse: 1,
    armer(m, ech = 1.25) { main.clear(); m.scale.setScalar(ech); main.add(m); this.ech = ech; },
    reagir(v) { joie = v; },
    maj(dt, x, vx, px, py, pz) {
      temps += dt; joie *= 1 - dt * .55; g.position.x = x;
      const saut = joie > .15 ? Math.abs(Math.sin(temps * 9)) * .13 * joie : 0, abat = joie < -.15 ? -joie : 0, pas = Math.min(1, Math.abs(vx));
      corps.position.y = saut + Math.sin(temps * 5) * .008 - .02; corps.rotation.x = .12 + abat * .2; corps.rotation.z = -vx * .05; corps.position.x = 0;
      t.position.set(-vx * .02, 1.66 + corps.position.y - abat * .04, .06 + abat * .06); t.rotation.set(.1 + abat * .5, Math.sin(temps * .8) * .08, abat ? Math.sin(temps * 5) * .12 : 0); t.scale.setScalar(t.scale.x + (this.grosse - t.scale.x) * Math.min(1, dt * 4));
      j1.rotation.x = Math.sin(temps * 13) * .45 * pas; j2.rotation.x = -j1.rotation.x; j1.rotation.z = .1; j2.rotation.z = -.1; j1.position.y = j2.position.y = .89 + saut;
      vc.set(px - x, py + saut, pz - g.position.z); if (joie > .3) vc.set(-.3, 1.85 + saut, .1);
      lent.lerp(vc, joie > .3 ? Math.min(1, dt * 9) : 1); main.position.copy(lent);
      vb.set(lent.x * .62 - .05, lent.y - .15 * (this.ech || 1), lent.z - .09); const maina = vb.clone();
      vd.copy(lent).sub(maina).normalize(); main.quaternion.setFromUnitVectors(Y, vd); poserBras(bras[0], maina);
      const libre = joie > .3 ? new T.Vector3(.34, 1.8 + saut, .05) : new T.Vector3(.33, 1.02 + Math.sin(temps * 5) * .015, .2); poserBras(bras[1], libre);
    },
    oter() { scene.remove(g); g.traverse((o) => o.isMesh && o.geometry.dispose()); },
  };
}

// ---------- Salles ----------
let salle; const foules = []; let excite = 0;
const planches = (a, b, l = 512) => (c, w, h) => { c.fillStyle = a; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 32) for (let x = (y % 64) * 2 - 128; x < w; x += 200) { c.fillStyle = b; c.globalAlpha = .1 + Math.random() * .35; c.fillRect(x, y, 198, 30); c.globalAlpha = .35; c.fillStyle = '#000'; c.fillRect(x, y + 31, 200, 1); c.fillRect(x + 199, y, 1, 32); } c.globalAlpha = 1; };
function sol(g, l, p, z, dessin, rep, lustre = .7) { const m = new T.Mesh(new T.PlaneGeometry(l, p), new T.MeshStandardMaterial({ map: image(512, 512, dessin, rep), roughness: lustre })); m.rotation.x = -PI / 2; m.position.z = z; m.receiveShadow = true; g.add(m); }
function affiche(g, texte, l, h, x, y, z, ry, fond, encre, lueur) { const t = image(1024, Math.round(1024 * h / l), (c, w, k) => { c.fillStyle = fond; c.fillRect(0, 0, w, k); c.fillStyle = encre; c.textAlign = 'center'; c.textBaseline = 'middle'; let s = k * .62; c.font = `${s}px ${TIT}`; const m = c.measureText(texte).width; if (m > w * .9) s *= w * .9 / m; c.font = `${s}px ${TIT}`; c.fillText(texte, w / 2, k * .53); }); const m = new T.Mesh(new T.PlaneGeometry(l, h), lueur ? new T.MeshBasicMaterial({ map: t }) : new T.MeshLambertMaterial({ map: t })); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); }
const leger = (r, h) => new T.CapsuleGeometry(r, h, 2, 7);
const gCorps = fondre([[leger(.17, .3), '#fff', [0, .3, 0], [0, 0, 0], [1.15, 1, .8]], ...[-1, 1].map((s) => [leger(.05, .26), '#fff', [s * .24, .34, .05], [0, 0, s * .35]])]), gTete = fondre([[boule(.13, 9, 6), '#fff', [0, .76, 0]], [new T.SphereGeometry(.14, 9, 3, 0, PI * 2, 0, PI / 2), '#5a4030', [0, .775, -.015], [-.25, 0, 0]]]);
function foule(g, places) {
  const c = new T.Color(), habits = ['#e63946', '#f4a261', '#2a9d8f', '#457b9d', '#ffd166', '#8338ec', '#f1faee', '#ef476f', '#06d6a0', '#3a506b'], peaux = ['#f3c9a5', '#e0a880', '#c98a5e', '#8d5a3a', '#6b4430'];
  for (let k = 0; k < 3; k++) {
    const ici = places.filter((_, i) => i % 3 === k); if (!ici.length) continue; const gr = new T.Group();
    for (const [geo, cols] of [[gCorps, habits], [gTete, peaux]]) { const m = new T.InstancedMesh(geo, mat, ici.length); ici.forEach(([x, y, z, ry], i) => { M4.makeRotationY(ry).setPosition(x, y, z); m.setMatrixAt(i, M4); m.setColorAt(i, c.set(cols[(i * 7 + k * 3 + (i >> 2)) % cols.length])); }); m.computeBoundingSphere(); gr.add(m); }
    g.add(gr); foules.push(gr);
  }
}
// Gradins sur trois côtés.
function gradins(m, places, rangs, W, Z, marche, col, dens = .62) {
  for (let r = 0; r < rangs; r++) {
    const y = r * marche, x = W + r * .75, z = -Z - r * .75;
    m.push([boite(2 * x + 1, .1, .75), col, [0, y + .35, z]], [boite(2 * x + 1, y + .3, .7), '#2a2d36', [0, y / 2 + .15, z]]);
    for (const s of [-1, 1]) m.push([boite(.75, .1, Z + 5), col, [s * x, y + .35, (5 - Z) / 2]], [boite(.7, y + .3, Z + 5), '#2a2d36', [s * x, y / 2 + .15, (5 - Z) / 2]]);
    for (let a = -x + .6; a < x - .4; a += dens) if (Math.random() < .86) places.push([a, y + .4, z + .05, 0]);
    for (const s of [-1, 1]) for (let b = -Z + .6; b < 3.6; b += dens) if (Math.random() < .8) places.push([s * (x - .05), y + .4, b, -s * PI / 2]);
  }
}
const barrieres = (m, W, Z, c, d) => { for (let x = -W; x < W; x += 1.4) m.push([boite(1.36, .7, .05), c, [x + .7, .35, -Z]], [boite(1.36, .05, .06), d, [x + .7, .7, -Z]]); for (const s of [-1, 1]) for (let z = -Z; z < 4; z += 1.4) m.push([boite(.05, .7, 1.36), c, [s * W, .35, z + .7]], [boite(.06, .05, 1.36), d, [s * W, .7, z + .7]]); };
const murs = (m, W, z0, z1, h, c, plafond) => m.push([boite(W * 2, h, .1), c, [0, h / 2, z0]], [boite(W * 2, h, .1), c, [0, h / 2, z1]], [boite(.1, h, z1 - z0), c, [-W, h / 2, (z0 + z1) / 2]], [boite(.1, h, z1 - z0), c, [W, h / 2, (z0 + z1) / 2]], [boite(W * 2, .1, z1 - z0), plafond, [0, h, (z0 + z1) / 2]]);
const SALLES = {
  soussol(g, m, p) {
    sol(g, 8, 13, .8, (c, w, h) => { c.fillStyle = '#b5532c'; c.fillRect(0, 0, w, h); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { c.fillStyle = '#d9853b'; c.beginPath(); c.arc(x * 128 + 64, y * 128 + 64, 52, 0, 7); c.fill(); c.fillStyle = '#7a2f1c'; c.beginPath(); c.arc(x * 128 + 64, y * 128 + 64, 34, 0, 7); c.fill(); c.fillStyle = '#e9b35a'; c.beginPath(); c.arc(x * 128 + 64, y * 128 + 64, 14, 0, 7); c.fill(); } }, [2, 3.2], 1);
    murs(m, 3.6, -4.6, 6.8, 2.75, '#8a5a34', '#e9dfc8');
    for (let x = -3.5; x < 3.6; x += .22) m.push([boite(.018, 1.9, .02), '#5f3a1e', [x, 1.8, -4.54]]);
    for (let z = -4.5; z < 6.6; z += .3) for (const s of [-1, 1]) m.push([boite(.02, 2.7, .018), '#5f3a1e', [s * 3.54, 1.4, z]]);
    m.push([boite(7.2, .12, .05), '#4a2c16', [0, .06, -4.5]],
      // divan
      [boite(2.5, .4, .85), '#7b4a35', [-1.5, .3, -4.0]], [boite(2.5, .55, .22), '#8a5540', [-1.5, .72, -4.36]], ...[-1.18, 1.18].map((x) => [boite(.24, .32, .85), '#8a5540', [-1.5 + x, .6, -4.0]]), ...[-.56, .56].map((x) => [boite(1.08, .14, .72), '#94604a', [-1.5 + x, .55, -3.95]]),
      // fournaise et frigo
      [tube(.42, .42, 1.7, 26), '#9aa3a8', [2.75, .85, -3.9]], [tube(.13, .13, 1.2), '#b8c0c4', [2.75, 2.2, -3.9]], [boite(.3, .25, .05), '#33373b', [2.75, .5, -3.49]], [boite(.2, .06, .03), '#ff8a1f', [2.75, .5, -3.46]],
      [boite(.75, 1.65, .7), '#f2e9cf', [1.45, .82, -4.1]], [boite(.76, .02, .71), '#a79f88', [1.45, 1.2, -4.1]], [boite(.03, .3, .04), '#9aa0a6', [1.15, 1.42, -3.73]], [boite(.03, .45, .04), '#9aa0a6', [1.15, .9, -3.73]], [boite(.12, .1, .01), '#e63946', [1.55, 1.42, -3.74]], [boite(.1, .13, .01), '#2a9d8f', [1.68, .95, -3.74]],
      // lampe et chat
      [tube(.16, .28, .3, 24), '#f7d98b', [-3.05, 1.55, -4.0]], [tube(.02, .02, 1.4), '#8a6b3a', [-3.05, .7, -4.0]], [tube(.17, .17, .04), '#8a6b3a', [-3.05, .03, -4.0]],
      [boule(.15), '#33333a', [-2.2, .75, -3.85], [0, 0, 0], [1, .8, 1.3]], [boule(.09), '#33333a', [-2.2, .93, -3.7]], ...[-1, 1].flatMap((s) => [[tube(0, .03, .06, 4), '#33333a', [-2.2 + s * .05, 1.02, -3.7]], [boule(.016), '#d7f25a', [-2.2 + s * .035, .945, -3.62]]]),
      // cible de fléchettes et tuyau
      [tube(.26, .26, .04, 30), '#1d1d20', [.35, 1.75, -4.5], [PI / 2, 0, 0]], [tube(.2, .2, .05, 30), '#e8dfc4', [.35, 1.75, -4.5], [PI / 2, 0, 0]], [tube(.13, .13, .055, 30), '#c0392b', [.35, 1.75, -4.5], [PI / 2, 0, 0]], [tube(.05, .05, .06, 20), '#1e7f4f', [.35, 1.75, -4.5], [PI / 2, 0, 0]],
      [tube(.05, .05, 11, 10), '#c98f5a', [2.6, 2.55, 1], [PI / 2, 0, 0]], [boite(1.4, .05, .3), '#fff7d6', [0, 2.68, 0]], [boite(1.4, .05, .3), '#fff7d6', [0, 2.68, 2.6]]);
    for (const [i, c] of ['#e63946', '#ffd166', '#06d6a0', '#4cc9f0', '#ff70a6'].entries()) for (let k = 0; k < 3; k++) m.push([boule(.035, 8, 6), c, [-3.3 + (i + k * 5) * .47, 2.55 - Math.abs(Math.sin((i + k * 5) * .9)) * .12, -4.48]]);
    p.push([-1.1, .55, -3.95, 0], [-.6, .55, -3.95, 0]); affiche(g, 'CHEZ NOWIS', 1.5, .42, -1.5, 1.95, -4.5, 0, '#123c69', '#ffd166');
    return ['#6b4326', '#fff0d8', '#8a5a3a', 1.9, 1.9];
  },
  gymnase(g, m, p) {
    sol(g, 13, 15, .8, (c, w, h) => { planches('#d9a35f', '#a96d33')(c, w, h); }, [3, 3.5], .35);
    murs(m, 6.2, -5.6, 7.6, 5, '#dfe5cf', '#c9ccbf'); m.push([boite(12.4, 1.5, .04), '#2f7f6f', [0, .75, -5.52]], ...[-1, 1].map((s) => [boite(.04, 1.5, 13), '#2f7f6f', [s * 6.12, .75, 1]]));
    for (let x = -3.4; x <= 3.4; x += 1.7) { m.push([boite(1.3, .9, .04), '#bfe3f2', [x, 3.9, -5.52]]); for (const d of [-.65, 0, .65]) m.push([boite(.05, .95, .06), '#fff', [x + d, 3.9, -5.5]]); }
    m.push([boite(1.7, 1.05, .05), '#fff', [0, 2.75, -5.3]], [boite(.6, .45, .055), '#e63946', [0, 2.62, -5.295]], [boite(.52, .37, .06), '#fff', [0, 2.62, -5.292]], [anneau(.23, .018), '#ff6b1a', [0, 2.4, -5.02], [PI / 2, 0, 0]], [tube(.22, .13, .35, 12), '#f7f7f7', [0, 2.2, -5.02]]);
    for (const s of [-1, 1]) for (let y = .4; y < 2.9; y += .28) m.push([tube(.022, .022, 1.7, 8), '#c98f5a', [s * 4.6, y, -5.4], [0, 0, PI / 2]]);
    for (const s of [-1, 1]) for (const d of [-.85, .85]) m.push([boite(.07, 2.8, .1), '#a8713d', [s * 4.6 + d, 1.5, -5.42]]);
    for (const [x, c] of [[-2.4, '#e2711d'], [-2.05, '#e63946'], [2.3, '#2374e1']]) m.push([boule(.15), c, [x, .15, -5.1]]);
    for (const s of [-1, 1]) for (let r = 0; r < 2; r++) { m.push([boite(.4, .06, 7), '#c98f5a', [s * (4.7 + r * .7), .45 + r * .4, -.2]], [boite(.3, .4 + r * .4, .08), '#4b5563', [s * (4.7 + r * .7), .22 + r * .2, -3]], [boite(.3, .4 + r * .4, .08), '#4b5563', [s * (4.7 + r * .7), .22 + r * .2, 2.6]]); for (let z = -3.3; z < 3; z += .62) if (Math.random() < .75) p.push([s * (4.7 + r * .7), .47 + r * .4, z, -s * PI / 2]); }
    affiche(g, 'TOURNOI NOWIS', 3.4, .55, 0, 1.75, -5.48, 0, '#ffd23f', '#16324f');
    return ['#dfe5cf', '#ffffff', '#c09a6a', 2.0, 2.0];
  },
  arena(g, m, p) {
    sol(g, 22, 22, 0, (c, w, h) => { c.fillStyle = '#b9d3de'; c.fillRect(0, 0, w, h); c.strokeStyle = '#ffffff66'; for (let i = 0; i < 90; i++) { c.beginPath(); c.arc(Math.random() * w, Math.random() * h, 40 + Math.random() * 120, 0, 1.5); c.stroke(); } c.strokeStyle = '#d7263d'; c.lineWidth = 6; c.strokeRect(0, 253, w, 0); c.strokeStyle = '#2374e1'; c.lineWidth = 12; c.beginPath(); c.moveTo(0, 110); c.lineTo(w, 110); c.moveTo(0, 400); c.lineTo(w, 400); c.stroke(); }, [1, 1], .18);
    for (let x = -3.9; x < 3.9; x += 1.3) m.push([boite(1.28, 1, .08), '#ffffff', [x + .65, .5, -4.2]], [boite(1.28, .16, .09), '#ffd11a', [x + .65, .08, -4.2]], [boite(1.28, .05, .1), '#2374e1', [x + .65, 1.02, -4.2]]);
    for (const s of [-1, 1]) for (let z = -4.2; z < 5; z += 1.3) m.push([boite(.08, 1, 1.28), '#ffffff', [s * 3.9, .5, z + .65]], [boite(.09, .16, 1.28), '#ffd11a', [s * 3.9, .08, z + .65]], [boite(.1, .05, 1.28), '#2374e1', [s * 3.9, 1.02, z + .65]]);
    m.push([boite(1.4, .8, .02), '#d7263d', [2.7, .55, -4.14]], [boite(1.4, .8, .02), '#16324f', [-2.7, .55, -4.14]]);
    gradins(m, p, 5, 4.7, 5, .42, '#c0283a'); for (let x = -6; x <= 6; x += 2) m.push([boite(.1, .4, 20), '#7a8794', [x, 5.4, 0]]);
    m.push([boite(1.9, 1.1, 1.9), '#1c222c', [0, 4.7, -3.8]]); affiche(g, 'NOWIS', 1.7, .8, 0, 4.7, -2.84, 0, '#0c1220', '#ffb400', true); affiche(g, 'CRÉATION NOWIS', 2.6, .55, 0, .58, -4.13, 0, '#ffffff', '#d7263d');
    return ['#9fb4c4', '#f4fbff', '#8fa6b5', 2.1, 1.9];
  },
  stade(g, m, p) {
    sol(g, 26, 24, 0, (c, w, h) => { c.fillStyle = '#c23b2e'; c.fillRect(0, 0, w, h); for (let i = 0; i < 4000; i++) { c.fillStyle = i % 2 ? '#ffffff0c' : '#0000000e'; c.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }, [3, 3], .8);
    barrieres(m, 3.7, 4.4, '#16324f', '#ffd166'); gradins(m, p, 7, 4.6, 5.3, .48, '#2a5d8f');
    for (const x of [-3.4, 0, 3.4]) m.push([boite(.14, .14, 18), '#3a4150', [x, 6.6, 0]]);
    for (const x of [-3.4, 0, 3.4]) for (const z of [-4, -1, 2]) m.push([boite(.6, .12, .4), '#fffbe6', [x, 6.45, z]]);
    const fan = ['#e63946', '#ffd166', '#2a9d8f', '#f4f1de', '#8338ec', '#fb8500', '#219ebc', '#ef476f', '#90be6d']; fan.forEach((c, i) => m.push([boite(.75, 1.15, .03), c, [(i - 4) * 1.1, 5.4, -8.5]], [boite(.75, .3, .035), '#fff', [(i - 4) * 1.1, 5.4, -8.5]]));
    affiche(g, 'NOWIS.STORE', 2.6, .5, 0, .36, -4.36, 0, '#16324f', '#ffd166');
    return ['#29405e', '#ffffff', '#7a4038', 1.9, 2.3];
  },
  mondial(g, m, p) {
    sol(g, 28, 26, 0, (c, w, h) => { c.fillStyle = '#7a0f24'; c.fillRect(0, 0, w, h); c.strokeStyle = '#ffcf4d'; c.lineWidth = 3; for (let r = 30; r < 360; r += 60) { c.globalAlpha = .35; c.beginPath(); c.arc(w / 2, h / 2, r, 0, 7); c.stroke(); } }, [1, 1], .45);
    barrieres(m, 3.9, 4.6, '#17131f', '#ffcf4d'); gradins(m, p, 8, 4.8, 5.5, .5, '#3a2148');
    for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; m.push([boite(.5, .3, .5), '#fff3c4', [Math.cos(a) * 3.2, 6.6, Math.sin(a) * 3.2 - .5]]); } m.push([anneau(3.2, .1), '#ffcf4d', [0, 6.75, -.5], [PI / 2, 0, 0]]);
    // trophée géant
    m.push([tube(.5, .6, .5, 26), '#17131f', [0, .95, -5.1]], [tube(.1, .22, .5), '#ffcf4d', [0, 1.4, -5.1]], [tube(.5, .16, .75, 26), '#ffcf4d', [0, 1.95, -5.1]], [anneau(.52, .05), '#fff0b0', [0, 2.32, -5.1], [PI / 2, 0, 0]], ...[-1, 1].map((s) => [anneau(.24, .045), '#ffcf4d', [s * .55, 2, -5.1]]), [boule(.33), '#ffffff', [0, 2.55, -5.1]]);
    affiche(g, 'CHAMPIONNAT DU MONDE', 5, .5, 0, .36, -4.56, 0, '#17131f', '#ffcf4d');
    return ['#1d1230', '#ffe9c9', '#5a1f3a', 1.6, 2.7];
  },
  arcade(g, m, p) {
    sol(g, 12, 15, .8, (c, w, h) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { c.fillStyle = (x + y) % 2 ? '#19c3c9' : '#f23d8f'; c.fillRect(x * 64, y * 64, 64, 64); } }, [1.5, 1.9], .3);
    murs(m, 5.6, -5.4, 7.6, 4.2, '#3b1a78', '#21104a');
    const cols = ['#ffd23f', '#19c3c9', '#ff6b35', '#7fdc4a', '#f23d8f', '#ffffff'];
    [-4.6, -3.5, -2.4, 2.4, 3.5, 4.6].forEach((x, i) => m.push([boite(.8, 1.75, .7), cols[i], [x, .87, -4.9]], [boite(.68, .5, .04), '#0c0820', [x, 1.35, -4.55], [-.12, 0, 0]], [boite(.8, .1, .4), '#1b1236', [x, .98, -4.45], [.15, 0, 0]], [boite(.8, .24, .74), '#1b1236', [x, 1.82, -4.88]], [boule(.05), '#e63946', [x - .2, 1.1, -4.4]], [boule(.03), '#ffd23f', [x + .1, 1.06, -4.38]], [boule(.03), '#7fdc4a', [x + .22, 1.06, -4.38]], [boite(.12, .12, .05), cols[(i + 2) % 6], [x - .12, 1.4, -4.53]], [boite(.2, .06, .05), cols[(i + 3) % 6], [x + .12, 1.25, -4.52]]));
    const canard = (x, z, s, ry) => { for (const [ge, c, po, ro, e = 1] of [[boule(.8), '#ffd21f', [0, .65, 0], [0, 0, 0], [1, .8, 1.2]], [boule(.55), '#ffd21f', [0, 1.45, .35]], [boule(.25), '#ff8a1f', [0, 1.38, .92], [0, 0, 0], [1.2, .45, 1]], [boule(.09), '#111', [.24, 1.6, .82]], [boule(.09), '#111', [-.24, 1.6, .82]]]) { const [a, b] = [Math.cos(ry), Math.sin(ry)]; m.push([ge, c, [x + (po[0] * a + po[2] * b) * s, po[1] * s, z + (po[2] * a - po[0] * b) * s], [0, ry, 0], (Array.isArray(e) ? e : [e, e, e]).map((v) => v * s)]); } };
    canard(-4.3, -2, .8, 1.2); canard(4.4, -2.4, .95, -1.1); canard(0, -5, .55, 0);
    m.push([boule(.4, 14, 10), '#dfe8ff', [0, 3.3, -1.5]], [tube(.01, .01, .6), '#fff', [0, 3.9, -1.5]]);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) m.push([boite(.05, .07, 12), cols[i], [s * 5.5, 2.3 + i * .22, 1]]);
    for (const s of [-1, 1]) for (let z = -.6; z < 3.5; z += .7) p.push([s * 4.6, .3, z, -s * PI / 2]);
    affiche(g, 'ARCADE NOWIS', 4.4, .85, 0, 3.05, -5.3, 0, '#21104a', '#ffd23f', true);
    return ['#21104a', '#ffffff', '#a05ad0', 2.2, 1.7];
  },
};
export let nomSalle = '';
export function entrer(nom) {
  if (nom === nomSalle) return; nomSalle = nom;
  if (salle) { scene.remove(salle); salle.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) { o.geometry.dispose(); if (o.material !== mat) { o.material.map?.dispose(); o.material.dispose(); } } if (o.isInstancedMesh) o.dispose(); }); }
  salle = new T.Group(); foules.length = 0; const m = [], p = [];
  const [fond, c1, c2, i1, i2] = SALLES[nom](salle, m, p);
  salle.add(piece(m, false, false)); foule(salle, p); scene.add(salle);
  scene.background = new T.Color(fond); ciel.color.set(c1); ciel.groundColor.set(c2); ciel.intensity = i1; soleil.intensity = i2;
}
export const animer = (v) => { excite = Math.max(excite, v); };
let horloge = 0;
export function majMonde(dt) {
  horloge += dt; excite = Math.max(0, excite - dt * .5); bougeConfettis(dt);
  foules.forEach((f, i) => { f.position.y = Math.abs(Math.sin(horloge * (excite > .1 ? 8 : 1.6) + i * 2.1)) * (.015 + excite * .16); });
  cible.scale.setScalar(1 + Math.sin(horloge * 9) * .1);
}

// ---------- Tableau de pointage, style chiffres qu'on tourne ----------
const ct = document.createElement('canvas'); ct.width = 1024; ct.height = 400; const tt = new T.CanvasTexture(ct); tt.colorSpace = T.SRGBColorSpace;
export const tableau = new T.Mesh(new T.PlaneGeometry(1.7, .664), new T.MeshBasicMaterial({ map: tt })); tableau.position.set(0, 2.42, -3.35); tableau.visible = false; scene.add(tableau);
export function ecrireTableau(a, b, s, service, bas) {
  const c = ct.getContext('2d'); c.fillStyle = '#14161c'; c.fillRect(0, 0, 1024, 400);
  [[a, s[0], 40, '#d7263d'], [b, s[1], 524, '#1f1f26']].forEach(([n, v, x, f], i) => {
    c.fillStyle = f; c.fillRect(x + 90, 84, 280, 230); c.fillStyle = '#00000055'; c.fillRect(x + 90, 197, 280, 4); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `190px ${TIT}`; c.fillText(v, x + 230, 205, 270);
    c.font = '700 44px Barlow,sans-serif'; c.fillText(n, x + 230, 44, 450); if (service === i) { c.fillStyle = '#ff9d1e'; c.beginPath(); c.arc(x + 40, 200, 24, 0, 7); c.fill(); }
  });
  c.fillStyle = '#ffd23f'; c.font = '700 44px Barlow,sans-serif'; c.fillText(bas || '', 512, 356, 980); tt.needsUpdate = true;
}
