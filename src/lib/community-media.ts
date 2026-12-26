export type CommunityMedia = {
  url: string;
  provider: string;
  kind: 'audio' | 'video' | 'youtube' | 'spotify' | 'soundcloud' | 'external';
  embedUrl?: string;
};

/** Construct embeds ourselves; never accept arbitrary iframe URLs or HTML. */
export function getCommunityMedia(value: string): CommunityMedia | null {
  let url: URL;
  try { url = new URL(value); } catch { return null; }
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  if (url.protocol !== 'https:' || url.username || url.password || url.port
    || !host.includes('.') || host === 'localhost' || /\.(?:local|localhost|internal|test)$/.test(host)
    || host.startsWith('[') || /^\d+\.\d+\.\d+\.\d+$/.test(host)) return null;

  const domain = host.replace(/^www\./, '');
  const names: Record<string, string> = {
    'suno.com': 'Suno', 'suno.ai': 'Suno', 'udio.com': 'Udio', 'music.apple.com': 'Apple Music',
    'music.youtube.com': 'YouTube Music', 'youtube.com': 'YouTube', 'open.spotify.com': 'Spotify',
    'spotify.link': 'Spotify', 'spotify.app.link': 'Spotify', 'on.soundcloud.com': 'SoundCloud',
    'deezer.com': 'Deezer', 'tidal.com': 'TIDAL', 'music.amazon.com': 'Amazon Music',
  };
  const external: CommunityMedia = { kind: 'external', url: url.href, provider: names[domain] || domain };
  if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be', 'www.youtube-nocookie.com'].includes(host)) {
    const parts = url.pathname.split('/').filter(Boolean);
    const id = host === 'youtu.be' ? parts[0]
      : url.pathname === '/watch' ? url.searchParams.get('v')
        : ['shorts', 'live', 'embed'].includes(parts[0]) ? parts[1] : null;
    if (!id || !/^[\w-]{11}$/.test(id)) return external;
    return { ...external, kind: 'youtube', provider: names[domain] || 'YouTube', embedUrl: `https://www.youtube-nocookie.com/embed/${id}?rel=0&playsinline=1` };
  }
  if (host === 'open.spotify.com') {
    const match = url.pathname.match(/^\/(?:intl-[a-z]{2}\/)?track\/([A-Za-z0-9]{22})\/?$/);
    if (!match) return external;
    return { ...external, kind: 'spotify', provider: 'Spotify', embedUrl: `https://open.spotify.com/embed/track/${match[1]}` };
  }
  if (host === 'soundcloud.com' || host === 'www.soundcloud.com') {
    const path = url.pathname.replace(/\/$/, '');
    if (!/^\/[a-zA-Z0-9_-]+\/(?:sets\/)?[a-zA-Z0-9_-]+$/.test(path)) return external;
    const source = `https://soundcloud.com${path}`;
    return { ...external, kind: 'soundcloud', provider: 'SoundCloud', embedUrl: `https://w.soundcloud.com/player/?url=${encodeURIComponent(source)}&auto_play=false&hide_related=true&show_comments=false` };
  }
  if (/\.(?:mp3|m4a|wav|ogg|opus|flac|aac)$/i.test(url.pathname)) return { ...external, kind: 'audio' };
  if (/\.(?:mp4|webm)$/i.test(url.pathname)) return { ...external, kind: 'video' };
  return external;
}

export const MAX_LISTEN_LINKS = 20;
export const MAX_LINK_LENGTH = 2048;

// Store one validated URL per line in the existing text column. A legacy
// single URL keeps its original representation. Always expose a primary URL.
export function listeningLinks(stored: string) {
  const listenUrls = [...new Set(stored.split(/\r?\n/).map(link => link.trim()).filter(Boolean))];
  return { listenUrl: listenUrls[0] ?? '', listenUrls };
}
