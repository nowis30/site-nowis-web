'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { CommunityMediaPlayer } from './CommunityMediaPlayer';
import { CommunityNavigation } from './CommunityNavigation';
import { StarRating, type RatingSummary } from './StarRating';
import { SONG_DESCRIPTION_MAX } from '@/lib/artist-portfolio';

type AiComment = {
  id: string;
  displayName: string;
  message: string;
  createdAt: string;
};

type AiMusicShare = {
  id: string;
  artistName: string;
  title: string;
  aiTool: string;
  genre: string | null;
  listenUrl: string;
  coverUrl: string | null;
  description: string | null;
  createdAt: string;
  artistProfile: { slug: string; displayName: string; avatarUrl: string | null } | null;
  likesCount: number;
  commentsCount: number;
  likedByMe: boolean;
  comments: AiComment[];
  averageRating: number | null;
  ratingsCount: number;
  myRating: number | null;
};

type MeResponse = {
  authenticated: boolean;
  user: { id: string; fullName: string } | null;
  profile: {
    id: string;
    slug: string;
    displayName: string;
    bio: string | null;
    avatarUrl: string | null;
    bannerUrl: string | null;
  } | null;
};

const AI_TOOLS = ['Suno', 'Udio', 'Kits AI', 'Stable Audio', 'AIVA', 'Boomy', 'Autre'];

function formatDate(value: string) {
  return new Intl.DateTimeFormat('fr-CA', { dateStyle: 'medium' }).format(new Date(value));
}

export function AiMusicCommunity({ initialSearch = '' }: { initialSearch?: string }) {
  const router = useRouter();
  const [shares, setShares] = useState<AiMusicShare[]>([]);
  const [me, setMe] = useState<MeResponse>({ authenticated: false, user: null, profile: null });
  const [loading, setLoading] = useState(true);
  const [accountLoading, setAccountLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [accountError, setAccountError] = useState('');
  const [page, setPage] = useState(1);
  const [nextPage, setNextPage] = useState<number | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [toolFilters, setToolFilters] = useState<string[]>(['Tous']);
  const [artistName, setArtistName] = useState('');
  const [title, setTitle] = useState('');
  const [aiTool, setAiTool] = useState('Suno');
  const [customTool, setCustomTool] = useState('');
  const [genre, setGenre] = useState('');
  const [listenUrl, setListenUrl] = useState('');
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [rightsConfirmed, setRightsConfirmed] = useState(false);
  const [website, setWebsite] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [filter, setFilter] = useState('Tous');
  const [search, setSearch] = useState(initialSearch);
  const [sort, setSort] = useState('recent');
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [socialBusy, setSocialBusy] = useState<string | null>(null);
  const [socialErrors, setSocialErrors] = useState<Record<string, string>>({});
  const [commentStatuses, setCommentStatuses] = useState<Record<string, string>>({});
  const scrolledToCreation = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    void fetch('/api/ai-music/me', { cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        const data = await response.json() as MeResponse & { message?: string };
        if (!response.ok) throw new Error(data.message || 'Impossible de charger votre espace membre.');
        setMe(data);
        setArtistName(data.profile?.displayName || data.user?.fullName || '');
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setAccountError(reason instanceof Error ? reason.message : 'Impossible de charger votre espace membre.');
      })
      .finally(() => { if (!controller.signal.aborted) setAccountLoading(false); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true);
      setLoadError(null);
      if (page === 1) setShares([]);
      const query = new URLSearchParams({ page: String(page), sort });
      if (search.trim()) query.set('q', search.trim());
      if (filter !== 'Tous') query.set('tool', filter);
      void fetch(`/api/ai-music/shares?${query}`, { cache: 'no-store', signal: controller.signal })
        .then(async (response) => {
          const data = await response.json() as { shares?: AiMusicShare[]; nextPage?: number | null; tools?: string[]; message?: string };
          if (!response.ok) throw new Error(data.message || 'Impossible de charger les créations.');
          if (controller.signal.aborted) return;
          const batch = data.shares || [];
          setShares((current) => page === 1 ? batch : [...new Map([...current, ...batch].map((share) => [share.id, share])).values()]);
          setNextPage(data.nextPage ?? null);
          setToolFilters(['Tous', ...Array.from(new Set(data.tools || [])).sort((a, b) => a.localeCompare(b, 'fr'))]);
        })
        .catch((reason: unknown) => {
          if (!controller.signal.aborted) setLoadError(reason instanceof Error ? reason.message : 'Impossible de charger les créations.');
        })
        .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }, page === 1 && search.trim() ? 250 : 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [filter, search, sort, page, refresh]);

  useEffect(() => {
    if (loading || scrolledToCreation.current) return;
    const id = window.location.hash.slice(1);
    const target = /^creation-[\w-]+$/.test(id) ? document.getElementById(id) : null;
    if (target) { target.scrollIntoView({ block: 'start' }); scrolledToCreation.current = true; }
  }, [loading]);

  const visibleShares = shares;

  function updateRating(id: string, rating: RatingSummary) {
    setShares((current) => current.map((share) => share.id === id ? { ...share, ...rating } : share));
  }

  async function uploadCover(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!me.authenticated) {
      router.push('/communaute-ia/compte');
      return;
    }

    setUploadingCover(true);
    setSubmitError(null);
    try {
      const presign = await fetch('/api/ai-music/upload-image/presign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileName: file.name, mimeType: file.type, size: file.size, purpose: 'song-cover' }),
      });
      const data = await presign.json().catch(() => null) as { uploadUrl?: string; file?: { url: string }; message?: string } | null;
      if (!presign.ok || !data?.uploadUrl || !data.file?.url) throw new Error(data?.message || 'Impossible de préparer la pochette.');
      const upload = await fetch(data.uploadUrl, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file });
      if (!upload.ok) throw new Error('Le téléversement de la pochette a échoué.');
      setCoverUrl(data.file.url);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Impossible d’envoyer la pochette.');
    } finally {
      setUploadingCover(false);
      event.target.value = '';
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setSubmitError(null);
    setSuccess(null);

    if (!rightsConfirmed) {
      setSubmitError('Confirmez que vous avez le droit de partager cette création.');
      return;
    }

    const resolvedTool = aiTool === 'Autre' ? customTool.trim() : aiTool;
    if (!resolvedTool) {
      setSubmitError('Indiquez l’outil IA utilisé.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/ai-music/shares', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          artistName,
          title,
          aiTool: resolvedTool,
          genre: genre.trim() || null,
          listenUrl,
          coverUrl,
          description: description.trim() || null,
          rightsConfirmed,
          website,
        }),
      });

      const data = await response.json().catch(() => null) as { pending?: boolean; message?: string } | null;
      if (!response.ok) throw new Error(data?.message || 'Publication impossible.');
      setTitle('');
      setGenre('');
      setListenUrl('');
      setCoverUrl(null);
      setDescription('');
      setRightsConfirmed(false);
      setWebsite('');
      setSuccess(data?.message || 'Votre création a été reçue. Elle sera visible après validation par la modération.');
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Publication impossible.');
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleLike(share: AiMusicShare) {
    if (socialBusy) return;
    if (!me.authenticated) {
      router.push('/communaute-ia/compte');
      return;
    }
    setSocialBusy(`like:${share.id}`);
    setSocialErrors((current) => ({ ...current, [share.id]: '' }));
    try {
      const response = await fetch(`/api/ai-music/shares/${share.id}/like`, { method: 'POST' });
      const data = await response.json().catch(() => null) as { liked?: boolean; likesCount?: number; message?: string } | null;
      if (!response.ok) throw new Error(data?.message || 'Action impossible.');
      setShares((current) => current.map((item) => item.id === share.id
        ? { ...item, likedByMe: Boolean(data?.liked), likesCount: data?.likesCount ?? item.likesCount }
        : item));
    } catch (error) {
      setSocialErrors((current) => ({ ...current, [share.id]: error instanceof Error ? error.message : 'Action impossible.' }));
    } finally {
      setSocialBusy(null);
    }
  }

  async function addComment(share: AiMusicShare) {
    if (socialBusy) return;
    if (!me.authenticated) {
      router.push('/communaute-ia/compte');
      return;
    }
    const message = (commentDrafts[share.id] || '').trim();
    if (!message) return;

    setSocialBusy(`comment:${share.id}`);
    setSocialErrors((current) => ({ ...current, [share.id]: '' }));
    setCommentStatuses((current) => ({ ...current, [share.id]: '' }));
    try {
      const response = await fetch(`/api/ai-music/shares/${share.id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
      });
      const data = await response.json().catch(() => null) as { pending?: boolean; message?: string } | null;
      if (!response.ok) throw new Error(data?.message || 'Commentaire impossible.');
      setCommentDrafts((current) => ({ ...current, [share.id]: '' }));
      setCommentStatuses((current) => ({ ...current, [share.id]: data?.message || 'Merci ! Votre commentaire sera visible après validation.' }));
    } catch (error) {
      setSocialErrors((current) => ({ ...current, [share.id]: error instanceof Error ? error.message : 'Commentaire impossible.' }));
    } finally {
      setSocialBusy(null);
    }
  }

  return (
    <>
      <section className="nm-section">
        <CommunityNavigation active="discover" />
        <div className="brand-card mt-6 flex flex-col gap-5 rounded-[1.75rem] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <p className="font-semibold text-[color:var(--site-heading)]">
              {me.authenticated ? `Bonjour ${me.profile?.displayName || me.user?.fullName || ''}` : 'Créez votre identité d’artiste'}
            </p>
            <p className="mt-1 text-sm leading-6 text-[color:var(--site-muted)]">
              {me.profile
                ? 'Vos prochaines chansons seront automatiquement regroupées sur votre page publique.'
                : me.authenticated
                  ? 'Ajoutez un nom d’artiste, une photo et une bannière pour obtenir votre page publique.'
                  : 'Rejoignez les créateurs : votre page artiste, vos chansons, vos échanges et vos coups de cœur.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            {me.profile ? <Link className="cta-secondary" href={`/communaute-ia/artiste/${me.profile.slug}`}>Ma page artiste</Link> : null}
            <Link className="cta-primary" href={me.authenticated ? '/communaute-ia/profil' : '/communaute-ia/compte'}>
              {me.authenticated ? 'Modifier mon profil ↗' : 'Rejoindre la communauté ↗'}
            </Link>
            <a className="cta-secondary" href="#publier">Partager une création</a>
          </div>
        </div>
        {accountError ? <p role="alert" className="mt-3 text-sm text-red-700">{accountError} Rechargez la page pour réessayer.</p> : null}
      </section>

      <section className="nm-section" aria-labelledby="community-list-title">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="nm-eyebrow">À découvrir</p>
            <h2 id="community-list-title" className="font-display text-3xl text-[color:var(--site-heading)] md:text-4xl">Les créations de la communauté</h2>
          </div>
          {toolFilters.length > 1 ? (
            <label className="text-sm font-medium text-[color:var(--site-heading)]">
              Filtrer par outil
              <select value={filter} onChange={(event) => { setFilter(event.target.value); setPage(1); setLoading(true); }}
                className="ml-2 rounded-xl border border-[color:var(--site-border)] bg-white px-3 py-2">
                {toolFilters.map((tool) => <option key={tool} value={tool}>{tool}</option>)}
              </select>
            </label>
          ) : null}
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-[1fr_auto]">
          <label className="text-sm font-medium">
            Rechercher dans toutes les créations
            <input type="search" value={search} maxLength={80} onChange={(event) => { setSearch(event.target.value); setPage(1); setLoading(true); }} placeholder="Titre, artiste ou style musical…"
              className="mt-2 min-h-11 w-full rounded-xl border border-[color:var(--site-border)] bg-white px-4 py-3" />
          </label>
          <label className="text-sm font-medium">
            Trier les créations
            <select value={sort} onChange={(event) => { setSort(event.target.value); setPage(1); setLoading(true); }} className="mt-2 min-h-11 w-full rounded-xl border border-[color:var(--site-border)] bg-white px-4 py-3">
              <option value="recent">Les plus récentes</option>
              <option value="rating">Les mieux notées</option>
            </select>
          </label>
        </div>
        {!loading && !loadError ? <p role="status" className="mt-4 text-sm text-[color:var(--site-muted)]">{visibleShares.length} création{visibleShares.length > 1 ? 's' : ''} affichée{visibleShares.length > 1 ? 's' : ''}</p> : null}
        {loading ? <p role="status" className="mt-8 text-[color:var(--site-muted)]">Chargement des créations…</p> : null}
        {loadError ? <div role="alert" className="mt-8 text-red-700"><p>{loadError}</p><button type="button" onClick={() => setRefresh((value) => value + 1)} className="mt-2 min-h-11 underline">Réessayer</button></div> : null}
        {!loading && !loadError && visibleShares.length === 0 ? (
          <div className="mt-8 rounded-[1.5rem] border border-dashed border-[color:var(--site-border)] bg-white/55 p-8 text-center">
            <p className="font-semibold text-[color:var(--site-heading)]">{search || filter !== 'Tous' ? 'Aucune création ne correspond à votre recherche.' : 'La scène attend ses premières créations.'}</p>
            <p className="mt-2 text-sm text-[color:var(--site-muted)]">{search || filter !== 'Tous' ? 'Essayez un autre titre, artiste ou style.' : 'Partagez votre univers et invitez les autres artistes à vous rejoindre.'}</p>
            {search || filter !== 'Tous' ? <button type="button" onClick={() => { setSearch(''); setFilter('Tous'); setPage(1); setLoading(true); }} className="cta-secondary mt-4">Effacer les filtres</button> : <a className="cta-primary mt-4" href="#publier">Partager une création</a>}
          </div>
        ) : null}

        <div className="mt-8 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {visibleShares.map((share) => (
            <article key={share.id} id={`creation-${share.id}`} className="brand-card flex h-full min-w-0 scroll-mt-24 flex-col overflow-hidden rounded-[1.75rem] [overflow-wrap:anywhere]">
              <div className="relative aspect-square bg-[color:var(--site-bg-soft)]">
                {share.coverUrl ? (
                  <Image src={share.coverUrl} alt={`Pochette de ${share.title}`} fill sizes="(max-width: 768px) 100vw, 33vw" className="object-cover" />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center bg-[radial-gradient(circle_at_top_left,rgba(184,111,61,.2),transparent_35%),linear-gradient(135deg,#f8efe5,#ead8c5)] text-6xl" aria-hidden="true">♪</div>
                )}
              </div>

              <div className="flex min-w-0 flex-1 flex-col p-5 sm:p-6">
                <div className="flex flex-wrap gap-2">
                  <span className="rounded-full bg-[color:var(--site-bg-soft)] px-3 py-1 text-xs font-semibold text-[color:var(--site-accent-strong)]">{share.aiTool}</span>
                  {share.genre ? <span className="rounded-full border border-[color:var(--site-border)] px-3 py-1 text-xs text-[color:var(--site-muted)]">{share.genre}</span> : null}
                </div>

                <h3 className="mt-4 font-display text-2xl text-[color:var(--site-heading)]">{share.title}</h3>
                {share.artistProfile ? (
                  <Link href={`/communaute-ia/artiste/${share.artistProfile.slug}`} className="mt-2 flex min-w-0 items-center gap-2 font-semibold text-[color:var(--site-accent-strong)]">
                    <span className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full bg-[color:var(--site-bg-soft)]">
                      {share.artistProfile.avatarUrl ? <Image src={share.artistProfile.avatarUrl} alt="" fill sizes="32px" className="object-cover" /> : null}
                    </span>
                    <span className="min-w-0 [overflow-wrap:anywhere]">{share.artistProfile.displayName} ↗</span>
                  </Link>
                ) : (
                  <p className="mt-1 text-sm font-semibold text-[color:var(--site-accent-strong)]">{share.artistName}</p>
                )}

                {share.description ? share.description.length > 300 ? <details className="mt-4 text-sm leading-6 text-[color:var(--site-muted)]"><summary className="cursor-pointer font-medium">L’histoire de cette création</summary><p className="mt-2 whitespace-pre-wrap [overflow-wrap:anywhere]">{share.description}</p></details> : <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-[color:var(--site-muted)]">{share.description}</p> : null}

                <CommunityMediaPlayer url={share.listenUrl} title={share.title} />
                <StarRating endpoint={`/api/ai-music/shares/${share.id}/rating`} label="Votre avis sur cette création"
                  initial={{ averageRating: share.averageRating ?? null, ratingsCount: share.ratingsCount ?? 0, myRating: share.myRating ?? null }}
                  onChange={(value) => updateRating(share.id, value)} />

                <div className="mt-4 flex items-center gap-3 border-t border-[color:var(--site-border)] pt-4">
                  <button type="button" onClick={() => void toggleLike(share)} disabled={Boolean(socialBusy)}
                    aria-pressed={share.likedByMe}
                    aria-label={`${share.likedByMe ? 'Retirer des coups de cœur' : 'Ajouter aux coups de cœur'} : ${share.title}`}
                    className={`min-h-10 rounded-full border px-4 text-sm font-semibold ${share.likedByMe ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-[color:var(--site-border)] bg-white'}`}>
                    {share.likedByMe ? '❤️' : '♡'} {share.likesCount}
                  </button>
                  <span className="text-sm text-[color:var(--site-muted)]">💬 {share.commentsCount}</span>
                  <span className="ml-auto text-xs text-[color:var(--site-muted)]">{formatDate(share.createdAt)}</span>
                </div>

                {share.comments.length ? (
                  <div className="mt-4 space-y-3 rounded-xl bg-[color:var(--site-bg-soft)] p-4">
                    {share.comments.map((comment) => (
                      <div key={comment.id}>
                        <p className="text-xs font-semibold text-[color:var(--site-heading)]">{comment.displayName}</p>
                        <p className="mt-1 text-sm leading-5 text-[color:var(--site-muted)]">{comment.message}</p>
                      </div>
                    ))}
                  </div>
                ) : null}

                <form onSubmit={(event) => { event.preventDefault(); void addComment(share); }} className="mt-4 flex gap-2">
                  <input value={commentDrafts[share.id] || ''} onChange={(event) => setCommentDrafts((current) => ({ ...current, [share.id]: event.target.value }))}
                    aria-label={`Commentaire sur ${share.title}`}
                    maxLength={500} placeholder={me.authenticated ? 'Écrire un commentaire…' : 'Connectez-vous pour commenter'}
                    className="min-w-0 flex-1 rounded-xl border border-[color:var(--site-border)] bg-white px-3 py-2 text-sm" />
                  <button type="submit" disabled={Boolean(socialBusy)} className="cta-primary min-h-11 px-4 py-2 text-sm">Envoyer</button>
                </form>
                <p className="mt-2 text-xs text-[color:var(--site-muted)]">Félicitations ou avis constructif : chaque commentaire est vérifié avant publication.</p>
                {commentStatuses[share.id] ? <p role="status" className="mt-2 text-sm text-emerald-800">{commentStatuses[share.id]}</p> : null}
                {socialErrors[share.id] ? <p role="alert" className="mt-2 text-sm text-red-700">{socialErrors[share.id]}</p> : null}
              </div>
            </article>
          ))}
        </div>
        {nextPage && !loadError ? <div className="mt-8 text-center"><button type="button" disabled={loading} onClick={() => { setLoading(true); setPage(nextPage); }} className="cta-secondary disabled:opacity-60">{loading ? 'Chargement…' : 'Afficher plus de créations'}</button></div> : null}
      </section>

      <section id="publier" className="nm-section scroll-mt-24 grid gap-8 lg:grid-cols-[0.9fr_1.1fr]" aria-labelledby="share-ai-song-title">
        <div>
          <p className="nm-eyebrow">Publier une création</p>
          <h2 id="share-ai-song-title" className="font-display text-3xl text-[color:var(--site-heading)] md:text-4xl">Ajoutez votre chanson</h2>
          <p className="mt-4 max-w-2xl text-base leading-8 text-[color:var(--site-muted)]">
            Partagez un lien Suno, Udio, YouTube, SoundCloud, Spotify ou un fichier audio public. Votre création sera regroupée sur votre page d’artiste après validation.
          </p>
          <div className="mt-6 rounded-[1.5rem] border border-[color:var(--site-border)] bg-[color:var(--site-bg-soft)] p-5">
            <p className="font-semibold text-[color:var(--site-heading)]">Avant de publier</p>
            <p className="mt-2 text-sm leading-6 text-[color:var(--site-muted)]">
              Publiez seulement une création que vous avez le droit de rendre publique. Évitez d’utiliser le nom, la voix ou le matériel protégé d’une autre personne sans autorisation.
            </p>
            <Link href="/communaute-ia/charte" className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold underline">Lire la charte de la communauté</Link>
          </div>
        </div>

        {accountError ? (
          <div className="brand-card rounded-[2rem] p-6"><p role="alert">{accountError}</p><button type="button" className="cta-secondary mt-4" onClick={() => window.location.reload()}>Recharger mon espace</button></div>
        ) : !accountLoading && !me.authenticated ? (
          <div className="brand-card rounded-[2rem] p-6 sm:p-8">
            <h3 className="font-display text-2xl">Votre musique mérite une page à vous.</h3>
            <p className="mt-4 leading-7 text-[color:var(--site-muted)]">Rejoignez la communauté avec votre courriel, créez votre profil artiste, puis partagez vos créations.</p>
            <Link className="cta-primary mt-5" href="/communaute-ia/compte">Créer mon compte ou me connecter</Link>
          </div>
        ) : !accountLoading && !me.profile ? (
          <div className="brand-card rounded-[2rem] p-6 sm:p-8">
            <h3 className="font-display text-2xl">Présentez-vous à la communauté.</h3>
            <p className="mt-4 leading-7 text-[color:var(--site-muted)]">Créez d’abord votre profil pour que chaque chanson mène à votre page d’artiste.</p>
            <Link className="cta-primary mt-5" href="/communaute-ia/profil">Créer ma page artiste</Link>
          </div>
        ) : accountLoading ? <p role="status">Chargement de votre espace…</p> : (
        <form onSubmit={handleSubmit} className="brand-card rounded-[2rem] p-5 sm:p-7">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium text-[color:var(--site-heading)]">
              Nom d’artiste ou pseudo
              <input required value={artistName} onChange={(event) => setArtistName(event.target.value)} maxLength={80}
                readOnly={Boolean(me.profile)}
                placeholder="Ex. DJ Marco"
                className="mt-1.5 w-full rounded-xl border border-[color:var(--site-border)] bg-white px-3 py-3 text-[color:var(--site-heading)] read-only:bg-[color:var(--site-bg-soft)]" />
            </label>
            <label className="text-sm font-medium text-[color:var(--site-heading)]">
              Titre
              <input required value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120}
                placeholder="Titre de la chanson"
                className="mt-1.5 w-full rounded-xl border border-[color:var(--site-border)] bg-white px-3 py-3 text-[color:var(--site-heading)]" />
            </label>
            <label className="text-sm font-medium text-[color:var(--site-heading)]">
              Outil IA
              <select value={aiTool} onChange={(event) => setAiTool(event.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[color:var(--site-border)] bg-white px-3 py-3 text-[color:var(--site-heading)]">
                {AI_TOOLS.map((tool) => <option key={tool} value={tool}>{tool}</option>)}
              </select>
            </label>
            <label className="text-sm font-medium text-[color:var(--site-heading)]">
              Style / genre
              <input value={genre} onChange={(event) => setGenre(event.target.value)} maxLength={80}
                placeholder="Rock, country, rap..."
                className="mt-1.5 w-full rounded-xl border border-[color:var(--site-border)] bg-white px-3 py-3 text-[color:var(--site-heading)]" />
            </label>
          </div>

          {aiTool === 'Autre' ? (
            <label className="mt-4 block text-sm font-medium text-[color:var(--site-heading)]">
              Nom de l’outil
              <input required value={customTool} onChange={(event) => setCustomTool(event.target.value)} maxLength={80}
                className="mt-1.5 w-full rounded-xl border border-[color:var(--site-border)] bg-white px-3 py-3" />
            </label>
          ) : null}

          <label className="mt-4 block text-sm font-medium text-[color:var(--site-heading)]">
            Lien d’écoute
            <input required type="url" inputMode="url" value={listenUrl} onChange={(event) => setListenUrl(event.target.value)}
              maxLength={1000} placeholder="https://..."
              className="mt-1.5 w-full rounded-xl border border-[color:var(--site-border)] bg-white px-3 py-3 text-[color:var(--site-heading)]" />
          </label>

          {me.authenticated ? (
            <div className="mt-4">
              <p className="text-sm font-medium text-[color:var(--site-heading)]">Pochette de la chanson (optionnelle)</p>
              <div className="mt-2 flex items-center gap-4">
                <div className="relative h-24 w-24 overflow-hidden rounded-xl bg-[color:var(--site-bg-soft)]">
                  {coverUrl ? <Image src={coverUrl} alt="Aperçu de la pochette" fill sizes="96px" className="object-cover" /> : <span className="flex h-full items-center justify-center text-3xl" aria-hidden="true">♪</span>}
                </div>
                <label className="cursor-pointer rounded-xl border border-[color:var(--site-border)] bg-white px-4 py-2 text-sm font-semibold">
                  {uploadingCover ? 'Envoi…' : coverUrl ? 'Changer la pochette' : 'Ajouter une pochette'}
                  <input className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => void uploadCover(event)} />
                </label>
              </div>
            </div>
          ) : (
            <p className="mt-4 text-sm text-[color:var(--site-muted)]">
              <Link className="nm-text-link" href="/communaute-ia/compte">Connectez-vous</Link> pour ajouter une pochette et créer votre page d’artiste.
            </p>
          )}

          <label className="mt-4 block text-sm font-medium text-[color:var(--site-heading)]">
            L’histoire et le concept de la chanson
            <textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={SONG_DESCRIPTION_MAX} rows={6}
              placeholder="Comment elle a été créée, ce qu’elle raconte..."
              className="mt-1.5 min-h-28 w-full rounded-xl border border-[color:var(--site-border)] bg-white px-3 py-3 text-[color:var(--site-heading)]" />
            <span className="mt-1 block text-xs text-[color:var(--site-muted)]">{description.length} / {SONG_DESCRIPTION_MAX.toLocaleString('fr-CA')} caractères</span>
          </label>

          <label className="mt-4 flex items-start gap-3 rounded-xl border border-[color:var(--site-border)] bg-white/70 p-4 text-sm text-[color:var(--site-text)]">
            <input type="checkbox" checked={rightsConfirmed} onChange={(event) => setRightsConfirmed(event.target.checked)} className="mt-1" />
            <span>Je confirme que j’ai le droit de partager publiquement cette création et le lien fourni.</span>
          </label>

          <label className="hidden" aria-hidden="true">Site web<input tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} /></label>
          <p className="mt-4 text-xs leading-5 text-[color:var(--site-muted)]">Les créations et les commentaires sont vérifiés avant publication. Un avis critique est bienvenu s’il reste respectueux.</p>
          {submitError ? <p role="alert" className="mt-4 text-sm text-red-700">{submitError}</p> : null}
          {success ? <p role="status" className="mt-4 text-sm text-emerald-700">{success}</p> : null}
          <button type="submit" disabled={submitting || uploadingCover} className="cta-primary mt-5 w-full justify-center disabled:opacity-60">
            {submitting ? 'Envoi…' : 'Soumettre ma création'}
          </button>
        </form>)}
      </section>

    </>
  );
}
