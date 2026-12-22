'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import { CommunityNavigation } from './CommunityNavigation';
import { appendPortfolioHeading, ARTIST_BIO_MAX, PORTFOLIO_PROMPTS } from '@/lib/artist-portfolio';

type Profile = {
  id: string;
  slug: string;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  bannerUrl: string | null;
  contactEmail: string | null;
  contactEmailPublic: boolean;
  allowMessages: boolean;
  contactByNowis: boolean;
  moderationStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
  _count?: { shares: number };
};

export function AiArtistProfileEditor() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [bannerUrl, setBannerUrl] = useState<string | null>(null);
  const [contactEmail, setContactEmail] = useState('');
  const [contactEmailPublic, setContactEmailPublic] = useState(false);
  const [allowMessages, setAllowMessages] = useState(true);
  const [contactByNowis, setContactByNowis] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [loadError, setLoadError] = useState('');
  const [isError, setIsError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/ai-music/me', { cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('Impossible de charger votre profil.');
        return response.json();
      })
      .then((data: { authenticated: boolean; user?: { fullName: string }; profile?: Profile | null }) => {
        setAuthenticated(data.authenticated);
        if (data.profile) {
          setProfile(data.profile);
          setDisplayName(data.profile.displayName);
          setBio(data.profile.bio || '');
          setAvatarUrl(data.profile.avatarUrl);
          setBannerUrl(data.profile.bannerUrl);
          setContactEmail(data.profile.contactEmail || '');
          setContactEmailPublic(data.profile.contactEmailPublic);
          setAllowMessages(data.profile.allowMessages);
          setContactByNowis(data.profile.contactByNowis);
        } else {
          setDisplayName(data.user?.fullName || '');
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setLoadError(error instanceof Error ? error.message : 'Impossible de charger votre profil.');
      });
    return () => controller.abort();
  }, []);

  async function uploadImage(purpose: 'avatar' | 'banner', event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(purpose);
    setMessage('');
    setIsError(false);
    try {
      const presign = await fetch('/api/ai-music/upload-image/presign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileName: file.name, mimeType: file.type, size: file.size, purpose }),
      });
      const data = await presign.json() as { uploadUrl?: string; file?: { url: string }; message?: string };
      if (!presign.ok || !data.uploadUrl || !data.file?.url) throw new Error(data.message || 'Envoi impossible.');
      const upload = await fetch(data.uploadUrl, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file });
      if (!upload.ok) throw new Error('Le téléversement de l’image a échoué.');
      if (purpose === 'avatar') setAvatarUrl(data.file.url);
      else setBannerUrl(data.file.url);
    } catch (error) {
      setIsError(true);
      setMessage(error instanceof Error ? error.message : 'Envoi impossible.');
    } finally {
      setUploading(null);
      event.target.value = '';
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || uploading) return;
    setBusy(true);
    setMessage('');
    setIsError(false);
    try {
      const response = await fetch('/api/ai-music/me', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName, bio: bio.trim() || null, avatarUrl, bannerUrl,
          contactEmail: contactEmail.trim() || null, contactEmailPublic: Boolean(contactEmail.trim()) && contactEmailPublic,
          allowMessages, contactByNowis }),
      });
      const data = await response.json() as { profile?: Profile; message?: string };
      if (!response.ok || !data.profile) throw new Error(data.message || 'Impossible d’enregistrer le profil.');
      setProfile(data.profile);
      setContactEmailPublic(data.profile.contactEmailPublic);
      setMessage(data.message || (data.profile.moderationStatus === 'PENDING'
        ? 'Profil enregistré. Votre présentation sera visible après validation par la modération.' : 'Profil enregistré.'));
    } catch (error) {
      setIsError(true);
      setMessage(error instanceof Error ? error.message : 'Impossible d’enregistrer le profil.');
    } finally {
      setBusy(false);
    }
  }

  if (loadError) return <section className="nm-section"><CommunityNavigation active="profile" /><p role="alert" className="mt-6 text-red-700">{loadError}</p><button type="button" className="cta-secondary mt-4" onClick={() => window.location.reload()}>Réessayer</button></section>;
  if (authenticated === null) return <section className="nm-section"><p role="status">Chargement du profil…</p></section>;
  if (!authenticated) {
    return (
      <section className="nm-section mx-auto max-w-2xl text-center">
        <CommunityNavigation active="profile" />
        <p className="nm-eyebrow">Profil artiste</p>
        <h1 className="nm-page-title">Votre espace musical.</h1>
        <p className="nm-intro">Connectez-vous pour créer votre page d’artiste, ajouter vos images et regrouper vos chansons.</p>
        <div className="nm-actions justify-center">
          <Link className="cta-primary" href="/communaute-ia/compte">Rejoindre la communauté ou me connecter</Link>
        </div>
      </section>
    );
  }

  return (
    <section className="nm-section mx-auto max-w-4xl">
      <CommunityNavigation active="profile" />
      <div className="mt-7 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="nm-eyebrow">Mon profil artiste</p>
          <h1 className="nm-page-title">Présentez votre univers.</h1>
        </div>
        <div className="flex flex-wrap gap-3"><Link className="cta-secondary" href="/communaute-ia/mes-creations">Gérer mes créations</Link>{profile?.slug && profile.moderationStatus === 'APPROVED' ? <Link className="cta-secondary" href={`/communaute-ia/artiste/${profile.slug}`}>Voir ma page publique ↗</Link> : null}</div>
      </div>
      <p className="mt-4 text-sm leading-6 text-[color:var(--site-muted)]">Votre présentation et vos images sont vérifiées avant publication. Une modification les replace en attente de validation.</p>
      {profile?.moderationStatus === 'PENDING' ? <p role="status" className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Votre profil est en attente de validation. Il n’est pas encore visible publiquement.</p> : null}
      {profile?.moderationStatus === 'REJECTED' ? <p role="status" className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Votre présentation n’a pas été approuvée. Modifiez-la pour proposer une version respectueuse des règles de la communauté.</p> : null}

      <form onSubmit={save} className="brand-card mt-7 rounded-[2rem] p-5 sm:p-8">
        <div className="relative min-h-40 overflow-hidden rounded-[1.5rem] bg-[color:var(--site-bg-soft)]">
          {bannerUrl ? <Image src={bannerUrl} alt="" fill sizes="(max-width: 900px) 100vw, 900px" className="object-cover" /> : null}
          <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent" />
          <label className="absolute bottom-4 right-4 cursor-pointer rounded-xl bg-white px-4 py-2 text-sm font-semibold shadow">
            {uploading === 'banner' ? 'Envoi…' : 'Changer la bannière'}
            <input className="sr-only" type="file" disabled={busy || Boolean(uploading)} accept="image/jpeg,image/png,image/webp" onChange={(event) => void uploadImage('banner', event)} />
          </label>
        </div>

        <div className="-mt-10 ml-5 flex items-end gap-4">
          <div className="relative h-28 w-28 overflow-hidden rounded-full border-4 border-white bg-[color:var(--site-bg-soft)] shadow">
            {avatarUrl ? <Image src={avatarUrl} alt="Photo du profil artiste" fill sizes="112px" className="object-cover" /> : null}
          </div>
          <label className="mb-2 cursor-pointer rounded-xl border border-[color:var(--site-border)] bg-white px-4 py-2 text-sm font-semibold">
            {uploading === 'avatar' ? 'Envoi…' : 'Photo de profil'}
            <input className="sr-only" type="file" disabled={busy || Boolean(uploading)} accept="image/jpeg,image/png,image/webp" onChange={(event) => void uploadImage('avatar', event)} />
          </label>
        </div>

        <label className="mt-7 block text-sm font-medium text-[color:var(--site-heading)]">
          Nom d’artiste
          <input required minLength={2} maxLength={80} value={displayName} onChange={(event) => setDisplayName(event.target.value)}
            className="mt-1.5 w-full rounded-xl border border-[color:var(--site-border)] bg-white px-3 py-3" />
        </label>
        <section className="mt-8" aria-labelledby="portfolio-editor-title">
          <h2 id="portfolio-editor-title" className="font-display text-2xl text-[color:var(--site-heading)]">Biographie et portfolio</h2>
          <p className="mt-2 text-sm leading-6 text-[color:var(--site-muted)]">Organisez votre présentation avec des rubriques facultatives qui deviendront des titres sur votre page publique.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {PORTFOLIO_PROMPTS.map(({ title, prompt }) => <button type="button" key={title} disabled={busy || bio.length >= ARTIST_BIO_MAX || bio.split(/\r?\n/).some((line) => line.trim() === `## ${title}`)}
              className="rounded-xl border border-[color:var(--site-border)] bg-[color:var(--site-bg-soft)] p-3 text-left disabled:opacity-50"
              onClick={() => setBio((value) => appendPortfolioHeading(value, title))}>
              <span className="block text-sm font-semibold">+ {title}</span><span className="mt-1 block text-xs leading-5 text-[color:var(--site-muted)]">{prompt}</span>
            </button>)}
          </div>
          <label htmlFor="artist-bio" className="mt-5 block text-sm font-medium text-[color:var(--site-heading)]">Votre texte</label>
          <textarea id="artist-bio" aria-describedby="artist-bio-help" maxLength={ARTIST_BIO_MAX} value={bio} onChange={(event) => setBio(event.target.value)} rows={18}
            placeholder="Votre histoire, vos influences, vos idées, vos projets…"
            className="mt-1.5 min-h-80 w-full resize-y rounded-xl border border-[color:var(--site-border)] bg-white px-4 py-3 leading-7" />
          <p id="artist-bio-help" className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-[color:var(--site-muted)]"><span>Utilisez « ## Titre » sur une ligne pour créer une nouvelle rubrique.</span><span>{bio.trim() ? bio.trim().split(/\s+/).length : 0} mots · {bio.length.toLocaleString('fr-CA')} / {ARTIST_BIO_MAX.toLocaleString('fr-CA')} caractères</span></p>
        </section>
        <fieldset className="mt-7 rounded-2xl border border-[color:var(--site-border)] p-5">
          <legend className="px-2 font-semibold text-[color:var(--site-heading)]">Contacts et échanges</legend>
          <label className="block text-sm font-medium">Courriel de contact {contactByNowis || contactEmailPublic ? '(requis pour les options choisies)' : '(facultatif)'}
            <input type="email" required={contactByNowis || contactEmailPublic} maxLength={254} autoComplete="email" value={contactEmail} onChange={(event) => { setContactEmail(event.target.value); if (!event.target.value.trim()) setContactEmailPublic(false); }}
              aria-describedby="contact-email-help" className="mt-1.5 w-full rounded-xl border border-[color:var(--site-border)] bg-white px-3 py-3" />
          </label>
          <p id="contact-email-help" className="mt-2 text-sm leading-6 text-[color:var(--site-muted)]">Ce courriel reste privé par défaut. Vous pouvez échanger dans la messagerie sans rendre votre adresse publique.</p>
          <label className="mt-4 flex items-start gap-3 text-sm leading-6"><input type="checkbox" className="mt-1 h-4 w-4" checked={contactEmailPublic} disabled={!contactEmail.trim()} onChange={(event) => setContactEmailPublic(event.target.checked)} /><span>Afficher ce courriel sur ma page publique. Toute personne visitant la page pourra le consulter.</span></label>
          <label className="mt-4 flex items-start gap-3 text-sm leading-6"><input type="checkbox" className="mt-1 h-4 w-4" checked={allowMessages} onChange={(event) => setAllowMessages(event.target.checked)} /><span>Accepter les messages privés des membres, après modération.</span></label>
          <label className="mt-4 flex items-start gap-3 text-sm leading-6"><input type="checkbox" className="mt-1 h-4 w-4" checked={contactByNowis} onChange={(event) => setContactByNowis(event.target.checked)} /><span>J’accepte que l’équipe NOWIS me contacte au sujet de mes créations et de collaborations. Je peux retirer ce choix ici à tout moment.</span></label>
        </fieldset>
        {message ? <p role={isError ? 'alert' : 'status'} className={`mt-4 text-sm ${isError ? 'text-red-700' : 'text-[color:var(--site-accent-strong)]'}`}>{message}</p> : null}
        <button className="cta-primary mt-5" disabled={busy || Boolean(uploading)}>{busy ? 'Enregistrement…' : 'Enregistrer mon profil'}</button>
      </form>
    </section>
  );
}
