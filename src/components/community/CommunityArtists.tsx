'use client';

import Image from 'next/image';
import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import { CommunityNavigation } from './CommunityNavigation';

type Artist = { id: string; slug: string; displayName: string; bio: string | null; avatarUrl: string | null; sharesCount: number };
type Directory = { artists: Artist[]; page: number; totalPages: number; total: number };

export function CommunityArtists() {
  const [draft, setDraft] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ endpoint: string; data: Directory } | null>(null);
  const [error, setError] = useState('');
  const endpoint = `/api/ai-music/artists?q=${encodeURIComponent(query)}&page=${page}`;
  const data = result?.endpoint === endpoint ? result.data : null;

  useEffect(() => {
    const controller = new AbortController();
    void fetch(endpoint, { cache: 'no-store', signal: controller.signal }).then(async (response) => {
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || 'Impossible de charger les artistes.');
      if (!controller.signal.aborted) { setResult({ endpoint, data: body }); setError(''); }
    }).catch((problem: unknown) => {
      if (!controller.signal.aborted) setError(problem instanceof Error ? problem.message : 'Impossible de charger les artistes.');
    });
    return () => controller.abort();
  }, [endpoint, revision]);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setQuery(draft.trim());
    setPage(1);
    setError('');
    setRevision((value) => value + 1);
  }

  return (
    <section className="nm-section">
      <CommunityNavigation active="artists" />
      <header className="mt-8"><p className="nm-eyebrow">Les visages de la communauté</p><h1 className="nm-page-title">Des univers à découvrir.</h1><p className="nm-intro">Rencontrez les artistes de NOWIS, découvrez leurs influences et leurs créations. Les nouveaux talents ont aussi leur place dès la publication de leur profil.</p></header>
      <form onSubmit={search} role="search" className="brand-card mt-7 flex flex-wrap items-end gap-3 rounded-2xl p-5">
        <label className="min-w-0 flex-1 text-sm font-medium">Rechercher un artiste ou un style<input type="search" maxLength={80} value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Nom d’artiste, country, électro…" className="mt-2 w-full min-w-48 rounded-xl border border-[color:var(--site-border)] bg-white p-3" /></label>
        <button className="cta-primary">Rechercher</button>
        {query ? <button type="button" className="cta-secondary" onClick={() => { setDraft(''); setQuery(''); setPage(1); setError(''); }}>Voir tous les artistes</button> : null}
      </form>
      {error ? <div className="mt-5"><p role="alert" className="text-sm text-red-700">{error}</p><button type="button" onClick={() => setRevision((value) => value + 1)} className="nm-text-link mt-3 min-h-11">Réessayer</button></div> : null}
      {!data && !error ? <p role="status" className="mt-6">Chargement des artistes…</p> : null}
      {data ? <>
        <p role="status" className="mt-6 text-sm text-[color:var(--site-muted)]">{data.total} artiste{data.total > 1 ? 's' : ''}{query ? ` pour « ${query} »` : ' dans la communauté'}</p>
        {data.artists.length === 0 ? <div className="mt-6 rounded-2xl border border-dashed border-[color:var(--site-border)] p-8 text-center"><p className="text-[color:var(--site-muted)]">{query ? 'Aucun artiste ne correspond à cette recherche.' : 'Les premiers profils apparaîtront ici dès leur publication.'}</p><Link href="/communaute-ia/profil" className="cta-primary mt-5">Créer mon profil artiste</Link></div> : null}
        <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{data.artists.map((artist) => <li key={artist.id} className="brand-card flex min-w-0 flex-col rounded-2xl p-6 [overflow-wrap:anywhere]">
          <div className="relative flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-[color:var(--site-bg-soft)] text-2xl font-semibold text-[color:var(--site-accent-strong)]">{artist.avatarUrl ? <Image src={artist.avatarUrl} alt="" fill sizes="80px" className="object-cover" /> : <span aria-hidden="true">{artist.displayName.slice(0, 1).toUpperCase()}</span>}</div>
          <h2 className="mt-4 font-display text-2xl text-[color:var(--site-heading)]"><Link href={`/communaute-ia/artiste/${artist.slug}`}>{artist.displayName}</Link></h2>
          <p className="mt-3 line-clamp-3 text-sm leading-7 text-[color:var(--site-muted)]">{artist.bio || 'Un nouvel univers musical à découvrir.'}</p>
          <p className="mb-5 mt-4 text-xs text-[color:var(--site-muted)]">{artist.sharesCount > 0 ? `${artist.sharesCount} création${artist.sharesCount > 1 ? 's' : ''} publiée${artist.sharesCount > 1 ? 's' : ''}` : 'Premières créations à venir'}</p>
          <Link href={`/communaute-ia/artiste/${artist.slug}`} className="cta-secondary mt-auto justify-center" aria-label={`Découvrir la page de ${artist.displayName}`}>Découvrir l’artiste</Link>
        </li>)}</ul>
        {data.totalPages > 1 ? <nav aria-label="Pages de l’annuaire" className="mt-8 flex flex-wrap items-center justify-center gap-4"><button type="button" className="cta-secondary" disabled={page <= 1} onClick={() => { setPage((value) => value - 1); setError(''); }}>← Précédente</button><p className="text-sm">Page {data.page} sur {data.totalPages}</p><button type="button" className="cta-secondary" disabled={page >= data.totalPages} onClick={() => { setPage((value) => value + 1); setError(''); }}>Suivante →</button></nav> : null}
      </> : null}
    </section>
  );
}
