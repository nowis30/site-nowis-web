'use client';

import Link from 'next/link';
import { useState } from 'react';
import { communityDate, useCommunityPoll } from './useCommunityPoll';

type Candidate = { id: string; title: string; artistName: string; listenUrl: string; createdAt: string };
type Claim = { id: string; status: 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED'; challengeCode: string; evidence: string | null;
  proofUrl: string | null; reviewNote: string | null; createdAt: string; share: Candidate };
type OwnClaims = { claims: Claim[]; suggestions: Candidate[]; profileReady: boolean; page: number; nextPage: number | null };
type Candidates = { shares: Candidate[]; page: number; nextPage: number | null };
const labels = { DRAFT: 'Preuve à préparer', PENDING: 'En attente de vérification', APPROVED: 'Rattachée à votre compte', REJECTED: 'Demande refusée' };

export function CommunityOwnershipClaims() {
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [claimPage, setClaimPage] = useState(1);
  const own = useCommunityPoll<OwnClaims>(`/api/ai-music/ownership-claims?page=${claimPage}`);
  const candidates = useCommunityPoll<Candidates>(`/api/ai-music/ownership-candidates?q=${encodeURIComponent(search)}&page=${page}`);
  const [draft, setDraft] = useState<Claim | null>(null);
  const [evidence, setEvidence] = useState('');
  const [proofUrl, setProofUrl] = useState('');
  const [published, setPublished] = useState(false);
  const [busy, setBusy] = useState('');
  const [feedback, setFeedback] = useState('');
  const [failed, setFailed] = useState(false);
  const [authLost, setAuthLost] = useState(false);
  const signedIn = own.status === 200 && !authLost;

  function openDraft(claim: Claim) {
    setDraft(claim); setEvidence(claim.evidence || ''); setProofUrl(claim.proofUrl || claim.share.listenUrl); setPublished(false); setFeedback('');
  }

  async function action(url: string, payload: unknown) {
    const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    if (response.status === 401 || response.status === 403) { setAuthLost(true); setDraft(null); own.refresh(); }
    const body = await response.json();
    if (!response.ok) throw new Error(body.message || 'La demande n’a pas pu être enregistrée.');
    return body;
  }

  async function prepare(share: Candidate) {
    if (busy) return;
    setBusy(share.id); setFeedback(''); setFailed(false);
    try {
      const body = await action('/api/ai-music/ownership-claims', { shareId: share.id });
      if (body.claim.status === 'DRAFT') openDraft(body.claim);
      else setFeedback('Vous avez déjà une demande en attente pour cette création.');
      setClaimPage(1); own.refresh();
    } catch (error) { setFailed(true); setFeedback(error instanceof Error ? error.message : 'Impossible de préparer la demande.'); }
    finally { setBusy(''); }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!draft || busy) return;
    setBusy(draft.id); setFeedback(''); setFailed(false);
    try {
      const body = await action(`/api/ai-music/ownership-claims/${draft.id}`, { evidence, proofUrl, challengePublished: published });
      setDraft(null); setFeedback(body.message); own.refresh();
    } catch (error) { setFailed(true); setFeedback(error instanceof Error ? error.message : 'Impossible de soumettre la preuve.'); }
    finally { setBusy(''); }
  }

  const searchRows = candidates.data?.shares || [];
  return <section className="mt-12 border-t border-[color:var(--site-border)] pt-8" aria-labelledby="ownership-title">
    <h2 id="ownership-title" className="font-display text-2xl text-[color:var(--site-heading)]">Retrouver une ancienne publication</h2>
    <p className="mt-3 text-sm leading-7 text-[color:var(--site-muted)]">Vous aviez partagé votre musique avant de créer votre profil? Retrouvez-la ici et demandez son rattachement. Une preuve de contrôle de la page d’origine sera vérifiée par NOWIS avant de vous donner accès à sa gestion.</p>
    {!signedIn && (own.status === 401 || own.status === 403 || authLost) ? <p className="mt-4 text-sm"><Link href="/communaute-ia/compte" className="nm-text-link">Connectez-vous avec votre courriel vérifié</Link> pour préparer une demande. Vous pouvez déjà rechercher les publications.</p> : null}
    {own.error && own.status !== 401 && own.status !== 403 ? <p role="alert" className="mt-4 text-sm text-red-700">{own.error}</p> : null}
    {signedIn && own.data && !own.data.profileReady ? <p className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Vous pouvez préparer votre preuve dès maintenant. <Link href="/communaute-ia/profil" className="underline">Votre profil artiste</Link> devra être approuvé avant le rattachement pour que vos morceaux restent visibles.</p> : null}

    {signedIn && own.data?.suggestions.length ? <div className="mt-6 rounded-2xl border border-[color:var(--site-border)] p-5">
      <h3 className="font-semibold">Des publications qui pourraient vous correspondre</h3>
      <p className="mt-2 text-sm leading-6 text-[color:var(--site-muted)]">Un ancien indice de connexion peut être une piste, une preuve sera demandée. Une adresse IP peut être partagée ou avoir changé; elle ne confirme jamais l’identité du créateur.</p>
      <ul className="mt-4 space-y-3">{own.data.suggestions.map(share => <li key={share.id} className="flex flex-wrap items-center justify-between gap-3"><span className="min-w-0 break-words">{share.title} <span className="text-sm text-[color:var(--site-muted)]">— {share.artistName}</span></span><button type="button" className="cta-secondary min-h-11" disabled={Boolean(busy)} onClick={() => void prepare(share)}>Préparer une preuve</button></li>)}</ul>
    </div> : null}

    <form className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-end" onSubmit={event => { event.preventDefault(); setSearch(query.trim()); setPage(1); }}>
      <label className="flex-1 text-sm font-semibold" htmlFor="ownership-search">Titre ou nom d’artiste<input id="ownership-search" type="search" maxLength={80} value={query} onChange={event => setQuery(event.target.value)} className="mt-2 block w-full rounded-xl border border-[color:var(--site-border)] bg-white px-4 py-3 font-normal" /></label>
      <button type="submit" className="cta-secondary min-h-11">Rechercher</button>
    </form>
    {candidates.error ? <p role="alert" className="mt-4 text-sm text-red-700">{candidates.error}</p> : !candidates.data ? <p role="status" className="mt-4 text-sm">Recherche des publications…</p> : searchRows.length === 0 ? <p className="mt-4 text-sm text-[color:var(--site-muted)]">Aucune publication non rattachée ne correspond à cette recherche.</p> : <ul className="mt-5 space-y-3">{searchRows.map(share => <li key={share.id} className="rounded-xl border border-[color:var(--site-border)] p-4">
      <p className="font-semibold break-words">{share.title}</p><p className="mt-1 text-sm text-[color:var(--site-muted)]">{share.artistName}</p>
      <div className="mt-3 flex flex-wrap items-center gap-4"><a href={share.listenUrl} target="_blank" rel="noopener noreferrer nofollow" className="nm-text-link text-sm">Publication d’origine ↗</a>{signedIn ? <button type="button" className="cta-secondary min-h-11" disabled={Boolean(busy)} onClick={() => void prepare(share)}>{busy === share.id ? 'Préparation…' : 'Cette création est à moi'}</button> : null}</div>
    </li>)}</ul>}
    {page > 1 || candidates.data?.nextPage ? <nav aria-label="Pages des anciennes publications" className="mt-4 flex flex-wrap items-center gap-3"><button type="button" className="cta-secondary" disabled={page === 1} onClick={() => setPage(value => value - 1)}>Précédente</button><span>Page {page}</span><button type="button" className="cta-secondary" disabled={!candidates.data?.nextPage} onClick={() => { if (candidates.data?.nextPage) setPage(candidates.data.nextPage); }}>Suivante</button></nav> : null}

    {signedIn && draft ? <form className="brand-card mt-7 rounded-2xl p-5 sm:p-6" onSubmit={event => void submit(event)} aria-labelledby="ownership-proof-title">
      <h3 id="ownership-proof-title" className="font-semibold">Prouver le contrôle de « {draft.share.title} »</h3>
      <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm leading-6"><li>Ouvrez votre compte sur la plateforme où vous avez publié le morceau.</li><li>Ajoutez ce code à sa description, à votre biographie ou à une page administrée par le créateur de la publication d’origine. Un commentaire que n’importe qui peut publier ne constitue pas une preuve.</li><li>Indiquez le lien exact et expliquez où le code est visible. L’équipe vérifiera la source avant de rattacher la création.</li></ol>
      <label htmlFor="ownership-challenge" className="mt-5 block text-sm font-semibold">Code à copier<input id="ownership-challenge" readOnly value={draft.challengeCode} onFocus={event => event.currentTarget.select()} className="mt-2 block w-full rounded-xl border border-[color:var(--site-border)] bg-[color:var(--site-bg-soft)] p-3 font-mono text-sm" /></label>
      <label htmlFor="ownership-proof-url" className="mt-5 block text-sm font-semibold">Lien public vers la preuve<input id="ownership-proof-url" type="url" required maxLength={1200} value={proofUrl} onChange={event => setProofUrl(event.target.value)} disabled={Boolean(busy)} className="mt-2 block w-full rounded-xl border border-[color:var(--site-border)] p-3 font-normal" /></label>
      <label htmlFor="ownership-evidence" className="mt-5 block text-sm font-semibold">Expliquez votre preuve, en incluant le code<textarea id="ownership-evidence" required minLength={20} maxLength={2000} rows={5} value={evidence} onChange={event => setEvidence(event.target.value)} disabled={Boolean(busy)} aria-describedby="ownership-evidence-help" className="mt-2 block w-full rounded-xl border border-[color:var(--site-border)] p-3 font-normal" /></label>
      <p id="ownership-evidence-help" className="mt-2 text-xs leading-6 text-[color:var(--site-muted)]">20 à 2 000 caractères. Votre explication et le lien de preuve sont privés, visibles par vous et les administrateurs. Ne transmettez aucun mot de passe ni code de connexion.</p>
      <label className="mt-4 flex items-start gap-3 text-sm leading-6"><input type="checkbox" required checked={published} onChange={event => setPublished(event.target.checked)} disabled={Boolean(busy)} className="mt-1 size-5 shrink-0" />J’ai publié ce code sur une page que je contrôle et j’ai le droit de gérer ce morceau.</label>
      <div className="mt-5 flex flex-wrap gap-3"><button type="submit" className="cta-primary min-h-11" disabled={Boolean(busy) || !published}>{busy === draft.id ? 'Envoi…' : 'Soumettre ma preuve'}</button><button type="button" className="cta-secondary min-h-11" disabled={Boolean(busy)} onClick={() => setDraft(null)}>Préparer plus tard</button></div>
    </form> : null}
    {feedback ? <p role={failed ? 'alert' : 'status'} className={`mt-5 rounded-xl p-4 text-sm ${failed ? 'bg-red-50 text-red-800' : 'bg-emerald-50 text-emerald-900'}`}>{feedback}</p> : null}

    {signedIn && own.data?.claims.length ? <div className="mt-8"><h3 className="font-semibold">Mes demandes de rattachement</h3><ul className="mt-4 space-y-3">{own.data.claims.map(claim => <li key={claim.id} className="rounded-xl border border-[color:var(--site-border)] p-4"><p className="font-semibold break-words">{claim.share.title}</p><p className="mt-1 text-sm">{labels[claim.status]} · {communityDate(claim.createdAt)}</p>{claim.reviewNote ? <p className="mt-2 whitespace-pre-wrap break-words text-sm text-[color:var(--site-muted)]">Réponse de NOWIS : {claim.reviewNote}</p> : null}{claim.status === 'DRAFT' ? <button type="button" className="cta-secondary mt-3 min-h-11" disabled={Boolean(busy)} onClick={() => openDraft(claim)}>Continuer ma preuve</button> : claim.status === 'APPROVED' ? <a href="/communaute-ia/mes-creations" className="nm-text-link mt-3 inline-block text-sm">Actualiser mes créations pour la gérer</a> : null}</li>)}</ul>
      {claimPage > 1 || own.data.nextPage ? <nav aria-label="Pages de mes demandes" className="mt-4 flex flex-wrap items-center gap-3"><button type="button" className="cta-secondary" disabled={claimPage === 1} onClick={() => setClaimPage(value => value - 1)}>Précédentes</button><span>Page {claimPage}</span><button type="button" className="cta-secondary" disabled={!own.data.nextPage} onClick={() => { if (own.data?.nextPage) setClaimPage(own.data.nextPage); }}>Suivantes</button></nav> : null}
    </div> : null}
  </section>;
}
