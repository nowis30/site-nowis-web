import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import ts from 'typescript';
import { NextRequest } from 'next/server';
import { assertCommunityOrigin } from '../src/lib/ai-community-api';
import { communityModerationReason } from '../src/lib/ai-community-policy';
import { radioError, RadioHttpError, radioJson, readRadioJson } from '../src/lib/radio-api';

const require = createRequire(import.meta.url);
const userId = '10000000-0000-4000-8000-000000000001';
const profileId = '20000000-0000-4000-8000-000000000001';
const publicPayload = { displayName: 'Artiste de test', bio: 'Des musiques électroniques.', avatarUrl: null, bannerUrl: null,
  contactEmail: null, contactEmailPublic: false, allowMessages: true, contactByNowis: false };
const snapshot = (overrides: Record<string, unknown> = {}) => ({ ...publicPayload, id: profileId, userId, slug: 'artiste-test',
  emailActivityNotifications: true, moderationStatus: 'APPROVED', moderationReason: null, updatedAt: new Date('2026-12-05T00:00:00Z'), ...overrides });

function fixture(initial: Record<string, any> | null = snapshot(), options: { authenticated?: boolean; rejectConcurrentWrite?: boolean } = {}) {
  let state = initial && { ...initial };
  let scheduledNotifications = 0;
  const writes: Array<Record<string, any>> = [];
  const select = (row: Record<string, any> | null, fields: Record<string, unknown>) => row && Object.fromEntries(
    Object.entries(fields).map(([key, value]) => [key, key === '_count' ? { shares: 0 } : value ? row[key] : undefined]),
  );
  const delegate = {
    findUnique: async (args: any) => {
      assert.equal(args.where.userId, userId);
      assert.equal(Object.keys(args.where).length, 1);
      return select(state, args.select);
    },
    create: async (args: any) => {
      assert.equal(args.data.userId, userId);
      writes.push(args);
      state = { ...args.data, id: profileId, updatedAt: new Date() };
      return select(state, args.select);
    },
    updateMany: async (args: any) => {
      assert.equal(args.where.id, profileId);
      assert.equal(args.where.userId, userId);
      assert.equal(args.where.moderationStatus, state?.moderationStatus);
      assert.equal(args.where.updatedAt.getTime(), state?.updatedAt.getTime());
      if (options.rejectConcurrentWrite) return { count: 0 };
      writes.push(args);
      state = { ...state, ...args.data, updatedAt: new Date() };
      return { count: 1 };
    },
    findUniqueOrThrow: async (args: any) => {
      assert.equal(args.where.id, profileId);
      return select(state, args.select);
    },
  };
  const dependencies: Record<string, unknown> = {
    '@/lib/prisma': { prisma: { aiArtistProfile: delegate, user: { findUnique: async () => ({ role: 'PORTAL_USER' }) },
      $transaction: async (action: (tx: unknown) => Promise<unknown>) => action({ aiArtistProfile: delegate }) } },
    '@/lib/radio-api': { getRadioUser: async () => options.authenticated === false ? null : { id: userId, fullName: 'Nom privé' },
      radioJson, radioError, RadioHttpError, readRadioJson },
    '@/lib/ai-community-api': { assertCommunityOrigin, communityLimit: async () => {} },
    '@/lib/ai-community-policy': { communityModerationReason },
    '@/lib/community-activity-notifications': { scheduleCommunityActivityNotifications: () => { scheduledNotifications++; } },
  };
  const exports: Record<string, any> = {};
  const code = ts.transpileModule(readFileSync('src/app/api/ai-music/me/route.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(code, { exports, module: { exports }, Buffer, Date, console,
    require: (name: string) => name in dependencies ? dependencies[name] : require(name) });
  return { api: exports, writes, state: () => state, scheduled: () => scheduledNotifications };
}
const request = (body: unknown) => new NextRequest('https://nowis.store/api/ai-music/me', {
  method: 'PUT', headers: { Origin: 'https://nowis.store', 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});

test('notification opt-out and opt-in preserve every existing profile moderation state and reason', async () => {
  for (const moderationStatus of ['APPROVED', 'PENDING', 'REJECTED']) {
    const moderationReason = moderationStatus === 'APPROVED' ? null : 'Présentation à revoir';
    const { api, state } = fixture(snapshot({ moderationStatus, moderationReason }));
    for (const emailActivityNotifications of [false, true]) {
      const response = await api.PUT(request({ ...publicPayload, emailActivityNotifications }));
      assert.equal(response.status, 200);
      const body = await response.json();
      assert.equal(body.profile.emailActivityNotifications, emailActivityNotifications);
      assert.equal(body.profile.moderationStatus, moderationStatus);
      assert.equal(state()?.moderationReason, moderationReason);
      assert.equal(state()?.contactEmailPublic, false);
      assert.equal(state()?.contactByNowis, false);
    }
  }
});

test('an older client omitting notification preference cannot undo a saved opt-out', async () => {
  const { api, state } = fixture(snapshot({ emailActivityNotifications: false }));
  const response = await api.PUT(request(publicPayload));
  assert.equal(response.status, 200);
  assert.equal((await response.json()).profile.emailActivityNotifications, false);
  assert.equal(state()?.emailActivityNotifications, false);
  assert.equal(state()?.moderationStatus, 'APPROVED');
});

test('new profiles default to alerts but honor explicit opt-out while remaining pending', async () => {
  for (const choice of [undefined, false, true]) {
    const { api } = fixture(null);
    const response = await api.PUT(request({ ...publicPayload, ...(choice === undefined ? {} : { emailActivityNotifications: choice }) }));
    assert.equal(response.status, 200);
    const { profile } = await response.json();
    assert.equal(profile.emailActivityNotifications, choice ?? true);
    assert.equal(profile.moderationStatus, 'PENDING');
  }
});

test('notification preference changes cannot hide a simultaneous public presentation edit', async () => {
  const { api, state } = fixture();
  const response = await api.PUT(request({ ...publicPayload, bio: 'Une nouvelle présentation.', emailActivityNotifications: false }));
  assert.equal(response.status, 200);
  assert.equal(state()?.emailActivityNotifications, false);
  assert.equal(state()?.moderationStatus, 'PENDING');
});

test('stale notification preference save refuses to overwrite concurrent moderation', async () => {
  const { api, writes, state } = fixture(snapshot(), { rejectConcurrentWrite: true });
  const response = await api.PUT(request({ ...publicPayload, emailActivityNotifications: false }));
  assert.equal(response.status, 409);
  assert.equal(writes.length, 0);
  assert.equal(state()?.emailActivityNotifications, true);
});

test('invalid notification booleans and anonymous saves make no write', async () => {
  for (const value of ['false', 0, null, {}, []]) {
    const { api, writes } = fixture();
    const response = await api.PUT(request({ ...publicPayload, emailActivityNotifications: value }));
    assert.equal(response.status, 400);
    assert.equal(writes.length, 0);
  }
  const { api, writes } = fixture(snapshot(), { authenticated: false });
  assert.equal((await api.PUT(request({ ...publicPayload, emailActivityNotifications: false }))).status, 401);
  assert.equal(writes.length, 0);
});

test('private account reload returns the saved preference with no-store and no anonymous profile', async () => {
  const { api } = fixture(snapshot({ emailActivityNotifications: false }));
  const response = await api.GET(new NextRequest('https://nowis.store/api/ai-music/me'));
  assert.equal(response.status, 200);
  assert.match(response.headers.get('cache-control') || '', /no-store/);
  assert.equal((await response.json()).profile.emailActivityNotifications, false);
  const anonymous = fixture(snapshot(), { authenticated: false });
  const body = await (await anonymous.api.GET(new NextRequest('https://nowis.store/api/ai-music/me'))).json();
  assert.equal(body.authenticated, false);
  assert.equal(body.profile, null);
});

test('notification queue is scheduled only after authenticated reads and successful saves', async () => {
  const signedIn = fixture();
  assert.equal((await signedIn.api.GET(new NextRequest('https://nowis.store/api/ai-music/me'))).status, 200);
  assert.equal(signedIn.scheduled(), 1);
  assert.equal((await signedIn.api.PUT(request({ ...publicPayload, emailActivityNotifications: false }))).status, 200);
  assert.equal(signedIn.scheduled(), 2);
  assert.equal((await signedIn.api.PUT(request({ ...publicPayload, emailActivityNotifications: 'false' }))).status, 400);
  assert.equal(signedIn.scheduled(), 2);
  const stale = fixture(snapshot(), { rejectConcurrentWrite: true });
  assert.equal((await stale.api.PUT(request({ ...publicPayload, emailActivityNotifications: false }))).status, 409);
  assert.equal(stale.scheduled(), 0);
  const anonymous = fixture(snapshot(), { authenticated: false });
  await anonymous.api.GET(new NextRequest('https://nowis.store/api/ai-music/me'));
  assert.equal((await anonymous.api.PUT(request(publicPayload))).status, 401);
  assert.equal(anonymous.scheduled(), 0);
});
