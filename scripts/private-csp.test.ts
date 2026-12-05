import assert from 'node:assert/strict';
import test from 'node:test';
import { NextRequest } from 'next/server';
import { unstable_doesMiddlewareMatch } from 'next/experimental/testing/server';
import { config, proxy } from '@/proxy';
import { privateContentSecurityPolicy } from '@/lib/private-content-security-policy';
test('private pages use unpredictable per-request nonces, ignore forged headers, prohibit inline execution and external exfiltration', () => {
  const request = new NextRequest('https://nowis.store/connexion', { headers: { 'x-nonce': 'attacker-chosen', 'Content-Security-Policy': "default-src *" } });
  const one = proxy(request), two = proxy(request);
  const first = one.headers.get('Content-Security-Policy')!;
  assert.notEqual(first, two.headers.get('Content-Security-Policy'));
  assert.doesNotMatch(first, /attacker-chosen|default-src \*/);
  assert.doesNotMatch(first.split(';').find(item => item.includes('script-src'))!, /unsafe-inline/);
  assert.equal(one.headers.get('Cache-Control'), 'private, no-store');
  assert.equal(one.headers.get('x-middleware-request-content-security-policy'), first);
  assert.doesNotMatch(first.split(';').find(item => item.includes('connect-src'))!, /https:(?:;|$| )/);
  assert.doesNotMatch(privateContentSecurityPolicy('a'.repeat(32), true), /unsafe-eval|ws:/);
  assert.throws(() => privateContentSecurityPolicy("'; default-src *;"));
});

test('community private screens receive nonce policies without changing public music playback routes', () => {
  for (const path of ['/communaute-ia/compte', '/communaute-ia/profil', '/communaute-ia/messages', '/communaute-ia/moderation', '/communaute-ia/mes-creations']) {
    assert.equal(unstable_doesMiddlewareMatch({ config, nextConfig: {}, url: `https://nowis.store${path}` }), true, path);
    const response = proxy(new NextRequest(`https://nowis.store${path}`));
    assert.match(response.headers.get('Content-Security-Policy') || '', /script-src 'self' 'nonce-[^']+' 'strict-dynamic'/);
    assert.equal(response.headers.get('Referrer-Policy'), 'no-referrer');
    assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
  }
  for (const path of ['/communaute-ia', '/communaute-ia/artistes', '/communaute-ia/artiste/demo', '/communaute-ia/salon', '/communaute-ia/charte']) {
    assert.equal(unstable_doesMiddlewareMatch({ config, nextConfig: {}, url: `https://nowis.store${path}` }), false, path);
  }
});
