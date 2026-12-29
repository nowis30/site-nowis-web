import { NextRequest, NextResponse } from 'next/server';
import { destinations, validResult } from '@/lib/podium-rules';
import { guestGamePlayer, submitScore } from '@/lib/podium-server';

// Credentialless, simple POST from one of the four games. No third-party cookies.
export async function POST(request: NextRequest) {
  const origin = request.headers.get('origin');
  const game = Array.from(destinations).find(([, url]) => new URL(url).origin === origin)?.[0];
  if (!origin || !game || !request.headers.get('content-type')?.startsWith('text/plain'))
    return new NextResponse(null, { status: 403 });
  const reply = (status: number) =>
    new NextResponse(null, {
      status,
      headers: { 'Access-Control-Allow-Origin': origin, Vary: 'Origin', 'Cache-Control': 'no-store' },
    });
  try {
    const reader = request.body?.getReader();
    if (!reader) return reply(400);
    let raw = '';
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      if (part.value.length + raw.length > 90) {
        await reader.cancel();
        return reply(413);
      }
      raw += new TextDecoder().decode(part.value);
    }
    const match = /^([a-f0-9]{64}):([1-9]\d{0,9})$/.exec(raw);
    if (!match || !validResult(game, Number(match[2]))) return reply(400);
    const user = await guestGamePlayer(match[1], game);
    if (!user) return reply(401);
    await submitScore(user.id, game, Number(match[2]));
    return reply(204);
  } catch {
    return reply(503);
  }
}
