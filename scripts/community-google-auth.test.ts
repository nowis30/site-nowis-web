import assert from 'node:assert/strict';
import test from 'node:test';
import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { GET as sharedCallback } from '@/app/api/auth/callback/google/route';
import { GET as start } from '@/app/api/ai-music/account/google/start/route';
import { GET as callback } from '@/app/api/ai-music/account/google/callback/route';
import { COMMUNITY_COOKIE } from '@/lib/community-auth';
import { GET as siteStart } from '@/app/api/client-auth/google/start/route';
import { getAssistantIdentity } from '@/lib/site-assistant-identity';
import { getRadioUser } from '@/lib/radio-api';
import { getCrmSessionFromCookieHeader } from '@/features/crm/auth/session';
import { getClientPortalSessionFromCookieHeader } from '@/features/client-portal/auth/session';

const STATE_COOKIE = 'nowis_community_google_state';
const req = (path: string, cookie = '') => new NextRequest(`https://nowis.store${path}`, { headers: cookie ? { cookie } : {} });

async function withGoogle(profile: Record<string, unknown>, run: () => Promise<void>) {
  const before = { id: process.env.GOOGLE_CLIENT_ID, secret: process.env.GOOGLE_CLIENT_SECRET };
  const oldFetch = globalThis.fetch;
  process.env.GOOGLE_CLIENT_ID = 'isolated-google-client';
  process.env.GOOGLE_CLIENT_SECRET = 'isolated-google-secret';
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = String(input);
    if (url === 'https://oauth2.googleapis.com/token') return new Response(JSON.stringify({ access_token: 'isolated-access-token' }), { status: 200 });
    if (url === 'https://openidconnect.googleapis.com/v1/userinfo') return new Response(JSON.stringify(profile), { status: 200 });
    throw new Error('Unexpected external request in isolated test');
  }) as typeof fetch;
  try { await run(); } finally {
    globalThis.fetch = oldFetch;
    if (before.id === undefined) delete process.env.GOOGLE_CLIENT_ID; else process.env.GOOGLE_CLIENT_ID = before.id;
    if (before.secret === undefined) delete process.env.GOOGLE_CLIENT_SECRET; else process.env.GOOGLE_CLIENT_SECRET = before.secret;
  }
}

// In-memory stand-in for the transaction used by signInCommunityWithVerifiedEmail.
async function withUsers(users: any[], run: (sessions: any[]) => Promise<void>) {
  const sessions: any[] = [];
  const tx: any = {
    user: {
      findUnique: async ({ where }: any) => users.find(u => u.email === where.email || u.id === where.id) || null,
      findMany: async ({ where }: any) => users.filter(u => u.email.toLowerCase() === where.email.equals.toLowerCase()).slice(0, 2),
      findUniqueOrThrow: async ({ where }: any) => users.find(u => u.id === where.id),
      create: async ({ data }: any) => { const u = { id: `u${users.length}`, isActive: true, authVersion: 0, contact: null, ...data }; users.push(u); return u; },
      update: async ({ where, data }: any) => {
        const u = users.find(x => x.id === where.id);
        Object.assign(u, { ...data, authVersion: data.authVersion ? u.authVersion + 1 : u.authVersion }); return u;
      },
    },
    passwordResetToken: { deleteMany: async () => ({ count: 0 }) },
    clientOAuthAccount: { deleteMany: async () => ({ count: 0 }) },
    aiCommunitySession: {
      deleteMany: async () => ({ count: 0 }),
      create: async ({ data }: any) => { sessions.push(data); return data; },
    },
  };
  const old = prisma.$transaction;
  (prisma as any).$transaction = async (fn: any) => fn(tx);
  try { await run(sessions); } finally { (prisma as any).$transaction = old; }
}

test('start sends the person to Google with the shared redirect URI and a community state cookie', async () => {
  await withGoogle({}, async () => {
    const response = await start(req('/api/ai-music/account/google/start'));
    const location = new URL(response.headers.get('location')!);
    assert.equal(location.hostname, 'accounts.google.com');
    assert.match(location.searchParams.get('redirect_uri')!, /\/api\/auth\/callback\/google$/);
    const cookie = response.headers.get('set-cookie')!;
    assert.match(cookie, new RegExp(`${STATE_COOKIE}=${location.searchParams.get('state')};`));
    assert.match(cookie, /HttpOnly/);
  });
});

test('shared Google callback routes community sign-ins to the community and others to the client portal', async () => {
  const community = await sharedCallback(req('/api/auth/callback/google?state=s1&code=c', `${STATE_COOKIE}=s1`));
  assert.match(community.headers.get('location')!, /\/api\/ai-music\/account\/google\/callback\?state=s1&code=c$/);
  const portal = await sharedCallback(req('/api/auth/callback/google?state=s1&code=c', `${STATE_COOKIE}=other`));
  assert.match(portal.headers.get('location')!, /\/api\/client-auth\/google\/callback\?/);
  const none = await sharedCallback(req('/api/auth/callback/google?state=s1&code=c'));
  assert.match(none.headers.get('location')!, /\/api\/client-auth\/google\/callback\?/);
});

test('community callback refuses a mismatched state and an unverified Google email', async () => {
  await withGoogle({ sub: 'g1', email: 'artist@example.test', email_verified: false, name: 'Artiste' }, async () => withUsers([], async (sessions) => {
    const bad = await callback(req('/api/ai-music/account/google/callback?state=s1&code=c', `${STATE_COOKIE}=s2`));
    assert.match(bad.headers.get('location')!, /\/communaute-ia\/compte\?erreur=google-expire$/);
    const unverified = await callback(req('/api/ai-music/account/google/callback?state=s1&code=c', `${STATE_COOKIE}=s1`));
    assert.match(unverified.headers.get('location')!, /erreur=google-courriel$/);
    assert.equal(sessions.length, 0);
  }));
});

test('community callback creates the account and opens a community session for a verified Google email', async () => {
  await withGoogle({ sub: 'g1', email: 'Artist@Example.test', email_verified: true, name: 'Artiste IA' }, async () => withUsers([], async (sessions) => {
    const response = await callback(req('/api/ai-music/account/google/callback?state=s1&code=c', `${STATE_COOKIE}=s1`));
    assert.match(response.headers.get('location')!, /\/communaute-ia$/);
    const cookies = response.headers.getSetCookie();
    assert.ok(cookies.some(c => c.startsWith(`${COMMUNITY_COOKIE}=`) && /^[^=]+=[a-f0-9]{64};/.test(c)));
    assert.ok(cookies.some(c => c.startsWith(`${STATE_COOKIE}=;`)));
    assert.equal(sessions.length, 1);
  }));
});

test('an unverified password signup is adopted (password replaced) and a disabled account is refused', async () => {
  const pending = { id: 'p1', email: 'artist@example.test', role: 'PORTAL_USER', isActive: true, emailVerifiedAt: null,
    passwordHash: 'attacker-chosen', authVersion: 3, contact: null };
  await withGoogle({ sub: 'g1', email: 'artist@example.test', email_verified: true, name: 'Artiste' }, async () => withUsers([pending], async (sessions) => {
    const response = await callback(req('/api/ai-music/account/google/callback?state=s1&code=c', `${STATE_COOKIE}=s1`));
    assert.match(response.headers.get('location')!, /\/communaute-ia$/);
    assert.notEqual(pending.passwordHash, 'attacker-chosen');
    assert.ok(pending.emailVerifiedAt);
    assert.equal(pending.authVersion, 4);
    assert.equal(sessions.length, 1);
  }));
  const disabled = { id: 'd1', email: 'artist@example.test', role: 'PORTAL_USER', isActive: false, emailVerifiedAt: new Date(), contact: null };
  await withGoogle({ sub: 'g1', email: 'artist@example.test', email_verified: true }, async () => withUsers([disabled], async (sessions) => {
    const response = await callback(req('/api/ai-music/account/google/callback?state=s1&code=c', `${STATE_COOKIE}=s1`));
    assert.match(response.headers.get('location')!, /erreur=compte-indisponible$/);
    assert.equal(sessions.length, 0);
  }));
});

test('public login preserves the destination, while the old client portal keeps a separate Google entry', async () => {
  await withGoogle({}, async () => {
    for (const next of ['/tarot', '/radio#mes-favoris', '/communaute-ia/profil', '/']) {
      const response = await siteStart(req(`/api/client-auth/google/start?next=${encodeURIComponent(next)}`));
      const url = new URL(response.headers.get('location')!);
      assert.equal(url.pathname, '/api/ai-music/account/google/start');
      assert.equal(url.searchParams.get('next'), next);
    }
    const legacy = await siteStart(req('/api/client-auth/google/start?next=%2Fclient%2Fdashboard'));
    assert.equal(new URL(legacy.headers.get('location')!).hostname, 'accounts.google.com');
    assert.match(legacy.headers.get('set-cookie')!, /nowis_client_google_state=/);
  });
});

test('Google reuses an existing internal account for public tools without changing CRM credentials or creating a private grant', async () => {
  for (const role of ['ADMIN', 'ASSISTANT']) {
    const user = { id: 'existing-user', email: 'owner@example.test', fullName: 'Owner', role, isActive: true,
      emailVerifiedAt: null, passwordHash: 'existing-crm-password', authVersion: 4, contactId: null, contact: null };
    await withGoogle({ sub: 'g1', email: user.email, email_verified: true }, async () => withUsers([user], async sessions => {
      const response = await callback(req('/api/ai-music/account/google/callback?state=s1&code=c', `${STATE_COOKIE}=s1; nowis_community_google_next=%2Ftarot`));
      assert.match(response.headers.get('location')!, /\/tarot$/);
      const token = response.headers.getSetCookie().find(cookie => cookie.startsWith(`${COMMUNITY_COOKIE}=`))!.split(';')[0];
      assert.equal(sessions.length, 1);
      assert.equal(sessions[0].userId, user.id);
      assert.equal(user.passwordHash, 'existing-crm-password');
      assert.equal(user.authVersion, 4);
      assert.equal(user.emailVerifiedAt, null);
      assert.doesNotMatch(response.headers.getSetCookie().join(' '), /(?:crm_session|crm_otp|nowis_client_session)=/);
      const oldFind = prisma.aiCommunitySession.findUnique;
      (prisma.aiCommunitySession as any).findUnique = async () => ({ ...sessions[0], user });
      try {
        const request = req('/api/tarot/conclusion', token);
        assert.equal(await getAssistantIdentity(request), `user:${user.id}`);
        assert.equal((await getRadioUser(request))?.id, user.id);
        assert.equal(await getCrmSessionFromCookieHeader(token), null);
        assert.equal(await getClientPortalSessionFromCookieHeader(token), null);
        user.isActive = false;
        assert.equal(await getAssistantIdentity(request), null);
      } finally { (prisma.aiCommunitySession as any).findUnique = oldFind; }
    }));
  }
});

test('a mixed-case historical email reuses the same public profile', async () => {
  const user = { id: 'existing', email: 'Artist@Example.test', fullName: 'Artist', role: 'PORTAL_USER', isActive: true,
    emailVerifiedAt: new Date(), passwordHash: 'existing-password', authVersion: 1, contact: null };
  const users = [user];
  await withGoogle({ sub: 'g1', email: 'artist@example.test', email_verified: true }, async () => withUsers(users, async sessions => {
    const response = await callback(req('/api/ai-music/account/google/callback?state=s1&code=c', `${STATE_COOKIE}=s1`));
    assert.equal(users.length, 1);
    assert.equal(sessions[0].userId, user.id);
    assert.match(response.headers.get('location')!, /\/communaute-ia$/);
  }));
});
