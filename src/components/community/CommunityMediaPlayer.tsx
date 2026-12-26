'use client';

import { useEffect, useId, useState } from 'react';
import { getCommunityMedia } from '@/lib/community-media';

const PLAYER_EVENT = 'nowis:community-player';

export function CommunityMediaPlayer({ url, urls, title }: { url: string; urls?: string[]; title: string }) {
  const sources = (urls ?? [url]).map(getCommunityMedia).filter(media => media !== null);
  const primary = sources.find(media => media.kind !== 'external') ?? sources[0];
  if (!primary) return <p className="mt-4 text-sm">Ce lien d’écoute n’est pas disponible.</p>;
  return <>
    <MediaPlayer key={primary.url} url={primary.url} title={title} />
    {sources.length > 1 ? <div className="mt-2 flex flex-wrap gap-2">
      {sources.filter(media => media.url !== primary.url).map(media =>
        <a key={media.url} href={media.url} target="_blank" rel="noopener noreferrer nofollow"
          className="inline-flex min-h-11 items-center rounded-full border border-[color:var(--site-border)] px-4 text-sm font-semibold text-[color:var(--site-accent-strong)]">
          {media.provider} ↗
        </a>)}
    </div> : null}
  </>;
}

function MediaPlayer({ url, title }: { url: string; title: string }) {
  const media = getCommunityMedia(url);
  const playerId = useId();
  const [active, setActive] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!active) return;
    function stopOtherPlayer(event: Event) {
      if ((event as CustomEvent<string>).detail !== playerId) setActive(false);
    }
    window.addEventListener(PLAYER_EVENT, stopOtherPlayer);
    return () => window.removeEventListener(PLAYER_EVENT, stopOtherPlayer);
  }, [active, playerId]);

  if (!media) return <p className="mt-4 text-sm text-[color:var(--site-muted)]">Ce lien d’écoute n’est pas disponible.</p>;

  function activate() {
    window.dispatchEvent(new CustomEvent(PLAYER_EVENT, { detail: playerId }));
    setFailed(false);
    setActive(true);
  }

  return (
    <div className="mt-5 space-y-3">
      {media.kind !== 'external' ? (
        active ? (
          <div className="overflow-x-auto rounded-xl border border-[color:var(--site-border)] bg-white">
            {media.kind === 'audio' ? (
              <audio aria-label={`Écouter ${title}`} controls preload="metadata" src={media.url} onError={() => setFailed(true)} className="w-full" />
            ) : media.kind === 'video' ? (
              <video aria-label={`Regarder ${title}`} controls playsInline preload="metadata" src={media.url} onError={() => setFailed(true)} className="aspect-video w-full bg-black" />
            ) : (
              <iframe title={`${title} — lecteur ${media.provider}`} src={media.embedUrl}
                className={`w-full border-0 ${media.kind === 'youtube' ? 'aspect-video min-h-[200px]' : media.kind === 'spotify' ? 'h-[166px] min-w-[280px]' : 'h-[166px]'}`}
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin" onError={() => setFailed(true)} />
            )}
            <button type="button" onClick={() => setActive(false)} className="min-h-11 w-full px-3 text-sm underline">Fermer le lecteur</button>
          </div>
        ) : (
          <div className="rounded-xl border border-[color:var(--site-border)] bg-[color:var(--site-bg-soft)] p-4">
            <button type="button" onClick={activate} className="cta-primary min-h-11 w-full justify-center" aria-label={`Lire ${title} ici`}>▶ Lire ici</button>
            <p className="mt-2 text-xs leading-5 text-[color:var(--site-muted)]">Le lecteur de {media.provider} se charge à votre demande.</p>
          </div>
        )
      ) : (
        <p className="text-sm text-[color:var(--site-muted)]">L’écoute de cette création se fait sur {media.provider}.</p>
      )}
      {failed ? <p role="alert" className="text-sm text-red-700">La lecture a échoué. Vous pouvez ouvrir le lien d’origine.</p> : null}
      <a href={media.url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">
        Ouvrir sur {media.provider} ↗
      </a>
    </div>
  );
}
