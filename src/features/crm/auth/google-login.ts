import { createHash, randomBytes } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { buildGoogleAuthorizationUrl, getGoogleCallbackUrl } from '@/features/client-portal/auth/google';
import { AuthRequestError, limitAuth } from '@/lib/auth-request-security';
import { prisma } from '@/lib/prisma';
import { createCrmOtpCookie, signCrmOtpToken } from './session';
import { deliverCrmCode } from './deliver-code';

import { googleAdminBinding, verifiedPortalIdentity } from './google-binding';

const production = process.env.NODE_ENV === 'production';
const cookie = production ? '__Host-nowis-crm-google' : 'nowis-crm-google';
const options = { secure: production, httpOnly: true, sameSite: 'lax' as const, path: '/' };
const headers = { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' };
type Outcome = 'sms' | 'email' | 'cancelled' | 'expired' | 'unavailable' | 'denied' | 'limited' | 'delivery';

function back(request: NextRequest, outcome: Outcome) {
  const url = new URL('/crm/login', request.url);
  url.searchParams.set('google', outcome);
  const response = NextResponse.redirect(url, { status: 303, headers });
  response.cookies.set(cookie, '', { ...options, maxAge: 0 });
  return response;
}

export function startGoogleLogin(request: NextRequest) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const callbackUrl = getGoogleCallbackUrl(request.nextUrl.origin);
  if (!clientId || !process.env.GOOGLE_CLIENT_SECRET || !googleAdminBinding()) return back(request, 'unavailable');
  if (new URL(callbackUrl).origin !== request.nextUrl.origin) {
    return NextResponse.redirect(new URL('/api/crm/auth/google/start', callbackUrl), { headers });
  }
  const state = 'crm.' + randomBytes(32).toString('hex');
  const verifier = randomBytes(48).toString('base64url');
  const url = new URL(buildGoogleAuthorizationUrl({ clientId, callbackUrl, state }));
  url.searchParams.set('scope', 'openid email');
  url.searchParams.set('code_challenge_method', 'S256');
  url.searchParams.set('code_challenge', createHash('sha256').update(verifier).digest('base64url'));
  const response = NextResponse.redirect(url, { headers });
  response.cookies.set(cookie, state + ':' + verifier, { ...options, maxAge: 600 });
  return response;
}

export async function finishGoogleLogin(request: NextRequest) {
  const query = request.nextUrl.searchParams;
  const state = query.get('state');
  const [expected, verifier] = (request.cookies.get(cookie)?.value || '').split(':');
  if (!state || state !== expected || !/^crm\.[a-f0-9]{64}$/.test(state) || !/^[\w-]{64}$/.test(verifier || '')) {
    return back(request, 'expired');
  }
  if (query.has('error')) return back(request, 'cancelled');
  const code = query.get('code');
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  if (!code || !clientId || !secret) return back(request, 'unavailable');
  try {
    const exchange = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(10000),
      body: new URLSearchParams({ code, code_verifier: verifier, grant_type: 'authorization_code',
        client_id: clientId, client_secret: secret, redirect_uri: getGoogleCallbackUrl(request.nextUrl.origin) }),
    });
    if (!exchange.ok) return back(request, 'expired');
    const { access_token: access } = await exchange.json();
    if (!access || typeof access !== 'string') return back(request, 'unavailable');
    const profile = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: 'Bearer ' + access }, redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(10000),
    });
    if (!profile.ok) return back(request, 'unavailable');
    const identity = await profile.json();
    const binding = googleAdminBinding();
    if (!binding || identity.email_verified !== true || typeof identity.sub !== 'string' || !identity.sub.trim()
      || typeof identity.email !== 'string' || identity.email.toLowerCase() !== binding.googleEmail) {
      return back(request, 'denied');
    }
    await limitAuth(request, 'crm-google-login', binding.googleEmail, 5);
    if (!await verifiedPortalIdentity(prisma, binding)) return back(request, 'denied');
    const accounts = await prisma.user.findMany({
      where: { email: { equals: binding.adminEmail, mode: 'insensitive' } }, take: 2,
      select: { id: true, email: true, fullName: true, role: true, isActive: true, authVersion: true,
        contact: { select: { deletedAt: true } } },
    });
    const user = accounts[0];
    if (accounts.length !== 1 || !user?.isActive || user.role !== 'ADMIN' || user.contact?.deletedAt
        || user.id !== binding.adminId || user.email.toLowerCase() !== binding.adminEmail) return back(request, 'denied');
    // Only a pending challenge. The existing MFA endpoint alone issues the CRM session.
    const delivery = await deliverCrmCode(user.email).catch(() => null);
    if (!delivery) return back(request, 'delivery');
    const pending = await signCrmOtpToken({ viaGoogle: true, sub: user.id, email: user.email, fullName: user.fullName,
      role: user.role, authVersion: user.authVersion, otpCode: delivery.otpCode });
    const response = back(request, delivery.otpChannel);
    response.headers.append('Set-Cookie', createCrmOtpCookie(pending));
    return response;
  } catch (error) {
    return back(request, error instanceof AuthRequestError && error.status === 429 ? 'limited' : 'unavailable');
  }
}
