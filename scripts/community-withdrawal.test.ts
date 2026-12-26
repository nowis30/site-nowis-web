import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

async function main() {
  const database = new URL(process.env.DATABASE_URL || 'https://missing.invalid');
  if (database.hostname !== '127.0.0.1' || database.port !== '55438' || database.pathname !== '/nowis_community_test' || database.username !== 'community_test') {
    throw new Error('Requires the disposable local nowis_community_test database on port 55438.');
  }
  const { NextRequest } = await import('next/server');
  const { prisma } = await import('../src/lib/prisma');
  const auth = await import('../src/lib/community-auth');
  const withdrawal = await import('../src/app/api/ai-music/shares/[id]/route');
  const ownShares = await import('../src/app/api/ai-music/my-shares/route');
  const shares = await import('../src/app/api/ai-music/shares/route');
  const directory = await import('../src/app/api/ai-music/artists/route');
  const moderation = await import('../src/app/api/ai-music/moderation/route');
  const rating = await import('../src/app/api/ai-music/shares/[id]/rating/route');
  const comments = await import('../src/app/api/ai-music/shares/[id]/comments/route');
  const likes = await import('../src/app/api/ai-music/shares/[id]/like/route');
  const run = randomUUID();
  const createdUsers: string[] = [];
  const createdShares: string[] = [];
  const request = (path: string, token = '', method = 'GET', body?: unknown, origin = 'http://localhost:3000') => new NextRequest(`http://localhost:3000/api/ai-music/${path}`, {
    method, headers: { origin, 'content-type': 'application/json', ...(token ? { cookie: `${auth.COMMUNITY_COOKIE}=${token}` } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const props = (id: string) => ({ params: Promise.resolve({ id }) });
  const expect = async (response: Response, status: number) => {
    const data = await response.json(); assert.equal(response.status, status, JSON.stringify(data)); return data;
  };
  async function member(name: string, role: 'ADMIN' | 'PORTAL_USER' = 'PORTAL_USER') {
    const user = await prisma.user.create({ data: { fullName: `${name} ${run}`, email: `${name}-${run}@example.test`, role,
      passwordHash: 'local-withdrawal-fixture-disabled', emailVerifiedAt: new Date() } });
    createdUsers.push(user.id);
    const token = auth.communityToken();
    await prisma.aiCommunitySession.create({ data: { userId: user.id, tokenHash: auth.communityTokenHash(token), identityHash: auth.communityIdentityHash(user),
      expiresAt: new Date(Date.now() + 60_000) } });
    const profile = await prisma.aiArtistProfile.create({ data: { userId: user.id, displayName: user.fullName,
      slug: `withdrawal-${name}-${run}`, moderationStatus: 'APPROVED' } });
    return { user, profile, token };
  }
  async function creation(owner: Awaited<ReturnType<typeof member>>, name: string, status: 'PENDING' | 'APPROVED' | 'REJECTED' = 'APPROVED') {
    const share = await prisma.aiMusicShare.create({ data: { artistName: owner.profile.displayName, artistProfileId: owner.profile.id,
      title: `${name} ${run}`, aiTool: `withdrawal-${run}`, listenUrl: 'https://example.test/local-fixture.mp3', rightsConfirmed: true,
      moderationStatus: status, isPublished: status === 'APPROVED' } });
    createdShares.push(share.id); return share;
  }
  try {
    const alice = await member('Owner'); const bob = await member('Other'); const admin = await member('Moderator', 'ADMIN');
    const published = await creation(alice, 'Published'); const pending = await creation(alice, 'Pending', 'PENDING');
    const others = await creation(bob, 'Other creation');
    await prisma.aiMusicRating.create({ data: { shareId: published.id, userId: bob.user.id, rating: 5 } });
    await prisma.aiMusicComment.create({ data: { shareId: published.id, userId: bob.user.id, displayName: bob.profile.displayName,
      message: 'Feedback history is preserved', moderationStatus: 'APPROVED' } });
    await expect(await ownShares.GET(request('my-shares')), 401);
    const own = await expect(await ownShares.GET(request('my-shares', alice.token)), 200);
    assert.deepEqual(new Set(own.shares.map((s: { id: string }) => s.id)), new Set([published.id, pending.id]));
    assert.ok(!JSON.stringify(own).includes(others.id));
    const updatedDescription = 'Une chanson sur le parcours, les émotions et les influences. '.repeat(50).trim();
    const editBody = { listenUrls: ['https://suno.com/s/demo', 'https://example.org/music'], description: updatedDescription, expectedUpdatedAt: published.updatedAt.toISOString() };
    await expect(await withdrawal.PATCH(request(`shares/${published.id}`, bob.token, 'PATCH', editBody), props(published.id)), 404);
    await new Promise(resolve => setTimeout(resolve, 5));
    const edited = await expect(await withdrawal.PATCH(request(`shares/${published.id}`, alice.token, 'PATCH', editBody), props(published.id)), 200);
    assert.equal(edited.share.description, updatedDescription);
    assert.equal(edited.share.moderationStatus, 'APPROVED');
    assert.deepEqual(edited.share.listenUrls, editBody.listenUrls);
    assert.equal((await prisma.aiMusicShare.findUniqueOrThrow({ where: { id: published.id } })).isPublished, true);
    await expect(await withdrawal.PATCH(request(`shares/${published.id}`, alice.token, 'PATCH', editBody), props(published.id)), 409);
    await expect(await moderation.PATCH(request('moderation', admin.token, 'PATCH', { kind: 'share', id: published.id, status: 'APPROVED', expectedStatus: 'PENDING', expectedUpdatedAt: published.updatedAt.toISOString() })), 409);
    await expect(await moderation.PATCH(request('moderation', admin.token, 'PATCH', { kind: 'share', id: published.id, status: 'APPROVED', expectedStatus: 'PENDING', expectedUpdatedAt: edited.share.updatedAt })), 409);
    assert.equal(await prisma.aiMusicRating.count({ where: { shareId: published.id } }), 1);
    assert.equal((await withdrawal.DELETE(request(`shares/${published.id}`, '', 'DELETE'), props(published.id))).status, 401);
    assert.equal((await withdrawal.DELETE(request(`shares/${published.id}`, alice.token, 'DELETE', undefined, 'https://evil.invalid'), props(published.id))).status, 403);
    assert.equal((await withdrawal.DELETE(request(`shares/${published.id}`, bob.token, 'DELETE'), props(published.id))).status, 404);
    assert.equal((await withdrawal.DELETE(request(`shares/${published.id}`, admin.token, 'DELETE'), props(published.id))).status, 404);
    assert.equal((await prisma.aiMusicShare.findUniqueOrThrow({ where: { id: published.id } })).withdrawnAt, null);
    console.log('PASS withdrawal access: authenticated owner only, CSRF guarded, private own-list, other members/admin cannot impersonate owner');

    const withdrawnResponse = await withdrawal.DELETE(request(`shares/${published.id}`, alice.token, 'DELETE'), props(published.id));
    await expect(withdrawnResponse, 200);
    assert.equal(withdrawnResponse.headers.get('cache-control'), 'no-store');
    const withdrawn = await prisma.aiMusicShare.findUniqueOrThrow({ where: { id: published.id } });
    assert.ok(withdrawn.withdrawnAt); assert.equal(withdrawn.isPublished, false); assert.equal(withdrawn.moderationStatus, 'REJECTED');
    await expect(await withdrawal.DELETE(request(`shares/${published.id}`, alice.token, 'DELETE'), props(published.id)), 200);
    assert.equal((await prisma.aiMusicShare.findUniqueOrThrow({ where: { id: published.id } })).withdrawnAt?.getTime(), withdrawn.withdrawnAt.getTime());
    assert.equal(await prisma.aiMusicComment.count({ where: { shareId: published.id } }), 1);
    assert.equal(await prisma.aiMusicRating.count({ where: { shareId: published.id } }), 1);
    for (const sort of ['recent', 'rating']) {
      const publicList = await expect(await shares.GET(request(`shares?q=${run}&sort=${sort}`)), 200);
      assert.ok(!publicList.shares.some((s: { id: string }) => s.id === published.id));
      assert.ok(publicList.shares.some((s: { id: string }) => s.id === others.id));
    }
    const listedArtists = await expect(await directory.GET(request(`artists?q=${run}`)), 200);
    assert.equal(listedArtists.artists.find((p: { id: string }) => p.id === alice.profile.id)?.sharesCount, 0);
    assert.equal(listedArtists.artists.find((p: { id: string }) => p.id === bob.profile.id)?.sharesCount, 1);
    assert.equal((await rating.GET(request(`shares/${published.id}/rating`, bob.token), props(published.id))).status, 404);
    assert.equal((await rating.PUT(request(`shares/${published.id}/rating`, bob.token, 'PUT', { rating: 4 }), props(published.id))).status, 404);
    assert.equal((await likes.POST(request(`shares/${published.id}/like`, bob.token, 'POST'), props(published.id))).status, 404);
    assert.equal((await comments.POST(request(`shares/${published.id}/comments`, bob.token, 'POST', { message: 'Should not be recorded' }), props(published.id))).status, 404);
    assert.ok(!(await expect(await ownShares.GET(request('my-shares', alice.token)), 200)).shares.some((s: { id: string }) => s.id === published.id));
    console.log('PASS immediate withdrawal: catalogue/search/ranking/counts/actions hide the creation, repeat DELETE is safe, other artists and feedback history preserved');

    await expect(await moderation.PATCH(request('moderation', admin.token, 'PATCH', {
      kind: 'share', id: published.id, status: 'APPROVED', expectedStatus: 'REJECTED', expectedUpdatedAt: withdrawn.updatedAt.toISOString(),
    })), 409);
    for (const status of ['PENDING', 'APPROVED', 'REJECTED']) {
      const queue = await expect(await moderation.GET(request(`moderation?status=${status}`, admin.token)), 200);
      assert.ok(!queue.items.some((item: { kind: string; id: string }) => item.kind === 'share' && item.id === published.id));
    }
    // Withdrawal works even while the artist profile awaits moderation.
    await prisma.aiArtistProfile.update({ where: { id: alice.profile.id }, data: { moderationStatus: 'PENDING' } });
    await expect(await withdrawal.DELETE(request(`shares/${pending.id}`, alice.token, 'DELETE'), props(pending.id)), 200);
    await prisma.aiArtistProfile.update({ where: { id: alice.profile.id }, data: { moderationStatus: 'APPROVED' } });
    for (let index = 0; index < 8; index++) {
      const racing = await creation(alice, `Concurrent ${index}`, 'PENDING');
      const [removal, approval] = await Promise.all([
        withdrawal.DELETE(request(`shares/${racing.id}`, alice.token, 'DELETE'), props(racing.id)),
        moderation.PATCH(request('moderation', admin.token, 'PATCH', { kind: 'share', id: racing.id, status: 'APPROVED', expectedStatus: 'PENDING', expectedUpdatedAt: racing.updatedAt.toISOString() })),
      ]);
      assert.equal(removal.status, 200); assert.ok([200, 409].includes(approval.status));
      const after = await prisma.aiMusicShare.findUniqueOrThrow({ where: { id: racing.id } });
      assert.ok(after.withdrawnAt); assert.equal(after.isPublished, false); assert.equal(after.moderationStatus, 'REJECTED');
    }
    assert.equal((await expect(await ownShares.GET(request('my-shares', alice.token)), 200)).shares.length, 0);
    assert.equal((await prisma.aiMusicShare.findUniqueOrThrow({ where: { id: others.id } })).isPublished, true);
    console.log('PASS concurrency: moderator cannot revive withdrawn content, pending profile can withdraw, eight approval/removal races leave content withdrawn');
    console.log('COMMUNITY WITHDRAWAL PASSED (local PostgreSQL, no email or production writes)');
  } finally {
    await prisma.aiMusicShare.deleteMany({ where: { id: { in: createdShares } } });
    await prisma.user.deleteMany({ where: { id: { in: createdUsers } } });
    await prisma.$disconnect();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
