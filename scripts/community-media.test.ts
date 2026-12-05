import assert from 'node:assert/strict';
import test from 'node:test';
import { getCommunityMedia } from '../src/lib/community-media';

test('YouTube forms are rebuilt on the privacy host without arbitrary parameters', () => {
  for (const input of [
    'https://www.youtube.com/watch?v=abcdefghijk&autoplay=1&origin=https://bad.example',
    'https://youtu.be/abcdefghijk?si=tracking',
    'https://www.youtube.com/shorts/abcdefghijk',
    'https://www.youtube.com/live/abcdefghijk',
  ]) {
    const result = getCommunityMedia(input);
    assert.equal(result?.kind, 'youtube');
    assert.equal(result?.embedUrl, 'https://www.youtube-nocookie.com/embed/abcdefghijk?rel=0&playsinline=1');
  }
});

test('lookalike hosts, HTML, credentials and local addresses never become embeds', () => {
  assert.equal(getCommunityMedia('https://youtube.com.evil.example/watch?v=abcdefghijk')?.kind, 'external');
  for (const input of ['javascript:alert(1)', '<iframe src="https://youtube.com">', 'http://example.com/music.mp3',
    'https://secret@example.com/music.mp3', 'https://localhost/a.mp3', 'https://127.0.0.1/a.mp3',
    'https://[::1]/a.mp3', 'https://router.local/a.mp3', 'https://example.com:8080/a.mp3']) {
    assert.equal(getCommunityMedia(input), null, input);
  }
  assert.equal(getCommunityMedia('https://www.youtube.com/watch?v=bad&x=1')?.kind, 'external');
});

test('Spotify track and SoundCloud paths use exact provider hosts', () => {
  assert.equal(getCommunityMedia('https://open.spotify.com/intl-fr/track/0123456789ABCDEFGHIJKL?si=track')?.embedUrl,
    'https://open.spotify.com/embed/track/0123456789ABCDEFGHIJKL');
  assert.equal(getCommunityMedia('https://open.spotify.com.evil.example/track/0123456789ABCDEFGHIJKL')?.kind, 'external');
  const soundcloud = getCommunityMedia('https://soundcloud.com/artist/my-song?utm_source=share');
  assert.equal(soundcloud?.kind, 'soundcloud');
  const embed = new URL(soundcloud!.embedUrl!);
  assert.equal(embed.hostname, 'w.soundcloud.com');
  assert.equal(embed.searchParams.get('url'), 'https://soundcloud.com/artist/my-song');
  assert.equal(embed.searchParams.get('auto_play'), 'false');
});

test('direct audio/video retains signed URLs; unsupported services keep external links', () => {
  const signed = 'https://cdn.example.com/SONG.MP3?signature=one&expires=123';
  assert.equal(getCommunityMedia(signed)?.kind, 'audio');
  assert.equal(getCommunityMedia(signed)?.url, signed);
  assert.equal(getCommunityMedia('https://cdn.example.com/video.mp4')?.kind, 'video');
  assert.equal(getCommunityMedia('https://suno.com/song/some-song')?.kind, 'external');
  assert.equal(getCommunityMedia('https://udio.com/songs/some-song')?.kind, 'external');
  assert.equal(getCommunityMedia('https://example.com/?download=music.mp3')?.kind, 'external');
});
