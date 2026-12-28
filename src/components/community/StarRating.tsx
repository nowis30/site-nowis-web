'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

export type RatingSummary = { averageRating: number | null; ratingsCount: number; myRating: number | null };

type Props = {
  endpoint: string;
  label: string;
  initial?: RatingSummary;
  onChange?: (value: RatingSummary) => void;
};

export function StarRating(props: Props) {
  return <RatingControl key={props.endpoint} {...props} />;
}

function RatingControl({ endpoint, label, initial, onChange }: Props) {
  const [rating, setRating] = useState<RatingSummary | null>(initial ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [loginRequired, setLoginRequired] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (initial) return;
    const controller = new AbortController();
    void fetch(endpoint, { cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'Impossible de charger les notes.');
        setRating(data);
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Impossible de charger les notes.');
      });
    return () => controller.abort();
  }, [endpoint, initial]);

  async function vote(value: number) {
    if (busy) return;
    setBusy(true);
    setError('');
    setSaved(false);
    setLoginRequired(false);
    try {
      const response = await fetch(endpoint, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rating: value }) });
      const data = await response.json().catch(() => null) as (RatingSummary & { message?: string }) | null;
      if (response.status === 401) setLoginRequired(true);
      if (!response.ok || !data) throw new Error(data?.message || 'Impossible d’enregistrer la note.');
      setRating(data);
      onChange?.(data);
      setSaved(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Impossible d’enregistrer la note.');
    } finally { setBusy(false); }
  }

  return (
    <div className="mt-4 rounded-xl border border-[color:var(--site-border)] p-3">
      <p className="text-sm font-semibold">{label}</p>
      <div role="group" aria-label={label} className="mt-1 flex flex-wrap gap-1">
        {[1, 2, 3, 4, 5].map((value) => (
          <button key={value} type="button" disabled={busy || !rating} onClick={() => void vote(value)}
            aria-label={`${value} étoile${value > 1 ? 's' : ''} sur 5`} aria-pressed={rating?.myRating === value}
            className={`min-h-11 min-w-11 rounded-lg border text-2xl disabled:opacity-50 ${value <= (rating?.myRating ?? 0) ? 'border-amber-400 bg-amber-50 text-amber-700' : 'border-transparent text-[color:var(--site-muted)] hover:bg-[color:var(--site-bg-soft)]'}`}>★</button>
        ))}
      </div>
      <p className="mt-1 text-xs text-[color:var(--site-muted)]">
        {rating ? rating.ratingsCount > 0 && rating.averageRating !== null
          ? `${rating.averageRating.toLocaleString('fr-CA', { maximumFractionDigits: 1 })}/5 · ${rating.ratingsCount} vote${rating.ratingsCount > 1 ? 's' : ''}`
          : 'Aucune note pour le moment.' : 'Chargement des notes…'}
        {rating?.myRating ? ` Votre note : ${rating.myRating}/5.` : ''}
      </p>
      {saved ? <p role="status" className="mt-2 text-xs text-emerald-800">Note enregistrée. Vous pouvez la modifier.</p> : null}
      {error ? <p role="alert" className="mt-2 text-xs text-red-700">{error}</p> : null}
      {loginRequired ? <Link className="mt-2 inline-flex min-h-11 items-center text-sm underline" href="/connexion?next=%2Fcommunaute-ia">Me connecter pour voter</Link> : null}
    </div>
  );
}
