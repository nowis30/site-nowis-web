import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gameCatalog } from '../src/components/jeux/gameCatalog';
import {
  destinations,
  metric,
  rankingValue,
  showScore,
  validResult,
} from '../src/lib/podium-rules';

test('un classement pour chaque jeu proposé, sans accepter les identifiants arbitraires', () => {
  const featured = Array.from(
    readFileSync('src/components/jeux/GamesScreen.tsx', 'utf8').matchAll(
      /slug: '([^']+)'/g,
    ),
    (m) => m[1],
  );
  const games = gameCatalog.map((g) => g.slug).concat(featured);
  assert.equal(new Set(games).size, games.length);
  for (const game of games) {
    assert.ok(validResult(game, 1), game);
    assert.ok(metric(game));
    for (const invalid of [-1, 0, 0.1, NaN, Infinity, Number.MAX_SAFE_INTEGER])
      assert.ok(!validResult(game, invalid));
  }
  for (const unknown of ['__proto__', 'constructor', 'inconnu', ''])
    assert.ok(!validResult(unknown, 1));
  for (const id of destinations.keys()) assert.ok(featured.includes(id));
});
test('le score de classement croît avec la performance', () => {
  for (const slug of ['chess', 'parchesi', 'sudoku'])
    assert.ok(rankingValue(slug, 11) > rankingValue(slug, 17));
  assert.ok(rankingValue('snake', 21) > rankingValue('snake', 14));
  assert.equal(showScore('sudoku', 123), '2 min 03 s');
  for (const [game, max] of [
    ['terre', 100],
    ['mecafab', 36],
    ['combien-de-oui', 60],
    ['rock-paper-scissors', 5],
  ] as const) {
    assert.ok(validResult(game, max));
    assert.ok(!validResult(game, max + 1));
  }
});
