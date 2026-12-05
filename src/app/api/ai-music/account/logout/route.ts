import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { assertAuthOrigin, authRequestErrorResponse } from '@/lib/auth-request-security';
import { radioError, radioJson } from '@/lib/radio-api';
import { COMMUNITY_COOKIE, communitySessionCookie, communityTokenHash } from '@/lib/community-auth';
import { CLIENT_PORTAL_COOKIE_NAME, clearClientPortalSessionCookie } from '@/features/client-portal/auth/session';
import { revokeAuthGrant } from '@/lib/auth-grants';

export async function POST(request: NextRequest) {
  try {
    assertAuthOrigin(request);
    const token = request.cookies.get(COMMUNITY_COOKIE)?.value;
    if (token) await prisma.aiCommunitySession.deleteMany({ where: { tokenHash: communityTokenHash(token) } });
    await revokeAuthGrant(request.cookies.get(CLIENT_PORTAL_COOKIE_NAME)?.value);
    const response = radioJson({ ok: true });
    response.headers.append('Set-Cookie', communitySessionCookie('', true));
    response.headers.append('Set-Cookie', clearClientPortalSessionCookie());
    return response;
  } catch (error) { return authRequestErrorResponse(error) || radioError(error); }
}
