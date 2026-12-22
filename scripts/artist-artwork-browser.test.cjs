const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { chromium } = require('playwright');
const base = 'http://localhost:3110';

async function main() {
  const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--port', '3110'], { stdio: 'inherit', env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1', NOWIS_NEXT_DIST_DIR: '.next-community-preview' } });
  let browser;
  try {
    for (let retry = 0; retry < 100; retry++) {
      try { if ((await fetch(`${base}/communaute-ia/profil`)).ok) break; } catch {}
      if (retry === 99) throw new Error('The isolated Next.js test server did not start.');
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    browser = await chromium.launch({ headless: true, ...(process.env.ARTWORK_CHROME_PATH ? { executablePath: process.env.ARTWORK_CHROME_PATH } : {}) });
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    page.setDefaultTimeout(30000);
    page.on('pageerror', error => console.error('Browser exception:', error.message));
    page.on('console', message => { if (message.type() === 'error') console.error('Browser error:', message.text()); });
    page.on('requestfailed', request => console.error('Browser request failed:', request.url(), request.failure()?.errorText));
    const profile = { id: 'fixture', slug: 'fixture', displayName: 'Artiste de test', bio: '', avatarUrl: null, bannerUrl: null, contactEmail: null, contactEmailPublic: false, allowMessages: true, contactByNowis: false, moderationStatus: 'APPROVED' };
    const uploaded = new Map();
    let saved;
    await page.route('**/api/ai-music/me', async route => {
      if (route.request().method() === 'PUT') { saved = route.request().postDataJSON(); Object.assign(profile, saved); return route.fulfill({ json: { profile, message: 'Profil enregistré.' } }); }
      return route.fulfill({ json: { authenticated: true, profile, user: { fullName: profile.displayName } } });
    });
    await page.route('**/api/ai-music/artwork?purpose=*', async route => {
      const purpose = new URL(route.request().url()).searchParams.get('purpose');
      const bytes = route.request().postDataBuffer();
      assert.ok(bytes && bytes.length > 4 && bytes.length <= 2 * 1024 * 1024);
      assert.equal(route.request().headers()['content-type'], 'image/jpeg');
      uploaded.set(purpose, bytes);
      await route.fulfill({ status: 201, json: { file: { url: `${base}/api/ai-music/artwork/fixture-${purpose}.jpg` } } });
    });
    await page.route('**/api/ai-music/artwork/fixture-*.jpg', route => {
      const purpose = route.request().url().includes('fixture-avatar') ? 'avatar' : 'banner';
      return route.fulfill({ contentType: 'image/jpeg', body: uploaded.get(purpose) });
    });
    await page.goto(`${base}/communaute-ia/profil`);
    try { await page.getByLabel('Choisir une photo', { exact: true }).waitFor({ state: 'attached' }); } catch (error) { console.error('Editor content:', (await page.locator('body').innerText()).slice(0, 2000)); throw error; }
    const testImage = Buffer.from(await page.evaluate(() => {
      const canvas = document.createElement('canvas'); canvas.width = 900; canvas.height = 1400;
      const ctx = canvas.getContext('2d'); ctx.fillStyle = '#ba3434'; ctx.fillRect(0, 0, 900, 700); ctx.fillStyle = '#234c96'; ctx.fillRect(0, 700, 900, 700);
      return canvas.toDataURL('image/png').split(',')[1];
    }), 'base64');
    for (const [purpose, label, w, h] of [['avatar', 'Choisir une photo', 720, 720], ['banner', 'Choisir une bannière', 1800, 600]]) {
      await page.getByLabel(label, { exact: true }).setInputFiles({ name: 'portrait.png', mimeType: 'image/png', buffer: testImage });
      const canvas = page.getByLabel('Aperçu du recadrage');
      await canvas.waitFor({ state: 'visible' });
      const initial = await canvas.evaluate(el => Array.from(el.getContext('2d').getImageData(el.width / 2, el.height / 2, 1, 1).data));
      await page.getByRole('slider', { name: 'Zoom', exact: true }).focus();
      await page.keyboard.press('End');
      await page.getByRole('slider', { name: 'Position verticale', exact: true }).focus();
      await page.keyboard.press('Home');
      await page.waitForTimeout(100);
      const adjusted = await canvas.evaluate(el => Array.from(el.getContext('2d').getImageData(el.width / 2, el.height / 2, 1, 1).data));
      assert.ok(adjusted[0] > adjusted[2], `Expected red top after repositioning ${purpose}; initial=${initial}`);
      await page.getByRole('button', { name: 'Utiliser ce cadrage' }).click();
      await page.getByText('Image prête. Enregistrez votre profil pour publier le changement.').waitFor();
      const dims = await page.evaluate(async bytes => {
        const image = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: 'image/jpeg' }));
        return [image.width, image.height];
      }, [...uploaded.get(purpose)]);
      assert.deepEqual(dims, [w, h]);
    }
    const frame = page.getByTestId('artist-banner-frame');
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await page.waitForTimeout(100);
      const box = await frame.boundingBox(); assert.ok(box && Math.abs(box.width / box.height - 3) < 0.04);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    }
    await page.getByRole('button', { name: 'Enregistrer les images et le profil' }).click();
    await page.getByText('Profil enregistré.', { exact: true }).waitFor();
    assert.ok(saved.avatarUrl.endsWith('fixture-avatar.jpg') && saved.bannerUrl.endsWith('fixture-banner.jpg'));
    console.log('PASS browser artwork: real canvas cropping, zoom, repositioning, JPEG dimensions, upload, mobile layout and save (mocked storage only)');
  } finally { await browser?.close(); server.kill(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
