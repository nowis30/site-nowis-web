// Si le jeu ne démarre pas, on dit pourquoi au lieu de rester figé sur l'écran de chargement.
addEventListener('error', (e) => {
  const c = document.querySelector('#charge'); if (!c) return;
  const sans3d = /webgl/i.test(e.message || ''), p = document.createElement('p');
  p.textContent = sans3d ? 'Ce navigateur n’arrive pas à afficher la 3D. Essaie avec Chrome ou Safari à jour, ou active l’accélération graphique dans ses réglages.' : 'Le jeu n’a pas démarré. Recharge la page pour réessayer.';
  if (!c.querySelector('p')) c.append(p);
}, true);
