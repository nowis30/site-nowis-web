import { NextRequest, NextResponse } from 'next/server';
import { isCommunityGoogleCallback } from '@/features/client-portal/auth/community-google';

export async function GET(request: NextRequest) {
  if (request.nextUrl.searchParams.get('state')?.startsWith('crm.')) {
    const { finishGoogleLogin } = await import('@/features/crm/auth/google-login');
    return finishGoogleLogin(request);
  }
  // One redirect URI is registered with Google: send each sign-in back to the
  // part of the site that started it (community or client portal).
  const community = isCommunityGoogleCallback(request.headers.get('cookie'), request.nextUrl.searchParams.get('state'));
  const redirectUrl = new URL(community ? '/api/ai-music/account/google/callback' : '/api/client-auth/google/callback', request.url);
  redirectUrl.search = request.nextUrl.search;
  return NextResponse.redirect(redirectUrl, { headers: { 'Cache-Control': 'no-store' } });
}
