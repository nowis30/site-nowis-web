'use client';

import Link from 'next/link';
import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import { CommunityNavigation } from './CommunityNavigation';
import { appendPortfolioHeading, ARTIST_BIO_MAX, PORTFOLIO_PROMPTS } from '@/lib/artist-portfolio';
import { ARTWORK_MAX_SOURCE_BYTES, type ArtworkPurpose } from '@/lib/artist-artwork';
import { ArtistProfileArtwork } from './ArtistProfileArtwork';
import { ArtistArtworkCropper } from './ArtistArtworkCropper';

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
  const [cropDraft, setCropDraft] = useState<{ purpose: ArtworkPurpose; file: File } | null>(null);
  const [artworkNotice, setArtworkNotice] = useState('');
  const [artworkError, setArtworkError] = useState('');
  const [brokenImages, setBrokenImages] = useState<{ avatar?: boolean; banner?: boolean }>({});
  const [artworkChanged, setArtworkChanged] = useState(false);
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

  function selectImage(purpose: ArtworkPurpose, event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setArtworkError('');
    setArtworkNotice('');
    if (file.size > ARTWORK_MAX_SOURCE_BYTES) { setArtworkError('Choisissez une image de moins de 30 Mo.'); return; }
    if (!/^image\/(jpeg|png|webp|avif|heic|heif)$/i.test(file.type) && !(!file.type && /\.(jpg|jpeg|png|webp|avif|heic|heif)$/i.test(file.name))) {
      setArtworkError('Choisissez une photo JPG, PNG ou WebP.'); return;
    }
    setCropDraft({ purpose, file });
  }

  async function uploadCroppedImage(purpose: ArtworkPurpose, image: Blob) {
    setUploading(purpose);
    setArtworkNotice('');
    setArtworkError('');
    try {
      const response = await fetch(`/api/ai-music/artwork?purpose=${purpose}`, {
        method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: image,
      });
      const data = await response.json().catch(() => null) as { file?: { url: string }; message?: string } | null;
      if (!response.ok || !data?.file?.url) throw new Error(data?.message || 'Envoi impossible. Réessayez dans quelques instants.');
      // Verify that the uploaded image can be delivered before replacing the
      // existing picture in the profile draft.
      const preview = new window.Image();
      preview.src = data.file.url;
      try { await preview.decode(); } catch { throw new Error('L’image a été envoyée, mais elle est inaccessible. Votre image actuelle est conservée.'); }
      if (purpose === 'avatar') setAvatarUrl(data.file.url);
      else setBannerUrl(data.file.url);
      setBrokenImages((previous) => ({ ...previous, [purpose]: false }));
      setArtworkChanged(true);
      setCropDraft(null);
      setArtworkNotice('Image prête. Enregistrez votre profil pour publier le changement.');
    } finally {
      setUploading(null);
    }
  }

  function removeImage(purpose: ArtworkPurpose) {
    if (purpose === 'avatar') setAvatarUrl(null);
    else setBannerUrl(null);
    setBrokenImages((previous) => ({ ...previous, [purpose]: false }));
    setArtworkChanged(true);
    setArtworkNotice('Image retirée de l’aperçu. Enregistrez votre profil pour appliquer le changement.');
    setArtworkError('');
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || uploading || cropDraft) return;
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
      setArtworkChanged(false);
      setArtworkNotice(artworkChanged ? (data.profile.moderationStatus === 'REJECTED' ? 'Images enregistrées. Le profil reste masqué.' : 'Images enregistrées et publiées.') : '');
      setMessage(data.message || 'Profil enregistré.');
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
      <p className="mt-4 text-sm leading-6 text-[color:var(--site-muted)]">Votre présentation et vos images sont publiées dès l’enregistrement, sans approbation préalable.</p>
      {profile?.moderationStatus === 'PENDING' ? <p role="status" className="mt-4 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">Enregistrez votre profil pour le publier immédiatement, sans attendre de validation.</p> : null}
      {profile?.moderationStatus === 'REJECTED' ? <p role="status" className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Votre profil a été masqué par la modération. Vous pouvez modifier votre présentation, mais seule l’équipe NOWIS peut rétablir sa visibilité.</p> : null}

      <form onSubmit={save} className="brand-card mt-7 rounded-[2rem] p-5 sm:p-8">
        <section aria-labelledby="artwork-title">
          <h2 id="artwork-title" className="font-display text-2xl text-[color:var(--site-heading)]">Photo et bannière</h2>
          <p className="mt-1 text-sm leading-6 text-[color:var(--site-muted)]">Aperçu de votre page publique. Choisissez une image, puis ajustez son cadrage avant de l’utiliser.</p>
          <div className="mt-4 overflow-hidden rounded-2xl border border-[color:var(--site-border)]">
            <ArtistProfileArtwork name={displayName} avatarUrl={avatarUrl} bannerUrl={bannerUrl} onBroken={(purpose) => setBrokenImages((value) => ({ ...value, [purpose]: true }))} />
            <div className="px-4 pb-5 pt-2 sm:px-8"><p className="font-display text-2xl text-[color:var(--site-heading)] [overflow-wrap:anywhere]">{displayName || 'Votre nom d’artiste'}</p></div>
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {(['avatar', 'banner'] as const).map((purpose) => <div key={purpose} className="rounded-xl border border-[color:var(--site-border)] p-4">
              <p className="font-semibold text-[color:var(--site-heading)]">{purpose === 'avatar' ? 'Photo de profil' : 'Bannière'}</p>
              <p className="mt-1 text-xs text-[color:var(--site-muted)]">{purpose === 'avatar' ? 'Format carré, affiché en cercle' : 'Format panoramique 3:1, identique sur mobile et ordinateur'}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <label className={`cta-secondary cursor-pointer focus-within:ring-2 focus-within:ring-[color:var(--site-accent-strong)] ${busy || uploading || cropDraft ? 'pointer-events-none opacity-50' : ''}`}>
                  Choisir {purpose === 'avatar' ? 'une photo' : 'une bannière'}
                  <input aria-label={purpose === 'avatar' ? 'Choisir une photo' : 'Choisir une bannière'} className="sr-only" type="file" disabled={busy || Boolean(uploading) || Boolean(cropDraft)} accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif" onChange={(event) => selectImage(purpose, event)} />
                </label>
                {(purpose === 'avatar' ? avatarUrl : bannerUrl) ? <button type="button" className="cta-secondary" disabled={busy || Boolean(uploading) || Boolean(cropDraft)} onClick={() => removeImage(purpose)}>Retirer</button> : null}
              </div>
              {brokenImages[purpose] ? <p role="alert" className="mt-2 text-xs text-red-700">Cette image ne peut pas être affichée. Choisissez un nouveau fichier.</p> : null}
            </div>)}
          </div>
          {cropDraft ? <ArtistArtworkCropper key={cropDraft.purpose} purpose={cropDraft.purpose} file={cropDraft.file} busy={Boolean(uploading)} onCancel={() => setCropDraft(null)} onApply={(image) => uploadCroppedImage(cropDraft.purpose, image)} /> : null}
          {artworkError ? <p role="alert" className="mt-3 text-sm text-red-700">{artworkError}</p> : null}
          {artworkNotice ? <p role="status" className="mt-3 text-sm text-[color:var(--site-accent-strong)]">{artworkNotice}</p> : null}
          {artworkChanged && !cropDraft ? <button type="submit" className="cta-primary mt-4" disabled={busy || Boolean(uploading)}>{busy ? 'Enregistrement…' : 'Enregistrer les images et le profil'}</button> : null}
        </section>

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
        <button className="cta-primary mt-5" disabled={busy || Boolean(uploading) || Boolean(cropDraft)}>{busy ? 'Enregistrement…' : 'Enregistrer mon profil'}</button>
      </form>
    </section>
  );
}
