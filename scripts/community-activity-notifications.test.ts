import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import type { PrismaClient } from '@prisma/client';
import {
  COMMUNITY_EMAIL_RETRY_WINDOW_MS, communityActivityEmailPayload, communityActivityEventKey,
  drainCommunityActivityNotifications, enqueueCommunityActivityNotification,
  sendCommunityActivityEmail,
} from '../src/lib/community-activity-notifications';

const owner = '10000000-0000-4000-8000-000000000001';
const actor = '10000000-0000-4000-8000-000000000002';
const profileId = '20000000-0000-4000-8000-000000000001';
const sourceId = '30000000-0000-4000-8000-000000000001';
const start = new Date('2026-12-05T16:00:00.000Z');

// Deterministic database double: conditional writes are atomic, so two drainers
// really compete for the same lease instead of receiving canned success values.
function fixture(kind: 'SONG_RATING' | 'ARTIST_RATING' | 'COMMENT' | 'MESSAGE' = 'SONG_RATING') {
  const rows = new Map<string, any>();
  const profile: any = { id: profileId, userId: owner, emailActivityNotifications: true, moderationStatus: 'APPROVED',
    contactEmail: 'public-contact@example.test', user: { email: 'private-account@example.test', isActive: true, emailVerifiedAt: start, role: 'PORTAL_USER', contact: null } };
  const state = { visible: true, now: new Date(start), failReceiptOnce: false, eligibilityReads: 0, onEligibility: undefined as (() => void) | undefined };
  function matches(row: any, where: any): boolean {
    return Object.entries(where).every(([key, value]: [string, any]) => {
      if (key === 'OR') return value.some((part: any) => matches(row, part));
      if (value && typeof value === 'object' && !(value instanceof Date)) {
        return Object.entries(value).every(([operation, target]: [string, any]) => {
          if (operation === 'lte') return row[key] != null && row[key] <= target;
          if (operation === 'gt') return row[key] != null && row[key] > target;
          throw new Error(`Unexpected predicate ${operation}`);
        });
      }
      return row[key] === value;
    });
  }
  const outbox = {
    findMany: async ({ where, take }: any) => [...rows.values()].filter(row => matches(row, where)).slice(0, take).map(row => ({ id: row.id })),
    findUniqueOrThrow: async ({ where }: any) => { const row = rows.get(where.id); if (!row) throw Error('Missing row'); return structuredClone(row); },
    updateMany: async ({ where, data }: any) => {
      if (data.status === 'SENT' && state.failReceiptOnce) { state.failReceiptOnce = false; throw Error('Database response lost'); }
      let count = 0;
      for (const row of rows.values()) if (matches(row, where)) {
        for (const [key, value] of Object.entries(data) as [string, any][]) {
          row[key] = value && typeof value === 'object' && 'increment' in value ? row[key] + value.increment : structuredClone(value);
        }
        count++;
      }
      return { count };
    },
    createMany: async ({ data }: any) => {
      if ([...rows.values()].some(row => row.eventKey === data.eventKey)) return { count: 0 };
      const row = event(data.kind); Object.assign(row, data); rows.set(row.id, row); return { count: 1 };
    },
  };
  const exists = async () => state.visible ? { id: sourceId } : null;
  const db = {
    aiCommunityEmailNotification: outbox,
    aiArtistProfile: { findUnique: async () => { state.eligibilityReads++; state.onEligibility?.(); return structuredClone(profile); } },
    aiMusicRating: { findFirst: exists }, aiArtistRating: { findUnique: exists },
    aiMusicComment: { findFirst: exists }, aiCommunityMessage: { findFirst: exists },
  } as unknown as PrismaClient;
  function event(eventKind = kind) {
    const activity = { kind: eventKind, sourceId: eventKind === 'ARTIST_RATING' ? profileId : sourceId, actorId: actor, artistProfileId: profileId };
    return { id: randomUUID(), ...activity, eventKey: communityActivityEventKey(activity), status: 'PENDING', attempts: 0,
      nextAttemptAt: new Date(start), lockedUntil: null, leaseToken: null, firstAttemptAt: null, payload: null,
      providerMessageId: null, sentAt: null, lastErrorCode: null, createdAt: new Date(start), updatedAt: new Date(start) };
  }
  const item = event(); rows.set(item.id, item);
  return { db, rows, item, profile, state, now: () => new Date(state.now) };
}

test('all four activities produce generic email content with private account recipient only', () => {
  for (const kind of ['SONG_RATING', 'ARTIST_RATING', 'COMMENT', 'MESSAGE'] as const) {
    const payload = communityActivityEmailPayload(kind, 'verified@example.test', 'NOWIS <noreply@nowis.store>');
    assert.deepEqual(payload.to, ['verified@example.test']);
    assert.match(payload.text, /https:\/\/nowis.store\/communaute-ia\//);
    assert.match(payload.text, /Désactiver ces courriels/);
    assert.ok(!payload.html.includes('verified@example.test'));
    assert.ok(!payload.subject.includes('verified@example.test'));
  }
});

test('transport uses the stable provider idempotency header and classifies failures without real network', async () => {
  const originalFetch = globalThis.fetch, originalKey = process.env.RESEND_API_KEY;
  process.env.RESEND_API_KEY = 'offline-test-placeholder';
  const payload = communityActivityEmailPayload('MESSAGE', 'verified@example.test');
  try {
    for (const example of [
      { status: 200, body: { id: 'receipt' }, ok: true },
      { status: 429, body: { name: 'rate_limit_exceeded' }, ok: false, retryable: true },
      { status: 409, body: { name: 'concurrent_idempotent_requests' }, ok: false, retryable: true },
      { status: 409, body: { name: 'invalid_idempotent_request' }, ok: false, retryable: false },
      { status: 422, body: { name: 'validation_error' }, ok: false, retryable: false },
      { status: 503, body: {}, ok: false, retryable: true },
      { status: 200, body: {}, ok: false, retryable: true },
    ]) {
      globalThis.fetch = async (url, init) => {
        assert.equal(url, 'https://api.resend.com/emails');
        assert.equal(init?.method, 'POST'); assert.equal(init?.redirect, 'error');
        assert.equal(new Headers(init?.headers).get('Idempotency-Key'), 'stable-offline-event');
        assert.equal(new Headers(init?.headers).get('Authorization'), 'Bearer offline-test-placeholder');
        assert.ok(init?.signal instanceof AbortSignal);
        assert.deepEqual(JSON.parse(String(init?.body)), payload);
        return new Response(JSON.stringify(example.body), { status: example.status });
      };
      const result = await sendCommunityActivityEmail(payload, 'stable-offline-event');
      assert.equal(result.ok, example.ok);
      if (!result.ok) assert.equal(result.retryable, example.retryable);
    }
    globalThis.fetch = async () => { throw Error('Simulated lost provider response'); };
    assert.deepEqual(await sendCommunityActivityEmail(payload, 'stable-offline-event'), { ok: false, retryable: true, code: 'PROVIDER_RESULT_UNKNOWN' });
  } finally { globalThis.fetch = originalFetch; if (originalKey === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = originalKey; }
});

test('missing delivery configuration leaves durable events untouched', async () => {
  const originalKey = process.env.RESEND_API_KEY;
  try {
    delete process.env.RESEND_API_KEY;
    const f = fixture();
    const result = await drainCommunityActivityNotifications({ db: f.db, now: f.now });
    assert.equal(result.disabled, true); assert.equal(result.claimed, 0); assert.equal(f.item.status, 'PENDING');
  } finally { if (originalKey === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = originalKey; }
});

test('outbox event uniqueness survives repeated approval and preserves an opt-out marker', async () => {
  const f = fixture('COMMENT'); f.rows.clear();
  const activity = { kind: 'COMMENT' as const, sourceId, actorId: actor, artistProfileId: profileId };
  f.profile.emailActivityNotifications = false;
  await enqueueCommunityActivityNotification(f.db, activity);
  f.profile.emailActivityNotifications = true;
  await enqueueCommunityActivityNotification(f.db, activity);
  assert.equal(f.rows.size, 1);
  assert.equal([...f.rows.values()][0].status, 'CANCELLED');
  assert.equal(communityActivityEventKey(activity), `COMMENT:${sourceId}`);
  assert.equal(communityActivityEventKey({ ...activity, kind: 'SONG_RATING' }), `SONG_RATING:${sourceId}:${actor}`);
});

test('parallel drainers send only once and persist frozen payload before provider invocation', async () => {
  const f = fixture(); let calls = 0;
  const send = async (payload: any, key: string) => {
    calls++;
    const durable = f.rows.get(f.item.id);
    assert.ok(durable.firstAttemptAt instanceof Date);
    assert.deepEqual(durable.payload, payload);
    assert.equal(payload.to[0], f.profile.user.email);
    assert.notEqual(payload.to[0], f.profile.contactEmail);
    assert.equal(key, `nowis-community-activity/${f.item.id}`);
    await new Promise(resolve => setTimeout(resolve, 10));
    return { ok: true as const, id: 'provider-receipt' };
  };
  const results = await Promise.all([1, 2].map(() => drainCommunityActivityNotifications({ db: f.db, now: f.now, send })));
  assert.equal(calls, 1);
  assert.equal(results.reduce((sum, result) => sum + result.sent, 0), 1);
  assert.equal(f.item.status, 'SENT');
  await drainCommunityActivityNotifications({ db: f.db, now: f.now, send });
  assert.equal(calls, 1);
});

test('every activity is cancelled when recipient or approved source ceases to be eligible', async () => {
  for (const kind of ['SONG_RATING', 'ARTIST_RATING', 'COMMENT', 'MESSAGE'] as const) {
    for (const mutate of [
      (f: ReturnType<typeof fixture>) => { f.profile.emailActivityNotifications = false; },
      (f: ReturnType<typeof fixture>) => { f.profile.user.isActive = false; },
      (f: ReturnType<typeof fixture>) => { f.profile.user.emailVerifiedAt = null; },
      (f: ReturnType<typeof fixture>) => { f.profile.user.role = 'ASSISTANT'; },
      (f: ReturnType<typeof fixture>) => { f.profile.user.contact = { deletedAt: start }; },
      (f: ReturnType<typeof fixture>) => { f.profile.moderationStatus = 'PENDING'; },
      (f: ReturnType<typeof fixture>) => { f.profile.userId = actor; },
      (f: ReturnType<typeof fixture>) => { f.state.visible = false; },
    ]) {
      const f = fixture(kind); mutate(f); let sent = false;
      const result = await drainCommunityActivityNotifications({ db: f.db, now: f.now, send: async () => { sent = true; return { ok: true, id: 'forbidden' }; } });
      assert.equal(sent, false); assert.equal(result.cancelled, 1); assert.equal(f.item.status, 'CANCELLED');
    }
  }
});

test('eligibility is rechecked immediately before delivery, including a late opt-out', async () => {
  const f = fixture('MESSAGE'); let calls = 0;
  f.state.onEligibility = () => { if (f.state.eligibilityReads === 2) f.profile.emailActivityNotifications = false; };
  const result = await drainCommunityActivityNotifications({ db: f.db, now: f.now, send: async () => { calls++; return { ok: true, id: 'forbidden' }; } });
  assert.equal(calls, 0); assert.equal(result.cancelled, 1);
});

test('transient provider failure retains one exact payload/key and retries after backoff', async () => {
  const f = fixture('COMMENT'); const requests: { payload: any; key: string }[] = [];
  const send = async (payload: any, key: string) => { requests.push({ payload, key }); return requests.length === 1
    ? { ok: false as const, retryable: true, code: 'PROVIDER_RESULT_UNKNOWN' } : { ok: true as const, id: 'same-receipt' }; };
  assert.equal((await drainCommunityActivityNotifications({ db: f.db, now: f.now, send })).retried, 1);
  assert.equal((await drainCommunityActivityNotifications({ db: f.db, now: f.now, send })).claimed, 0);
  f.state.now = new Date(start.getTime() + 61_000);
  assert.equal((await drainCommunityActivityNotifications({ db: f.db, now: f.now, send })).sent, 1);
  assert.deepEqual(requests[0], requests[1]);
  assert.equal(f.item.attempts, 2);
});

test('provider acceptance followed by lost database receipt recovers using same durable attempt', async () => {
  const f = fixture(); f.state.failReceiptOnce = true; const keys: string[] = [];
  const send = async (_payload: any, key: string) => { keys.push(key); return { ok: true as const, id: 'accepted-before-crash' }; };
  assert.equal((await drainCommunityActivityNotifications({ db: f.db, now: f.now, send })).errors, 1);
  assert.equal(f.item.status, 'PROCESSING'); assert.ok(f.item.firstAttemptAt);
  const first = f.item.firstAttemptAt;
  f.state.now = new Date(start.getTime() + 91_000);
  assert.equal((await drainCommunityActivityNotifications({ db: f.db, now: f.now, send })).sent, 1);
  assert.equal(keys[0], keys[1]); assert.deepEqual(first, f.item.firstAttemptAt);
});

test('expired ambiguous attempt requires review and changed email cancels without resending', async () => {
  for (const change of ['expired', 'email'] as const) {
    const f = fixture(); let sends = 0;
    const send = async () => { sends++; return { ok: false as const, retryable: true, code: 'UNKNOWN' }; };
    await drainCommunityActivityNotifications({ db: f.db, now: f.now, send });
    f.state.now = new Date(start.getTime() + (change === 'expired' ? COMMUNITY_EMAIL_RETRY_WINDOW_MS : 61_000));
    if (change === 'email') f.profile.user.email = 'different-verified-account@example.test';
    const result = await drainCommunityActivityNotifications({ db: f.db, now: f.now, send });
    assert.equal(sends, 1); assert.equal(change === 'expired' ? result.review : result.cancelled, 1);
  }
});

test('stale worker cannot overwrite a replacement lease and permanent provider rejection is reviewed', async () => {
  const f = fixture();
  await drainCommunityActivityNotifications({ db: f.db, now: f.now, send: async () => {
    f.item.leaseToken = randomUUID(); return { ok: true, id: 'old-worker-receipt' };
  } });
  assert.equal(f.item.status, 'PROCESSING'); assert.equal(f.item.providerMessageId, null);
  const other = fixture();
  const result = await drainCommunityActivityNotifications({ db: other.db, now: other.now, send: async () => ({ ok: false, retryable: false, code: 'PROVIDER_REJECTED' }) });
  assert.equal(result.review, 1); assert.equal(other.item.status, 'REVIEW');
});

test('notification and ownership migrations preserve old data, enforce uniqueness and hide browser access', async () => {
  const db = new PGlite();
  try {
    await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated;
      CREATE TABLE users(id uuid PRIMARY KEY);
      CREATE TABLE ai_artist_profiles(id uuid PRIMARY KEY);
      CREATE TABLE ai_music_shares(id uuid PRIMARY KEY, title text);
      INSERT INTO users VALUES ('${owner}'), ('${actor}');
      INSERT INTO ai_artist_profiles VALUES ('${profileId}');
      INSERT INTO ai_music_shares VALUES ('${sourceId}', 'Existing creation');`);
    await db.exec(readFileSync('prisma/migrations/20261205030000_ai_artist_activity_notifications/migration.sql', 'utf8'));
    await db.exec(readFileSync('prisma/migrations/20261205040000_ai_music_ownership_claims/migration.sql', 'utf8'));
    assert.equal((await db.query<any>('SELECT "emailActivityNotifications" FROM ai_artist_profiles')).rows[0].emailActivityNotifications, true);
    assert.equal((await db.query<any>('SELECT title FROM ai_music_shares')).rows[0].title, 'Existing creation');
    await db.exec(`INSERT INTO ai_community_email_notifications(id,"eventKey",kind,"sourceId","actorId","artistProfileId","updatedAt") VALUES
      ('${randomUUID()}','event-once','SONG_RATING','${sourceId}','${actor}','${profileId}',now());`);
    await assert.rejects(db.exec(`INSERT INTO ai_community_email_notifications(id,"eventKey",kind,"sourceId","actorId","artistProfileId","updatedAt") VALUES
      ('${randomUUID()}','event-once','SONG_RATING','${sourceId}','${actor}','${profileId}',now());`), /unique/i);
    await assert.rejects(db.exec(`UPDATE ai_community_email_notifications SET status='SENT'`), /check constraint/i);
    await assert.rejects(db.exec(`UPDATE ai_community_email_notifications SET "firstAttemptAt"=now()`), /check constraint/i);
    const claim = randomUUID();
    await db.exec(`INSERT INTO ai_music_ownership_claims(id,"shareId","userId","challengeCode","updatedAt") VALUES ('${claim}','${sourceId}','${actor}','proof-a',now());`);
    await assert.rejects(db.exec(`UPDATE ai_music_ownership_claims SET status='APPROVED' WHERE id='${claim}'`), /check constraint/i);
    await assert.rejects(db.exec(`UPDATE ai_music_ownership_claims SET status='PENDING' WHERE id='${claim}'`), /check constraint/i);
    await assert.rejects(db.exec(`INSERT INTO ai_music_ownership_claims(id,"shareId","userId","challengeCode","updatedAt") VALUES ('${randomUUID()}','${sourceId}','${actor}','proof-b',now());`), /unique/i);
    await db.exec(`UPDATE ai_music_ownership_claims SET status='REJECTED' WHERE id='${claim}';
      INSERT INTO ai_music_ownership_claims(id,"shareId","userId","challengeCode","updatedAt") VALUES ('${randomUUID()}','${sourceId}','${actor}','proof-c',now());`);
    const privileges = await db.query<any>(`SELECT relname,relrowsecurity,
      has_table_privilege('anon',oid,'SELECT') AS anon_read,has_table_privilege('authenticated',oid,'SELECT') AS authenticated_read
      FROM pg_class WHERE relname IN ('ai_community_email_notifications','ai_music_ownership_claims')`);
    assert.equal(privileges.rows.length, 2);
    for (const row of privileges.rows) { assert.equal(row.relrowsecurity, true); assert.equal(row.anon_read, false); assert.equal(row.authenticated_read, false); }
  } finally { await db.close(); }
});
