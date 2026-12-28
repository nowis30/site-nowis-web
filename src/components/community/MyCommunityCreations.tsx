'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ListeningLinkFields } from './ListeningLinkFields';
import { CommunityNavigation } from './CommunityNavigation';
import { SONG_DESCRIPTION_MAX } from '@/lib/artist-portfolio';

type OwnedShare = { listenUrls: string[]; id: string; title: string; aiTool: string; description: string | null; updatedAt: string; moderationStatus: 'PENDING' | 'APPROVED' | 'REJECTED'; moderationReason: string | null };
type CreationsPage = { shares: OwnedShare[]; nextPage: number | null };
const statusLabels = { PENDING: 'À publier', APPROVED: 'Publiée', REJECTED: 'Masquée' };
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
  const [editingId, setEditingId] = useState<string | null>(null);
  const [links, setLinks] = useState<string[]>(['']);
  const [description, setDescription] = useState('');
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

  async function saveDescription(share: OwnedShare) {
    if (busyId || removing.current) return;
    setBusyId(share.id);
    setActionError('');
    setMessage('');
    try {
      const response = await fetch(`/api/ai-music/shares/${share.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ listenUrls: links, description: description.trim() || null, expectedUpdatedAt: share.updatedAt }) });
      if (response.status === 401) { setNeedsSignIn(true); setData(null); return; }
      const body = await response.json() as { share?: OwnedShare; message?: string };
      if (!response.ok || !body.share) throw new Error(body.message || 'Impossible d’enregistrer la description.');
      setData((previous) => previous && { ...previous, shares: previous.shares.map((item) => item.id === share.id ? { ...item, ...body.share! } : item) });
      setEditingId(null);
      setMessage(body.message || 'Création mise à jour.');
      statusMessage.current?.focus();
    } catch (problem) {
      setActionError(problem instanceof Error ? problem.message : 'Impossible d’enregistrer la description.');
    } finally { setBusyId(null); }
  }

  return <section className="nm-section mx-auto max-w-4xl">
    <CommunityNavigation active="creations" />
    <header className="mt-8">
      <p className="nm-eyebrow">Mon espace musical</p>
      <h1 className="nm-page-title">Mes créations</h1>
      <p className="nm-intro">Enrichissez votre discographie : ajoutez l’histoire, le concept et les inspirations de chaque chanson. <Link className="nm-text-link" href="/communaute-ia#publier">Partager une nouvelle création</Link></p>
      <p className="nm-intro">Ajoutez vos liens d’écoute ou retirez une chanson à tout moment. Les changements sont immédiats.</p>
      <p className="mt-3 text-sm leading-6 text-[color:var(--site-muted)]">Les fichiers et publications d’origine restent chez YouTube, Suno ou votre autre fournisseur. Pour les supprimer aussi à cet endroit, utilisez votre compte sur cette plateforme.</p>
    </header>
    <p ref={statusMessage} role="status" tabIndex={-1} className={message ? 'mt-6 rounded-xl bg-emerald-50 p-4 text-emerald-900' : 'sr-only'}>{message}</p>
    {needsSignIn ? <div className="brand-card mt-7 rounded-2xl p-6"><p>Connectez-vous pour retrouver et gérer vos créations.</p><Link href="/connexion?next=%2Fcommunaute-ia%2Fmes-creations" className="cta-primary mt-4">Me connecter</Link></div> : <>
      {loadError ? <div className="mt-6"><p role="alert" className="text-red-700">{loadError}</p><button type="button" className="cta-secondary mt-3" onClick={() => { setLoadError(''); setRevision((value) => value + 1); }}>Réessayer</button></div> : null}
      {!data && !loadError ? <p role="status" className="mt-6">Chargement de vos créations…</p> : null}
      {actionError ? <p role="alert" className="mt-6 rounded-xl bg-red-50 p-4 text-red-800">{actionError}</p> : null}
      {data ? <>
        {data.shares.length === 0 ? <div className="mt-7 rounded-2xl border border-dashed border-[color:var(--site-border)] p-7"><p>Aucune création à gérer pour le moment.</p><Link className="cta-primary mt-4" href="/communaute-ia#publier">Partager une création</Link></div> : null}
        <ul aria-label="Mes créations musicales" className="mt-7 space-y-4">{data.shares.map((share) => <li key={share.id} className="brand-card rounded-2xl p-5 [overflow-wrap:anywhere] sm:p-6">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row">
            <div className="min-w-0 flex-1"><h2 className="font-display text-xl text-[color:var(--site-heading)]">{share.title}</h2><p className="mt-2 text-sm text-[color:var(--site-muted)]">{share.aiTool} · {statusLabels[share.moderationStatus]}</p>{share.moderationStatus === 'REJECTED' && share.moderationReason ? <p className="mt-2 text-sm text-[color:var(--site-muted)]">Modération : {share.moderationReason}</p> : null}</div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="cta-secondary min-h-11" disabled={Boolean(busyId) || share.moderationStatus === 'REJECTED'} aria-expanded={editingId === share.id} onClick={() => { setEditingId(share.id); setLinks(share.listenUrls); setDescription(share.description || ''); setConfirmingId(null); setActionError(''); }}>{share.moderationStatus === 'PENDING' ? 'Vérifier et publier' : 'Modifier les liens et la description'}</button>
              <button type="button" className="cta-secondary min-h-11" disabled={Boolean(busyId)} aria-expanded={confirmingId === share.id} aria-controls={`withdraw-${share.id}`} onClick={(event) => { returnFocus.current = event.currentTarget; setConfirmingId(share.id); setEditingId(null); setActionError(''); }} aria-label={`Retirer ${share.title} de NOWIS`}>Retirer de NOWIS</button>
            </div>
          </div>
          {editingId === share.id ? <div className="mt-5 rounded-xl border border-[color:var(--site-border)] p-4">
            <label htmlFor={`description-${share.id}`} className="text-sm font-semibold">L’histoire de cette création</label>
            <textarea id={`description-${share.id}`} disabled={Boolean(busyId)} rows={7} maxLength={SONG_DESCRIPTION_MAX} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Le message, les influences, les émotions, les outils et les étapes de création…" className="mt-2 w-full resize-y rounded-xl border border-[color:var(--site-border)] bg-white p-3 leading-6" />
            <p className="mt-2 text-xs text-[color:var(--site-muted)]">{description.length} / {SONG_DESCRIPTION_MAX.toLocaleString('fr-CA')} caractères.</p>
            <ListeningLinkFields links={links} onChange={setLinks} disabled={Boolean(busyId)} />
            <p className="mt-2 text-xs">En publiant, vous confirmez avoir le droit de partager ces liens.</p>
            <div className="mt-4 flex flex-wrap gap-3"><button type="button" className="cta-secondary" disabled={Boolean(busyId)} onClick={() => { setEditingId(null); setActionError(''); }}>Annuler</button><button type="button" className="cta-primary" disabled={Boolean(busyId) || links.some(link => !link.trim())} onClick={() => void saveDescription(share)}>{busyId === share.id ? 'Enregistrement…' : 'Publier les changements'}</button></div>
          </div> : share.description ? <p className="mt-3 line-clamp-3 whitespace-pre-wrap text-sm leading-6 text-[color:var(--site-muted)]">{share.description}</p> : null}
          {confirmingId === share.id ? <div id={`withdraw-${share.id}`} role="group" aria-labelledby={`withdraw-title-${share.id}`} className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4">
            <p id={`withdraw-title-${share.id}`} className="font-semibold text-red-900">Retirer « {share.title} » de NOWIS?</p>
            <p className="mt-2 text-sm leading-6 text-red-900">Cette publication disparaîtra du catalogue et de votre page artiste. Elle ne pourra plus être remise en ligne par la modération. Vous pourrez soumettre une nouvelle publication. Le contenu d’origine restera chez son fournisseur.</p>
            <div className="mt-4 flex flex-wrap gap-3"><button type="button" className="cta-secondary min-h-11" disabled={Boolean(busyId)} onClick={() => { setConfirmingId(null); setActionError(''); returnFocus.current?.focus(); }}>Annuler</button><button type="button" className="min-h-11 rounded-full bg-red-800 px-5 py-3 text-sm font-semibold text-[color:#fff] disabled:opacity-60" disabled={Boolean(busyId)} onClick={() => void withdraw(share)}>{busyId === share.id ? 'Retrait en cours…' : 'Oui, retirer de NOWIS'}</button></div>
          </div> : null}
        </li>)}</ul>
        {data.nextPage ? <button type="button" className="cta-secondary mt-6" disabled={loadingMore || Boolean(busyId)} onClick={() => void loadMore()}>{loadingMore ? 'Chargement…' : 'Voir plus de créations'}</button> : null}
      </> : null}
    </>}
  </section>;
}
