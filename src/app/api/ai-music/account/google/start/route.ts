import { NextRequest, NextResponse } from 'next/server';
import { buildGoogleAuthorizationUrl, createGoogleOauthState, getGoogleCallbackUrl } from '@/features/client-portal/auth/google';
import { createCommunityGoogleStateCookie, createCommunityGoogleNextCookie } from '@/features/client-portal/auth/community-google';
import { sanitizePublicNextPath } from '@/lib/safe-next';

export async function GET(request: NextRequest) {
  const nextPath = sanitizePublicNextPath(request.nextUrl.searchParams.get('next'), '/communaute-ia');
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    const errorUrl = new URL('/connexion', request.url);
    errorUrl.searchParams.set('error', 'google-unavailable');
    errorUrl.searchParams.set('next', nextPath);
    return NextResponse.redirect(errorUrl, { headers: { 'Cache-Control': 'no-store' } });
  }
  const state = createGoogleOauthState();
  // Same redirect URI as the client portal, so the Google app needs no new entry.
  const authUrl = buildGoogleAuthorizationUrl({ clientId, callbackUrl: getGoogleCallbackUrl(request.nextUrl.origin), state });
  const response = NextResponse.redirect(authUrl, { headers: { 'Cache-Control': 'no-store' } });
  response.headers.append('Set-Cookie', createCommunityGoogleStateCookie(state));
  response.headers.append('Set-Cookie', createCommunityGoogleNextCookie(nextPath));
  return response;
}
