import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import ts from 'typescript';
import { PGlite } from '@electric-sql/pglite';
import { NextRequest } from 'next/server';
import { communityModerationReason, privateMessageVisibility, publicContactEmail, ratingSummary } from '../src/lib/ai-community-policy';
import { assertCommunityOrigin, ratingSchema } from '../src/lib/ai-community-api';
import { radioError, radioJson, readRadioJson, RadioHttpError } from '../src/lib/radio-api';

const require = createRequire(import.meta.url);
const userId = '10000000-0000-4000-8000-000000000001';
const otherId = '10000000-0000-4000-8000-000000000002';
const profileId = '20000000-0000-4000-8000-000000000001';
const shareId = '30000000-0000-4000-8000-000000000001';
function route(file: string, dependencies: Record<string, unknown>) {
  const exports: Record<string, any> = {};
  const code = ts.transpileModule(readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  vm.runInNewContext(code, { exports, module: { exports }, Buffer, Date, Set, Map, console,
    require: (name: string) => name in dependencies ? dependencies[name] : require(name) });
  return exports;
}
const request = (path: string, body: unknown, method = 'POST') => new NextRequest(`https://nowis.store${path}`, {
  method, headers: { Origin: 'https://nowis.store', 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});

test('public contact is opt-in and an ordinary rating never exposes voter identity', () => {
  assert.equal(publicContactEmail({ contactEmail: 'private@example.test', contactEmailPublic: false }), null);
  assert.equal(publicContactEmail({ contactEmail: 'public@example.test', contactEmailPublic: true }), 'public@example.test');
  assert.deepEqual(ratingSummary(4.333333, 3, 5), { averageRating: 4.3, ratingsCount: 3, myRating: 5 });
});

test('rating rejects fractional, out-of-range and coercible values', () => {
  for (const rating of [0, 6, 3.5, '5', null, true]) assert.equal(ratingSchema.safeParse({ rating }).success, false);
  for (const rating of [1, 2, 3, 4, 5]) assert.equal(ratingSchema.safeParse({ rating }).success, true);
});

test('moderation flags language for human triage without declaring unflagged text safe', () => {
  assert.match(communityModerationReason('Tu es un imbécile')!, /vérification humaine/);
  assert.equal(communityModerationReason('Bravo pour cette création'), null);
});

test('message visibility includes all own messages but only approved incoming messages', () => {
  assert.deepEqual(privateMessageVisibility(userId), { OR: [{ senderId: userId }, { recipientId: userId, moderationStatus: 'APPROVED' }] });
});

test('mutations reject missing, cross-site and forged origins before data access', () => {
  for (const headers of [{}, { Origin: 'https://evil.test' }, { Origin: 'https://nowis.store', 'Sec-Fetch-Site': 'cross-site' }]) {
    assert.throws(() => assertCommunityOrigin(new NextRequest('https://nowis.store/api/ai-music/chat', { method: 'POST', headers })), /provenir du site/);
  }
});

test('chat submissions publish immediately without reflecting the submitted text in the acknowledgement', async () => {
  let created: any;
  const api = route('src/app/api/ai-music/chat/route.ts', {
    '@/lib/prisma': { prisma: { aiArtistProfile: { findUnique: async () => ({ displayName: 'Artiste', moderationStatus: 'APPROVED' }) },
      aiCommunityChatMessage: { create: async (args: any) => { created = args.data; } } } },
    '@/lib/radio-api': { radioJson, radioError, readRadioJson },
    '@/lib/ai-community-api': { assertCommunityOrigin, communityLimit: async () => {}, participatingArtist: async () => ({ displayName: 'Artiste' }), communityUser: async () => ({ id: userId, fullName: 'Artiste' }),
      messageSchema: require('zod').z.object({ message: require('zod').z.string().min(2).max(1200) }).strict() },
    '@/lib/ai-community-policy': { communityModerationReason },
  });
  const response = await api.POST(request('/api/ai-music/chat', { message: 'Bravo pour la musique' }));
  assert.equal(response.status, 201);
  assert.equal(created.userId, userId);
  assert.equal(created.moderationStatus, 'APPROVED');
  const body = await response.json();
  assert.equal(body.pending, false);
  assert.equal(body.message.includes('Bravo'), false);
});

test('chat and comments respect a hidden profile without disclosing the account name', async () => {
  for (const profile of [{ displayName: 'Nom refusé', moderationStatus: 'REJECTED' }]) {
    let writes = 0;
    const dependencies = {
      '@/lib/prisma': { prisma: { aiArtistProfile: { findUnique: async () => profile },
        aiMusicShare: { findFirst: async () => ({ id: shareId }) },
        aiCommunityChatMessage: { create: async () => { writes++; } }, aiMusicComment: { create: async () => { writes++; } } } },
      '@/lib/radio-api': { getRadioUser: async () => ({ id: userId, fullName: 'Nom civil confidentiel' }), radioJson, radioError, readRadioJson },
      '@/lib/ai-community-api': { assertCommunityOrigin, approvedShare: {}, communityLimit: async () => {},
        participatingArtist: async () => { throw new RadioHttpError(409, 'Profil masqué'); },
        communityUser: async () => ({ id: userId, fullName: 'Nom civil confidentiel' }),
        messageSchema: require('zod').z.object({ message: require('zod').z.string().min(2).max(1200) }).strict() },
      '@/lib/ai-community-policy': { communityModerationReason },
      '@/lib/contact-rate-limit': { consumeContactRateLimit: async () => ({ allowed: true }) },
    };
    const chat = route('src/app/api/ai-music/chat/route.ts', dependencies);
    const comment = route('src/app/api/ai-music/shares/[id]/comments/route.ts', dependencies);
    const responses = [
      await chat.POST(request('/api/ai-music/chat', { message: 'Bonjour le salon' })),
      await comment.POST(request(`/api/ai-music/shares/${shareId}/comments`, { message: 'Bravo pour la création' }), { params: Promise.resolve({ id: shareId }) }),
    ];
    for (const response of responses) {
      assert.equal(response.status, 409);
      assert.equal((await response.text()).includes('Nom civil confidentiel'), false);
    }
    assert.equal(writes, 0);
  }
});

test('own-artist voting is forbidden before any rating write', async () => {
  let writes = 0;
  const api = route('src/app/api/ai-music/artists/[slug]/rating/route.ts', {
    '@/lib/prisma': { prisma: { aiArtistProfile: { findFirst: async () => ({ id: profileId, userId }) },
      aiArtistRating: { upsert: async () => { writes++; } } } },
    '@/lib/radio-api': { radioJson, radioError, readRadioJson },
    '@/lib/ai-community-api': { assertCommunityOrigin, ratingSchema, communityUser: async () => ({ id: userId }), approvedArtist: {} },
  });
  const response = await api.PUT(request('/api/ai-music/artists/test/rating', { rating: 5 }, 'PUT'), { params: Promise.resolve({ slug: 'test' }) });
  assert.equal(response.status, 403);
  assert.equal(writes, 0);
});

test('moderation denies a community member and makes no content read', async () => {
  let reads = 0;
  const api = route('src/app/api/ai-music/moderation/route.ts', {
    '@/lib/prisma': { prisma: { user: { findUnique: async () => ({ role: 'PORTAL_USER', isActive: true, emailVerifiedAt: new Date() }) },
      aiArtistProfile: { findMany: async () => { reads++; return []; } } } },
    '@/features/crm/auth/api-guard': { getApiSession: async () => null },
    '@/lib/radio-api': { getRadioUser: async () => ({ id: userId }), radioJson, radioError, RadioHttpError: require('../src/lib/radio-api').RadioHttpError },
    '@/lib/ai-community-api': { assertCommunityOrigin },
  });
  const response = await api.GET(new NextRequest('https://nowis.store/api/ai-music/moderation'));
  assert.equal(response.status, 403);
  assert.equal(reads, 0);
});

test('owner withdrawal scopes the atomic update and idempotence lookup to the authenticated artist', async () => {
  const calls: any[] = [];
  const api = route('src/app/api/ai-music/shares/[id]/route.ts', {
    '@/lib/prisma': { prisma: { aiMusicShare: {
      updateMany: async (args: any) => { calls.push(args); return { count: 0 }; },
      findFirst: async (args: any) => { calls.push(args); return null; },
    } } },
    '@/lib/radio-api': { radioJson, radioError },
    '@/lib/ai-community-api': { assertCommunityOrigin, communityUser: async () => ({ id: userId }) },
  });
  const response = await api.DELETE(request(`/api/ai-music/shares/${shareId}`, { userId: otherId }, 'DELETE'), { params: Promise.resolve({ id: shareId }) });
  assert.equal(response.status, 404);
  assert.equal(calls.length, 2);
  for (const call of calls) {
    assert.equal(call.where.id, shareId);
    assert.equal(call.where.artistProfile.userId, userId, 'caller-supplied identity is ignored');
  }
  assert.equal(calls[0].where.withdrawnAt, null);
  assert.equal(calls[0].data.isPublished, false);
  assert.equal(calls[0].data.moderationStatus, 'REJECTED');
  assert.ok(calls[0].data.withdrawnAt instanceof Date);
});

test('owner withdrawal rejects cross-origin calls before checking identity or touching storage', async () => {
  let touched = false;
  const api = route('src/app/api/ai-music/shares/[id]/route.ts', {
    '@/lib/prisma': { prisma: {} }, '@/lib/radio-api': { radioJson, radioError },
    '@/lib/ai-community-api': { assertCommunityOrigin, communityUser: async () => { touched = true; throw new Error('must not run'); } },
  });
  const response = await api.DELETE(new NextRequest(`https://nowis.store/api/ai-music/shares/${shareId}`, {
    method: 'DELETE', headers: { Origin: 'https://external.invalid' },
  }), { params: Promise.resolve({ id: shareId }) });
  assert.equal(response.status, 403);
  assert.equal(touched, false);
});

test('migration preserves publication, quarantines old comments, constrains votes, denies browser roles', async () => {
  const db = new PGlite();
  try {
    await db.exec('CREATE ROLE anon; CREATE ROLE authenticated;');
    const migrationName = '20261205010000_ai_community_platform';
    for (const entry of readdirSync('prisma/migrations', { withFileTypes: true }).filter(e => e.isDirectory() && e.name < migrationName).sort((a, b) => a.name.localeCompare(b.name))) {
      await db.exec(readFileSync(`prisma/migrations/${entry.name}/migration.sql`, 'utf8'));
    }
    await db.query('INSERT INTO users (id,email,"fullName","passwordHash",role,"updatedAt") VALUES ($1,$2,$3,$4,$5,now()),($6,$7,$8,$9,$10,now())',
      [userId, 'one@example.test', 'One', 'synthetic', 'PORTAL_USER', otherId, 'two@example.test', 'Two', 'synthetic', 'PORTAL_USER']);
    await db.query('INSERT INTO ai_artist_profiles (id,"userId",slug,"displayName","updatedAt") VALUES ($1,$2,$3,$4,now())', [profileId, userId, 'one', 'One']);
    await db.query('INSERT INTO ai_music_shares (id,"artistName",title,"aiTool","listenUrl","rightsConfirmed","isPublished","updatedAt") VALUES ($1,$2,$3,$4,$5,true,true,now())', [shareId, 'One', 'Song', 'Suno', 'https://example.test/song.mp3']);
    await db.query('INSERT INTO ai_music_comments (id,"shareId","userId","displayName",message) VALUES ($1,$2,$3,$4,$5)', ['40000000-0000-4000-8000-000000000001', shareId, otherId, 'Two', 'Old comment']);
    await db.exec(readFileSync(`prisma/migrations/${migrationName}/migration.sql`, 'utf8'));
    await db.exec(readFileSync('prisma/migrations/20261205020000_ai_music_owner_withdrawal/migration.sql', 'utf8'));
    assert.equal((await db.query<any>('SELECT "moderationStatus" FROM ai_artist_profiles')).rows[0].moderationStatus, 'APPROVED');
    assert.equal((await db.query<any>('SELECT "moderationStatus" FROM ai_music_shares')).rows[0].moderationStatus, 'APPROVED');
    assert.equal((await db.query<any>('SELECT "moderationStatus" FROM ai_music_comments')).rows[0].moderationStatus, 'PENDING');
    const voteSql = 'INSERT INTO ai_music_ratings ("shareId","userId",rating,"updatedAt") VALUES ($1,$2,$3,now())';
    await assert.rejects(db.query(voteSql, [shareId, otherId, 6]), /ai_music_ratings_range/);
    await db.query(voteSql, [shareId, otherId, 4]);
    await assert.rejects(db.query(voteSql, [shareId, otherId, 5]), /ai_music_ratings_pkey/);
    await db.query('UPDATE ai_music_shares SET "withdrawnAt"=now(), "isPublished"=false, "moderationStatus"=\'REJECTED\' WHERE id=$1', [shareId]);
    await assert.rejects(db.query('UPDATE ai_music_shares SET "isPublished"=true, "moderationStatus"=\'APPROVED\' WHERE id=$1', [shareId]), /ai_music_shares_withdrawn_not_published/);
    assert.equal((await db.query<any>('SELECT "isPublished", "moderationStatus" FROM ai_music_shares WHERE id=$1', [shareId])).rows[0].isPublished, false);
    assert.equal((await db.query('SELECT * FROM ai_music_ratings WHERE "shareId"=$1', [shareId])).rows.length, 1, 'withdrawal preserves existing feedback history');
    for (const role of ['anon', 'authenticated']) {
      await db.exec(`SET ROLE ${role}`);
      await assert.rejects(db.query('SELECT * FROM ai_artist_profiles'), /permission denied/);
      await assert.rejects(db.query('SELECT * FROM ai_community_sessions'), /permission denied/);
      await db.exec('RESET ROLE');
    }
    await db.exec('GRANT SELECT ON ai_artist_profiles TO anon; SET ROLE anon;');
    assert.equal((await db.query('SELECT * FROM ai_artist_profiles')).rows.length, 0, 'RLS still denies rows after an accidental grant');
    await db.exec('RESET ROLE');
  } finally { await db.close(); }
});
