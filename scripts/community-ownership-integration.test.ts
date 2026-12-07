import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';

async function main() {
  const url = new URL(process.env.DATABASE_URL || 'https://missing.invalid');
  const local = url.hostname === '127.0.0.1' && url.port === '55438' && url.pathname === '/nowis_community_test' && url.username === 'community_test';
  const ci = process.env.NOWIS_ISOLATED_SECURITY_DB === 'true' && ['localhost', '127.0.0.1'].includes(url.hostname)
    && url.pathname === '/nowis_security_ci' && url.username === 'nowis_security_ci';
  if (!['postgres:', 'postgresql:'].includes(url.protocol) || !(local || ci)) throw new Error('Disposable local community or explicitly isolated security CI database required.');
  const { NextRequest } = await import('next/server');
  const { prisma } = await import('../src/lib/prisma');
  const auth = await import('../src/lib/community-auth');
  const claims = await import('../src/app/api/ai-music/ownership-claims/route');
  const submission = await import('../src/app/api/ai-music/ownership-claims/[id]/route');
  const moderation = await import('../src/app/api/ai-music/ownership-moderation/route');
  const decision = await import('../src/app/api/ai-music/ownership-moderation/[id]/route');
  const candidates = await import('../src/app/api/ai-music/ownership-candidates/route');
  const ownShares = await import('../src/app/api/ai-music/my-shares/route');
  const withdrawal = await import('../src/app/api/ai-music/shares/[id]/route');
  const publicShares = await import('../src/app/api/ai-music/shares/route');
  const run = randomUUID(); const userIds: string[] = []; const shareIds: string[] = [];
  const props = (id: string) => ({ params: Promise.resolve({ id }) });
  const request = (path: string, token = '', method = 'GET', body?: unknown, origin = 'https://nowis.store', extra: Record<string, string> = {}) => new NextRequest(`https://nowis.store/api/ai-music/${path}`, {
    method, headers: { origin, 'content-type': 'application/json', ...(token ? { cookie: `${auth.COMMUNITY_COOKIE}=${token}` } : {}), ...extra },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  async function expect(response: Response, status: number) {
    const data = await response.json(); assert.equal(response.status, status, JSON.stringify(data)); assert.equal(response.headers.get('cache-control'), 'no-store'); return data;
  }
  async function member(name: string, role: 'PORTAL_USER' | 'ADMIN' = 'PORTAL_USER', verified = true, profileStatus: 'PENDING' | 'APPROVED' = 'APPROVED') {
    const user = await prisma.user.create({ data: { email: `ownership-${name}-${run}@example.invalid`, fullName: `Synthetic ${name}`, passwordHash: 'synthetic-no-login', role, emailVerifiedAt: verified ? new Date() : null } });
    userIds.push(user.id);
    const token = auth.communityToken();
    await prisma.aiCommunitySession.create({ data: { userId: user.id, tokenHash: auth.communityTokenHash(token), identityHash: auth.communityIdentityHash(user), expiresAt: new Date(Date.now() + 120_000) } });
    const profile = await prisma.aiArtistProfile.create({ data: { userId: user.id, slug: `ownership-${name}-${run}`, displayName: `Synthetic ${name}`, moderationStatus: profileStatus } });
    return { user, profile, token };
  }
  async function share(name: string) {
    const record = await prisma.aiMusicShare.create({ data: { artistName: `Legacy ${run}`, title: `${name} ${run}`, aiTool: 'Synthetic ownership fixture', listenUrl: 'https://example.invalid/original',
      rightsConfirmed: true, isPublished: true, moderationStatus: 'APPROVED', ipHash: createHash('sha256').update('203.0.113.17').digest('hex') } });
    shareIds.push(record.id); return record;
  }
  const validProof = (claim: { challengeCode: string }) => ({ evidence: `Le code ${claim.challengeCode} est visible dans la description du morceau sur mon compte créateur.`,
    proofUrl: 'https://example.invalid/original', challengePublished: true });
  const review = (claim: { updatedAt: string }, status: 'APPROVED' | 'REJECTED' = 'APPROVED') => ({ status, expectedUpdatedAt: claim.updatedAt,
    controlVerified: status === 'APPROVED', reviewNote: 'Compte source et code examinés; décision explicitement prise pour cette fixture isolée.' });
  try {
    const owner = await member('owner', 'PORTAL_USER', true, 'PENDING');
    const other = await member('other'); const admin = await member('admin', 'ADMIN'); const unverified = await member('unverified', 'PORTAL_USER', false);
    const original = await share('Historique');
    await prisma.aiMusicRating.create({ data: { shareId: original.id, userId: other.user.id, rating: 4 } });
    await prisma.aiMusicComment.create({ data: { shareId: original.id, userId: other.user.id, displayName: 'Synthetic other', message: 'Historique à conserver', moderationStatus: 'APPROVED' } });
    await prisma.aiMusicLike.create({ data: { shareId: original.id, userId: other.user.id } });
    await expect(await claims.GET(request('ownership-claims')), 401);
    await expect(await claims.POST(request('ownership-claims', '', 'POST', { shareId: original.id })), 401);
    await expect(await claims.POST(request('ownership-claims', unverified.token, 'POST', { shareId: original.id })), 401);
    await expect(await claims.POST(request('ownership-claims', owner.token, 'POST', { shareId: original.id }, 'https://evil.invalid')), 403);
    await expect(await moderation.GET(request('ownership-moderation', owner.token)), 403);
    const catalogue = await expect(await candidates.GET(request(`ownership-candidates?q=${run}`)), 200);
    assert.ok(catalogue.shares.some((item: { id: string }) => item.id === original.id));
    assert.ok(!JSON.stringify(catalogue).includes('ipHash')); assert.ok(!JSON.stringify(catalogue).includes(owner.user.email));
    console.log('PASS ownership access: public search, verified private accounts, administrator queue and origin guards');

    const priorVercel = process.env.VERCEL; process.env.VERCEL = '1';
    try {
      const ordinary = await expect(await claims.GET(request('ownership-claims', owner.token, 'GET', undefined, undefined, { 'x-forwarded-for': '203.0.113.17' })), 200);
      assert.equal(ordinary.suggestions.length, 0);
      const trusted = await expect(await claims.GET(request('ownership-claims', owner.token, 'GET', undefined, undefined, { 'x-vercel-forwarded-for': '203.0.113.17' })), 200);
      assert.ok(trusted.suggestions.some((item: { id: string }) => item.id === original.id));
      assert.ok(!JSON.stringify(trusted).includes(original.ipHash!));
    } finally { if (priorVercel === undefined) delete process.env.VERCEL; else process.env.VERCEL = priorVercel; }
    const preparations = await Promise.all([1, 2].map(() => claims.POST(request('ownership-claims', owner.token, 'POST', { shareId: original.id }))));
    const prepared = await Promise.all(preparations.map(response => expect(response, 201)));
    const draft = prepared[0].claim; assert.equal(draft.id, prepared[1].claim.id); assert.equal(draft.status, 'DRAFT');
    assert.equal(await prisma.aiMusicOwnershipClaim.count({ where: { shareId: original.id, userId: owner.user.id, status: { in: ['DRAFT', 'PENDING'] } } }), 1);
    assert.equal((await prisma.aiMusicShare.findUniqueOrThrow({ where: { id: original.id } })).artistProfileId, null);
    await expect(await submission.POST(request(`ownership-claims/${draft.id}`, other.token, 'POST', validProof(draft)), props(draft.id)), 404);
    await expect(await submission.POST(request(`ownership-claims/${draft.id}`, owner.token, 'POST', { ...validProof(draft), evidence: 'Mon adresse IP correspond à la connexion du dépôt, cela devrait suffire.' }), props(draft.id)), 400);
    const pending = (await expect(await submission.POST(request(`ownership-claims/${draft.id}`, owner.token, 'POST', validProof(draft)), props(draft.id)), 202)).claim;
    await expect(await decision.PATCH(request(`ownership-moderation/${pending.id}`, other.token, 'PATCH', review(pending)), props(pending.id)), 403);
    await expect(await decision.PATCH(request(`ownership-moderation/${pending.id}`, admin.token, 'PATCH', { ...review(pending), controlVerified: false }), props(pending.id)), 400);
    await expect(await decision.PATCH(request(`ownership-moderation/${pending.id}`, admin.token, 'PATCH', review(pending)), props(pending.id)), 409);
    assert.equal((await prisma.aiMusicShare.findUniqueOrThrow({ where: { id: original.id } })).artistProfileId, null);
    console.log('PASS IP remains a hint: no spoofed-header suggestions, one draft under concurrency, IP-only proof rejected, pending target cannot take ownership');

    await prisma.aiArtistProfile.update({ where: { id: owner.profile.id }, data: { moderationStatus: 'APPROVED' } });
    const before = await prisma.aiMusicShare.findUniqueOrThrow({ where: { id: original.id } });
    const feedbackBefore = await Promise.all([prisma.aiMusicRating.findMany({ where: { shareId: original.id } }), prisma.aiMusicComment.findMany({ where: { shareId: original.id } }), prisma.aiMusicLike.findMany({ where: { shareId: original.id } })]);
    const approvals = await Promise.all([1, 2].map(() => decision.PATCH(request(`ownership-moderation/${pending.id}`, admin.token, 'PATCH', review(pending)), props(pending.id))));
    assert.deepEqual(approvals.map(response => response.status).sort(), [200, 409]);
    const after = await prisma.aiMusicShare.findUniqueOrThrow({ where: { id: original.id } });
    assert.equal(after.artistProfileId, owner.profile.id); assert.deepEqual({ ...after, artistProfileId: null }, before);
    assert.deepEqual(await Promise.all([prisma.aiMusicRating.findMany({ where: { shareId: original.id } }), prisma.aiMusicComment.findMany({ where: { shareId: original.id } }), prisma.aiMusicLike.findMany({ where: { shareId: original.id } })]), feedbackBefore);
    assert.ok((await expect(await publicShares.GET(request(`shares?q=${run}`)), 200)).shares.some((item: { id: string }) => item.id === original.id));
    assert.ok((await expect(await ownShares.GET(request('my-shares', owner.token)), 200)).shares.some((item: { id: string }) => item.id === original.id));
    await expect(await claims.POST(request('ownership-claims', other.token, 'POST', { shareId: original.id })), 404);
    await expect(await withdrawal.DELETE(request(`shares/${original.id}`, other.token, 'DELETE'), props(original.id)), 404);
    await expect(await withdrawal.DELETE(request(`shares/${original.id}`, owner.token, 'DELETE'), props(original.id)), 200);
    assert.equal(await prisma.aiMusicComment.count({ where: { shareId: original.id } }), 1);
    console.log('PASS one approval winner, all legacy fields/dates/feedback preserved, public visibility kept and verified owner can immediately withdraw');

    const disputed = await share('Deux demandeurs');
    const twoDrafts = await Promise.all([owner, other].map(async actor => (await expect(await claims.POST(request('ownership-claims', actor.token, 'POST', { shareId: disputed.id })), 201)).claim));
    const twoPending = await Promise.all([owner, other].map(async (actor, index) => (await expect(await submission.POST(request(`ownership-claims/${twoDrafts[index].id}`, actor.token, 'POST', validProof(twoDrafts[index])), props(twoDrafts[index].id)), 202)).claim));
    const ambiguous = await Promise.all(twoPending.map(claim => decision.PATCH(request(`ownership-moderation/${claim.id}`, admin.token, 'PATCH', review(claim)), props(claim.id))));
    assert.deepEqual(ambiguous.map(response => response.status), [409, 409]);
    assert.equal((await prisma.aiMusicShare.findUniqueOrThrow({ where: { id: disputed.id } })).artistProfileId, null);
    await expect(await decision.PATCH(request(`ownership-moderation/${twoPending[1].id}`, admin.token, 'PATCH', review(twoPending[1], 'REJECTED')), props(twoPending[1].id)), 200);
    await expect(await decision.PATCH(request(`ownership-moderation/${twoPending[0].id}`, admin.token, 'PATCH', review(twoPending[0])), props(twoPending[0].id)), 200);
    assert.equal((await prisma.aiMusicShare.findUniqueOrThrow({ where: { id: disputed.id } })).artistProfileId, owner.profile.id);
    const ownList = await expect(await claims.GET(request('ownership-claims', other.token)), 200);
    assert.ok(ownList.claims.every((claim: { id: string }) => claim.id === twoPending[1].id));
    console.log('PASS conflicting claims block all automatic assignment until an administrator resolves the ambiguity; private claims stay isolated');
    console.log('COMMUNITY OWNERSHIP PASSED: isolated PostgreSQL, synthetic data only, no email or production write');
  } finally {
    await prisma.aiMusicShare.deleteMany({ where: { id: { in: shareIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.$disconnect();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
