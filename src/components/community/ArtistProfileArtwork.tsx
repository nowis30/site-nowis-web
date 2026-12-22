'use client';

import Image from 'next/image';
import { useState } from 'react';

function ArtworkImage({ src, alt, sizes, priority, onBroken }: { src: string; alt: string; sizes: string; priority?: boolean; onBroken?: () => void }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return <Image src={src} alt={alt} fill priority={priority} sizes={sizes} className="object-cover" onError={() => { setFailed(true); onBroken?.(); }} />;
}

export function ArtistProfileArtwork({ name, avatarUrl, bannerUrl, priority = false, onBroken }: {
  name: string; avatarUrl: string | null; bannerUrl: string | null; priority?: boolean; onBroken?: (purpose: 'avatar' | 'banner') => void;
}) {
  return <div className="relative pb-10 sm:pb-14">
    <div data-testid="artist-banner-frame" className="relative aspect-[3/1] overflow-hidden bg-[radial-gradient(circle_at_20%_20%,rgba(184,111,61,.25),transparent_45%),linear-gradient(135deg,#f6eadc,#ead5bc)]">
      {bannerUrl ? <ArtworkImage key={bannerUrl} src={bannerUrl} alt="" priority={priority} sizes="(max-width: 1100px) 100vw, 1100px" onBroken={() => onBroken?.('banner')} /> : null}
    </div>
    <div className="absolute bottom-0 left-4 z-10 h-20 w-20 shrink-0 overflow-hidden rounded-full border-4 border-white bg-[color:var(--site-bg-soft)] shadow-lg sm:left-8 sm:h-28 sm:w-28">
      <div aria-hidden="true" className="absolute inset-0 flex items-center justify-center text-3xl font-bold text-[color:var(--site-accent-strong)]">{name.trim().slice(0, 1).toUpperCase() || '?'}</div>
      {avatarUrl ? <ArtworkImage key={avatarUrl} src={avatarUrl} alt={`Photo de ${name || 'profil'}`} sizes="(max-width: 640px) 80px, 112px" onBroken={() => onBroken?.('avatar')} /> : null}
    </div>
  </div>;
}
