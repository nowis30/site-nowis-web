import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

async function main() {
  const url = new URL(process.env.DATABASE_URL || 'https://missing.invalid');
  if (url.hostname !== '127.0.0.1' || url.port !== '55438' || url.pathname !== '/nowis_community_test' || url.username !== 'community_test') {
    throw new Error('Requires the disposable local nowis_community_test database on port 55438.');
  }
  const { NextRequest } = await import('next/server');
  const { prisma } = await import('../src/lib/prisma');
  const auth = await import('../src/lib/community-auth');
  const me = await import('../src/app/api/ai-music/me/route');
  const shares = await import('../src/app/api/ai-music/shares/route');
  const moderation = await import('../src/app/api/ai-music/moderation/route');
  const messages = await import('../src/app/api/ai-music/messages/route');
  const chat = await import('../src/app/api/ai-music/chat/route');
  const comments = await import('../src/app/api/ai-music/shares/[id]/comments/route');
  const rating = await import('../src/app/api/ai-music/shares/[id]/rating/route');
  const artistRating = await import('../src/app/api/ai-music/artists/[slug]/rating/route');
  const artist = await import('../src/app/api/ai-music/artists/[slug]/route');
  const directory = await import('../src/app/api/ai-music/artists/route');
  const requestLink = await import('../src/app/api/ai-music/account/request-link/route');
  const logout = await import('../src/app/api/ai-music/account/logout/route');
  const verify = await import('../src/app/api/ai-music/account/verify/route');
  const { verifyClientPortalSession } = await import('../src/features/client-portal/auth/session');
  const { verifyCrmToken } = await import('../src/features/crm/auth/session');
  const run = randomUUID();
  const request = (path: string, token = '', method = 'GET', body?: unknown, origin = 'http://localhost:3000') => new NextRequest(`http://localhost:3000/api/ai-music/${path}`, {
    method, headers: { origin, 'content-type': 'application/json', ...(token ? { cookie: `${auth.COMMUNITY_COOKIE}=${token}` } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const expect = async (response: Response, status: number) => {
    const data = await response.json(); assert.equal(response.status, status, JSON.stringify(data)); return data;
  };
  async function login(name: string, role: 'ADMIN' | 'PORTAL_USER' = 'PORTAL_USER') {
    const token = auth.communityToken();
    const email = `${name}-${run}@example.test`;
    if (role === 'ADMIN') await prisma.user.create({ data: { email, fullName: name, role, emailVerifiedAt: new Date(), passwordHash: 'test-only-disabled-password' } });
    const previous = await prisma.user.findUnique({ where: { email } });
    await prisma.aiCommunityLoginToken.create({ data: { tokenHash: auth.communityTokenHash(token), email, displayName: name,
      identityHash: previous ? auth.communityIdentityHash(previous) : null, expiresAt: new Date(Date.now() + 60_000) } });
    const session = await auth.redeemCommunityLink(token);
    assert.ok(session);
    assert.equal(await auth.redeemCommunityLink(token), null);
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    assert.equal(user.contactId, null);
    return { token: session, user };
  }
  try {
    const admin = await login('Moderator', 'ADMIN');
    const alice = await login('Alice'); const bob = await login('Bob'); const outsider = await login('Other');
    assert.equal(await verifyClientPortalSession(alice.token), null);
    assert.equal(await verifyCrmToken(admin.token), null);
    assert.equal((await auth.getCommunityUser(alice.token))?.id, alice.user.id);
    assert.equal(await auth.getCommunityUser('forged'), null);
    const concurrent = auth.communityToken();
    await prisma.aiCommunityLoginToken.create({ data: { tokenHash: auth.communityTokenHash(concurrent), email: alice.user.email, displayName: 'Alice', identityHash: auth.communityIdentityHash(alice.user), expiresAt: new Date(Date.now() + 60_000) } });
    const winners = await Promise.all(Array.from({ length: 8 }, () => auth.redeemCommunityLink(concurrent)));
    assert.equal(winners.filter(Boolean).length, 1);
    const oldFetch = globalThis.fetch;
    const oldKey = process.env.RESEND_API_KEY;
    process.env.RESEND_API_KEY = 'test-only-not-a-real-key';
    let mailHtml = '';
    globalThis.fetch = async (input, init) => {
      assert.match(String(input), /^https:\/\/api\.resend\.com\/emails$/);
      mailHtml = JSON.parse(String(init?.body)).html;
      return Response.json({ id: 'local-test-email' });
    };
    try {
      await expect(await requestLink.POST(request('account/request-link', '', 'POST', { email: alice.user.email,
        displayName: 'Alice', acceptedRules: true, website: '' })), 200);
    } finally {
      globalThis.fetch = oldFetch;
      if (oldKey === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = oldKey;
    }
    const emailedToken = mailHtml.match(/#verification=([a-f0-9]{64})/)?.[1];
    assert.ok(emailedToken);
    const verified = await verify.POST(request('account/verify', '', 'POST', { token: emailedToken }));
    assert.equal(verified.status, 200);
    assert.match(verified.headers.get('set-cookie') || '', /HttpOnly; SameSite=Lax/);
    assert.equal(await auth.redeemCommunityLink(emailedToken), null);
    console.log('PASS auth: verified link consumed once under concurrency; community cannot enter CRM/client portal');

    const noOrigin = await me.PUT(request('me', alice.token, 'PUT', { displayName: 'Alice' }, 'https://evil.example'));
    assert.equal(noOrigin.status, 403);
    assert.equal((await me.PUT(request('me', '', 'PUT', { displayName: 'Alice' }))).status, 401);
    assert.equal((await moderation.GET(request('moderation', alice.token))).status, 403);
    const longBio = `Des chansons de test\n\n## Mon univers artistique\n${'Musique et émotion '.repeat(1200)}\nFIN DU PORTFOLIO`;
    const aliceProfile = (await expect(await me.PUT(request('me', alice.token, 'PUT', {
      displayName: `Alice ${run}`, bio: longBio, contactEmail: 'private@example.test', contactEmailPublic: false,
    })), 200)).profile;
    const bobProfile = (await expect(await me.PUT(request('me', bob.token, 'PUT', { displayName: `Bob ${run}` })), 200)).profile;
    assert.equal(aliceProfile.moderationStatus, 'APPROVED');
    assert.equal(bobProfile.moderationStatus, 'APPROVED');
    const listed = await expect(await directory.GET(request(`artists?q=${encodeURIComponent(run)}`)), 200);
    assert.ok(listed.artists.some((entry: { id: string; sharesCount: number }) => entry.id === bobProfile.id && entry.sharesCount === 0));
    assert.ok(!JSON.stringify(listed).includes('private@example.test'));
    const publicAlice = await expect(await artist.GET(request(`artists/${aliceProfile.slug}`), { params: Promise.resolve({ slug: aliceProfile.slug }) }), 200);
    assert.equal(publicAlice.profile.bio, longBio);
    assert.ok(listed.artists.find((entry: { id: string }) => entry.id === aliceProfile.id).bio.length <= 320);
    assert.equal(publicAlice.profile.contactEmail, null);
    assert.ok(!JSON.stringify(publicAlice).includes(alice.user.email));
    assert.ok(!JSON.stringify(publicAlice).includes('private@example.test'));
    console.log('PASS profiles: immediate publication, authentication, cross-origin guards, moderator roles, private emails');

    await expect(await shares.POST(request('shares', alice.token, 'POST', {
      artistName: aliceProfile.displayName, title: `Creation ${run}`, aiTool: 'Suno', listenUrl: 'https://www.youtube.com/watch?v=abcdefghijk', rightsConfirmed: true,
    })), 201);
    const share = await prisma.aiMusicShare.findFirstOrThrow({ where: { artistProfileId: aliceProfile.id } });
    const shareProps = { params: Promise.resolve({ id: share.id }) };
    const initial = await expect(await shares.GET(request('shares')), 200);
    assert.ok(initial.shares.some((entry: { id: string }) => entry.id === share.id));
    await expect(await rating.PUT(request(`shares/${share.id}/rating`, bob.token, 'PUT', { rating: 5 }), shareProps), 200);
    const changedRating = await expect(await rating.PUT(request(`shares/${share.id}/rating`, bob.token, 'PUT', { rating: 3 }), shareProps), 200);
    assert.equal(changedRating.ratingsCount, 1); assert.equal(changedRating.averageRating, 3);
    assert.equal((await rating.PUT(request(`shares/${share.id}/rating`, alice.token, 'PUT', { rating: 5 }), shareProps)).status, 403);
    assert.equal((await rating.PUT(request(`shares/${share.id}/rating`, bob.token, 'PUT', { rating: 6 }), shareProps)).status, 400);
    await expect(await artistRating.PUT(request(`artists/${aliceProfile.slug}/rating`, bob.token, 'PUT', { rating: 4 }), { params: Promise.resolve({ slug: aliceProfile.slug }) }), 200);
    console.log('PASS music: immediate creation available, unique editable votes, bounds and self-vote rejection');

    // A verified member without a public profile can participate immediately.
    const first = await expect(await chat.POST(request('chat', outsider.token, 'POST', { message: 'Bonjour' })), 201);
    assert.equal(first.pending, false);
    const alias = await prisma.aiArtistProfile.findUniqueOrThrow({ where: { userId: outsider.user.id } });
    assert.match(alias.displayName, /^Artiste [a-f0-9]{8}$/);
    const reply = await expect(await comments.POST(request(`shares/${share.id}/comments`, outsider.token, 'POST',
      { message: 'Bravo !' }), shareProps), 201);
    assert.equal(reply.comment.displayName, alias.displayName);
    const google = await auth.signInCommunityWithVerifiedEmail({ email: `google-${run}@example.test`, displayName: 'Nom privé' });
    assert.ok(google);
    const listenUrls = ['https://suno.com/s/demo', 'https://youtu.be/abcdefghijk', 'https://open.spotify.com/track/0123456789ABCDEFGHIJKL', 'https://example.org/musique'];
    const song = { title: 'A', rightsConfirmed: true, listenUrls };
    await expect(await shares.POST(request('shares', google, 'POST', { ...song, rightsConfirmed: false })), 400);
    await expect(await shares.POST(request('shares', google, 'POST', { ...song, listenUrls: [...listenUrls, 'javascript:alert(1)'] })), 400);
    const created = await expect(await shares.POST(request('shares', google, 'POST', song)), 201);
    assert.equal(created.pending, false);
    assert.match(created.share.artistName, /^Artiste [a-f0-9]{8}$/);
    assert.deepEqual(created.share.listenUrls, listenUrls);
    assert.equal(created.share.listenUrl, listenUrls[0]);
    const feed = await expect(await shares.GET(request('shares')), 200);
    assert.deepEqual(feed.shares.find((row: {id: string}) => row.id === created.share.id).listenUrls, listenUrls);
    assert.ok(!JSON.stringify(feed).includes('Nom privé'));
    console.log('PASS immediate contributions, private aliases and multiple listening links');
    const pendingProfile = (await expect(await me.PUT(request('me', outsider.token, 'PUT', {
      displayName: `Pending ${run}`, bio: 'Première version à examiner',
    })), 200)).profile;
    // Simulate a profile that was already pending before instant publishing.
    await prisma.aiArtistProfile.update({ where: { id: pendingProfile.id }, data: { moderationStatus: 'PENDING' } });
    const directoryWhilePending = await expect(await directory.GET(request(`artists?q=${encodeURIComponent(run)}`)), 200);
    assert.ok(!directoryWhilePending.artists.some((entry: { id: string }) => entry.id === pendingProfile.id));
    const reviewQueue = await expect(await moderation.GET(request('moderation', admin.token)), 200);
    const reviewedProfile = reviewQueue.items.find((entry: { id: string; kind: string }) => entry.id === pendingProfile.id && entry.kind === 'profile');
    assert.ok(reviewedProfile?.updatedAt);
    await new Promise((resolve) => setTimeout(resolve, 5));
    const republished = await expect(await me.PUT(request('me', outsider.token, 'PUT', {
      displayName: `Pending ${run}`, bio: 'Version modifiée après lecture par le modérateur',
    })), 200);
    assert.equal(republished.profile.moderationStatus, 'APPROVED');
    assert.equal(republished.pending, false);
    assert.equal((await artist.GET(request(`artists/${pendingProfile.slug}`), { params: Promise.resolve({ slug: pendingProfile.slug }) })).status, 200);
    await expect(await moderation.PATCH(request('moderation', admin.token, 'PATCH', {
      kind: 'profile', id: pendingProfile.id, status: 'APPROVED', expectedStatus: 'PENDING', expectedUpdatedAt: reviewedProfile.updatedAt,
    })), 409);
    const currentPresentation = await prisma.aiArtistProfile.findUniqueOrThrow({ where: { id: pendingProfile.id } });
    await expect(await moderation.PATCH(request('moderation', admin.token, 'PATCH', {
      kind: 'profile', id: pendingProfile.id, status: 'REJECTED', expectedStatus: 'APPROVED', expectedUpdatedAt: currentPresentation.updatedAt.toISOString(),
    })), 200);
    const editAfterRemoval = await expect(await me.PUT(request('me', outsider.token, 'PUT', {
      displayName: `Pending ${run}`, bio: 'Présentation modifiée après le retrait',
    })), 200);
    await expect(await chat.POST(request('chat', outsider.token, 'POST', { message: 'Test' })), 409);
    await expect(await comments.POST(request(`shares/${share.id}/comments`, outsider.token, 'POST', { message: 'Test' }), shareProps), 409);
    await expect(await shares.POST(request('shares', outsider.token, 'POST', song)), 409);
    assert.equal(editAfterRemoval.profile.moderationStatus, 'REJECTED');
    assert.equal((await artist.GET(request(`artists/${pendingProfile.slug}`), { params: Promise.resolve({ slug: pendingProfile.slug }) })).status, 404);
    console.log('PASS public identity: legacy pending profile self-publishes on save; explicit moderator removal cannot be bypassed');

    const catalogueMarker = `catalogue-${run}`;
    const catalogueIds = Array.from({ length: 64 }, () => randomUUID());
    const hiddenIds = Array.from({ length: 3 }, () => randomUUID());
    const catalogueStart = Date.UTC(2020, 0, 1);
    await prisma.aiMusicShare.createMany({ data: catalogueIds.map((id, index) => ({
      id, artistName: aliceProfile.displayName, artistProfileId: aliceProfile.id,
      title: `${catalogueMarker} ${index === 0 ? 'ancient-unique-match' : String(index).padStart(2, '0')}`,
      aiTool: catalogueMarker, genre: 'Integration', listenUrl: 'https://example.test/fixture.mp3',
      rightsConfirmed: true, isPublished: true, moderationStatus: 'APPROVED', createdAt: new Date(catalogueStart + index * 1000),
    })) });
    await prisma.aiMusicShare.createMany({ data: hiddenIds.map((id, index) => ({
      id, artistName: 'Invisible catalogue fixture', artistProfileId: index === 2 ? pendingProfile.id : aliceProfile.id,
      title: `${catalogueMarker} hidden-${index}`, aiTool: catalogueMarker, listenUrl: 'https://example.test/hidden.mp3',
      rightsConfirmed: true, isPublished: index !== 1, moderationStatus: index === 0 ? 'PENDING' : 'APPROVED',
    })) });
    await prisma.aiMusicRating.createMany({ data: catalogueIds.map((id, index) => ({
      shareId: id, userId: bob.user.id, rating: index < 2 ? 5 : index === 63 ? 4 : 2,
    })) });
    await prisma.aiMusicRating.create({ data: { shareId: catalogueIds[1], userId: outsider.user.id, rating: 5 } });
    const catalogueQuery = `shares?q=${encodeURIComponent(catalogueMarker)}&tool=${encodeURIComponent(catalogueMarker)}`;
    const firstPage = await expect(await shares.GET(request(`${catalogueQuery}&sort=recent&page=1`, bob.token)), 200);
    const secondPage = await expect(await shares.GET(request(`${catalogueQuery}&sort=recent&page=2`, bob.token)), 200);
    assert.equal(firstPage.shares.length, 60); assert.equal(firstPage.hasMore, true); assert.equal(firstPage.nextPage, 2);
    assert.equal(secondPage.shares.length, 4); assert.equal(secondPage.hasMore, false); assert.equal(secondPage.nextPage, null);
    assert.equal(firstPage.shares[0].id, catalogueIds[63]);
    assert.deepEqual([...firstPage.shares, ...secondPage.shares].map((entry: { id: string }) => entry.id), [...catalogueIds].reverse());
    assert.equal(new Set([...firstPage.shares, ...secondPage.shares].map((entry: { id: string }) => entry.id)).size, 64);
    const foundOldSong = await expect(await shares.GET(request(`shares?q=${encodeURIComponent(`${catalogueMarker} ancient-unique-match`)}`)), 200);
    assert.deepEqual(foundOldSong.shares.map((entry: { id: string }) => entry.id), [catalogueIds[0]]);
    const ranked = await expect(await shares.GET(request(`${catalogueQuery}&sort=rating&page=1`, bob.token)), 200);
    const rankedSecond = await expect(await shares.GET(request(`${catalogueQuery}&sort=rating&page=2`, bob.token)), 200);
    assert.deepEqual(ranked.shares.slice(0, 3).map((entry: { id: string }) => entry.id), [catalogueIds[1], catalogueIds[0], catalogueIds[63]]);
    assert.equal(ranked.shares[0].averageRating, 5); assert.equal(ranked.shares[0].ratingsCount, 2); assert.equal(ranked.shares[0].myRating, 5);
    assert.equal(new Set([...ranked.shares, ...rankedSecond.shares].map((entry: { id: string }) => entry.id)).size, 64);
    assert.ok(![...ranked.shares, ...rankedSecond.shares].some((entry: { id: string }) => hiddenIds.includes(entry.id)));
    assert.ok(firstPage.tools.includes(catalogueMarker));
    const invalidPage = await shares.GET(request(`${catalogueQuery}&page=0`)); assert.equal(invalidPage.status, 400);
    await prisma.aiMusicShare.deleteMany({ where: { id: { in: [...catalogueIds, ...hiddenIds] } } });
    console.log('PASS catalogue: global search finds songs beyond first 60, pagination has no duplicates, SQL sorts full catalogue by average/count and hides pending content');

    await expect(await comments.POST(request(`shares/${share.id}/comments`, bob.token, 'POST', { message: `Bravo ${run}` }), shareProps), 201);
    const comment = await prisma.aiMusicComment.findFirstOrThrow({ where: { shareId: share.id, userId: bob.user.id } });
    assert.equal(comment.moderationStatus, 'APPROVED');
    const beforeComment = await expect(await shares.GET(request('shares')), 200);
    assert.ok(JSON.stringify(beforeComment).includes(`Bravo ${run}`));
    await expect(await chat.POST(request('chat', alice.token, 'POST', { message: `Bonjour ${run}` })), 201);
    const chatRow = await prisma.aiCommunityChatMessage.findFirstOrThrow({ where: { userId: alice.user.id } });
    assert.equal(chatRow.moderationStatus, 'APPROVED');
    assert.ok(JSON.stringify(await expect(await chat.GET(request('chat')), 200)).includes(`Bonjour ${run}`));
    console.log('PASS comments and chat: immediately visible');

    const privateText = `Private congratulations ${run}`;
    await expect(await messages.POST(request('messages', alice.token, 'POST', { recipientProfileId: bobProfile.id, message: privateText })), 201);
    const privateRow = await prisma.aiCommunityMessage.findFirstOrThrow({ where: { senderId: alice.user.id, recipientId: bob.user.id } });
    assert.ok(JSON.stringify(await expect(await messages.GET(request(`messages?with=${bobProfile.id}`, alice.token)), 200)).includes(privateText));
    assert.equal(privateRow.moderationStatus, 'APPROVED');
    assert.ok(JSON.stringify(await expect(await messages.GET(request(`messages?with=${aliceProfile.id}`, bob.token)), 200)).includes(privateText));
    assert.ok(!JSON.stringify(await expect(await messages.GET(request(`messages?with=${bobProfile.id}`, outsider.token)), 200)).includes(privateText));
    const unreviewedName = `Bob unpublished name ${run}`;
    const editedBob = await expect(await me.PUT(request('me', bob.token, 'PUT', { displayName: unreviewedName, bio: 'Profil à réexaminer' })), 200);
    assert.equal(editedBob.profile.moderationStatus, 'APPROVED');
    const bobBeforeRemoval = await prisma.aiArtistProfile.findUniqueOrThrow({ where: { id: bobProfile.id } });
    await expect(await moderation.PATCH(request('moderation', admin.token, 'PATCH', {
      kind: 'profile', id: bobProfile.id, status: 'REJECTED', expectedStatus: 'APPROVED', expectedUpdatedAt: bobBeforeRemoval.updatedAt.toISOString(),
    })), 200);
    const pendingPeerHistory = await expect(await messages.GET(request(`messages?with=${bobProfile.id}`, alice.token)), 200);
    assert.ok(JSON.stringify(pendingPeerHistory).includes(privateText));
    assert.ok(!JSON.stringify(pendingPeerHistory).includes(unreviewedName));
    assert.equal(pendingPeerHistory.recipient.displayName, 'Membre NOWIS');
    assert.equal(pendingPeerHistory.recipient.allowMessages, false);
    assert.ok(JSON.stringify(await expect(await messages.GET(request(`messages?with=${aliceProfile.id}`, bob.token)), 200)).includes(privateText));
    const bobAfterRemoval = await prisma.aiArtistProfile.findUniqueOrThrow({ where: { id: bobProfile.id } });
    await expect(await moderation.PATCH(request('moderation', admin.token, 'PATCH', {
      kind: 'profile', id: bobProfile.id, status: 'APPROVED', expectedStatus: 'REJECTED', expectedUpdatedAt: bobAfterRemoval.updatedAt.toISOString(),
    })), 200);
    await expect(await moderation.PATCH(request('moderation', admin.token, 'PATCH', {
      kind: 'message', id: privateRow.id, status: 'REJECTED', expectedStatus: 'APPROVED',
    })), 200);
    assert.ok(!JSON.stringify(await expect(await messages.GET(request(`messages?with=${aliceProfile.id}`, bob.token)), 200)).includes(privateText));
    const withdrawnForAuthor = await expect(await messages.GET(request(`messages?with=${bobProfile.id}`, alice.token)), 200);
    assert.equal(withdrawnForAuthor.messages.find((entry: { id: string }) => entry.id === privateRow.id)?.moderationStatus, 'REJECTED');
    assert.ok(JSON.stringify(withdrawnForAuthor).includes(privateText));
    await prisma.aiArtistProfile.update({ where: { id: bobProfile.id }, data: { allowMessages: false } });
    assert.equal((await messages.POST(request('messages', alice.token, 'POST', { recipientProfileId: bobProfile.id, message: 'Encore bravo' }))).status, 403);
    console.log('PASS private messages: only participants, direct delivery, opt-out enforced');
    console.log('PASS message withdrawal: recipient loses withdrawn text, author keeps status; history remains readable with pending peer identity concealed');

    // Pause a real profile write after its snapshot read, then let the moderator
    // reject the current presentation before the preferences update resumes.
    const profileDelegate = prisma.aiArtistProfile as unknown as { findUnique: (args: any) => Promise<any> };
    const originalFindProfile = profileDelegate.findUnique.bind(profileDelegate);
    let rejectionInterleaved = false;
    profileDelegate.findUnique = async (args) => {
      const snapshot = await originalFindProfile(args);
      if (!rejectionInterleaved && args.where?.userId === alice.user.id && args.select?.updatedAt && snapshot) {
        rejectionInterleaved = true;
        await new Promise((resolve) => setTimeout(resolve, 5));
        await expect(await moderation.PATCH(request('moderation', admin.token, 'PATCH', {
          kind: 'profile', id: aliceProfile.id, status: 'REJECTED', expectedStatus: 'APPROVED', expectedUpdatedAt: snapshot.updatedAt.toISOString(),
        })), 200);
      }
      return snapshot;
    };
    try {
      await expect(await me.PUT(request('me', alice.token, 'PUT', {
        displayName: aliceProfile.displayName, bio: longBio, contactEmail: 'private@example.test', contactEmailPublic: false,
        allowMessages: false,
      })), 409);
      assert.equal(rejectionInterleaved, true);
    } finally { profileDelegate.findUnique = originalFindProfile; }
    const rejectedAfterRace = await prisma.aiArtistProfile.findUniqueOrThrow({ where: { id: aliceProfile.id } });
    assert.equal(rejectedAfterRace.moderationStatus, 'REJECTED');
    assert.equal(rejectedAfterRace.allowMessages, true, 'stale preference write must not partially commit');
    await expect(await moderation.PATCH(request('moderation', admin.token, 'PATCH', {
      kind: 'profile', id: aliceProfile.id, status: 'APPROVED', expectedStatus: 'REJECTED', expectedUpdatedAt: rejectedAfterRace.updatedAt.toISOString(),
    })), 200);
    console.log('PASS concurrent profile save: stale preferences cannot overwrite a moderator rejection or partially commit');

    const revokedLink = auth.communityToken();
    await prisma.aiCommunityLoginToken.create({ data: { tokenHash: auth.communityTokenHash(revokedLink), email: outsider.user.email,
      displayName: 'Other', identityHash: auth.communityIdentityHash(outsider.user), expiresAt: new Date(Date.now() + 60_000) } });
    await prisma.user.update({ where: { id: outsider.user.id }, data: { authVersion: { increment: 1 } } });
    assert.equal(await auth.getCommunityUser(outsider.token), null);
    assert.equal(await auth.redeemCommunityLink(revokedLink), null);
    const loggedOut = await logout.POST(request('account/logout', bob.token, 'POST'));
    assert.equal(loggedOut.status, 200); assert.match(loggedOut.headers.get('set-cookie') || '', /Max-Age=0/);
    assert.equal(await auth.getCommunityUser(bob.token), null);
    const expired = auth.communityToken();
    await prisma.aiCommunityLoginToken.create({ data: { tokenHash: auth.communityTokenHash(expired), email: alice.user.email, displayName: 'Alice', expiresAt: new Date(0) } });
    assert.equal(await auth.redeemCommunityLink(expired), null);
    assert.equal((await verify.POST(request('account/verify', '', 'POST', { token: expired }))).status, 400);
    console.log('PASS revocation: account version, logout, expired links and HTTP errors');
    console.log('COMMUNITY INTEGRATION PASSED (local PostgreSQL, no real mail or production writes)');
  } finally { await prisma.$disconnect(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
