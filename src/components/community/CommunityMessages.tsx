'use client';

import Link from 'next/link';
import { FormEvent, useState } from 'react';
import { CommunityNavigation } from './CommunityNavigation';
import { communityDate, useCommunityPoll } from './useCommunityPoll';

type Artist = { id: string; slug: string; displayName: string };
type Message = { id: string; message: string; createdAt: string; moderationStatus: 'PENDING' | 'APPROVED' | 'REJECTED'; isMine: boolean; sender: Artist | null; recipient: Artist | null };
type Mailbox = { messages: Message[]; conversations: { profile: Artist; lastMessage: string; createdAt: string }[]; recipient?: Artist & { allowMessages: boolean } };

export function CommunityMessages({ recipientId = '', congratulate = false }: { recipientId?: string; congratulate?: boolean }) {
  const endpoint = `/api/ai-music/messages${recipientId ? `?with=${encodeURIComponent(recipientId)}` : ''}`;
  const { data, error, status, refresh } = useCommunityPoll<Mailbox>(endpoint);
  const [draft, setDraft] = useState(congratulate ? 'Bravo pour tes créations ! ' : '');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [failed, setFailed] = useState(false);
  const [needsProfile, setNeedsProfile] = useState(false);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !recipientId || !draft.trim()) return;
    setBusy(true);
    setFeedback('');
    setFailed(false);
    setNeedsProfile(false);
    try {
      const response = await fetch('/api/ai-music/messages', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ recipientProfileId: recipientId, message: draft.trim() }) });
      const body = await response.json();
      if (response.status === 409) setNeedsProfile(true);
      if (!response.ok) throw new Error(body.message || 'Votre message n’a pas pu être envoyé.');
      setDraft('');
      setFeedback(body.message || 'Votre message sera remis à l’artiste après validation par la modération.');
      refresh();
    } catch (problem) {
      setFailed(true);
      setFeedback(problem instanceof Error ? problem.message : 'Votre message n’a pas pu être envoyé.');
    } finally { setBusy(false); }
  }

  return (
    <section className="nm-section">
      <CommunityNavigation active="messages" />
      <header className="mt-8"><p className="nm-eyebrow">Entre créateurs</p><h1 className="nm-page-title">Vos échanges.</h1><p className="nm-intro">Une collaboration, une question ou quelques mots d’encouragement.</p></header>
      <p className="mt-5 rounded-2xl bg-[color:var(--site-bg-soft)] p-5 text-sm leading-6">Ces échanges ne sont pas publics. La modération peut lire les messages pour les vérifier avant leur transmission. Votre adresse courriel n’est pas partagée avec votre correspondant.</p>
      {error ? <p role="alert" className="mt-5 text-sm text-red-700">{error}</p> : null}
      {status === 401 ? <Link href="/communaute-ia/compte" className="cta-primary mt-5">Me connecter à la communauté</Link> : null}
      {status === 403 ? <Link href="/communaute-ia/profil" className="cta-secondary mt-5">Vérifier mon profil artiste</Link> : null}
      {!data && !error ? <p role="status" className="mt-5">Chargement de vos messages…</p> : null}
      {data ? <div className="mt-8 grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="brand-card self-start rounded-2xl p-5" aria-label="Vos conversations">
          <h2 className="font-semibold text-[color:var(--site-heading)]">Conversations</h2>
          {data.conversations.length === 0 ? <p className="mt-3 text-sm leading-6 text-[color:var(--site-muted)]">Pour commencer un échange, ouvrez une page d’artiste et choisissez « Envoyer un message ».</p> : null}
          <ul className="mt-3 space-y-2">{data.conversations.map((conversation) => <li key={conversation.profile.id}>
            <Link href={`/communaute-ia/messages?to=${encodeURIComponent(conversation.profile.id)}`} aria-current={conversation.profile.id === recipientId ? 'page' : undefined}
              className={`block rounded-xl border p-3 ${conversation.profile.id === recipientId ? 'border-[color:var(--site-accent-strong)] bg-[color:var(--site-bg-soft)]' : 'border-[color:var(--site-border)]'}`}>
              <span className="block font-semibold">{conversation.profile.displayName}</span><span className="mt-1 block truncate text-sm text-[color:var(--site-muted)]">{conversation.lastMessage}</span>
            </Link>
          </li>)}</ul>
          <Link href="/communaute-ia" className="nm-text-link mt-5 inline-block">Découvrir les artistes</Link>
        </aside>
        <div className="min-w-0">
          {!recipientId ? <p className="rounded-2xl border border-dashed border-[color:var(--site-border)] p-7 text-[color:var(--site-muted)]">Choisissez une conversation pour lire les messages et répondre.</p> : <>
            <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-display text-2xl text-[color:var(--site-heading)]">{data.recipient ? <Link href={`/communaute-ia/artiste/${data.recipient.slug}`}>{data.recipient.displayName}</Link> : 'Conversation'}</h2><button type="button" className="nm-text-link min-h-11" onClick={refresh}>Actualiser</button></div>
            <p className="mt-2 text-xs text-[color:var(--site-muted)]">Actualisation toutes les 15 secondes dans l’onglet visible.</p>
            {data.messages.length === 0 ? <p className="mt-5 text-sm text-[color:var(--site-muted)]">Aucun message dans cette conversation pour le moment.</p> : null}
            <ol className="mt-5 space-y-4" aria-label="Messages de la conversation">{data.messages.map((message) => <li key={message.id} className={`rounded-2xl border border-[color:var(--site-border)] p-5 ${message.isMine ? 'bg-[color:var(--site-bg-soft)]' : 'bg-white'}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2"><p className="font-semibold">{message.isMine ? 'Vous' : message.sender?.displayName || 'Ancien membre'}</p><time dateTime={message.createdAt} className="text-xs text-[color:var(--site-muted)]">{communityDate(message.createdAt)}</time></div>
              <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7">{message.message}</p>
              {message.isMine && message.moderationStatus !== 'APPROVED' ? <p className="mt-3 text-xs font-medium text-amber-900">{message.moderationStatus === 'PENDING' ? 'En attente de validation · pas encore remis' : 'Non transmis après modération'}</p> : null}
            </li>)}</ol>
            {data.recipient?.allowMessages ? <form onSubmit={send} className="brand-card mt-6 rounded-2xl p-5">
              <label htmlFor="private-message" className="font-semibold">Votre message à {data.recipient.displayName}</label>
              <textarea id="private-message" required minLength={2} maxLength={1000} value={draft} onChange={(event) => setDraft(event.target.value)} className="mt-3 min-h-28 w-full rounded-xl border border-[color:var(--site-border)] bg-white p-3" />
              <p className="mt-2 text-xs text-[color:var(--site-muted)]">Les messages sont transmis après validation. Gardez les critiques constructives et respectueuses.</p>
              {feedback ? <p role={failed ? 'alert' : 'status'} className={`mt-3 text-sm ${failed ? 'text-red-700' : 'text-[color:var(--site-accent-strong)]'}`}>{feedback}</p> : null}
              {needsProfile ? <Link href="/communaute-ia/profil" className="nm-text-link mt-3 inline-block">Consulter mon profil artiste</Link> : null}
              <button className="cta-primary mt-4" disabled={busy || !draft.trim()}>{busy ? 'Envoi…' : 'Envoyer à la modération'}</button>
            </form> : <p className="mt-6 text-sm text-[color:var(--site-muted)]">Cet artiste n’accepte pas de nouveaux messages pour le moment.</p>}
          </>}
        </div>
      </div> : null}
    </section>
  );
}
