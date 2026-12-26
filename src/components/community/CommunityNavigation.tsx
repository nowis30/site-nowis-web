'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

const links = [
  ['discover', '/communaute-ia', 'Découvrir'],
  ['publish', '/communaute-ia#publier', 'Publier une chanson'],
  ['artists', '/communaute-ia/artistes', 'Les artistes'],
  ['chat', '/communaute-ia/salon', 'Salon de discussion'],
  ['messages', '/communaute-ia/messages', 'Mes messages'],
  ['profile', '/communaute-ia/profil', 'Mon profil artiste'],
  ['creations', '/communaute-ia/mes-creations', 'Mes créations'],
  ['charter', '/communaute-ia/charte', 'Charte'],
] as const;

export function CommunityNavigation({ active }: { active?: string }) {
  const [account, setAccount] = useState({ authenticated: false, canModerate: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/ai-music/me', { cache: 'no-store', signal: controller.signal }).then(async (response) => {
      if (response.ok) {
        const body = await response.json();
        if (!controller.signal.aborted) setAccount({ authenticated: Boolean(body.authenticated), canModerate: Boolean(body.canModerate) });
      }
    }).catch(() => { /* Navigation remains available when account lookup fails. */ });
    return () => controller.abort();
  }, []);

  async function logout() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/ai-music/account/logout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      if (!response.ok) throw new Error('Impossible de fermer la session. Réessayez.');
      // A full document navigation clears all in-memory private conversation data.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.href = '/communaute-ia';
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'Déconnexion impossible.');
      setBusy(false);
    }
  }
  return (
    <>
    <nav aria-label="Communauté musicale" className="flex flex-wrap gap-2 border-b border-[color:var(--site-border)] pb-5">
      {links.map(([key, href, label]) => (
        <Link key={key} href={href} aria-current={key === active ? 'page' : undefined}
          className={`inline-flex min-h-11 items-center rounded-full border px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 ${key === active ? 'border-[color:var(--site-accent-strong)] bg-[color:var(--site-bg-soft)] text-[color:var(--site-heading)]' : 'border-transparent text-[color:var(--site-muted)] hover:bg-[color:var(--site-bg-soft)]'}`}>
          {label}
        </Link>
      ))}
      {account.canModerate ? <Link href="/communaute-ia/moderation" className="inline-flex min-h-11 items-center rounded-full px-4 py-2 text-sm font-semibold text-[color:var(--site-accent-strong)]">Modération</Link> : null}
      {account.authenticated ? <button type="button" disabled={busy} onClick={() => void logout()} className="ml-auto min-h-11 px-3 text-sm text-[color:var(--site-muted)]">{busy ? 'Déconnexion…' : 'Me déconnecter'}</button> : null}
    </nav>
    {error ? <p role="alert" className="mt-3 text-sm text-red-700">{error}</p> : null}
    </>
  );
}
