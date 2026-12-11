import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { authRequestErrorResponse, readAuthJson } from '@/lib/auth-request-security';
import { communityToken } from '@/lib/community-auth';
import { flowCookie, flowCookieOptions, getCommunityGoogleConfig } from '@/lib/community-google';
import { radioError, radioJson } from '@/lib/radio-api';

export async function POST(request: Request) {
  try {
    const config = getCommunityGoogleConfig();
    if (!config || request.headers.get('origin') !== config.origin) {
      return radioJson({ message: 'La connexion Google est indisponible sur cette adresse.' }, 503);
    }
    const payload = z.object({
      displayName: z.string().trim().min(2).max(80),
      acceptedRules: z.literal(true),
      website: z.literal(''),
    }).strict().safeParse(await readAuthJson(request));
    if (!payload.success) {
      return radioJson({ message: 'Indiquez votre nom d’artiste et acceptez la charte pour continuer.' }, 400);
    }
    const state = communityToken();
    const verifier = communityToken();
    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.search = new URLSearchParams({
      client_id: config.clientId,
      redirect_uri: config.redirectUri,
      response_type: 'code',
      scope: 'openid email',
      prompt: 'select_account',
      state,
      code_challenge: createHash('sha256').update(verifier).digest('base64url'),
      code_challenge_method: 'S256',
    }).toString();
    const response = NextResponse.json({ authorizationUrl: url.href }, { headers: { 'Cache-Control': 'no-store' } });
    response.cookies.set(flowCookie, JSON.stringify({ state, verifier, displayName: payload.data.displayName }), {
      ...flowCookieOptions, maxAge: 600,
    });
    return response;
  } catch (error) {
    return authRequestErrorResponse(error) || radioError(error);
  }
}
