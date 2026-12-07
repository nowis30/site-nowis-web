'use client';

import Link from 'next/link';
import { useState } from 'react';
import { CommunityNavigation } from './CommunityNavigation';
import { CommunityOwnershipModeration } from './CommunityOwnershipModeration';
import { CommunityNotificationDispatch } from './CommunityNotificationDispatch';
import { communityDate, useCommunityPoll } from './useCommunityPoll';

type Kind = 'profile' | 'share' | 'comment' | 'chat' | 'message';
type ModerationStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
type Item = { kind: Kind; id: string; displayName: string; text: string; moderationStatus: ModerationStatus; moderationReason: string | null; createdAt: string; updatedAt?: string; urls?: string[] };
type Queue = { items: Item[]; contacts: { id: string; displayName: string; contactEmail: string | null }[]; page: number; hasMore: boolean; nextPage: number | null };
const kindLabels: Record<Kind, string> = { profile: 'Profil artiste', share: 'Création musicale', comment: 'Commentaire', chat: 'Salon public', message: 'Message privé' };
const statusLabels: Record<ModerationStatus, string> = { PENDING: 'En attente', APPROVED: 'Approuvés', REJECTED: 'Refusés ou retirés' };

function safeReviewUrl(value: string) {
  try { return new URL(value).protocol === 'https:' ? value : null; } catch { return null; }
}

export function CommunityModeration() {
  const [queueStatus, setQueueStatus] = useState<ModerationStatus>('PENDING');
  const [page, setPage] = useState(1);
  const { data, error, status, refresh } = useCommunityPoll<Queue>(`/api/ai-music/moderation?status=${queueStatus}&page=${page}`);
  const [filter, setFilter] = useState<Kind | 'all'>('all');
  const [busy, setBusy] = useState('');
  const [feedback, setFeedback] = useState('');
  const [failed, setFailed] = useState(false);
  const items = data?.items.filter((item) => filter === 'all' || item.kind === filter) || [];

  async function decide(item: Item, decision: 'APPROVED' | 'REJECTED') {
    if (busy) return;
    setBusy(`${item.kind}:${item.id}`);
    setFeedback('');
    setFailed(false);
    try {
      const response = await fetch('/api/ai-music/moderation', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: item.kind, id: item.id, status: decision, expectedStatus: item.moderationStatus, ...(item.kind === 'profile' ? { expectedUpdatedAt: item.updatedAt } : {}) }) });
      const body = await response.json();
      if (response.status === 409) refresh();
      if (!response.ok) throw new Error(body.message || 'La décision n’a pas pu être enregistrée.');
      setFeedback(decision === 'APPROVED' ? 'Contenu approuvé.' : item.moderationStatus === 'APPROVED' ? 'Contenu retiré.' : 'Contenu refusé.');
      refresh();
    } catch (problem) {
      setFailed(true);
      setFeedback(problem instanceof Error ? problem.message : 'La décision n’a pas pu être enregistrée.');
    } finally { setBusy(''); }
  }

  return (
    <section className="nm-section">
      <CommunityNavigation />
      <header className="mt-8"><p className="nm-eyebrow">Équipe NOWIS</p><h1 className="nm-page-title">Modération de la communauté.</h1><p className="nm-intro">Vérifiez chaque contenu avant publication ou transmission. Une critique constructive peut être publiée; une insulte ou une attaque personnelle doit être refusée.</p></header>
      {error ? <p role="alert" className="mt-5 text-sm text-red-700">{error}</p> : null}
      {status === 401 || status === 403 ? <p className="mt-5 text-sm">Cet espace est réservé aux administrateurs NOWIS. <Link className="nm-text-link" href="/communaute-ia/compte">Connexion avec le courriel administrateur</Link></p> : null}
      <div role="group" aria-label="Statut des contenus" className="mt-7 flex flex-wrap gap-3">
        {(Object.entries(statusLabels) as [ModerationStatus, string][]).map(([value, label]) => <button key={value} type="button" aria-pressed={queueStatus === value} disabled={Boolean(busy)}
          onClick={() => { setQueueStatus(value); setPage(1); setFeedback(''); }}
          className={`min-h-11 rounded-full border px-4 py-2 text-sm font-semibold ${queueStatus === value ? 'border-[color:var(--site-accent-strong)] bg-[color:var(--site-bg-soft)]' : 'border-[color:var(--site-border)] bg-white'}`}>{label}</button>)}
      </div>
      {!data && !error ? <p role="status" className="mt-5">Chargement de la file de modération…</p> : null}
      {feedback ? <p role={failed ? 'alert' : 'status'} className={`mt-5 text-sm ${failed ? 'text-red-700' : 'text-[color:var(--site-accent-strong)]'}`}>{feedback}</p> : null}
      {data ? <>
        <div className="mt-7 flex flex-wrap items-center justify-between gap-4">
          <label className="text-sm font-medium">Catégorie <select value={filter} onChange={(event) => { setFilter(event.target.value as Kind | 'all'); setPage(1); }} className="ml-2 rounded-xl border border-[color:var(--site-border)] bg-white px-3 py-3"><option value="all">Toutes</option>{Object.entries(kindLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <button type="button" className="cta-secondary" onClick={refresh}>Actualiser</button>
        </div>
        {items.length === 0 ? <p className="mt-6 rounded-2xl border border-dashed border-[color:var(--site-border)] p-7">Aucun contenu dans cette catégorie sur cette page.</p> : null}
        <ul className="mt-6 space-y-5">{items.map((item) => <li key={`${item.kind}:${item.id}`} className="brand-card rounded-2xl p-5">
          <div className="flex flex-wrap justify-between gap-3"><div><p className="nm-eyebrow">{kindLabels[item.kind]}</p><h2 className="mt-2 font-semibold">{item.displayName}</h2></div><time dateTime={item.createdAt} className="text-xs text-[color:var(--site-muted)]">{communityDate(item.createdAt)}</time></div>
          <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-7">{item.text}</p>
          {item.moderationReason ? <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Signalement automatique : {item.moderationReason}</p> : null}
          {item.urls?.length ? <ul className="mt-3 space-y-2">{item.urls.map((value, index) => { const url = safeReviewUrl(value); return url ? <li key={`${url}:${index}`}><a href={url} target="_blank" rel="noopener noreferrer nofollow" className="nm-text-link break-all text-sm">Vérifier le média {index + 1} ↗</a></li> : null; })}</ul> : null}
          {item.moderationStatus === 'APPROVED' && item.kind === 'profile' ? <p className="mt-4 text-xs text-[color:var(--site-muted)]">Retirer ce profil masque aussi ses créations dans la communauté.</p> : null}
          {item.moderationStatus === 'APPROVED' && item.kind === 'message' ? <p className="mt-4 text-xs text-[color:var(--site-muted)]">Le retrait masque ce message au destinataire, qui peut l’avoir déjà lu.</p> : null}
          <div className="mt-5 flex flex-wrap gap-3">
            {item.moderationStatus !== 'APPROVED' ? <button type="button" className="cta-primary" disabled={Boolean(busy)} onClick={() => void decide(item, 'APPROVED')}>{busy === `${item.kind}:${item.id}` ? 'Enregistrement…' : 'Approuver'}</button> : null}
            {item.moderationStatus !== 'REJECTED' ? <button type="button" className="cta-secondary" disabled={Boolean(busy)} onClick={() => void decide(item, 'REJECTED')}>{busy === `${item.kind}:${item.id}` ? 'Enregistrement…' : item.moderationStatus === 'APPROVED' ? 'Retirer ce contenu' : 'Refuser'}</button> : null}
          </div>
        </li>)}</ul>
        {page > 1 || data.hasMore ? <nav aria-label="Pages de modération" className="mt-8 flex flex-wrap items-center justify-center gap-4"><button type="button" className="cta-secondary" disabled={page <= 1 || Boolean(busy)} onClick={() => { setPage((value) => value - 1); setFeedback(''); }}>← Précédente</button><p className="text-sm">Page {data.page}</p><button type="button" className="cta-secondary" disabled={!data.hasMore || Boolean(busy)} onClick={() => { if (data.nextPage) setPage(data.nextPage); setFeedback(''); }}>Suivante →</button></nav> : null}
        <CommunityOwnershipModeration />
        <CommunityNotificationDispatch />
        <section className="mt-12 border-t border-[color:var(--site-border)] pt-8" aria-labelledby="community-contacts">
          <h2 id="community-contacts" className="font-display text-2xl">Artistes acceptant un contact de NOWIS</h2>
          <p className="mt-3 text-sm leading-6 text-[color:var(--site-muted)]">Ces coordonnées sont réservées à l’équipe et aux échanges acceptés par les artistes. Cette liste ne constitue pas une inscription à une infolettre.</p>
          {data.contacts.length === 0 ? <p className="mt-4 text-sm text-[color:var(--site-muted)]">Aucun contact disponible pour le moment.</p> : <ul className="mt-4 space-y-3">{data.contacts.map((contact) => <li key={contact.id} className="flex flex-wrap gap-x-4 gap-y-1 rounded-xl border border-[color:var(--site-border)] p-4"><span className="font-semibold">{contact.displayName}</span>{contact.contactEmail ? <a className="nm-text-link break-all" href={`mailto:${contact.contactEmail}`}>{contact.contactEmail}</a> : <span className="text-sm text-[color:var(--site-muted)]">Aucun courriel de contact renseigné</span>}</li>)}</ul>}
        </section>
      </> : null}
    </section>
  );
}
