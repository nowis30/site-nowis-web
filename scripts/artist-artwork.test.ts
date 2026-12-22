import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import ts from 'typescript';
import { NextRequest } from 'next/server';
import * as artwork from '../src/lib/artist-artwork';
import { assertFileContentSignature } from '../src/lib/file-content-signature';

const require = createRequire(import.meta.url);
const userId = '10000000-0000-4000-8000-000000000001';
const otherId = '10000000-0000-4000-8000-000000000002';
const parts = [userId, 'avatar', '2026', '12', '1797960291989-20000000-0000-4000-8000-000000000001-avatar.jpg'];
const key = artwork.artistArtworkKey(parts)!;

test('portrait and landscape cropping preserves proportions and source bounds', () => {
  assert.deepEqual(artwork.artworkCrop(3000, 1000, 'banner'), { x: 0, y: 0, width: 3000, height: 1000 });
  assert.deepEqual(artwork.artworkCrop(800, 1200, 'avatar'), { x: 0, y: 200, width: 800, height: 800 });
  assert.deepEqual(artwork.artworkCrop(1200, 800, 'avatar', 2, 100, 0), { x: 800, y: 0, width: 400, height: 400 });
  for (const purpose of ['avatar', 'banner'] as const) for (const [w, h] of [[1600, 1000], [900, 1400], [1200, 1200], [3600, 400]]) {
    for (const zoom of [1, 2, 3]) for (const x of [0, 50, 100]) for (const y of [0, 50, 100]) {
      const crop = artwork.artworkCrop(w, h, purpose, zoom, x, y);
      assert.ok(crop.x >= 0 && crop.y >= 0 && crop.x + crop.width <= w + 1e-8 && crop.y + crop.height <= h + 1e-8);
      assert.ok(Math.abs(crop.width / crop.height - (purpose === 'avatar' ? 1 : 3)) < 1e-8);
    }
  }
  assert.equal(artwork.artworkDragPosition(50, 1000, 300, 400, 1200), 0);
  assert.equal(artwork.artworkDragPosition(50, -1000, 300, 400, 1200), 100);
});

test('proxy keys cannot address private CRM files, another purpose, or path traversal', () => {
  assert.equal(key.key, `ai-community/${parts.join('/')}`);
  for (const invalid of [parts.slice(1), [...parts, '..'], [userId, 'crm-files', ...parts.slice(2)], [userId, 'banner', ...parts.slice(2)], [userId, 'avatar', '2026', '12', '../secret.jpg'], [userId, 'avatar', '2026', '13', parts[4]]]) {
    assert.equal(artwork.artistArtworkKey(invalid), null);
  }
});

class RadioHttpError extends Error { constructor(public status: number, message: string) { super(message); } }
const radioJson = (data: unknown, status = 200) => Response.json(data, { status });
const radioError = (error: unknown) => radioJson({ message: String(error) }, error instanceof RadioHttpError ? error.status : 503);
function route(file: string, dependencies: Record<string, unknown>) {
  const exports: Record<string, any> = {};
  const code = ts.transpileModule(readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  vm.runInNewContext(code, { exports, module: { exports }, Buffer, File, Response, URL, Uint8Array, console,
    require: (name: string) => name in dependencies ? dependencies[name] : require(name) });
  return exports;
}

test('upload requires an authenticated, same-origin owner, JPEG type and a bounded body', async () => {
  let writes = 0;
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
  const api = route('src/app/api/ai-music/artwork/route.ts', {
    '@/lib/file-storage': { storeFileInPersistentStorage: async (file: File, options: { folder: string }) => {
      writes++; assert.equal(file.name, 'avatar.jpg'); assert.equal(file.type, 'image/jpeg'); assert.equal(options.folder, `ai-community/${userId}/avatar`); return { storageKey: key.key };
    } },
    '@/lib/file-content-signature': { assertFileContentSignature }, '@/lib/artist-artwork': artwork,
    '@/lib/ai-community-api': { assertCommunityOrigin: (request: NextRequest) => { if (request.headers.get('origin') !== 'https://nowis.store') throw new RadioHttpError(403, 'Origin'); }, communityLimit: async () => {}, communityUser: async (request: NextRequest) => { if (!request.headers.get('x-fixture-owner')) throw new RadioHttpError(401, 'Auth'); return { id: userId }; } },
    '@/lib/radio-api': { radioJson, radioError, RadioHttpError },
  });
  const request = (body: Buffer, origin = 'https://nowis.store', type = 'image/jpeg', authenticated = true) => new NextRequest('https://nowis.store/api/ai-music/artwork?purpose=avatar', { method: 'POST', headers: { origin, 'content-type': type, ...(authenticated ? { 'x-fixture-owner': '1' } : {}) }, body: new Uint8Array(body) });
  assert.equal((await api.POST(request(jpeg, 'https://evil.invalid'))).status, 403);
  assert.equal((await api.POST(request(jpeg, 'https://nowis.store', 'image/jpeg', false))).status, 401);
  assert.equal((await api.POST(request(jpeg, 'https://nowis.store', 'text/html'))).status, 415);
  assert.equal((await api.POST(request(Buffer.from('<html>')))).status, 400);
  assert.equal((await api.POST(request(Buffer.alloc(artwork.ARTWORK_MAX_UPLOAD_BYTES + 1)))).status, 413);
  assert.equal(writes, 0);
  const response = await api.POST(request(jpeg));
  assert.equal(response.status, 201);
  assert.equal((await response.json()).file.url, `https://nowis.store${key.path}`);
  assert.equal(writes, 1);
});

test('delivery exposes published images and the owner’s private draft only', async () => {
  let published = false, actor: string | null = null, reads = 0;
  const api = route('src/app/api/ai-music/artwork/[...parts]/route.ts', {
    '@/lib/prisma': { prisma: { aiArtistProfile: { findFirst: async ({ where }: any) => {
      assert.equal(where.userId, userId); assert.equal(where.moderationStatus, 'APPROVED'); assert.equal(where.user.isActive, true); assert.equal(where.avatarUrl.endsWith, key.path);
      return published ? { id: 'profile' } : null;
    } } } },
    '@/lib/file-storage': { getObjectForProxy: async (storageKey: string) => { reads++; assert.equal(storageKey, key.key); return { body: new Response(new Uint8Array([0xff, 0xd8, 0xff])).body, contentType: 'image/jpeg', contentLength: 3, status: 200 }; } },
    '@/lib/artist-artwork': artwork,
    '@/lib/radio-api': { radioJson, radioError, getRadioUser: async () => actor ? { id: actor } : null },
  });
  const request = new NextRequest(`https://nowis.store${key.path}`);
  const props = { params: Promise.resolve({ parts }) };
  assert.equal((await api.GET(request, props)).status, 404);
  actor = otherId;
  assert.equal((await api.GET(request, props)).status, 404);
  assert.equal(reads, 0);
  actor = userId;
  const draft = await api.GET(request, props);
  assert.equal(draft.status, 200); assert.equal(draft.headers.get('cache-control'), 'private, no-store');
  actor = null; published = true;
  const publicImage = await api.GET(request, props);
  assert.equal(publicImage.status, 200); assert.equal(publicImage.headers.get('content-type'), 'image/jpeg');
  assert.equal(publicImage.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(reads, 2);
});
