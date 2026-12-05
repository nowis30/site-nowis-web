import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CommunityMediaPlayer } from '../src/components/community/CommunityMediaPlayer';

test('no third-party media element is rendered before the listener chooses to load it', () => {
  for (const url of [
    'https://www.youtube.com/watch?v=abcdefghijk',
    'https://open.spotify.com/track/0123456789ABCDEFGHIJKL',
    'https://soundcloud.com/artist/song',
    'https://cdn.example.com/song.mp3',
    'https://cdn.example.com/video.mp4',
  ]) {
    const html = renderToStaticMarkup(createElement(CommunityMediaPlayer, { url, title: 'Ma création' }));
    assert.doesNotMatch(html, /<(?:iframe|audio|video)\b/);
    assert.match(html, /<button[^>]*type="button"[^>]*aria-label="Lire Ma création ici"/);
    assert.match(html, /Ouvrir sur/);
  }
});

test('unsupported platforms keep a usable external listening link', () => {
  const html = renderToStaticMarkup(createElement(CommunityMediaPlayer, { url: 'https://suno.com/song/demo', title: 'Création' }));
  assert.match(html, /href="https:\/\/suno.com\/song\/demo"/);
  assert.doesNotMatch(html, /<iframe|Lire ici/);
});
