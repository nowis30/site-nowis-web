const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { chromium } = require('../tmp/community-validation/browser-tools/node_modules/playwright');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const base = 'http://127.0.0.1:3108';
const url = new URL(process.env.DATABASE_URL || 'https://invalid.test');
if (url.hostname !== '127.0.0.1' || url.port !== '55438' || url.pathname !== '/nowis_community_test') throw new Error('Disposable local community database required');
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const token = () => crypto.randomBytes(32).toString('hex');
const output = path.resolve('../output/community-ia-20261205');
fs.mkdirSync(output, { recursive: true });

async function main() {
  const run = crypto.randomUUID();
  const congratulations = `Bravo pour cette création de démonstration ! (${run.slice(0, 4)})`;
  async function member(name, role = 'PORTAL_USER') {
    const user = await prisma.user.create({ data: { email: `${run}-${name.replace(/\W/g, '')}@example.test`, fullName: name, role,
      passwordHash: 'browser-fixture-disabled-password', emailVerifiedAt: new Date() } });
    const profile = await prisma.aiArtistProfile.create({ data: { userId: user.id, slug: `demo-${crypto.randomUUID()}`, displayName: name,
      bio: 'Profil de démonstration locale. Des mélodies électroniques, des histoires et des idées à partager.', moderationStatus: 'APPROVED' } });
    const session = token();
    await prisma.aiCommunitySession.create({ data: { userId: user.id, tokenHash: hash(session),
      identityHash: hash(JSON.stringify([user.id, user.email, user.passwordHash, user.authVersion, user.role])), expiresAt: new Date(Date.now() + 3600000) } });
    return { user, profile, session };
  }
  const artist = await member(`Luna Écho · démo ${run.slice(0, 4)}`);
  const listener = await member('Studio Boréal · démo');
  const moderator = await member('Modération · démo', 'ADMIN');
  const share = await prisma.aiMusicShare.create({ data: { artistProfileId: artist.profile.id, artistName: artist.profile.displayName,
    title: "Échos d’aurore · démo", aiTool: 'Suno', genre: 'Électronique', description: 'Une création de démonstration pour essayer le lecteur et les avis.',
    listenUrl: 'https://media.nowis.example/sample.mp3', rightsConfirmed: true, isPublished: true, moderationStatus: 'APPROVED' } });
  const youtube = await prisma.aiMusicShare.create({ data: { artistProfileId: artist.profile.id, artistName: artist.profile.displayName,
    title: 'Au fil des étoiles · démo', aiTool: 'Udio', genre: 'Ambient', description: 'Exemple de vidéo intégrée, chargée uniquement à votre demande.',
    listenUrl: 'https://www.youtube.com/watch?v=abcdefghijk', rightsConfirmed: true, isPublished: true, moderationStatus: 'APPROVED' } });
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const errors = [];
  const pages = [];
  async function context(session, viewport = { width: 1440, height: 1000 }) {
    const ctx = await browser.newContext({ viewport });
    await ctx.addInitScript(() => localStorage.setItem('nowis_cookie_consent_v2', JSON.stringify({ version: 2, analytics: false, advertising: false, decidedAt: Date.now() })));
    if (session) await ctx.addCookies([{ name: 'nowis_community_session', value: session, url: base, httpOnly: true, sameSite: 'Lax' }]);
    await ctx.route('https://media.nowis.example/sample.mp3', route => route.fulfill({ status: 200, contentType: 'audio/mpeg', body: fs.readFileSync('tests/fixtures/radio-short.mp3') }));
    await ctx.route('https://www.youtube-nocookie.com/**', route => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>Lecteur vidéo de test</title><p>Vidéo de démonstration locale</p>' }));
    const page = await ctx.newPage();
    pages.push(page);
    page.on('pageerror', e => errors.push(e.message));
    page.setDefaultTimeout(60000);
    return { ctx, page };
  }
  try {
    const visitor = await context();
    await visitor.page.goto(`${base}/communaute-ia?q=${encodeURIComponent(artist.profile.displayName)}`);
    await visitor.page.locator(`#creation-${share.id}`).waitFor();
    assert.equal(await visitor.page.locator('iframe[src*="youtube-nocookie"]').count(), 0);
    await visitor.page.screenshot({ path: path.join(output, 'communaute-bureau.png'), fullPage: true });
    await visitor.page.locator(`#creation-${share.id}`).getByRole('button', { name: `Lire ${share.title} ici`, exact: true }).click();
    const audio = visitor.page.locator(`#creation-${share.id} audio`);
    await audio.evaluate(element => element.play());
    await visitor.page.waitForFunction(() => document.querySelector('audio')?.currentTime > 0);
    await visitor.page.locator(`#creation-${youtube.id}`).getByRole('button', { name: `Lire ${youtube.title} ici`, exact: true }).click();
    assert.equal(await visitor.page.locator(`#creation-${share.id} audio`).count(), 0);
    await visitor.page.locator('iframe[src*="youtube-nocookie"]').waitFor();
    await visitor.page.setViewportSize({ width: 390, height: 844 });
    await visitor.page.goto(`${base}/communaute-ia?q=${encodeURIComponent(artist.profile.displayName)}`);
    await visitor.page.locator(`#creation-${share.id}`).waitFor();
    assert.equal(await visitor.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true, 'Mobile community overflow');
    await visitor.page.screenshot({ path: path.join(output, 'communaute-mobile.png'), fullPage: true });
    console.log('PASS browser discovery: desktop/mobile, no early media, audio playback, one active player');

    const listenerBrowser = await context(listener.session);
    await listenerBrowser.page.goto(`${base}/communaute-ia?q=${encodeURIComponent(artist.profile.displayName)}`);
    await listenerBrowser.page.locator(`#creation-${share.id}`).waitFor();
    await listenerBrowser.page.locator(`#creation-${share.id}`).getByRole('button', { name: '5 étoiles sur 5', exact: true }).click();
    await listenerBrowser.page.locator(`#creation-${share.id}`).getByText('Note enregistrée. Vous pouvez la modifier.').waitFor();
    assert.equal((await prisma.aiMusicRating.findUnique({ where: { shareId_userId: { shareId: share.id, userId: listener.user.id } } })).rating, 5);
    await listenerBrowser.page.goto(`${base}/communaute-ia/artiste/${artist.profile.slug}`);
    await listenerBrowser.page.locator('a[href*="congratulate=1"]').click();
    await listenerBrowser.page.getByLabel(`Votre message à ${artist.profile.displayName}`).waitFor();
    await listenerBrowser.page.getByLabel(`Votre message à ${artist.profile.displayName}`).fill(congratulations);
    await listenerBrowser.page.getByRole('button', { name: 'Envoyer à la modération', exact: true }).click();
    await listenerBrowser.page.getByText('Message enregistré. Il sera remis après modération.').waitFor();
    await listenerBrowser.page.screenshot({ path: path.join(output, 'messages-prives.png'), fullPage: true });
    const message = await prisma.aiCommunityMessage.findFirstOrThrow({ where: { senderId: listener.user.id, recipientId: artist.user.id } });
    assert.equal(message.moderationStatus, 'PENDING');
    const moderatorBrowser = await context(moderator.session);
    await moderatorBrowser.page.goto(`${base}/communaute-ia/moderation`);
    const moderationItem = moderatorBrowser.page.locator('li').filter({ hasText: congratulations });
    await moderationItem.getByRole('button', { name: 'Approuver', exact: true }).click();
    await moderatorBrowser.page.getByText('Contenu approuvé.', { exact: true }).waitFor();
    assert.equal((await prisma.aiCommunityMessage.findUniqueOrThrow({ where: { id: message.id } })).moderationStatus, 'APPROVED');
    const artistBrowser = await context(artist.session);
    await artistBrowser.page.goto(`${base}/communaute-ia/messages?to=${listener.profile.id}`);
    await artistBrowser.page.locator('ol[aria-label="Messages de la conversation"]').getByText(congratulations, { exact: true }).waitFor();
    await artistBrowser.page.goto(`${base}/communaute-ia/artiste/${artist.profile.slug}`);
    await artistBrowser.page.getByRole('heading', { name: artist.profile.displayName, exact: true }).waitFor();
    await artistBrowser.page.screenshot({ path: path.join(output, 'page-artiste.png'), fullPage: true });
    console.log('PASS browser social: star vote, congratulations, pending DM, moderator approval, recipient delivery');

    const verification = token();
    await prisma.aiCommunityLoginToken.create({ data: { email: `${run}-new@example.test`, displayName: 'Nouveau créateur · démo', tokenHash: hash(verification), expiresAt: new Date(Date.now() + 600000) } });
    const newBrowser = await context();
    await newBrowser.page.goto(`${base}/communaute-ia/compte#verification=${verification}`);
    await newBrowser.page.getByRole('button', { name: 'Entrer dans la communauté', exact: true }).click();
    await newBrowser.page.waitForURL('**/communaute-ia/profil');
    await newBrowser.page.getByLabel('Nom d’artiste', { exact: true }).fill('Nouveau créateur · démo');
    await newBrowser.page.getByLabel('Votre texte', { exact: true }).fill('Je compose avec des outils IA et je partage mes découvertes.');
    await newBrowser.page.getByRole('button', { name: 'Enregistrer mon profil', exact: true }).click();
    await newBrowser.page.getByText('Profil enregistré et publié immédiatement.', { exact: true }).waitFor();
    await newBrowser.page.getByRole('link', { name: /Voir ma page publique/ }).waitFor();
    await newBrowser.page.getByRole('button', { name: 'Me déconnecter', exact: true }).click();
    await newBrowser.page.waitForURL('**/communaute-ia');
    assert.equal((await newBrowser.ctx.cookies()).some(cookie => cookie.name === 'nowis_community_session'), false);
    console.log('PASS browser onboarding: fragment verification, usable private-page hydration, immediate profile publication, logout');
    assert.deepEqual(errors, [], 'Unexpected browser runtime errors');
    fs.writeFileSync(path.join(output, 'browser-results.json'), JSON.stringify({ passed: true, errors, mobileWidth: 390,
      scope: 'Local database and browser; email delivery mocked in API test; audio fixture and YouTube iframe fixture; no live provider verification.' }, null, 2));
  } catch (error) {
    for (let i = 0; i < pages.length; i++) {
      console.error(`DEBUG PAGE ${i}`, pages[i].url(), (await pages[i].locator('body').innerText()).slice(-6000));
      await pages[i].screenshot({ path: path.join(output, `failure-${i}.png`), fullPage: true });
    }
    console.error('BROWSER ERRORS', errors);
    throw error;
  } finally { await browser.close(); await prisma.$disconnect(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; prisma.$disconnect(); });
