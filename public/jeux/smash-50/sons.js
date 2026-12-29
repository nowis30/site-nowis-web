// Tous les sons sont fabriqués ici, sans fichier audio.
let A, sortie, bruit;
export const reglage = { son: true };
export function reveiller() {
  if (!A) {
    const K = window.AudioContext || window.webkitAudioContext; if (!K) return;
    A = new K(); sortie = A.createDynamicsCompressor(); const g = A.createGain(); g.gain.value = .75; sortie.connect(g).connect(A.destination);
    bruit = A.createBuffer(1, A.sampleRate * 2, A.sampleRate); const d = bruit.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (A.state !== 'running') A.resume().catch(() => {});
}
const pret = () => A && reglage.son && A.state === 'running';
function note(f, d, { v = .3, t = 'sine', vers = f, q = 0, a = .002 } = {}) {
  const o = A.createOscillator(), g = A.createGain(), n = A.currentTime + q; o.type = t;
  o.frequency.setValueAtTime(f, n); o.frequency.exponentialRampToValueAtTime(Math.max(20, vers), n + d);
  g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(v, n + a); g.gain.exponentialRampToValueAtTime(.0008, n + d);
  o.connect(g).connect(sortie); o.start(n); o.stop(n + d + .02);
}
function souffle(f, d, { v = .3, large = 1, q = 0, a = .002, vers = f, type = 'bandpass' } = {}) {
  const s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(), n = A.currentTime + q; s.buffer = bruit; s.loop = true;
  b.type = type; b.Q.value = large; b.frequency.setValueAtTime(f, n); b.frequency.exponentialRampToValueAtTime(vers, n + d);
  g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(v, n + a); g.gain.exponentialRampToValueAtTime(.0008, n + d);
  s.connect(b).connect(g).connect(sortie); s.start(n, Math.random()); s.stop(n + d + .02);
}
const coups = {
  caoutchouc: (k) => { note(880 - k * 180, .06, { v: .35, vers: 420, t: 'triangle' }); souffle(1900, .035, { v: .25 + k * .3 }); },
  cloche: (k) => { for (const f of [520, 1243, 2110, 3320]) note(f * (1 + Math.random() * .02), .55, { v: .13 + k * .05 }); souffle(3000, .04, { v: .4 }); },
  fouet: () => { souffle(900, .09, { v: .4, vers: 3800 }); note(300, .05, { v: .2, t: 'triangle' }); },
  floc: () => { note(190, .13, { v: .5, vers: 70 }); souffle(700, .09, { v: .4, vers: 260 }); },
  guitare: () => { const n = [196, 246.9, 293.7, 392, 493.9][Math.floor(Math.random() * 5)]; for (const m of [1, 1.5, 2]) note(n * m, .8, { v: .14, t: 'sawtooth', q: m * .012 }); },
  pop: () => { note(240, .12, { v: .5, vers: 900 }); },
  bois: () => { note(330, .07, { v: .5, vers: 170, t: 'triangle' }); souffle(600, .05, { v: .4 }); },
};
const cris = {
  canard: () => { for (const q of [0, .11]) note(620, .1, { v: .13, t: 'sawtooth', vers: 410, q }); },
  poulet: () => { note(900, .28, { v: .12, t: 'sawtooth', vers: 1500 }); note(1450, .22, { v: .1, t: 'square', vers: 620, q: .24 }); },
  grenouille: () => { for (const q of [0, .06, .12]) note(170, .06, { v: .25, t: 'square', vers: 120, q }); },
  gelatine: () => note(130, .22, { v: .35, vers: 260 }), basket: () => note(110, .14, { v: .6, vers: 60 }), volley: () => note(150, .1, { v: .5, vers: 80 }), football: () => note(170, .1, { v: .4, vers: 90 }),
  plage: () => note(210, .18, { v: .35, vers: 330 }), super: () => note(500, .16, { v: .25, vers: 1800 }), pneu: () => note(95, .16, { v: .5, vers: 60 }), bombe: () => souffle(5000, .1, { v: .15 }),
};
const joue = (f) => (...x) => { if (pret()) f(...x); };
export const son = {
  coup: joue((genre, force, balle) => { (coups[genre] || coups.caoutchouc)(force); cris[balle]?.(); }),
  rebond: joue((balle) => { note(1250, .045, { v: .28, vers: 760, t: 'triangle' }); if (balle !== 'ping' && Math.random() < .5) cris[balle]?.(); }),
  filet: joue(() => souffle(420, .16, { v: .35 })),
  clic: joue(() => note(700, .05, { v: .16, t: 'triangle', vers: 900 })),
  foule: joue((k) => { souffle(1100, 1.1 + k, { v: .1 + k * .16, large: .5, a: .12 }); for (let i = 0; i < 6 + k * 22; i++) souffle(1500 + Math.random() * 900, .03, { v: .12, q: .1 + Math.random() * (.8 + k) }); }),
  decu: joue(() => souffle(420, .8, { v: .1, large: .8, a: .12, vers: 230 })),
  point: joue((moi) => { if (moi) { note(660, .1, { v: .16, t: 'triangle' }); note(990, .18, { v: .16, t: 'triangle', q: .09 }); } else note(240, .22, { v: .18, t: 'triangle', vers: 160 }); }),
  victoire: joue(() => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => { note(f, .28, { v: .17, t: 'triangle', q: i * .13 }); note(f / 2, .28, { v: .1, t: 'square', q: i * .13 }); })),
  defaite: joue(() => [392, 370, 349, 262].forEach((f, i) => note(f, .4, { v: .16, t: 'triangle', q: i * .24 }))),
  argent: joue(() => { note(1320, .07, { v: .14, t: 'square' }); note(1760, .22, { v: .14, t: 'square', q: .07 }); }),
  boum: joue(() => { souffle(500, .8, { v: .8, vers: 60, type: 'lowpass' }); note(120, .5, { v: .6, vers: 30 }); }),
  tic: joue(() => note(1500, .03, { v: .12, t: 'square' })),
};
