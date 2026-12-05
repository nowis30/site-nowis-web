import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import type { CommunityActivityEmailSender } from '../src/lib/community-activity-notifications';

async function main() {
  const database = new URL(process.env.DATABASE_URL || 'https://missing.invalid');
  const postgres = ['postgres:', 'postgresql:'].includes(database.protocol);
  const local = database.hostname === '127.0.0.1' && database.port === '55438'
    && database.pathname === '/nowis_community_test' && database.username === 'community_test';
  const ci = process.env.NOWIS_ISOLATED_SECURITY_DB === 'true' && ['127.0.0.1', 'localhost'].includes(database.hostname)
    && ['', '5432'].includes(database.port) && database.pathname === '/nowis_security_ci' && database.username === 'nowis_security_ci';
  if (!postgres || (!local && !ci)) {
    throw Error('Requires the disposable local community database or the explicitly isolated localhost security CI database.');
  }
  if (process.env.RESEND_API_KEY || process.env.COMMUNITY_ACTIVITY_EMAIL_DELIVERY !== 'disabled') {
    throw Error('Real email must be disabled and RESEND_API_KEY empty for this integration test.');
  }
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw Error('Unexpected external request: notification integration is offline.'); };
  const { NextRequest } = await import('next/server');
  const { prisma } = await import('../src/lib/prisma');
  const auth = await import('../src/lib/community-auth');
  const notification = await import('../src/lib/community-activity-notifications');
  const rating = await import('../src/app/api/ai-music/shares/[id]/rating/route');
  const artistRating = await import('../src/app/api/ai-music/artists/[slug]/rating/route');
  const comments = await import('../src/app/api/ai-music/shares/[id]/comments/route');
  const messages = await import('../src/app/api/ai-music/messages/route');
  const moderation = await import('../src/app/api/ai-music/moderation/route');
  const withdrawal = await import('../src/app/api/ai-music/shares/[id]/route');
  const run = randomUUID(), users: string[] = [], profiles: string[] = [], shares: string[] = [];
  const request = (path: string, token: string, method: string, body?: unknown) => new NextRequest(`http://localhost:3000/api/ai-music/${path}`, {
    method, headers: { origin: 'http://localhost:3000', 'content-type': 'application/json', cookie: `${auth.COMMUNITY_COOKIE}=${token}` },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const props = (id: string) => ({ params: Promise.resolve({ id }) });
  const expect = async (response: Response, status: number) => { const value = await response.json(); assert.equal(response.status, status, JSON.stringify(value)); return value; };
  async function member(name: string, role: 'ADMIN' | 'PORTAL_USER' = 'PORTAL_USER') {
    const user = await prisma.user.create({ data: { fullName: `${name} ${run}`, email: `${name}-${run}@example.test`, role,
      passwordHash: 'disabled-notification-test-account', emailVerifiedAt: new Date() } });
    users.push(user.id);
    const profile = await prisma.aiArtistProfile.create({ data: { userId: user.id, displayName: `${name} ${run}`, slug: `notice-${name}-${run}`,
      moderationStatus: 'APPROVED', contactEmail: 'public-contact@example.test', contactEmailPublic: true } });
    profiles.push(profile.id);
    const token = auth.communityToken();
    await prisma.aiCommunitySession.create({ data: { userId: user.id, tokenHash: auth.communityTokenHash(token), identityHash: auth.communityIdentityHash(user), expiresAt: new Date(Date.now() + 10 * 60_000) } });
    return { user, profile, token };
  }
  const count = () => prisma.aiCommunityEmailNotification.count({ where: { artistProfileId: { in: profiles } } });
  // Only this run's events can be claimed, even if another isolated test runs concurrently.
  const scopedDb = new Proxy(prisma, { get(target, key) {
    if (key !== 'aiCommunityEmailNotification') return Reflect.get(target, key);
    return new Proxy(target.aiCommunityEmailNotification, { get(delegate, method) {
      if (method !== 'findMany') return Reflect.get(delegate, method);
      return (args: any) => delegate.findMany({ ...args, where: { AND: [args.where, { artistProfileId: { in: profiles } }] } });
    } });
  } }) as PrismaClient;
  const sent: { to: string; body: string; key: string }[] = [];
  const send: CommunityActivityEmailSender = async (payload, key) => {
    sent.push({ to: payload.to[0], body: JSON.stringify(payload), key });
    return { ok: true, id: `local-receipt-${sent.length}` };
  };
  const drain = () => notification.drainCommunityActivityNotifications({ db: scopedDb, send, limit: 10 });
  try {
    const alice = await member('owner'), bob = await member('voter'), admin = await member('moderator', 'ADMIN');
    const share = await prisma.aiMusicShare.create({ data: { artistProfileId: alice.profile.id, artistName: alice.profile.displayName,
      title: `private-title-canary-${run}`, aiTool: 'isolated-notification-test', listenUrl: 'https://example.test/no-network.mp3',
      rightsConfirmed: true, moderationStatus: 'APPROVED', isPublished: true } });
    shares.push(share.id);
    for (const response of await Promise.all([4, 5].map(value => rating.PUT(request(`shares/${share.id}/rating`, bob.token, 'PUT', { rating: value }), props(share.id))))) await expect(response, 200);
    assert.equal(await count(), 1);
    await expect(await rating.PUT(request(`shares/${share.id}/rating`, bob.token, 'PUT', { rating: 2 }), props(share.id)), 200);
    assert.equal(await count(), 1);
    for (const value of [3, 4]) await expect(await artistRating.PUT(request(`artists/${alice.profile.slug}/rating`, bob.token, 'PUT', { rating: value }), { params: Promise.resolve({ slug: alice.profile.slug }) }), 200);
    assert.equal(await count(), 2);
    await expect(await rating.PUT(request(`shares/${share.id}/rating`, alice.token, 'PUT', { rating: 5 }), props(share.id)), 403);
    const concurrent = await Promise.all([drain(), drain()]);
    assert.equal(concurrent.reduce((total, result) => total + result.sent, 0), 2);
    assert.equal(sent.length, 2);
    assert.ok(sent.every(value => value.to === alice.user.email && !value.body.includes('private-title-canary') && !value.body.includes('public-contact@example.test')));
    console.log('PASS first-vote uniqueness, concurrent delivery claims, no self-notification, private verified recipient');

    await expect(await comments.POST(request(`shares/${share.id}/comments`, bob.token, 'POST', { message: `private-comment-canary-${run}` }), props(share.id)), 202);
    assert.equal(await count(), 2);
    const comment = await prisma.aiMusicComment.findFirstOrThrow({ where: { shareId: share.id, userId: bob.user.id } });
    const moderate = (kind: string, id: string, status: string, expectedStatus: string) => moderation.PATCH(request('moderation', admin.token, 'PATCH', { kind, id, status, expectedStatus }));
    await expect(await moderate('comment', comment.id, 'REJECTED', 'PENDING'), 200); assert.equal(await count(), 2);
    await expect(await moderate('comment', comment.id, 'APPROVED', 'REJECTED'), 200); assert.equal(await count(), 3);
    await expect(await moderate('comment', comment.id, 'APPROVED', 'APPROVED'), 409); assert.equal(await count(), 3);
    await expect(await moderate('comment', comment.id, 'REJECTED', 'APPROVED'), 200);
    await expect(await moderate('comment', comment.id, 'APPROVED', 'REJECTED'), 200); assert.equal(await count(), 3);
    await expect(await withdrawal.DELETE(request(`shares/${share.id}`, alice.token, 'DELETE'), props(share.id)), 200);
    assert.equal((await drain()).cancelled, 1); assert.equal(sent.length, 2);
    console.log('PASS comments only after approval, repeated approval deduplicated, owner withdrawal cancels pending alert');

    await expect(await messages.POST(request('messages', bob.token, 'POST', { recipientProfileId: alice.profile.id, message: `private-message-canary-${run}` })), 202);
    assert.equal(await count(), 3);
    const message = await prisma.aiCommunityMessage.findFirstOrThrow({ where: { senderId: bob.user.id, recipientId: alice.user.id } });
    await expect(await moderate('message', message.id, 'APPROVED', 'PENDING'), 200); assert.equal(await count(), 4);
    await prisma.aiArtistProfile.update({ where: { id: alice.profile.id }, data: { emailActivityNotifications: false } });
    assert.equal((await drain()).cancelled, 1);
    await prisma.aiArtistProfile.update({ where: { id: alice.profile.id }, data: { emailActivityNotifications: true } });
    assert.equal((await drain()).claimed, 0); assert.equal(sent.length, 2);
    console.log('PASS pending private messages never notify; approved message respects opt-out without later replay');

    const before = await count();
    await assert.rejects(prisma.$transaction(async tx => {
      const item = await tx.aiCommunityMessage.create({ data: { senderId: bob.user.id, recipientId: alice.user.id, message: 'Rollback test only', moderationStatus: 'APPROVED' } });
      await notification.enqueueCommunityActivityNotification(tx, { kind: 'MESSAGE', sourceId: item.id, actorId: bob.user.id, artistProfileId: alice.profile.id });
      throw Error('Force business rollback');
    }), /Force business rollback/);
    assert.equal(await count(), before);
    assert.equal(await prisma.aiCommunityMessage.count({ where: { message: 'Rollback test only', senderId: bob.user.id } }), 0);
    assert.ok(sent.every(value => !value.body.includes('private-comment-canary') && !value.body.includes('private-message-canary')));
    console.log('PASS transactional rollback removes event and source; no private submitted text enters email');
  } finally {
    await prisma.aiMusicShare.deleteMany({ where: { id: { in: shares } } });
    await prisma.user.deleteMany({ where: { id: { in: users } } });
    assert.equal(await count(), 0);
    await prisma.$disconnect();
    globalThis.fetch = originalFetch;
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
