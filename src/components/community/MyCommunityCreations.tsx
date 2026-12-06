'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { CommunityNavigation } from './CommunityNavigation';
import { CommunityOwnershipClaims } from './CommunityOwnershipClaims';

type OwnedShare = { id: string; title: string; aiTool: string; moderationStatus: 'PENDING' | 'APPROVED' | 'REJECTED'; moderationReason: string | null };
type CreationsPage = { shares: OwnedShare[]; nextPage: number | null };
const statusLabels = { PENDING: 'En attente de validation', APPROVED: 'Approuvée', REJECTED: 'Non approuvée' };
class SignInRequired extends Error {}

async function readPage(page: number, signal: AbortSignal): Promise<CreationsPage> {
  const response = await fetch(`/api/ai-music/my-shares?page=${page}`, { cache: 'no-store', signal });
  if (response.status === 401) throw new SignInRequired();
  const body = await response.json();
  if (!response.ok) throw new Error(body.message || 'Impossible de charger vos créations.');
  return body;
}

export function MyCommunityCreations() {
  const [data, setData] = useState<CreationsPage | null>(null);
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [revision, setRevision] = useState(0);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [message, setMessage] = useState('');
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const removing = useRef(false);
  const removedIds = useRef(new Set<string>());
  const moreRequest = useRef<AbortController | null>(null);
  const statusMessage = useRef<HTMLParagraphElement>(null);
  const returnFocus = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void readPage(1, controller.signal).then((page) => {
      if (controller.signal.aborted) return;
      setData({ ...page, shares: page.shares.filter((share) => !removedIds.current.has(share.id)) });
      setNeedsSignIn(false);
      setLoadError('');
    }).catch((problem: unknown) => {
      if (controller.signal.aborted) return;
      if (problem instanceof SignInRequired) { setNeedsSignIn(true); setData(null); }
      else setLoadError(problem instanceof Error ? problem.message : 'Impossible de charger vos créations.');
    });
    return () => { controller.abort(); moreRequest.current?.abort(); };
  }, [revision]);

  async function loadMore() {
    if (!data?.nextPage || moreRequest.current) return;
    const controller = new AbortController();
    moreRequest.current = controller;
    setLoadingMore(true);
    setLoadError('');
    try {
      const page = await readPage(data.nextPage, controller.signal);
      if (controller.signal.aborted) return;
      setData((previous) => {
        const current = previous?.shares || [];
        const knownIds = new Set(current.map((share) => share.id));
        return { ...page, shares: [...current, ...page.shares.filter((share) => !knownIds.has(share.id) && !removedIds.current.has(share.id))] };
      });
    } catch (problem) {
      if (controller.signal.aborted) return;
      if (problem instanceof SignInRequired) { setNeedsSignIn(true); setData(null); }
      else setLoadError(problem instanceof Error ? problem.message : 'Impossible de charger la suite.');
    } finally {
      if (moreRequest.current === controller) {
        moreRequest.current = null;
        setLoadingMore(false);
      }
    }
  }

  async function withdraw(share: OwnedShare) {
    if (removing.current) return;
    removing.current = true;
    setBusyId(share.id);
    setActionError('');
    setMessage('');
    try {
      const response = await fetch(`/api/ai-music/shares/${share.id}`, { method: 'DELETE' });
      if (response.status === 401) { setNeedsSignIn(true); setData(null); return; }
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || 'Le retrait a échoué. Votre création est conservée. Réessayez.');
      removedIds.current.add(share.id);
      moreRequest.current?.abort();
      moreRequest.current = null;
      setLoadingMore(false);
      // Rebase offset pagination after removal so the next page cannot skip a song.
      setData((previous) => previous && { nextPage: null, shares: previous.shares.filter((item) => item.id !== share.id) });
      setRevision((value) => value + 1);
      setConfirmingId(null);
      setMessage(`« ${share.title} » a été retiré de NOWIS. Le contenu d’origine reste chez son fournisseur.`);
      statusMessage.current?.focus();
    } catch (problem) {
      setActionError(problem instanceof Error ? problem.message : 'Le retrait a échoué. Réessayez.');
    } finally {
      removing.current = false;
      setBusyId(null);
    }
  }

  return <section className="nm-section mx-auto max-w-4xl">
    <CommunityNavigation active="creations" />
    <header className="mt-8">
      <p className="nm-eyebrow">Mon espace musical</p>
      <h1 className="nm-page-title">Mes créations</h1>
      <p className="nm-intro">Retirez vos musiques de NOWIS à tout moment, qu’elles soient en attente, approuvées ou non approuvées. Le retrait prend effet immédiatement, sans attendre la modération.</p>
      <p className="mt-3 text-sm leading-6 text-[color:var(--site-muted)]">Les fichiers et publications d’origine restent chez YouTube, Suno ou votre autre fournisseur. Pour les supprimer aussi à cet endroit, utilisez votre compte sur cette plateforme.</p>
    </header>
    <p ref={statusMessage} role="status" tabIndex={-1} className={message ? 'mt-6 rounded-xl bg-emerald-50 p-4 text-emerald-900' : 'sr-only'}>{message}</p>
    {needsSignIn ? <div className="brand-card mt-7 rounded-2xl p-6"><p>Connectez-vous pour retrouver et gérer vos créations.</p><Link href="/communaute-ia/compte" className="cta-primary mt-4">Me connecter</Link></div> : <>
      {loadError ? <div className="mt-6"><p role="alert" className="text-red-700">{loadError}</p><button type="button" className="cta-secondary mt-3" onClick={() => { setLoadError(''); setRevision((value) => value + 1); }}>Réessayer</button></div> : null}
      {!data && !loadError ? <p role="status" className="mt-6">Chargement de vos créations…</p> : null}
      {actionError ? <p role="alert" className="mt-6 rounded-xl bg-red-50 p-4 text-red-800">{actionError}</p> : null}
      {data ? <>
        {data.shares.length === 0 ? <div className="mt-7 rounded-2xl border border-dashed border-[color:var(--site-border)] p-7"><p>Aucune création à gérer pour le moment.</p><Link className="cta-primary mt-4" href="/communaute-ia#publier">Partager une création</Link></div> : null}
        <ul aria-label="Mes créations musicales" className="mt-7 space-y-4">{data.shares.map((share) => <li key={share.id} className="brand-card rounded-2xl p-5 [overflow-wrap:anywhere] sm:p-6">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row">
            <div className="min-w-0 flex-1"><h2 className="font-display text-xl text-[color:var(--site-heading)]">{share.title}</h2><p className="mt-2 text-sm text-[color:var(--site-muted)]">{share.aiTool} · {statusLabels[share.moderationStatus]}</p>{share.moderationReason ? <p className="mt-2 text-sm text-[color:var(--site-muted)]">Modération : {share.moderationReason}</p> : null}</div>
            <button type="button" className="cta-secondary min-h-11" disabled={Boolean(busyId)} aria-expanded={confirmingId === share.id} aria-controls={`withdraw-${share.id}`} onClick={(event) => { returnFocus.current = event.currentTarget; setConfirmingId(share.id); setActionError(''); }} aria-label={`Retirer ${share.title} de NOWIS`}>Retirer de NOWIS</button>
          </div>
          {confirmingId === share.id ? <div id={`withdraw-${share.id}`} role="group" aria-labelledby={`withdraw-title-${share.id}`} className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4">
            <p id={`withdraw-title-${share.id}`} className="font-semibold text-red-900">Retirer « {share.title} » de NOWIS?</p>
            <p className="mt-2 text-sm leading-6 text-red-900">Cette publication disparaîtra du catalogue et de votre page artiste. Elle ne pourra plus être remise en ligne par la modération. Vous pourrez soumettre une nouvelle publication. Le contenu d’origine restera chez son fournisseur.</p>
            <div className="mt-4 flex flex-wrap gap-3"><button type="button" className="cta-secondary min-h-11" disabled={Boolean(busyId)} onClick={() => { setConfirmingId(null); setActionError(''); returnFocus.current?.focus(); }}>Annuler</button><button type="button" className="min-h-11 rounded-full bg-red-800 px-5 py-3 text-sm font-semibold text-[color:#fff] disabled:opacity-60" disabled={Boolean(busyId)} onClick={() => void withdraw(share)}>{busyId === share.id ? 'Retrait en cours…' : 'Oui, retirer de NOWIS'}</button></div>
          </div> : null}
        </li>)}</ul>
        {data.nextPage ? <button type="button" className="cta-secondary mt-6" disabled={loadingMore || Boolean(busyId)} onClick={() => void loadMore()}>{loadingMore ? 'Chargement…' : 'Voir plus de créations'}</button> : null}
      </> : null}
    </>}
    <CommunityOwnershipClaims />
  </section>;
}
