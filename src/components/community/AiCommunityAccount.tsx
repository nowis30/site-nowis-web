'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import { GoogleIcon } from '@/features/client-portal/components/GoogleClientAuthCard';

const GOOGLE_ERRORS: Record<string, string> = {
  'google-annule': 'La connexion Google a été annulée. Vous pouvez réessayer ou utiliser votre courriel.',
  'google-indisponible': 'La connexion avec Google est momentanément indisponible. Utilisez votre courriel ci-dessous.',
  'google-expire': 'La connexion Google a expiré. Cliquez de nouveau sur « Continuer avec Google ».',
  'google-courriel': 'Votre compte Google n’a pas d’adresse courriel vérifiée. Utilisez votre courriel ci-dessous.',
  'compte-indisponible': 'Ce compte ne peut pas rejoindre la communauté. Écrivez-nous si vous pensez que c’est une erreur.',
  'google-erreur': 'La connexion avec Google n’a pas fonctionné. Réessayez ou utilisez votre courriel.',
};

export function AiCommunityAccount() {
  const router = useRouter();
  const [verification, setVerification] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState('');

  useEffect(() => {
    const token = new URLSearchParams(window.location.hash.slice(1)).get('verification');
    if (token) {
      window.history.replaceState(null, '', window.location.pathname);
      // The one-time URL fragment is an external input read after hydration;
      // it is immediately erased from the address bar and never persisted.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (/^[a-f0-9]{64}$/.test(token)) setVerification(token);
      else setError('Ce lien est invalide. Demandez un nouveau lien ci-dessous.');
    }
    // Error code set by the Google sign-in callback; erased from the address bar.
    const googleError = new URLSearchParams(window.location.search).get('erreur');
    if (googleError) {
      window.history.replaceState(null, '', window.location.pathname + window.location.hash);
      setError(GOOGLE_ERRORS[googleError] || GOOGLE_ERRORS['google-erreur']);
    }
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    setBusy(true); setError(''); setConfirmation('');
    try {
      const response = await fetch('/api/ai-music/account/request-link', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: form.get('email'), displayName: form.get('displayName'),
          acceptedRules: form.get('acceptedRules') === 'on', website: form.get('website') || '' }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Impossible de demander le lien.');
      setConfirmation(data.message);
    } catch (err) { setError(err instanceof Error ? err.message : 'Connexion indisponible.'); }
    finally { setBusy(false); }
  }

  async function verify() {
    if (busy) return;
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/ai-music/account/verify', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: verification }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Connexion impossible.');
      router.replace('/communaute-ia/profil'); router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connexion impossible.');
      setVerification('');
    } finally { setBusy(false); }
  }

  return <section className="nm-section mx-auto max-w-2xl">
    <Link className="nm-text-link" href="/communaute-ia">← Retour à la communauté</Link>
    <p className="nm-eyebrow mt-6">Votre place dans la communauté</p>
    <h1 className="nm-page-title">Créons des liens.<br /><em>Partageons la musique.</em></h1>
    <p className="nm-intro">Une page à votre image, vos créations et des échanges avec les autres passionnés de musique IA.</p>
    {verification ? <div className="brand-card mt-6 rounded-3xl p-6">
      <h2 className="text-xl font-semibold">Votre lien est prêt</h2>
      <p className="mt-3">Confirmez pour ouvrir votre espace artiste.</p>
      <button className="cta-primary mt-5" disabled={busy} onClick={() => void verify()}>{busy ? 'Connexion…' : 'Entrer dans la communauté'}</button>
    </div> : <form onSubmit={submit} className="brand-card mt-6 rounded-3xl p-6 sm:p-8">
      <h2 className="text-xl font-semibold">Rejoindre ou retrouver mon compte</h2>
      <p className="mt-2 text-sm leading-6 text-[color:var(--site-muted)]">Le plus simple : utilisez votre compte Google (Gmail). Aucun mot de passe à créer.</p>
      <a href="/api/ai-music/account/google/start"
        className="mt-5 inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-xl border border-[color:var(--site-border)] bg-white px-5 py-3 text-base font-semibold shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--site-accent)]/40 focus-visible:ring-offset-2">
        <GoogleIcon />
        Continuer avec Google
      </a>
      <p className="mt-2 text-xs leading-5 text-[color:var(--site-muted)]">En continuant avec Google, vous acceptez la <Link href="/communaute-ia/charte" className="underline">charte de la communauté</Link> et les <Link href="/confidentialite" className="underline">informations sur la confidentialité</Link>. Vous pouvez publier et discuter dès la connexion. À votre première participation, un pseudo modifiable est créé si vous n’avez pas de profil. Votre nom Google reste privé.</p>
      <div className="my-6 flex items-center gap-3 text-sm text-[color:var(--site-muted)]" aria-hidden="true">
        <span className="h-px flex-1 bg-[color:var(--site-border)]" />ou avec votre courriel<span className="h-px flex-1 bg-[color:var(--site-border)]" />
      </div>
      <p className="text-sm leading-6 text-[color:var(--site-muted)]">Recevez un lien personnel par courriel. Aucun mot de passe à retenir.</p>
      <label className="mt-5 block text-sm font-medium">Nom d’artiste ou pseudo
        <input name="displayName" required minLength={2} maxLength={80} autoComplete="nickname" placeholder="Votre nom dans la communauté" className="mt-2 w-full rounded-xl border border-[color:var(--site-border)] bg-white px-3 py-3" />
      </label>
      <label className="mt-4 block text-sm font-medium">Votre courriel
        <input name="email" type="email" required maxLength={254} autoComplete="email" className="mt-2 w-full rounded-xl border border-[color:var(--site-border)] bg-white px-3 py-3" />
      </label>
      <p className="mt-2 text-sm text-[color:var(--site-muted)]">Votre adresse de connexion reste privée. Vous choisirez séparément vos coordonnées publiques et vos préférences de contact.</p>
      <label className="mt-5 flex items-start gap-3 text-sm leading-6">
        <input className="mt-1 h-5 w-5 shrink-0" name="acceptedRules" type="checkbox" required />
        <span>J’accepte la <Link href="/communaute-ia/charte" className="underline">charte de la communauté</Link> et j’ai lu les <Link href="/confidentialite" className="underline">informations sur la confidentialité</Link>.</span>
      </label>
      <label className="hidden" aria-hidden="true">Site web<input name="website" tabIndex={-1} autoComplete="off" /></label>
      <button className="cta-primary mt-6 w-full justify-center" disabled={busy}>{busy ? 'Demande en cours…' : 'Recevoir mon lien de connexion'}</button>
    </form>}
    {error ? <p className="mt-4 text-sm text-red-700" role="alert">{error}</p> : null}
    {confirmation ? <p className="mt-4 rounded-2xl border border-[color:var(--site-border)] p-4 text-sm leading-6" role="status">{confirmation} Consultez aussi votre dossier de courriels indésirables.</p> : null}
  </section>;
}
