const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const config = require('../next.config.js');

test('La Terre is a self-contained page served at /terre', async () => {
  const html = fs.readFileSync('public/terre/index.html', 'utf8');
  assert.match(html, /<title>La Terre/);
  // Seul fichier extérieur permis : le compteur de visites du site.
  assert.equal(html.split('<script defer src="/nowis-audience.js"></script>').length, 2);
  assert.doesNotMatch(html.replace('<script defer src="/nowis-audience.js"></script>', ''), /<(?:script|link|img|iframe)[^>]+(?:src|href)=/);
  // Seule adresse permise : celle de ce site, pour la tablette de l'île.
  assert.doesNotMatch(html.replaceAll('"https://nowis.store"', ''), /https?:\/\//);

  const rewrites = await config.rewrites();
  assert.ok(rewrites.some((rule) => rule.source === '/terre' && rule.destination === '/terre/index.html'));

  const rules = await config.headers();
  const policy = (source) => rules.filter((rule) => rule.source === source).flatMap((rule) => rule.headers).find((item) => item.key === 'Content-Security-Policy').value;
  const server = html.match(/SERVEUR="(wss:[^"]+)"/)[1];
  assert.ok(policy('/terre').includes(`connect-src wss://${new URL(server).host}`));
  assert.doesNotMatch(policy('/(.*)'), /ts\.net/);
  assert.match(policy('/terre'), /media-src 'self';/);
  assert.match(policy('/terre'), /frame-src 'self';/);

  // Les corps des habitants et des animaux sont chargés au besoin.
  assert.match(policy('/terre'), /script-src 'self' 'unsafe-inline'/);
  const bodies = [...fs.readdirSync('public/terre/corps')];
  for (const name of ['bebe', 'homme85', 'femme85', 'betecheval', 'betechien', 'betechat', 'betesinge', 'matieres']) assert.ok(bodies.includes(`${name}.js`), name);
  for (const name of bodies) assert.doesNotMatch(fs.readFileSync(`public/terre/corps/${name}`, 'utf8'), /https?:\/\//);

  const screen = fs.readFileSync('src/components/jeux/GamesScreen.tsx', 'utf8');
  assert.match(screen, /href: '\/terre'/);
});
