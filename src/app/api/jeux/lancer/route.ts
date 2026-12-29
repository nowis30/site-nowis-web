import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { destinations } from '@/lib/podium-rules';
import { currentPlayer, ensurePodium } from '@/lib/podium-server';
import { grantPass } from '@/lib/podium-sql';
import { COMMUNITY_COOKIE, communityToken, communityTokenHash } from '@/lib/community-auth';
import { communityLimit } from '@/lib/ai-community-api';

export async function GET(request: NextRequest) {
  const game = request.nextUrl.searchParams.get('jeu') ?? '';
  const href = destinations.get(game);
  if (!href) return new NextResponse(null, { status: 404 });
  const target = new URL(href);
  // Only an intentional navigation from NOWIS can carry a pass. Never put
  // Google credentials, a site session or a player identifier in the URL.
  try {
    const token = request.cookies.get(COMMUNITY_COOKIE)?.value;
    if (
      token &&
      request.headers.get('sec-fetch-site') === 'same-origin' &&
      request.headers.get('sec-fetch-mode') === 'navigate'
    ) {
      const user = await currentPlayer(request);
      if (user) {
        await ensurePodium();
        await communityLimit(user.id, 'game-launches', 60);
        const pass = communityToken();
        if (
          await prisma.$executeRawUnsafe(grantPass, communityTokenHash(token), game, communityTokenHash(pass))
        )
          target.hash = 'nowis-podium=' + pass;
      }
    }
  } catch {
    console.warn('[GAMES] Lancement sans classement');
  }
  return NextResponse.redirect(target, {
    status: 302,
    headers: { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' },
  });
}
