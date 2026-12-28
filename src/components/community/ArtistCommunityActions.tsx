'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { StarRating } from './StarRating';

type ArtistSocial = { profile: { id: string; displayName: string; allowMessages: boolean }; averageRating: number | null; ratingsCount: number; myRating: number | null; canMessage: boolean; isOwnProfile: boolean };

export function ArtistCommunityActions({ slug }: { slug: string }) {
  const [data, setData] = useState<ArtistSocial | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/ai-music/artists/${encodeURIComponent(slug)}`, { cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.message || 'Les échanges sont momentanément indisponibles.');
        if (!controller.signal.aborted) setData(body as ArtistSocial);
      })
      .catch((problem: unknown) => { if (!controller.signal.aborted) setError(problem instanceof Error ? problem.message : 'Les échanges sont momentanément indisponibles.'); });
    return () => controller.abort();
  }, [slug]);

  if (error) return <p role="alert" className="mt-6 text-sm text-red-700">{error}</p>;
  if (!data) return <p role="status" className="mt-6 text-sm text-[color:var(--site-muted)]">Chargement des avis et des échanges…</p>;
  return (
    <div className="mt-7 border-t border-[color:var(--site-border)] pt-6">
      <StarRating endpoint={`/api/ai-music/artists/${encodeURIComponent(slug)}/rating`} label={`Noter l’univers musical de ${data.profile.displayName}`} initial={{ averageRating: data.averageRating, ratingsCount: data.ratingsCount, myRating: data.myRating }} />
      <div className="mt-5 flex flex-wrap gap-3">
        {data.isOwnProfile ? <Link className="cta-secondary" href="/communaute-ia/profil">Modifier ma page</Link> : data.canMessage ? <>
          <Link className="cta-primary" href={`/communaute-ia/messages?to=${encodeURIComponent(data.profile.id)}`}>Envoyer un message</Link>
          <Link className="cta-secondary" href={`/communaute-ia/messages?to=${encodeURIComponent(data.profile.id)}&congratulate=1`}>Féliciter l’artiste ♡</Link>
        </> : data.profile.allowMessages ? <Link className="cta-secondary" href="/connexion?next=%2Fcommunaute-ia">Rejoindre la communauté pour échanger</Link> : <p className="text-sm text-[color:var(--site-muted)]">Cet artiste n’accepte pas de messages privés pour le moment.</p>}
      </div>
    </div>
  );
}
