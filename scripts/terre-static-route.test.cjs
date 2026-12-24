const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const config = require('../next.config.js');

test('La Terre is a self-contained page served at /terre', async () => {
  const html = fs.readFileSync('public/terre/index.html', 'utf8');
  assert.match(html, /<title>La Terre/);
  assert.doesNotMatch(html, /<(?:script|link|img|iframe)[^>]+(?:src|href)=/);
  assert.doesNotMatch(html, /https?:\/\//);

  const rewrites = await config.rewrites();
  assert.ok(rewrites.some((rule) => rule.source === '/terre' && rule.destination === '/terre/index.html'));

  const screen = fs.readFileSync('src/components/jeux/GamesScreen.tsx', 'utf8');
  assert.match(screen, /href: '\/terre'/);
});
