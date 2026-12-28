import { NextRequest, NextResponse } from 'next/server';
import { getGoogleCallbackUrl } from '@/features/client-portal/auth/google';
import { clearCommunityGoogleStateCookie, isCommunityGoogleCallback, clearCommunityGoogleNextCookie, COMMUNITY_GOOGLE_NEXT_COOKIE_NAME } from '@/features/client-portal/auth/community-google';
import { communitySessionCookie, signInCommunityWithVerifiedEmail } from '@/lib/community-auth';
import { readNamedCookie } from '@/lib/auth-grants';
import { sanitizePublicNextPath } from '@/lib/safe-next';

interface GoogleTokenResponse { access_token?: string; error?: string }
interface GoogleUserInfo { sub?: string; email?: string; email_verified?: boolean; name?: string }

function finish(request: NextRequest, path: string, sessionToken?: string) {
  const response = NextResponse.redirect(new URL(path, request.url), { headers: { 'Cache-Control': 'no-store' } });
  response.headers.append('Set-Cookie', clearCommunityGoogleStateCookie());
  response.headers.append('Set-Cookie', clearCommunityGoogleNextCookie());
  if (sessionToken) response.headers.append('Set-Cookie', communitySessionCookie(sessionToken));
  return response;
}
function publicNext(request: NextRequest) {
  try {
    const value = readNamedCookie(request.headers.get('cookie'), COMMUNITY_GOOGLE_NEXT_COOKIE_NAME);
    return value ? sanitizePublicNextPath(decodeURIComponent(value), '/communaute-ia') : null;
  } catch { return null; }
}

const publicErrors: Record<string, string> = {
  'google-annule': 'google-access-denied', 'google-indisponible': 'google-unavailable',
  'google-expire': 'google-state-invalid', 'google-courriel': 'google-email-invalid',
  'compte-indisponible': 'google-account-disabled', 'google-erreur': 'google-auth-failed',
};
function fail(request: NextRequest, code: string) {
  const next = publicNext(request);
  return finish(request, next ? `/connexion?error=${publicErrors[code] || 'google-auth-failed'}&next=${encodeURIComponent(next)}` : `/communaute-ia/compte?erreur=${code}`);
}

export async function GET(request: NextRequest) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const params = request.nextUrl.searchParams;
  const state = params.get('state');
  const code = params.get('code');

  if (params.get('error')) return fail(request, params.get('error') === 'access_denied' ? 'google-annule' : 'google-erreur');
  if (!clientId || !clientSecret) return fail(request, 'google-indisponible');
  if (!code || !isCommunityGoogleCallback(request.headers.get('cookie'), state)) return fail(request, 'google-expire');

  try {
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code, client_id: clientId, client_secret: clientSecret,
        redirect_uri: getGoogleCallbackUrl(request.nextUrl.origin), grant_type: 'authorization_code',
      }),
      cache: 'no-store',
    });
    const tokenData = (await tokenResponse.json()) as GoogleTokenResponse;
    if (!tokenResponse.ok || tokenData.error || !tokenData.access_token) return fail(request, 'google-erreur');

    const profileResponse = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` }, cache: 'no-store',
    });
    if (!profileResponse.ok) return fail(request, 'google-erreur');
    const profile = (await profileResponse.json()) as GoogleUserInfo;
    const email = profile.email?.trim().toLowerCase();
    if (!email || !profile.sub || profile.email_verified !== true) return fail(request, 'google-courriel');

    const sessionToken = await signInCommunityWithVerifiedEmail({ email, displayName: profile.name || email.split('@')[0] });
    if (!sessionToken) return fail(request, 'compte-indisponible');
    return finish(request, publicNext(request) || '/communaute-ia', sessionToken);
  } catch (error) {
    console.error('[COMMUNITY_GOOGLE_AUTH]', error instanceof Error ? error.name : 'unknown');
    return fail(request, 'google-erreur');
  }
}
