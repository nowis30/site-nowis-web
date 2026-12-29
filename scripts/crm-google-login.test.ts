import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { NextRequest } from 'next/server';
import { GET as start } from '@/app/api/crm/auth/google/start/route';
import { GET as callback } from '@/app/api/auth/callback/google/route';
import { POST as verify } from '@/app/api/crm/auth/verify-sms/route';
import { prisma } from '@/lib/prisma';
import { withAuthDatabase } from './auth-test-database';

test('Google CRM isolates the admin, requires the existing OTP and never creates a user', async () => {
  const previous = { ...process.env };
  const original = globalThis.fetch;
  const findMany = prisma.user.findMany;
  const site = 'https://nowis.store';
  Object.assign(process.env, {
    AUTH_URL: site, GOOGLE_CLIENT_ID: 'stub-id', GOOGLE_CLIENT_SECRET: 'stub-secret',
    DATABASE_URL: 'postgresql://isolated:isolated@localhost:1/test',
    JWT_SECRET: 'isolated-test-only-key-with-adequate-length',
    CRM_OTP_PHONE: '+15555550100', TWILIO_ACCOUNT_SID: 'test', TWILIO_AUTH_TOKEN: 'test', TWILIO_FROM_PHONE: '+15555550101',
  });
  try {
    await withAuthDatabase(async db => {
      const email = 'simonmorin30@gmail.com';
      db.admin.email = email;
      const profile = { sub: 'test-google-user', email, email_verified: true };
      let accounts = [db.admin];
      (prisma.user as any).findMany = async ({where}: any) => accounts.filter(u => u.email === where.email.equals);
      let sent = '', challenge = '', calls = 0;
      globalThis.fetch = async (url, init) => {
        calls++;
        if (String(url) === 'https://oauth2.googleapis.com/token') {
          const verifier = (init?.body as URLSearchParams).get('code_verifier')!;
          assert.equal(createHash('sha256').update(verifier).digest('base64url'), challenge);
          return Response.json({ access_token: 'test-only' });
        }
        if (String(url) === 'https://openidconnect.googleapis.com/v1/userinfo') return Response.json(profile);
        if (String(url) === 'https://api.resend.com/emails') {
          const mail=JSON.parse(String(init?.body));
          assert.equal(mail.to, email);
          sent=mail.html.match(/<strong>([0-9]{6})<\/strong>/)[1];
          return Response.json({id:'test-mail'});
        }
        assert.ok(String(url).startsWith('https://api.twilio.com/'));
        sent = (init?.body as URLSearchParams).get('Body')!.match(/\d{6}/)![0];
        return Response.json({sid: 'test'});
      };
      const run = async (valid = true) => {
        const begin = await start(new NextRequest(site + '/api/crm/auth/google/start'));
        const login = new URL(begin.headers.get('location')!);
        assert.equal(login.origin, 'https://accounts.google.com');
        assert.equal(login.searchParams.get('redirect_uri'), site + '/api/auth/callback/google');
        challenge = login.searchParams.get('code_challenge')!;
        const cookie = begin.headers.get('set-cookie')!.split(';')[0];
        const state = login.searchParams.get('state');
        const result = await callback(new NextRequest(site + '/api/auth/callback/google?code=fake&state=' + state,
          {headers:{cookie:valid ? cookie : ''}}));
        assert.doesNotMatch(result.headers.get('set-cookie') || '',/crm_session=/);
        return result;
      };
      const rejected = async (reason: string, valid = true) => {
        const result = await run(valid);
        assert.equal(result.headers.get('location'),site+'/crm/login?google='+reason);
        assert.doesNotMatch(result.headers.get('set-cookie') || '',/crm_otp=/);
        assert.equal(sent,'');
      };
      await rejected('expired',false);
      assert.equal(calls,0);
      profile.email_verified=false; await rejected('denied'); profile.email_verified=true;
      profile.email='other@example.test'; await rejected('denied'); profile.email=email;
      accounts=[]; await rejected('denied');
      accounts=[{...db.admin,role:'PORTAL_USER'}]; await rejected('denied');
      accounts=[{...db.admin,isActive:false}]; await rejected('denied');
      accounts=[db.admin,db.admin]; await rejected('denied');
      accounts=[db.admin];
      const pending=await run();
      assert.equal(pending.headers.get('location'),site+'/crm/login?google=sms');
      const cookie=pending.headers.get('set-cookie')!.match(/crm_otp=[^;]+/)![0];
      assert.match(sent,/^\d{6}$/);
      const submit=(code:string)=>verify(new NextRequest(site+'/api/crm/auth/verify-sms',{
        method:'POST', headers:{origin:site,cookie,'content-type':'application/json'},body:JSON.stringify({code}),
      }));
      assert.equal((await submit('000000')).status,401);
      const accepted=await submit(sent);
      assert.equal(accepted.status,200);
      assert.match(accepted.headers.get('set-cookie') || '',/crm_session=/);
      assert.equal((await submit(sent)).status,401);
      db.rateLimits.clear();
      delete process.env.CRM_OTP_PHONE;
      process.env.RESEND_API_KEY='re_test_placeholder';
      sent='';
      const byEmail=await run();
      assert.equal(byEmail.headers.get('location'),site+'/crm/login?google=email');
      assert.match(byEmail.headers.get('set-cookie') || '',/crm_otp=/);
      assert.match(sent,/^[0-9]{6}$/);
      delete process.env.RESEND_API_KEY;
      sent='';
      await rejected('delivery');
      assert.equal(db.users.length,2);
    });
  } finally {
    prisma.user.findMany = findMany;
    globalThis.fetch = original;
    for (const key of Object.keys(process.env)) if (!(key in previous)) delete process.env[key];
    Object.assign(process.env, previous);
  }
});
