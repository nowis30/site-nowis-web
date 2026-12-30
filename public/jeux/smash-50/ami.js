// Smash 50 contre un ami du Salon VR : les deux casques jouent sur la même table, chacun de son bout.
import { creerLien, nomDe } from '../../vr/lien.js';

export function ami({ surChange, surDuel, surFrappe, surPoint, surPose, surDepart }) {
  const lien = creerLien({ page: 'smash-50' });
  let pretMoi = false, pretLui = null, tour = 0, prochaine = 0;
  const la = () => lien.membres.filter((m) => m.page === 'smash-50' && (m.moi || lien.relies.includes(m.id)));
  // Les deux premiers arrivés ici s'affrontent.
  const paire = () => { const l = la().slice(0, 2); return l.length === 2 && l.some((m) => m.moi) ? l : null; };
  const autre = () => paire()?.find((m) => !m.moi) || null, arbitre = () => !!paire()?.[0].moi;
  const essayer = () => { const a = autre(); if (a && pretMoi && pretLui === a.id && arbitre()) { tour++; lien.dire('duel', tour, a.id); partir(tour); } surChange(); };
  function partir(t) { tour = t; pretMoi = false; pretLui = null; surDuel({ nom: nomDe(autre().animal), premier: arbitre() === !!(t % 2) ? 0 : 1 }); }
  lien.sur('membres', () => surChange()); lien.sur('fini', () => surDepart());
  lien.sur('relie', (id) => { if (pretMoi) lien.dire('pret', 1, id); surChange(); });
  lien.sur('parti', () => { pretLui = null; surDepart(); });
  lien.sur('pose', (id, d) => { if (id === autre()?.id && Array.isArray(d?.s) && d.s.every(Number.isFinite)) surPose(d.s); });
  lien.sur('message', (id, t, d) => {
    if (t === 'salon') return retour(false); if (id !== autre()?.id) return;
    if (t === 'pret') { pretLui = id; essayer(); } else if (t === 'duel') partir(d); else if (t === 'frappe') surFrappe(d); else if (t === 'point') surPoint(d);
  });
  async function retour(appel = true) { if (appel) lien.dire('salon'); await lien.partir(); location.assign('/vr?salon=1'); }
  return {
    lien, reprendre: () => lien.reprendre(), retour, autre: () => { const a = autre(); return a && nomDe(a.animal); }, ensemble: () => lien.etat === 'ensemble', attend: () => pretMoi, pretLui: () => !!pretLui,
    pret() { const a = autre(); if (!a) return; pretMoi = true; lien.dire('pret', 1, a.id); essayer(); },
    dire: (t, d) => { const a = autre(); if (a) lien.dire(t, d, a.id); },
    pose(fn) { const t = performance.now(); if (t < prochaine || !autre()) return; prochaine = t + 40; lien.vite({ s: fn().map((v) => Math.round(v * 1000) / 1000) }); },
  };
}
