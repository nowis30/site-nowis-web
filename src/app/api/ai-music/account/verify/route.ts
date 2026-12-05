import { NextRequest } from 'next/server';
import { z } from 'zod';
import { readAuthJson, limitAuth, authRequestErrorResponse } from '@/lib/auth-request-security';
import { radioError, radioJson } from '@/lib/radio-api';
import { communitySessionCookie, redeemCommunityLink, communityTokenHash } from '@/lib/community-auth';

export async function POST(request: NextRequest) {
  try {
    const { token } = z.object({ token: z.string().regex(/^[a-f0-9]{64}$/) }).strict().parse(await readAuthJson(request));
    await limitAuth(request, 'community-verify', communityTokenHash(token), 8);
    const session = await redeemCommunityLink(token);
    if (!session) return radioJson({ message: 'Ce lien a expiré ou a déjà été utilisé. Demandez un nouveau lien.' }, 400);
    const response = radioJson({ redirectTo: '/communaute-ia/profil' });
    response.headers.append('Set-Cookie', communitySessionCookie(session));
    return response;
  } catch (error) { return authRequestErrorResponse(error) || radioError(error); }
}
