import { validResult } from '@/lib/podium-rules';

// Do not delay a replay or block navigation for a leaderboard update.
export function reportResult(game: string, raw: number) {
  const score = Math.round(raw);
  if (!validResult(game, score)) return;
  void fetch('/api/jeux/podium', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    keepalive: true,
    body: JSON.stringify({ action: 'score', game, score }),
  }).catch(() => {});
}
