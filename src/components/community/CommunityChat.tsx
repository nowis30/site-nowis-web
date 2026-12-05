'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { CommunityNavigation } from './CommunityNavigation';
import { communityDate, useCommunityPoll } from './useCommunityPoll';

type ChatMessage = { id: string; displayName: string; message: string; createdAt: string };

export function CommunityChat() {
  const { data, error, refresh } = useCommunityPoll<{ messages: ChatMessage[] }>('/api/ai-music/chat');
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [failed, setFailed] = useState(false);
  const [needsAccount, setNeedsAccount] = useState(false);
  const [needsProfile, setNeedsProfile] = useState(false);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !draft.trim()) return;
    setBusy(true);
    setFeedback('');
    setFailed(false);
    setNeedsAccount(false);
    setNeedsProfile(false);
    try {
      const response = await fetch('/api/ai-music/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: draft.trim() }) });
      const body = await response.json();
      if (response.status === 401) setNeedsAccount(true);
      if (response.status === 409) setNeedsProfile(true);
      if (!response.ok) throw new Error(body.message || 'Votre message n’a pas pu être envoyé.');
      setDraft('');
      setFeedback(body.message || 'Votre message attend la validation de la modération avant d’apparaître dans le salon.');
      refresh();
    } catch (problem) {
      setFailed(true);
      setFeedback(problem instanceof Error ? problem.message : 'Votre message n’a pas pu être envoyé.');
    } finally { setBusy(false); }
  }

  return (
    <section className="nm-section mx-auto max-w-4xl">
      <CommunityNavigation active="chat" />
      <header className="mt-8">
        <p className="nm-eyebrow">Le salon des créateurs</p>
        <h1 className="nm-page-title">La musique nous réunit.</h1>
        <p className="nm-intro">Partagez une découverte, posez une question ou félicitez les créateurs. Les messages approuvés sont visibles par tous.</p>
      </header>
      <div className="mt-6 rounded-2xl border border-[color:var(--site-border)] bg-[color:var(--site-bg-soft)] p-5 text-sm leading-6">
        Les messages sont lus par la modération avant publication. Exprimez vos goûts avec respect, sans insultes ni attaques personnelles. Ne partagez pas de coordonnées privées dans ce salon public.
      </div>
      <form onSubmit={send} className="brand-card mt-6 rounded-2xl p-5">
        <label htmlFor="chat-message" className="font-semibold">Participer à la discussion</label>
        <textarea id="chat-message" required minLength={2} maxLength={1000} value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Une question, un encouragement, une idée de collaboration…"
          className="mt-3 min-h-28 w-full rounded-xl border border-[color:var(--site-border)] bg-white p-3" aria-describedby="chat-moderation" />
        <p id="chat-moderation" className="mt-2 text-sm text-[color:var(--site-muted)]">Votre message paraîtra après validation. Un compte membre est nécessaire.</p>
        {feedback ? <p className={`mt-3 text-sm ${failed ? 'text-red-700' : 'text-[color:var(--site-accent-strong)]'}`} role={failed ? 'alert' : 'status'}>{feedback}</p> : null}
        {needsAccount ? <Link className="nm-text-link mt-3 inline-block" href="/communaute-ia/compte">Rejoindre la communauté ou me connecter</Link> : null}
        {needsProfile ? <Link className="nm-text-link mt-3 inline-block" href="/communaute-ia/profil">Consulter mon profil artiste</Link> : null}
        <button className="cta-primary mt-4" disabled={busy || !draft.trim()}>{busy ? 'Envoi…' : 'Proposer mon message'}</button>
      </form>
      <div className="mt-9 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl text-[color:var(--site-heading)]">La conversation</h2>
        <button type="button" onClick={refresh} className="nm-text-link min-h-11">Actualiser</button>
      </div>
      <p className="mt-2 text-xs text-[color:var(--site-muted)]">Actualisation automatique toutes les 15 secondes lorsque cet onglet est visible.</p>
      {error ? <p role="alert" className="mt-4 text-sm text-red-700">{error}</p> : null}
      {!data && !error ? <p role="status" className="mt-5">Chargement de la conversation…</p> : null}
      {data?.messages.length === 0 ? <p className="mt-5 rounded-2xl border border-dashed border-[color:var(--site-border)] p-7 text-[color:var(--site-muted)]">La conversation commence ici. Proposez le premier message.</p> : null}
      <ol className="mt-5 space-y-4" aria-label="Messages du salon">
        {data?.messages.map((message) => <li key={message.id} className="brand-card rounded-2xl p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2"><p className="font-semibold text-[color:var(--site-heading)]">{message.displayName}</p><time dateTime={message.createdAt} className="text-xs text-[color:var(--site-muted)]">{communityDate(message.createdAt)}</time></div>
          <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-[color:var(--site-text)]">{message.message}</p>
        </li>)}
      </ol>
    </section>
  );
}
