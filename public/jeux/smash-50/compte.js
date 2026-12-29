// La partie appartient au compte Google. Sans compte, elle vit en mémoire et repart à zéro à la prochaine visite.
export const partieNeuve = () => ({ argent: 0, a: { pal: [0], sou: [0], tab: [0] }, eq: { pal: 0, sou: 0, tab: 0 }, battus: [], cup: null, titres: {}, arc: { diff: 0, balle: '', engin: '', victoires: 0 } });
const copie = (x) => JSON.parse(JSON.stringify(x));
const union = (a, b) => [...new Set([...a, ...b])].sort((x, y) => x - y);

// Deux appareils ont joué en même temps : on ajoute ce qui a été gagné ici à ce que l'autre a sauvegardé.
export function fusionner(base, ici, ailleurs) {
  const r = copie(ailleurs || partieNeuve()), pareil = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  r.argent = Math.max(0, r.argent + ici.argent - base.argent); r.battus = union(r.battus, ici.battus);
  for (const k of ['pal', 'sou', 'tab']) { r.a[k] = union(r.a[k], ici.a[k]); if (ici.eq[k] !== base.eq[k]) r.eq[k] = ici.eq[k]; }
  for (const [k, n] of Object.entries(ici.titres)) r.titres[k] = Math.max(r.titres[k] || 0, (r.titres[k] || 0) + n - (base.titres[k] || 0));
  r.arc = { ...r.arc, diff: ici.arc.diff, balle: ici.arc.balle, engin: ici.arc.engin, victoires: Math.max(0, r.arc.victoires + ici.arc.victoires - base.arc.victoires) };
  if (!pareil(ici.cup, base.cup)) r.cup = copie(ici.cup);
  return r;
}

const URL = '/api/jeux/smash-50';
export class Compte {
  // lire : rend la partie en cours · poser : remplace la partie en cours · change : l'état du compte a changé
  constructor({ lire, poser, change = () => {}, fetch: f = (...a) => fetch(...a), delai = 500 }) {
    Object.assign(this, { lire, poser, change, f, delai }); this.etat = 'invite'; this.nom = ''; this.pseudo = null; this.version = 0; this.base = partieNeuve(); this.attente = false; this.enCours = null; this.retard = 0; this.efface = false;
  }
  async ouvrir() {
    try {
      const r = await this.f(URL, { cache: 'no-store' }); if (!r.ok) throw Error(); const d = await r.json();
      if (!d.connected) { this.etat = 'invite'; return; }
      this.etat = 'connecte'; this.nom = d.name; this.pseudo = d.nickname; this.version = d.version; this.base = copie(d.save || partieNeuve()); this.poser(copie(this.base));
    } catch { this.etat = 'panne'; }
  }
  get sauve() { return this.etat === 'connecte' && !this.attente && !this.retard; }
  noter() { if (this.etat !== 'connecte') return; this.attente = true; clearTimeout(this.minuterie); this.minuterie = setTimeout(() => this.envoyer(), this.delai); }
  recommencer() { this.efface = true; this.noter(); }
  envoyer(depart = false) {
    if (this.enCours) return this.enCours; if (this.etat !== 'connecte' || !this.attente) return Promise.resolve();
    clearTimeout(this.minuterie); return (this.enCours = this.ecrire(depart).finally(() => { this.enCours = null; if (this.attente && this.etat === 'connecte') this.minuterie = setTimeout(() => this.envoyer(), this.retard || this.delai); }));
  }
  async ecrire(keepalive) {
    const envoi = copie(this.lire()), avant = this.retard; this.attente = false;
    try {
      const r = await this.f(URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive, body: JSON.stringify({ version: this.version, save: envoi }) });
      if (r.status === 401) { this.etat = 'invite'; this.change(); return; }
      const d = await r.json();
      if (r.status === 409) { // un autre appareil a écrit entre-temps
        const neuf = this.efface ? this.lire() : fusionner(this.base, this.lire(), d.save); this.version = d.version; this.base = copie(d.save || partieNeuve()); this.poser(copie(neuf)); this.attente = true; return;
      }
      if (!r.ok) throw Error();
      this.version = d.version; this.base = envoi; this.efface = false; this.retard = 0; if (avant) this.change();
    } catch { this.attente = true; this.retard = Math.min(60000, (avant || 4000) * 2); if (!avant) this.change(); }
  }
  // En revenant sur la page, on reprend ce qu'un autre appareil a pu gagner.
  async rafraichir() { if (this.etat !== 'connecte' || this.attente || this.enCours) return; const v = this.version; try { const r = await this.f(URL, { cache: 'no-store' }); if (!r.ok) return; const d = await r.json(); if (this.attente || this.enCours) return; if (!d.connected) { this.etat = 'invite'; this.change(); return; } this.pseudo = d.nickname; if (d.version !== v && d.save) { this.version = d.version; this.base = copie(d.save); this.poser(copie(d.save)); this.change(); } } catch { /* prochaine fois */ } }
  async sortir() { await this.envoyer(); await this.f('/api/ai-music/account/logout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }); }
}
