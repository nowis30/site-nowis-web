import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { communitySessionCookie, signInCommunityWithGmail } from '@/lib/community-auth';
import { flowCookie, flowCookieOptions, getCommunityGoogleConfig } from '@/lib/community-google';

const flowSchema = z.object({
  state: z.string().regex(/^[a-f0-9]{64}$/),
  verifier: z.string().regex(/^[a-f0-9]{64}$/),
  displayName: z.string().trim().min(2).max(80),
});
const profileSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254).endsWith('@gmail.com'),
  email_verified: z.literal(true),
  sub: z.string().min(1),
});

export async function GET(request: NextRequest) {
  const config = getCommunityGoogleConfig();
  if (!config || config.origin !== request.nextUrl.origin) {
    return new NextResponse(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  }
  const { origin } = config;

  function finish(path: string, session?: string) {
    const response = NextResponse.redirect(new URL(path, origin), {
      headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' },
    });
    response.cookies.set(flowCookie, '', { ...flowCookieOptions, maxAge: 0 });
    if (session) response.headers.append('Set-Cookie', communitySessionCookie(session));
    return response;
  }

  const failure = '/communaute-ia/compte?google=failed';
  try {
    const flow = flowSchema.parse(JSON.parse(request.cookies.get(flowCookie)?.value ?? 'null'));
    const params = request.nextUrl.searchParams;
    const code = params.get('code');
    if (params.get('state') !== flow.state) return finish(failure);
    if (params.get('error') === 'access_denied') return finish('/communaute-ia/compte?google=cancelled');
    if (params.has('error') || !code) return finish(failure);
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      body: new URLSearchParams({
        code,
        client_id: config.clientId,
        client_secret: config.clientSecret,
        redirect_uri: config.redirectUri,
        grant_type: 'authorization_code',
        code_verifier: flow.verifier,
      }),
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
    });
    if (!tokenResponse.ok) return finish(failure);
    const { access_token: accessToken } = z.object({ access_token: z.string().min(1) }).parse(await tokenResponse.json());
    const profileResponse = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
    });
    if (!profileResponse.ok) return finish(failure);
    const profile = profileSchema.safeParse(await profileResponse.json());
    if (!profile.success) return finish('/communaute-ia/compte?google=gmail-required');
    const session = await signInCommunityWithGmail(profile.data.email, flow.displayName);
    return session ? finish('/communaute-ia/profil', session) : finish(failure);
  } catch {
    return finish(failure);
  }
}
