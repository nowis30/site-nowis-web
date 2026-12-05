'use client';

import { useState } from 'react';
import { communityDate, useCommunityPoll } from './useCommunityPoll';

type Claim = { id: string; status: 'PENDING' | 'APPROVED' | 'REJECTED'; challengeCode: string; evidence: string | null; proofUrl: string | null;
  reviewNote: string | null; createdAt: string; updatedAt: string; ipHintMatched: boolean; competingClaims: number;
  share: { title: string; artistName: string; listenUrl: string };
  user: { email: string; isActive: boolean; emailVerifiedAt: string | null; aiArtistProfile: { displayName: string; moderationStatus: string } | null } };
type Queue = { claims: Claim[]; page: number; nextPage: number | null };
const labels = { PENDING: 'À vérifier', APPROVED: 'Rattachées', REJECTED: 'Refusées' };
function reviewUrl(value: string | null) {
  try { const url = new URL(value || ''); return url.protocol === 'https:' && !url.username && !url.password ? url.href : null; } catch { return null; }
}

function OwnershipReviewCard({ claim, refresh }: { claim: Claim; refresh: () => void }) {
  const [verified, setVerified] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const source = reviewUrl(claim.share.listenUrl), proof = reviewUrl(claim.proofUrl);
  const profileReady = claim.user.aiArtistProfile?.moderationStatus === 'APPROVED' && claim.user.isActive && Boolean(claim.user.emailVerifiedAt);
  async function decide(status: 'APPROVED' | 'REJECTED') {
    if (busy) return;
    setBusy(true); setError('');
    try {
      const response = await fetch(`/api/ai-music/ownership-moderation/${claim.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, expectedUpdatedAt: claim.updatedAt, controlVerified: verified, reviewNote: note }) });
      const body = await response.json();
      if (response.status === 401 || response.status === 403 || response.status === 409) refresh();
      if (!response.ok) throw new Error(body.message || 'La décision n’a pas pu être enregistrée.');
      refresh();
    } catch (problem) { setError(problem instanceof Error ? problem.message : 'La décision n’a pas pu être enregistrée.'); }
    finally { setBusy(false); }
  }
  return <li className="brand-card rounded-2xl p-5 [overflow-wrap:anywhere]">
    <h3 className="font-semibold">{claim.share.title}</h3><p className="mt-1 text-sm text-[color:var(--site-muted)]">Nom d’origine : {claim.share.artistName} · {communityDate(claim.createdAt)}</p>
    <p className="mt-3 text-sm">Compte demandeur : <span className="font-medium">{claim.user.email}</span></p><p className="mt-1 text-sm">Profil cible : {claim.user.aiArtistProfile?.displayName || 'Aucun profil artiste'}</p>
    <p className="mt-3 rounded-xl bg-[color:var(--site-bg-soft)] p-3 font-mono text-sm">{claim.challengeCode}</p>
    <p className="mt-3 whitespace-pre-wrap text-sm leading-7">{claim.evidence}</p>
    <div className="mt-3 flex flex-wrap gap-4">{source ? <a className="nm-text-link text-sm" href={source} target="_blank" rel="noopener noreferrer nofollow">Ouvrir la publication d’origine ↗</a> : null}{proof ? <a className="nm-text-link text-sm" href={proof} target="_blank" rel="noopener noreferrer nofollow">Ouvrir le lien de preuve fourni ↗</a> : null}</div>
    <p className="mt-3 text-xs leading-6 text-[color:var(--site-muted)]">{claim.ipHintMatched ? 'Un ancien indice IP correspond. Cela ne confirme aucune propriété.' : 'Aucun indice IP concordant; cela ne réfute pas la propriété.'} Le code doit être visible dans la description, la biographie ou une page administrée par le créateur de la publication d’origine. Un commentaire ouvert au public ou une page sans lien avec ce créateur n’est pas une preuve de contrôle.</p>
    {claim.competingClaims ? <p role="status" className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{claim.competingClaims} autre(s) demande(s) en attente pour ce morceau. Résolvez les revendications contradictoires avant d’approuver.</p> : null}
    {!profileReady && claim.status === 'PENDING' ? <p className="mt-3 text-sm text-amber-900">Le demandeur doit avoir un profil approuvé et un compte actif avec un courriel vérifié. Ce panneau n’approuve pas son profil automatiquement.</p> : null}
    {claim.reviewNote ? <p className="mt-3 whitespace-pre-wrap text-sm">Décision : {claim.reviewNote}</p> : null}
    {claim.status === 'PENDING' ? <div className="mt-4">
      <label className="flex items-start gap-3 text-sm leading-6"><input type="checkbox" checked={verified} onChange={event => setVerified(event.target.checked)} disabled={busy} className="mt-1 size-5 shrink-0" />J’ai vérifié le code et le contrôle de la publication d’origine par ce demandeur. Je ne me base pas sur son adresse IP ou son nom.</label>
      <label htmlFor={`ownership-review-${claim.id}`} className="mt-4 block text-sm font-semibold">Vérification effectuée et motif de décision<textarea id={`ownership-review-${claim.id}`} rows={3} minLength={20} maxLength={1000} value={note} disabled={busy} onChange={event => setNote(event.target.value)} className="mt-2 block w-full rounded-xl border border-[color:var(--site-border)] p-3 font-normal" /></label>
      <p className="mt-1 text-xs text-[color:var(--site-muted)]">20 à 1 000 caractères. Cette explication sera visible par le demandeur.</p>
      {error ? <p role="alert" className="mt-3 text-sm text-red-700">{error}</p> : null}
      <div className="mt-4 flex flex-wrap gap-3"><button type="button" className="cta-primary min-h-11" disabled={busy || !verified || !profileReady || claim.competingClaims > 0 || note.trim().length < 20} onClick={() => void decide('APPROVED')}>{busy ? 'Enregistrement…' : 'Rattacher au compte vérifié'}</button><button type="button" className="cta-secondary min-h-11" disabled={busy || note.trim().length < 20} onClick={() => void decide('REJECTED')}>Refuser la demande</button></div>
    </div> : null}
  </li>;
}

export function CommunityOwnershipModeration() {
  const [status, setStatus] = useState<'PENDING' | 'APPROVED' | 'REJECTED'>('PENDING');
  const [page, setPage] = useState(1);
  const queue = useCommunityPoll<Queue>(`/api/ai-music/ownership-moderation?status=${status}&page=${page}`);
  return <section className="mt-12 border-t border-[color:var(--site-border)] pt-8" aria-labelledby="ownership-moderation-title">
    <h2 id="ownership-moderation-title" className="font-display text-2xl">Revendications des anciennes publications</h2>
    <p className="mt-3 text-sm leading-7 text-[color:var(--site-muted)]">Examinez la preuve de contrôle de la source avant tout rattachement. Le contenu, sa date, ses notes et ses commentaires seront conservés. Une demande contradictoire ou une preuve insuffisante doit être résolue avant de donner la gestion du morceau.</p>
    <div role="group" aria-label="Statut des revendications" className="mt-5 flex flex-wrap gap-3">{(Object.entries(labels) as [typeof status, string][]).map(([value, label]) => <button type="button" key={value} className="cta-secondary min-h-11" aria-pressed={status === value} onClick={() => { setStatus(value); setPage(1); }}>{label}</button>)}<button type="button" className="cta-secondary" onClick={queue.refresh}>Actualiser</button></div>
    {queue.error ? <p role="alert" className="mt-4 text-sm text-red-700">{queue.error}</p> : !queue.data ? <p role="status" className="mt-4 text-sm">Chargement des demandes…</p> : queue.data.claims.length === 0 ? <p className="mt-5 text-sm text-[color:var(--site-muted)]">Aucune demande dans cette catégorie.</p> : <ul className="mt-5 space-y-4">{queue.data.claims.map(claim => <OwnershipReviewCard key={`${claim.id}:${claim.updatedAt}`} claim={claim} refresh={queue.refresh} />)}</ul>}
    {page > 1 || queue.data?.nextPage ? <nav aria-label="Pages des revendications" className="mt-5 flex flex-wrap items-center gap-3"><button type="button" className="cta-secondary" disabled={page === 1} onClick={() => setPage(value => value - 1)}>Précédente</button><span>Page {page}</span><button type="button" className="cta-secondary" disabled={!queue.data?.nextPage} onClick={() => { if (queue.data?.nextPage) setPage(queue.data.nextPage); }}>Suivante</button></nav> : null}
  </section>;
}
