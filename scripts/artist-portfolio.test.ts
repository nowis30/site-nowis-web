import assert from 'node:assert/strict';
import test from 'node:test';
import { NextRequest } from 'next/server';
import { readRadioJson, RadioHttpError } from '../src/lib/radio-api';
import { ARTIST_BIO_MAX, ARTIST_PROFILE_JSON_MAX, SONG_DESCRIPTION_MAX, SONG_DESCRIPTION_JSON_MAX, artistCatalogPage, appendPortfolioHeading, portfolioSections, portfolioExcerpt } from '../src/lib/artist-portfolio';

const request = (value: unknown) => new NextRequest('https://nowis.store/api/ai-music/me', {
  method: 'PUT', headers: { origin: 'https://nowis.store', 'content-type': 'application/json' }, body: JSON.stringify(value),
});

test('a 3,500-word biography with accents passes the editorial body budget, not the default budget', async () => {
  const bio = 'création musicale émotionnelle '.repeat(1167).trim();
  assert.ok(bio.length < ARTIST_BIO_MAX);
  assert.ok(bio.split(/\s+/).length > 3500);
  assert.deepEqual(await readRadioJson(request({ bio }), ARTIST_PROFILE_JSON_MAX), { bio });
  await assert.rejects(readRadioJson(request({ bio })), (error) => error instanceof RadioHttpError && error.status === 413);
  await assert.rejects(readRadioJson(request({ bio: 'x'.repeat(ARTIST_PROFILE_JSON_MAX) }), ARTIST_PROFILE_JSON_MAX), (error) => error instanceof RadioHttpError && error.status === 413);
  const description = 'é'.repeat(SONG_DESCRIPTION_MAX);
  assert.deepEqual(await readRadioJson(request({ description }), SONG_DESCRIPTION_JSON_MAX), { description });
});

test('portfolio prompts preserve old text and do not duplicate headings; formatting is text only', () => {
  const old = 'Une ancienne biographie\nqui reste intacte.';
  const next = appendPortfolioHeading(old, 'Mes projets accomplis');
  assert.equal(appendPortfolioHeading(next, 'Mes projets accomplis'), next);
  const bio = `${next}Mon premier album\n<script>alert(1)</script>`;
  assert.deepEqual(portfolioSections(bio), [
    { heading: null, text: old }, { heading: 'Mes projets accomplis', text: 'Mon premier album\n<script>alert(1)</script>' },
  ]);
  assert.equal(portfolioExcerpt(bio, 15)?.length, 15);
  assert.equal(appendPortfolioHeading('x'.repeat(ARTIST_BIO_MAX), 'Mon parcours').length, ARTIST_BIO_MAX);
  assert.deepEqual(portfolioSections('## Mon parcours\n\n'), []);
});

test('catalogue navigation supports more than 100 works and bounds invalid page values', () => {
  assert.equal(artistCatalogPage('5'), 5);
  for (const invalid of [undefined, ['2', '3'], '-5', 'NaN', '1.5', 'Infinity']) assert.equal(artistCatalogPage(invalid), 1);
  assert.equal(artistCatalogPage('999999'), 10000);
});
