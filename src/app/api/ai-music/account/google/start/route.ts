import { NextRequest, NextResponse } from 'next/server';
import { buildGoogleAuthorizationUrl, createGoogleOauthState, getGoogleCallbackUrl } from '@/features/client-portal/auth/google';
import { createCommunityGoogleStateCookie } from '@/features/client-portal/auth/community-google';

export async function GET(request: NextRequest) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    return NextResponse.redirect(new URL('/communaute-ia/compte?erreur=google-indisponible', request.url), { headers: { 'Cache-Control': 'no-store' } });
  }
  const state = createGoogleOauthState();
  // Same redirect URI as the client portal, so the Google app needs no new entry.
  const authUrl = buildGoogleAuthorizationUrl({ clientId, callbackUrl: getGoogleCallbackUrl(request.nextUrl.origin), state });
  const response = NextResponse.redirect(authUrl, { headers: { 'Cache-Control': 'no-store' } });
  response.headers.append('Set-Cookie', createCommunityGoogleStateCookie(state));
  return response;
}
