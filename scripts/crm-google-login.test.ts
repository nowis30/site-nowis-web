import { verifyCrmToken } from '@/features/crm/auth/session';
import { requireApiPermission } from '@/features/crm/auth/api-guard';
import { signClientPortalSession, verifyClientPortalSession } from '@/features/client-portal/auth/session';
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
      const email = 'crm.owner.test@gmail.com';
      db.contact.email = db.portal.email = email;
      const binding = { portalId: db.portal.id, contactId: db.contact.id, googleEmail: email,
        adminId: db.admin.id, adminEmail: db.admin.email };
      const config = JSON.stringify(binding);
      process.env.CRM_GOOGLE_ADMIN_BINDING = config;
      const portalSession = await signClientPortalSession({ contactId: db.contact.id, tenantId: null,
        email, fullName: db.portal.fullName });
      assert.equal(await verifyCrmToken(portalSession),null);
      const profile = { sub: 'test-google-user', email, email_verified: true };
      let accounts = [db.admin];
      (prisma.user as any).findMany = async ({where}: any) => [...accounts,{...db.portal,contact:db.contact}].filter(u => u.email === where.email.equals);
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
          assert.equal(mail.to, db.admin.email);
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
      db.portal.isActive=false; await rejected('denied'); db.portal.isActive=true;
      db.contact.deletedAt=new Date(); await rejected('denied'); db.contact.deletedAt=null;
      process.env.CRM_GOOGLE_ADMIN_BINDING=JSON.stringify({...binding,portalId:db.contact.id});
      await rejected('denied');
      process.env.CRM_GOOGLE_ADMIN_BINDING=JSON.stringify({...binding,adminId:db.contact.id});
      await rejected('denied');
      process.env.CRM_GOOGLE_ADMIN_BINDING=config;
      db.rateLimits.clear();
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
      const session=accepted.headers.get('set-cookie')!.match(/crm_session=([^;]+)/)![1];
      const sessionUser=await verifyCrmToken(session);
      assert.equal(sessionUser?.sub,db.admin.id);
      assert.equal(sessionUser?.role,'ADMIN');
      const cinema=(token:string)=>requireApiPermission(new NextRequest(site+'/api/vr/cinema?admin=1',
        {headers:{cookie:'crm_session='+token}}),'documents','create');
      assert.equal((await cinema(session)).session?.role,'ADMIN');
      assert.equal((await cinema(portalSession)).error?.status,401);
      assert.equal(await verifyClientPortalSession(session),null);
      assert.equal((await verifyClientPortalSession(portalSession))?.role,'CLIENT');
      assert.equal(db.portal.role,'PORTAL_USER');
      db.admin.isActive=false; assert.equal(await verifyCrmToken(session),null); db.admin.isActive=true;
      db.portal.isActive=false; assert.equal(await verifyCrmToken(session),null); db.portal.isActive=true;
      delete process.env.CRM_GOOGLE_ADMIN_BINDING;
      assert.equal(await verifyCrmToken(session),null);
      assert.equal((await verifyClientPortalSession(portalSession))?.role,'CLIENT');
      process.env.CRM_GOOGLE_ADMIN_BINDING=config;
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
