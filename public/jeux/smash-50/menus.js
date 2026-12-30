// Un écran = une description simple. Elle est affichée en HTML sur cellulaire, ou peinte sur un panneau 3D dans le casque.
// { titre, sous, argent, retour, onglets:[{l,on,a}], pyr, items:[{l,s,d,a,ton,img,coche,off}], colonnes }
import * as T from '../mecafab/three.js';
import { son } from './sons.js';
import { scene, tete } from './monde.js';
import { JOUEURS } from './data.js';
const TIT = '"Bowlby One",sans-serif', TXT = 'Barlow,sans-serif';

// ---------- Petites photos des objets et des visages ----------
let photo; const album = new Map();
export function vignette(cle, faire, ech = 1, rot = [0, 0, 0], y = 0) {
  if (album.has(cle)) return album.get(cle);
  const c = document.createElement('canvas'); c.width = c.height = 144; album.set(cle, c);
  try {
    if (!photo) {
      const r = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setSize(144, 144, false);
      const s = new T.Scene(), l = new T.DirectionalLight('#fff', 2.4); l.position.set(1, 2, 3); s.add(new T.HemisphereLight('#fff', '#8899aa', 2), l);
      const k = new T.PerspectiveCamera(28, 1, .01, 10); k.position.z = 1; photo = { r, s, k };
    }
    const o = faire(); o.scale.setScalar(ech); o.rotation.set(...rot); o.position.y = y; photo.s.add(o); photo.r.render(photo.s, photo.k); c.getContext('2d').drawImage(photo.r.domElement, 0, 0);
    photo.s.remove(o); o.traverse((m) => m.isMesh && m.geometry.dispose());
  } catch { /* sans photo, le texte suffit */ }
  return c;
}
export const visage = (n) => vignette('v' + n, () => tete(JOUEURS[n - 1].look), 1.12, [.05, -.28, 0], -.03);

// ---------- Pyramide du tournoi ----------
export function dessinerPyramide(py) {
  const c = document.createElement('canvas'), L = 760, n = py.rondes[0].length, R = Math.log2(n) + 1, seize = n === 16;
  const pas = 96, Ht = R * pas + (seize ? 92 : 30); c.width = L; c.height = Ht; const g = c.getContext('2d');
  const pos = (r, i) => { const k = n >> r, x = (i + .5) * L / k; let y = Ht - 48 - r * pas; if (seize) y += r ? -40 : (i % 2 ? -44 : 0); return [x, y]; };
  g.lineWidth = 5; g.lineJoin = 'round';
  for (let r = 0; r < R - 1; r++) for (let i = 0; i < n >> r; i++) {
    const [x, y] = pos(r, i), [x2, y2] = pos(r + 1, i >> 1), q = py.rondes[r]?.[i], passe = py.rondes[r + 1]?.[i >> 1] === q && q !== undefined;
    g.strokeStyle = passe ? (q === 0 ? '#ff9d1e' : '#ffffffcc') : '#ffffff38'; g.beginPath(); g.moveTo(x, y - 30); g.lineTo(x, y2 + 44); g.lineTo(x2, y2 + 44); g.lineTo(x2, y2 + 32); g.stroke();
  }
  for (let r = 0; r < R; r++) for (let i = 0; i < n >> r; i++) {
    const [x, y] = pos(r, i), q = py.rondes[r]?.[i], s = r === R - 1 ? 40 : 34, sorti = q !== undefined && py.rondes[r + 1] && py.rondes[r + 1][i >> 1] !== q;
    g.globalAlpha = sorti ? .42 : 1; g.beginPath(); g.arc(x, y, s, 0, 7); g.fillStyle = q === undefined ? '#0a3b2e' : q === 0 ? '#ff9d1e' : '#f7f2e4'; g.fill(); g.lineWidth = 4; g.strokeStyle = r === R - 1 ? '#ffd23f' : '#ffffff55'; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (q === 0) { g.fillStyle = '#1b1206'; g.font = `22px ${TIT}`; g.fillText('TOI', x, y + 1); }
    else if (q) { g.save(); g.clip(); g.drawImage(visage(q), x - s * 1.05, y - s * 1.05, s * 2.1, s * 2.1); g.restore(); g.beginPath(); g.arc(x + s * .72, y + s * .66, 15, 0, 7); g.fillStyle = '#d7263d'; g.fill(); g.fillStyle = '#fff'; g.font = `700 18px ${TXT}`; g.fillText(q, x + s * .72, y + s * .68); }
    else if (r === R - 1) { g.fillStyle = '#ffd23f'; g.font = `30px ${TIT}`; g.fillText('1', x, y + 1); }
    g.globalAlpha = 1;
  }
  return c;
}

// ---------- HTML ----------
const $ = (s) => document.querySelector(s);
const el = (t, cl, txt) => { const e = document.createElement(t); if (cl) e.className = cl; if (txt !== undefined) e.textContent = txt; return e; };
export function afficher(m, garde) {
  const p = $('#panneau'), haut = garde ? $('#liste')?.scrollTop : 0; p.replaceChildren(); p.className = m.classe || ''; p.hidden = false;
  const tete = el('header');
  if (m.retour) { const b = el('button', 'retour', '‹'); b.setAttribute('aria-label', 'Retour'); b.onclick = () => { son.clic(); m.retour(); }; tete.append(b); }
  const h = el('div', 'titres'); h.append(el('h1', '', m.titre)); if (m.sous) h.append(el('p', '', m.sous)); tete.append(h);
  if (m.argent !== undefined) tete.append(el('span', 'argent', m.argent)); p.append(tete);
  if (m.onglets) { const n = el('nav'); for (const o of m.onglets) { const b = el('button', o.on ? 'on' : '', o.l); b.onclick = () => { son.clic(); o.a(); }; n.append(b); } p.append(n); }
  const l = el('div', m.colonnes === 1 ? 'une' : ''); l.id = 'liste';
  if (m.pyr) { const c = dessinerPyramide(m.pyr); c.className = 'pyr'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Pyramide du tournoi'); l.append(c); }
  for (const i of m.items) {
    const b = el(i.a ? 'button' : 'div', 'item ' + (i.ton || '')); if (i.off) b.disabled = true;
    if (i.img) { const c = el('canvas'); c.width = c.height = 144; c.getContext('2d').drawImage(i.img, 0, 0); b.append(c); }
    const t = el('span', 'txt'); t.append(el('strong', '', i.l)); if (i.s) t.append(el('small', '', i.s)); b.append(t);
    if (i.d) b.append(el('em', '', i.d)); if (i.a) b.onclick = () => { son.clic(); i.a(); }; l.append(b);
  }
  p.append(l); if (garde) l.scrollTop = haut;
}
export const cacher = () => { $('#panneau').hidden = true; };

// ---------- Panneau du casque ----------
const PL = 1200, PH = 900, cv = document.createElement('canvas'); cv.width = PL; cv.height = PH;
const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
export const panneau = new T.Mesh(new T.PlaneGeometry(2, 1.5), new T.MeshBasicMaterial({ map: tex })); panneau.position.set(0, 1.62, -.35); panneau.visible = false; scene.add(panneau);
let mod, page = 0, zones = [], survol = -1;
const FONDS = { rouge: ['#d7263d', '#fff'], noir: ['#1b1c22', '#fff'], or: ['#ff9d1e', '#1b1206'], vert: ['#cfe8d5', '#123c2e'] };
function couper(g, t, l) { if (g.measureText(t).width <= l) return t; while (t.length > 2 && g.measureText(t + '…').width > l) t = t.slice(0, -1); return t + '…'; }
function rr(g, x, y, l, h, r) { g.beginPath(); g.roundRect(x, y, l, h, r); }
export function peindre(m, nouveau = true) {
  if (nouveau) { if (m.titre !== mod?.titre || m.onglets?.findIndex((o) => o.on) !== mod?.onglets?.findIndex((o) => o.on)) page = 0; mod = m; survol = -1; }
  const g = cv.getContext('2d'); zones = []; g.fillStyle = '#0f5a45'; g.fillRect(0, 0, PL, PH); g.strokeStyle = '#f7f2e4'; g.lineWidth = 12; g.strokeRect(12, 12, PL - 24, PH - 24);
  g.textBaseline = 'middle';
  const zone = (x, y, l, h, a, f) => { const i = zones.length; zones.push({ x, y, l, h, a }); f(survol === i); };
  let x0 = 50;
  if (m.retour) { zone(44, 40, 90, 90, m.retour, (s) => { rr(g, 44, 40, 90, 90, 20); g.fillStyle = s ? '#fff' : '#0a3b2e'; g.fill(); g.fillStyle = s ? '#0a3b2e' : '#fff'; g.font = `60px ${TIT}`; g.textAlign = 'center'; g.fillText('‹', 89, 80); }); x0 = 160; }
  g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = `46px ${TIT}`; g.fillText(couper(g, m.titre, 760), x0, m.sous ? 68 : 84); if (m.sous) { g.font = `600 30px ${TXT}`; g.fillStyle = '#d5eadf'; g.fillText(couper(g, m.sous, 780), x0, 114); }
  if (m.argent !== undefined) { g.font = `36px ${TIT}`; const w = g.measureText(m.argent).width + 50; rr(g, PL - 50 - w, 50, w, 66, 33); g.fillStyle = '#ff9d1e'; g.fill(); g.fillStyle = '#1b1206'; g.textAlign = 'center'; g.fillText(m.argent, PL - 50 - w / 2, 86); }
  let y = 156;
  if (m.onglets) { const l = (PL - 100) / m.onglets.length; m.onglets.forEach((o, i) => zone(50 + i * l, y, l - 12, 70, o.a, (s) => { rr(g, 50 + i * l, y, l - 12, 70, 14); g.fillStyle = o.on ? '#f7f2e4' : s ? '#1f8063' : '#0a3b2e'; g.fill(); g.fillStyle = o.on ? '#123c2e' : '#fff'; g.font = `700 32px ${TXT}`; g.textAlign = 'center'; g.fillText(o.l, 50 + i * l + l / 2 - 6, y + 37); })); y += 88; }
  let dispo = m.items, bas = PH - 40;
  if (m.pyr) { const c = dessinerPyramide(m.pyr), h = 420, w = Math.min(1100, c.width * h / c.height); g.drawImage(c, (PL - w) / 2, y, w, h); y += h + 14; }
  const col = m.colonnes === 1 || m.pyr ? (dispo.length > 2 ? 2 : 1) : 2, hi = 112, parPage0 = Math.floor((bas - y) / (hi + 12)) * col, pages = dispo.length > parPage0;
  const parPage = pages ? Math.floor((bas - 84 - y) / (hi + 12)) * col : parPage0, nb = Math.ceil(dispo.length / parPage); page = Math.max(0, Math.min(page, nb - 1));
  const li = (PL - 100 - (col - 1) * 14) / col;
  dispo.slice(page * parPage, (page + 1) * parPage).forEach((it, k) => {
    const x = 50 + (k % col) * (li + 14), yy = y + Math.floor(k / col) * (hi + 12);
    const f = (s) => {
      const [fo, en] = FONDS[it.ton] || ['#f7f2e4', '#17231e']; g.globalAlpha = it.off ? .5 : 1; rr(g, x, yy, li, hi, 18); g.fillStyle = fo; g.fill(); if (s) { g.lineWidth = 8; g.strokeStyle = '#ffd23f'; g.stroke(); }
      let tx = x + 26; if (it.img) { g.drawImage(it.img, x + 6, yy + 4, 104, 104); tx = x + 118; }
      g.font = `700 30px ${TXT}`; const wd = it.d ? g.measureText(it.d).width + 24 : 0; g.fillStyle = en; g.textAlign = 'right'; if (it.d) g.fillText(it.d, x + li - 22, yy + hi / 2);
      g.textAlign = 'left'; g.font = `700 36px ${TXT}`; g.fillText(couper(g, it.l, x + li - tx - wd - 16), tx, yy + (it.s ? 40 : hi / 2)); if (it.s) { g.globalAlpha *= .8; g.font = `600 26px ${TXT}`; g.fillText(couper(g, it.s, x + li - tx - wd - 16), tx, yy + 78); } g.globalAlpha = 1;
    };
    if (it.a && !it.off) zone(x, yy, li, hi, it.a, f); else f(false);
  });
  if (nb > 1) { const yb = PH - 104; for (const [d, x, t] of [[-1, 50, '‹'], [1, PL - 250, '›']]) zone(x, yb, 200, 70, () => { page = (page + d + nb) % nb; peindre(mod, false); }, (s) => { rr(g, x, yb, 200, 70, 16); g.fillStyle = s ? '#1f8063' : '#0a3b2e'; g.fill(); g.fillStyle = '#fff'; g.font = `44px ${TIT}`; g.textAlign = 'center'; g.fillText(t, x + 100, yb + 36); }); g.fillStyle = '#fff'; g.font = `700 32px ${TXT}`; g.textAlign = 'center'; g.fillText(`Page ${page + 1} de ${nb}`, PL / 2, yb + 36); }
  tex.needsUpdate = true;
}
const zoneA = (uv) => { const x = uv.x * PL, y = (1 - uv.y) * PH; return zones.findIndex((z) => x > z.x && x < z.x + z.l && y > z.y && y < z.y + z.h); };
export function survoler(uv) { const i = uv ? zoneA(uv) : -1; if (i !== survol) { survol = i; peindre(mod, false); } return i >= 0; }
export function cliquer(uv) { const z = zones[zoneA(uv)]; if (z) { son.clic(); z.a(); } return !!z; }
