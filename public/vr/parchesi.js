// Moteur partagé avec public/jeux/parchesi/index.html
const COLORS = ['jaune', 'bleu', 'rouge', 'vert'];        // ordre de jeu (sens du parcours)
const COLOR_NAMES = { jaune: 'Jaune', bleu: 'Bleu', rouge: 'Rouge', vert: 'Vert' };
const EXIT = { jaune: 5, bleu: 22, rouge: 39, vert: 56 };  // cases de sortie
const ENTRY = { jaune: 68, bleu: 17, rouge: 34, vert: 51 }; // dernière case avant le couloir
const SAFE = new Set([5, 12, 17, 22, 29, 34, 39, 46, 51, 56, 63, 68]);
const RUNES = [9, 26, 43, 60];
const TRACK_LEN = 64;   // progression 0..63 sur la piste commune
const META = 71;        // 64..70 couloir (7 cases), 71 = arrivée
const SPELLS = {
  bouclier: { nom: 'Bouclier', desc: "Tes pions ne peuvent pas être capturés jusqu'à ton prochain tour." },
  teleport: { nom: 'Téléportation', desc: 'Ajoute un mouvement magique de +3 cases.' },
  gel: { nom: 'Gel', desc: "L'adversaire le plus avancé lancera un dé de moins à son prochain tour." },
};
// ----- Règles configurables -----
const PRESETS = {
  classique: { des: 2, pitons: 4, sortieVrai5: false, sortieObligatoire: true, doubleRejoue: true, troisDoublesPenalite: true, doubleDebarre: true, tripleRelance: false, captureObligatoire: false, bonusCapture: true, bonusArrivee: true, casesUneCouleur: false, sortieCapture: true },
  trois: { des: 3, pitons: 8, sortieVrai5: true, sortieObligatoire: true, doubleRejoue: false, troisDoublesPenalite: false, doubleDebarre: true, tripleRelance: true, captureObligatoire: true, bonusCapture: true, bonusArrivee: false, casesUneCouleur: true, sortieCapture: true },
};
const PRESET_NAMES = { classique: 'Classique (2 dés, 4 pitons)', trois: 'Règles à 3 dés (8 pitons)' };
const RULE_OPTS = [ // clé, libellé, aide, seulement pour (null = les deux)
  ['sortieVrai5', 'Sortie seulement avec un vrai 5', 'Une somme de 5 (2+3, 4+1) ne sort pas de piton.', null],
  ['sortieObligatoire', 'Un 5 doit servir à sortir un piton', 'Si un piton peut sortir, le 5 doit servir à le sortir.', null],
  ['sortieCapture', 'La sortie capture sur sa case de sortie', 'Sortir sur sa case de sortie occupée par un adversaire le capture (sinon la sortie est bloquée).', null],
  ['doubleRejoue', 'Double = on relance', 'Après un double, on relance les dés.', null],
  ['tripleRelance', 'Triple = on relance', 'Trois dés pareils : on relance les dés.', 3],
  ['troisDoublesPenalite', '3e relance de suite = pénalité', 'À la 3e relance de suite, le dernier piton joué retourne à sa forteresse et le tour finit.', null],
  ['doubleDebarre', 'Un double oblige à débarrer', 'Avec un double, on doit ouvrir ses barrières avec la valeur du double.', null],
  ['captureObligatoire', 'Capture obligatoire', 'Si tu peux capturer (« tuer »), tu es obligé.', null],
  ['bonusCapture', 'Bonus de 20 cases par capture', 'Chaque capture donne un mouvement bonus de 20 cases.', null],
  ['bonusArrivee', "Bonus de 10 cases à l'arrivée", 'Chaque piton qui arrive au centre donne 10 cases.', null],
  ['casesUneCouleur', 'Cases protégées : une seule couleur', "Deux couleurs différentes ne partagent jamais un château : on ne peut pas s'y arrêter s'il y a un adversaire.", null],
];
function makeRules(r) {
  r = r || {};
  const preset = r.preset === 'trois' ? 'trois' : 'classique';
  const out = { preset, ...PRESETS[preset] };
  for (const k in PRESETS.classique) if (k !== 'des' && k !== 'pitons' && typeof r[k] === 'boolean') out[k] = r[k];
  if (out.des !== 3) out.tripleRelance = false;
  return out;
}

function absSquare(color, p) { return ((EXIT[color] - 1 + p) % 68) + 1; }
function locKey(color, p) {
  if (p < 0) return 'B' + color;
  if (p < TRACK_LEN) return 'T' + absSquare(color, p);
  if (p < META) return 'P' + color + (p - TRACK_LEN + 1);
  return 'M' + color;
}

function createGame(opts) {
  // opts.seats: [{color,name,type:'humain'|'ia'}] (actifs seulement), opts.magic
  const rules = makeRules(opts.rules);
  const players = opts.seats.map(s => ({
    color: s.color, name: s.name, type: s.type, owner: s.owner || null, wasHuman: s.type === 'humain',
    pawns: Array.from({ length: rules.pitons }, (_, i) => ({ id: i, p: -1, t: 0 })),
    spells: [], frozen: false, shield: false, finished: false,
  }));
  return {
    players, current: 0, phase: 'roll', units: [], dice: Array(rules.des).fill(0), rules,
    doubles: 0, reroll: false, dblVal: null, lastMoved: null, magic: !!opts.magic,
    runes: Object.fromEntries(RUNES.map(r => [r, 0])), turn: 1, stamp: 0,
    winner: null, log: [],
  };
}

function allPawns(g) {
  const out = [];
  g.players.forEach((pl, pi) => pl.pawns.forEach(pw => out.push({ pi, pl, pw, key: locKey(pl.color, pw.p) })));
  return out;
}
function occupants(g, key) { return allPawns(g).filter(o => o.key === key && key[0] !== 'B' && key[0] !== 'M'); }
function isBlockade(occ) { return occ.length >= 2 && occ[0].pi === occ[1].pi; }

// Vérifie un déplacement de `steps` cases pour le pion. Renvoie null si illégal.
function checkMove(g, pi, pawnId, steps, ignore) {
  const pl = g.players[pi], pw = pl.pawns[pawnId];
  if (pw.p < 0 || pw.p >= META) return null;
  const to = pw.p + steps;
  if (to > META) return null;
  const path = [];
  for (let s = pw.p + 1; s <= to; s++) {
    const key = locKey(pl.color, s);
    path.push(s);
    if (s === META) break;
    const occ = occupants(g, key).filter(o => !(o.pi === pi && o.pw.id === pawnId));
    if (s < to) { if (isBlockade(occ)) return null; }
    else {
      if (occ.length >= 2) return null;
      if (g.rules.casesUneCouleur && s < TRACK_LEN && SAFE.has(absSquare(pl.color, s)) && occ.some(o => o.pi !== pi)) return null;
      if (occ.length === 1 && occ[0].pi !== pi) {
        const sq = s < TRACK_LEN ? absSquare(pl.color, s) : 0;
        if (s < TRACK_LEN && !SAFE.has(sq)) {
          if (occ[0].pl.shield) return null;
          return { to, path, capture: { pi: occ[0].pi, id: occ[0].pw.id } };
        }
      }
    }
  }
  return { to, path, capture: null };
}

function checkExit(g, pi, pawnId) {
  const pl = g.players[pi], pw = pl.pawns[pawnId];
  if (pw.p !== -1) return null;
  const occ = occupants(g, 'T' + EXIT[pl.color]);
  if (g.rules.casesUneCouleur) {
    const foes = occ.filter(o => o.pi !== pi);
    if (!foes.length) return occ.length < 2 ? { to: 0, path: [0], capture: null, exit: true } : null;
    if (!g.rules.sortieCapture || foes.some(o => o.pl.shield)) return null;
    foes.sort((a, b) => b.pw.t - a.pw.t);
    return { to: 0, path: [0], capture: { pi: foes[0].pi, id: foes[0].pw.id }, capture2: foes[1] ? { pi: foes[1].pi, id: foes[1].pw.id } : null, exit: true };
  }
  if (occ.length < 2) return { to: 0, path: [0], capture: null, exit: true };
  if (occ.every(o => o.pi === pi) || !g.rules.sortieCapture) return null;
  // case pleine avec au moins un adversaire : on capture le dernier arrivé
  const foes = occ.filter(o => o.pi !== pi && !o.pl.shield).sort((a, b) => b.pw.t - a.pw.t);
  if (!foes.length) return null;
  return { to: 0, path: [0], capture: { pi: foes[0].pi, id: foes[0].pw.id }, exit: true };
}

function hasBlockade(g, pi) {
  const pl = g.players[pi];
  const keys = {};
  pl.pawns.forEach(pw => { if (pw.p >= 0 && pw.p < META) { const k = locKey(pl.color, pw.p); keys[k] = (keys[k] || 0) + 1; } });
  return Object.keys(keys).filter(k => keys[k] >= 2);
}

// Liste de tous les coups légaux : {pawn, units:[indices], value, kind, res}
function legalMoves(g) {
  if (g.phase !== 'move' || g.winner) return [];
  const pi = g.current, pl = g.players[pi];
  const moves = [];
  const seen = new Set();
  g.units.forEach((u, ui) => {
    pl.pawns.forEach(pw => {
      const sig = u.kind + u.v + ':' + pw.id;
      if (seen.has(sig)) return; seen.add(sig);
      let res = null;
      if (pw.p === -1) { if (u.kind === 'die' && u.v === 5) res = checkExit(g, pi, pw.id); }
      else res = checkMove(g, pi, pw.id, u.v);
      if (res) moves.push({ pawn: pw.id, units: [ui], value: u.v, kind: res.exit ? 'sortie' : u.kind, res });
    });
  });
  // Sortie avec la somme de deux dés = 5 (ex. 1+4, 2+3), sauf si « vrai 5 » exigé
  const dieIdx = g.units.map((u, i) => u.kind === 'die' ? i : -1).filter(i => i >= 0);
  const R = g.rules;
  if (!R.sortieVrai5) {
    const pw = pl.pawns.find(x => x.p === -1);
    const res = pw ? checkExit(g, pi, pw.id) : null;
    const seenSum = new Set();
    if (res) for (let x = 0; x < dieIdx.length; x++) for (let y = x + 1; y < dieIdx.length; y++) {
      const a = dieIdx[x], b = dieIdx[y], va = g.units[a].v, vb = g.units[b].v;
      if (va + vb !== 5 || va === 5 || vb === 5) continue;
      const sig = Math.min(va, vb) + '+' + Math.max(va, vb); if (seenSum.has(sig)) continue; seenSum.add(sig);
      moves.push({ pawn: pw.id, units: [a, b], value: 5, kind: 'somme', res });
    }
  }
  // Règle : un dé de 5 doit servir à sortir un pion si c'est possible
  let out = moves;
  const exitWith5 = out.filter(m => m.kind === 'sortie');
  const isDie = (m, v) => m.units.length === 1 && g.units[m.units[0]].kind === 'die' && (v == null || g.units[m.units[0]].v === v);
  if (R.sortieObligatoire && exitWith5.length) out = out.filter(m => !isDie(m, 5) || m.kind === 'sortie');
  // Règle : avec un double, on doit d'abord ouvrir (débarrer) ses barrières avec un dé de la valeur doublée
  if (R.doubleDebarre && g.dblVal != null) {
    const blocks = hasBlockade(g, pi);
    if (blocks.length) {
      const breakers = out.filter(m => isDie(m, g.dblVal) && m.kind !== 'sortie' && blocks.includes(locKey(pl.color, pl.pawns[m.pawn].p)));
      if (breakers.length) out = out.filter(m => breakers.includes(m) || !isDie(m) && m.kind !== 'somme' || m.kind === 'sortie');
    }
  }
  // Règle : « si tu peux tuer, t'es obligé »
  if (R.captureObligatoire) { const caps = out.filter(m => m.res.capture); if (caps.length) out = caps; }
  return out;
}

function rand6(rng) { return 1 + Math.floor(rng() * 6); }

// Lancer de dés. Renvoie la liste d'événements.
function roll(g, rng, forced) {
  if (g.phase !== 'roll' || g.winner) return [];
  const pl = g.players[g.current];
  const ev = [];
  const R = g.rules, nd = R.des;
  const dice = Array.from({ length: nd }, (_, i) => forced && forced[i] ? forced[i] : rand6(rng));
  if (pl.frozen) { dice[nd - 1] = 0; pl.frozen = false; ev.push({ type: 'gelé', pi: g.current }); }
  g.dice = dice;
  const live = dice.filter(v => v), cnt = {};
  live.forEach(v => cnt[v] = (cnt[v] || 0) + 1);
  const maxC = Math.max(0, ...Object.values(cnt));
  const dbl = maxC >= 2, triple = nd === 3 && maxC === 3;
  g.dblVal = dbl ? +Object.keys(cnt).find(k => cnt[k] >= 2) : null;
  g.reroll = (R.doubleRejoue && dbl) || (R.tripleRelance && triple);
  ev.push({ type: 'roll', dice: dice.slice(), double: dbl && !triple, triple, reroll: g.reroll });
  if (g.reroll) {
    g.doubles++;
    if (R.troisDoublesPenalite && g.doubles >= 3) {
      ev.push({ type: 'troisDoubles', pi: g.current });
      const lm = g.lastMoved;
      if (lm) {
        const pw = pl.pawns[lm];
        if (pw.p >= 0 && pw.p < TRACK_LEN) {
          const from = pw.p; pw.p = -1;
          ev.push({ type: 'renvoi', pi: g.current, id: lm, from });
        }
      }
      g.units = [];
      endTurn(g, ev, true);
      return ev;
    }
  }
  g.units = g.units.filter(u => u.kind !== 'die');
  live.forEach(v => g.units.push({ kind: 'die', v }));
  g.phase = 'move';
  afterAction(g, ev);
  return ev;
}

function applyMove(g, move, rng) {
  const pi = g.current, pl = g.players[pi], pw = pl.pawns[move.pawn];
  const ev = [];
  const from = pw.p;
  const res = move.res;
  // retirer les unités utilisées (indices décroissants)
  [...move.units].sort((a, b) => b - a).forEach(i => g.units.splice(i, 1));
  pw.p = res.to; pw.t = ++g.stamp;
  g.lastMoved = pw.id;
  ev.push({ type: 'move', pi, id: pw.id, from, path: res.path, exit: !!res.exit });
  for (const c of [res.capture, res.capture2]) {
    if (!c) continue;
    const v = g.players[c.pi].pawns[c.id];
    const vfrom = v.p; v.p = -1;
    ev.push({ type: 'capture', pi, id: pw.id, vpi: c.pi, vid: c.id, from: vfrom, bonus: g.rules.bonusCapture });
    if (g.rules.bonusCapture) g.units.push({ kind: 'bonus', v: 20 });
  }
  if (pw.p === META) {
    ev.push({ type: 'arrivée', pi, id: pw.id });
    if (pl.pawns.every(x => x.p === META)) {
      pl.finished = true; g.winner = pi; g.phase = 'over';
      ev.push({ type: 'victoire', pi });
      return ev;
    }
    if (g.rules.bonusArrivee) g.units.push({ kind: 'bonus', v: 10 });
  }
  if (g.magic && pw.p >= 0 && pw.p < TRACK_LEN) {
    const sq = absSquare(pl.color, pw.p);
    if (g.runes[sq] === 0 && RUNES.includes(sq)) {
      g.runes[sq] = 8;
      if (pl.spells.length < 2) {
        const keys = Object.keys(SPELLS);
        const sp = keys[Math.floor(rng() * keys.length)];
        pl.spells.push(sp);
        ev.push({ type: 'rune', pi, sq, spell: sp });
      }
    }
  }
  afterAction(g, ev);
  return ev;
}

function castSpell(g, idx) {
  const pl = g.players[g.current];
  if (!g.magic || g.winner || idx < 0 || idx >= pl.spells.length) return [];
  if (g.phase !== 'roll' && !(g.phase === 'move' && legalMoves(g).length)) return [];
  const sp = pl.spells.splice(idx, 1)[0];
  const ev = [{ type: 'sort', pi: g.current, spell: sp }];
  if (sp === 'bouclier') pl.shield = true;
  if (sp === 'teleport') g.units.push({ kind: 'magie', v: 3 });
  if (sp === 'gel') {
    let best = -1, bestScore = -1;
    g.players.forEach((o, oi) => {
      if (oi === g.current || o.finished) return;
      const sc = o.pawns.reduce((s, x) => s + (x.p + 1), 0);
      if (sc > bestScore) { bestScore = sc; best = oi; }
    });
    if (best >= 0) { g.players[best].frozen = true; ev[0].target = best; }
  }
  if (g.phase === 'move') afterAction(g, ev);
  return ev;
}

function afterAction(g, ev) {
  if (g.phase !== 'move' || g.winner) return;
  if (!g.units.length || !legalMoves(g).length) {
    if (g.units.length) ev.push({ type: 'aucunCoup', pi: g.current, perdus: g.units.map(u => u.v) });
    g.units = [];
    if (g.reroll) { g.phase = 'roll'; g.dblVal = null; g.reroll = false; ev.push({ type: 'rejouer', pi: g.current, why: g.dice.filter(v => v).length === 3 && new Set(g.dice).size === 1 ? 'triple' : 'double' }); }
    else endTurn(g, ev, false);
  }
}

function endTurn(g, ev, forced) {
  g.units = []; g.doubles = 0; g.reroll = false; g.dblVal = null; g.lastMoved = null;
  const n = g.players.length;
  let nx = g.current;
  do { nx = (nx + 1) % n; } while (g.players[nx].finished && nx !== g.current);
  g.current = nx; g.phase = 'roll'; g.turn++;
  g.players[nx].shield = false;
  for (const r in g.runes) if (g.runes[r] > 0) g.runes[r]--;
  ev.push({ type: 'tour', pi: nx });
}

// ===== IA =====
function threatAt(g, pi, key) {
  if (key[0] !== 'T') return 0;
  const sq = +key.slice(1);
  if (SAFE.has(sq)) return 0;
  let t = 0;
  g.players.forEach((o, oi) => {
    if (oi === pi) return;
    o.pawns.forEach(pw => {
      if (pw.p < 0 || pw.p >= TRACK_LEN) return;
      const os = absSquare(o.color, pw.p);
      const dist = (sq - os + 68) % 68;
      if (dist >= 1 && dist <= 12 && pw.p + dist < TRACK_LEN) t += dist <= 6 ? 1 : 0.5;
    });
    if (o.pawns.some(pw => pw.p === -1) && EXIT[o.color] === sq) t += 1;
  });
  return t;
}
function scoreMove(g, m) {
  const pi = g.current, pl = g.players[pi], pw = pl.pawns[m.pawn];
  const from = pw.p, to = m.res.to;
  let s = 0;
  const R = g.rules || {};
  for (const c of [m.res.capture, m.res.capture2]) if (c) s += (R.bonusCapture === false ? 80 : 120) + Math.max(0, g.players[c.pi].pawns[c.id].p);
  if (to === META) s += R.bonusArrivee === false ? 70 : 90;
  // 3 dés : garder un dé pour un piton libre plutôt que d'en laisser un seul derrière ; récompenser l'ouverture d'une barrière exigée
  if (g.dblVal != null && m.kind === 'die' && m.value === g.dblVal && from >= 0 && from < TRACK_LEN && occupants(g, locKey(pl.color, from)).filter(o => o.pi === pi).length === 2) s += 10;
  if (m.res.exit) s += 70;
  const toKey = locKey(pl.color, to), fromKey = from >= 0 ? locKey(pl.color, from) : null;
  if (to >= TRACK_LEN && from < TRACK_LEN) s += 35;
  if (to < TRACK_LEN) {
    const sq = absSquare(pl.color, to);
    if (SAFE.has(sq)) s += R.casesUneCouleur ? 28 : 18;
    if (g.magic && RUNES.includes(sq) && g.runes[sq] === 0) s += 15;
    if (!pl.shield) s -= threatAt(g, pi, toKey) * 22;
    if (occupants(g, toKey).some(o => o.pi === pi)) s += 8;
  }
  if (fromKey && from < TRACK_LEN && !pl.shield) s += threatAt(g, pi, fromKey) * 18;
  s += (to - Math.max(from, 0)) * 0.6 + (from >= 0 ? from * 0.05 : 0);
  return s;
}
function aiChoose(g) {
  const ms = legalMoves(g);
  if (!ms.length) return null;
  let best = ms[0], bs = -1e9;
  ms.forEach(m => { const s = scoreMove(g, m) + Math.random() * 0.5; if (s > bs) { bs = s; best = m; } });
  return best;
}

const Engine = { PRESETS, PRESET_NAMES, RULE_OPTS, makeRules, COLORS, COLOR_NAMES, EXIT, ENTRY, SAFE, RUNES, TRACK_LEN, META, SPELLS, absSquare, locKey,
  createGame, legalMoves, roll, applyMove, castSpell, aiChoose, occupants, hasBlockade, checkMove };
export {Engine}
export function coordinates(THREE){
const E=Engine
const ARM = { jaune: 0, bleu: 1, rouge: 2, vert: 3 };
const D = [new THREE.Vector2(0, 1), new THREE.Vector2(1, 0), new THREE.Vector2(0, -1), new THREE.Vector2(-1, 0)];
const Pp = k => D[(k + 1) % 4];
function squareXY(n) {
  const m = (n + 8) % 68, k = Math.floor(m / 17), j = m % 17;
  let lane, r;
  if (j < 8) { lane = -1; r = j; } else if (j === 8) { lane = 0; r = 7; } else { lane = 1; r = 16 - j; }
  return D[k].clone().multiplyScalar(2 + r).add(Pp(k).clone().multiplyScalar(lane));
}
function corridorXY(color, i) { const k = ARM[color]; return D[k].clone().multiplyScalar(2 + 7 - i); }
function baseCenter(color) { const k = ARM[color]; return D[k].clone().add(Pp(k)).multiplyScalar(5.5); }
const BASE4 = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
const BASE8 = [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [-1, 0], [1, 0], [0, 1]]; // 3×3 sans le centre
function baseSpot(color, id, n = 4) {
  const k = ARM[color], b = baseCenter(color);
  const s = (n > 4 ? BASE8 : BASE4)[id];
  return b.clone().add(D[k].clone().multiplyScalar(s[0] * 0.78)).add(Pp(k).clone().multiplyScalar(s[1] * 0.78));
}
const META4 = [[1.0, -0.33], [1.0, 0.33], [0.5, -0.62], [0.5, 0.62]];
const META8 = [[1.34, -0.34], [1.34, 0.34], [1.3, -0.98], [1.3, 0.98], [0.86, -0.3], [0.86, 0.3], [0.8, -0.82], [0.8, 0.82]];
function metaSpot(color, id, n = 4) {
  const k = ARM[color];
  const s = (n > 4 ? META8 : META4)[id];
  return D[k].clone().multiplyScalar(s[0]).add(Pp(k).clone().multiplyScalar(s[1]));
}
function cellCenter(color, p) {
  if (p < E.TRACK_LEN) return squareXY(E.absSquare(color, p));
  if (p < E.META) return corridorXY(color, p - E.TRACK_LEN + 1);
  return metaSpot(color, 0);
}
return {cellCenter,baseSpot,squareXY,corridorXY,metaSpot,baseCenter}
}
