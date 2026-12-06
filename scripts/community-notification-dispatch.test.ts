import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import ts from 'typescript';
import { NextRequest } from 'next/server';
import { assertCommunityOrigin } from '../src/lib/ai-community-api';
import { radioError, radioJson, RadioHttpError, readRadioJson } from '../src/lib/radio-api';

const require = createRequire(import.meta.url);
const path = '/api/ai-music/notifications/dispatch';
function fixture({ role = 'ADMIN', active = true, verified = true, authenticated = true, legacyAdmin = false, archived = false } = {}) {
  let reads = 0;
  let drains = 0;
  let limit = 0;
  const exports: Record<string, any> = {};
  const deps: Record<string, unknown> = {
    '@/lib/prisma': { prisma: { user: { findUnique: async () => ({ role, isActive: active, emailVerifiedAt: verified ? new Date() : null, contact: { deletedAt: archived ? new Date() : null } }) },
      aiCommunityEmailNotification: { groupBy: async () => { reads++; return [{ status: 'PENDING', _count: { _all: 2 } }, { status: 'REVIEW', _count: { _all: 1 } }]; } } } },
    '@/features/crm/auth/api-guard': { getApiSession: async () => legacyAdmin ? { sub: 'crm-moderator', role: 'ADMIN' } : null },
    '@/lib/ai-community-api': { assertCommunityOrigin },
    '@/lib/community-activity-notifications': { drainCommunityActivityNotifications: async (options: {limit: number}) => {
      drains++; limit = options.limit; return { claimed: 2, sent: 1, cancelled: 1, retried: 0, review: 0, disabled: false, errors: 0 };
    } },
    '@/lib/radio-api': { radioError, radioJson, RadioHttpError, readRadioJson, getRadioUser: async () => authenticated ? { id: 'moderator' } : null },
  };
  const code = ts.transpileModule(readFileSync('src/app/api/ai-music/notifications/dispatch/route.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(code, { exports, module: { exports }, Date, Buffer, console,
    require: (name: string) => name in deps ? deps[name] : require(name) });
  return { api: exports, state: () => ({ reads, drains, limit }) };
}
function request(method = 'GET', body: unknown = {}, origin: string | null = 'https://nowis.store') {
  return new NextRequest(`https://nowis.store${path}`, { method,
    headers: { ...(origin ? { Origin: origin } : {}), 'Content-Type': 'application/json' },
    ...(method === 'POST' ? { body: JSON.stringify(body) } : {}) });
}

test('anonymous, ordinary, inactive and unverified accounts cannot inspect or drain the outbox', async () => {
  for (const options of [{ authenticated: false }, { role: 'PORTAL_USER' }, { active: false }, { verified: false }, { archived: true },
    { authenticated: false, legacyAdmin: true, active: false }, { authenticated: false, legacyAdmin: true, verified: false },
    { authenticated: false, legacyAdmin: true, archived: true }]) {
    const f = fixture(options);
    for (const method of ['GET', 'POST']) {
      const response = await f.api[method](request(method));
      assert.equal(response.status, options.authenticated === false && !options.legacyAdmin ? 401 : 403);
      assert.match(response.headers.get('cache-control'), /no-store/);
    }
    assert.deepEqual(f.state(), { reads: 0, drains: 0, limit: 0 });
  }
});

test('moderator reads aggregate counts only and never sends mail through GET', async () => {
  const f = fixture();
  const response = await f.api.GET(request());
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { counts: { PENDING: 2, PROCESSING: 0, SENT: 0, CANCELLED: 0, REVIEW: 1 } });
  assert.deepEqual(f.state(), { reads: 1, drains: 0, limit: 0 });
  assert.equal(response.headers.get('vary'), 'Cookie');
});

test('dispatch rejects missing/foreign origins and arbitrary recipient or force overrides', async () => {
  const f = fixture();
  for (const origin of [null, 'https://example.invalid']) assert.equal((await f.api.POST(request('POST', {}, origin))).status, 403);
  for (const body of [{ recipient: 'other@example.test' }, { force: true }, { limit: 1000 }])
    assert.equal((await f.api.POST(request('POST', body))).status, 400);
  assert.equal(f.state().drains, 0);
});

test('verified community or existing CRM moderator can drain a bounded batch', async () => {
  for (const options of [{}, { authenticated: false, legacyAdmin: true }]) {
    const f = fixture(options);
    const response = await f.api.POST(request('POST'));
    assert.equal(response.status, 200);
    assert.equal((await response.json()).sent, 1);
    assert.deepEqual(f.state(), { reads: 0, drains: 1, limit: 5 });
  }
});
