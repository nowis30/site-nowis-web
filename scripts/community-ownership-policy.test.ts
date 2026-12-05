import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from 'node:crypto';
import { ownershipDecisionSchema, ownershipIpHint, ownershipProofSchema } from '../src/lib/ai-music-ownership';

test('IP suggestions accept only a valid overwritten Vercel header and never unknown or a forwarding header', () => {
  const env = { NODE_ENV: 'production', VERCEL: '1' } as NodeJS.ProcessEnv;
  for (const headers of [new Headers(), new Headers({ 'x-forwarded-for': '203.0.113.17' }),
    new Headers({ 'x-vercel-forwarded-for': 'unknown' }), new Headers({ 'x-vercel-forwarded-for': '203.0.113.17, 192.0.2.1' })]) {
    assert.equal(ownershipIpHint(headers, env), null);
  }
  const headers = new Headers({ 'x-vercel-forwarded-for': '203.0.113.17' });
  assert.equal(ownershipIpHint(headers, env), createHash('sha256').update('203.0.113.17').digest('hex'));
  assert.equal(ownershipIpHint(headers, { NODE_ENV: 'production' } as NodeJS.ProcessEnv), null);
  assert.equal(ownershipIpHint(headers, { NODE_ENV: 'test' } as NodeJS.ProcessEnv), null);
});

test('an IP alone is not a proof; a controlled-page attestation and HTTPS proof URL are required', () => {
  assert.equal(ownershipProofSchema.safeParse({ evidence: 'Mon adresse IP est identique à celle du dépôt.' }).success, false);
  const valid = { evidence: 'Le code NOWIS-EXEMPLE est dans la description de mon morceau.', proofUrl: 'https://example.invalid/source', challengePublished: true };
  assert.equal(ownershipProofSchema.safeParse(valid).success, true);
  for (const proofUrl of ['javascript:alert(1)', 'http://example.invalid', 'https://user:password@example.invalid']) {
    assert.equal(ownershipProofSchema.safeParse({ ...valid, proofUrl }).success, false);
  }
  assert.equal(ownershipProofSchema.safeParse({ ...valid, challengePublished: false }).success, false);
  assert.equal(ownershipProofSchema.safeParse({ ...valid, evidence: 'x'.repeat(2001) }).success, false);
});

test('an approval requires an affirmative administrator review and an explanation', () => {
  const decision = { status: 'APPROVED', expectedUpdatedAt: new Date().toISOString(), reviewNote: 'Source et code vérifiés dans la description du compte créateur.', controlVerified: true };
  assert.equal(ownershipDecisionSchema.safeParse(decision).success, true);
  assert.equal(ownershipDecisionSchema.safeParse({ ...decision, controlVerified: false }).success, false);
  assert.equal(ownershipDecisionSchema.safeParse({ ...decision, controlVerified: undefined }).success, false);
  assert.equal(ownershipDecisionSchema.safeParse({ ...decision, reviewNote: 'Même IP' }).success, false);
  assert.equal(ownershipDecisionSchema.safeParse({ ...decision, status: 'REJECTED', controlVerified: false }).success, true);
});
