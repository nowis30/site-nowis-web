'use client';

import { memo, useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Play, Search, X } from 'lucide-react';
import { useRadio } from '@/components/radio/RadioProvider';
import { collection, mountFilm, sleeve, reliefHref } from '../../../public/vr/library.mjs';
import { films } from '../../../public/vr/cinema.js';
import styles from './Videotheque.module.css';

type Clip = { id: string; title: string; video: string; duration?: string; vr360?: string; stereo?: string; depth?: string };
const batch = 16;
const normalize = (s: string) => s.normalize('NFD').toLowerCase().replace(/œ/g, 'oe')
  .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');

async function read(url: string, signal: AbortSignal) {
  const response = await fetch(url, { cache: 'no-store', signal });
  if (!response.ok) throw new Error('Catalogue indisponible');
  return response.json();
}

const Cover = memo(function Cover({ clip }: { clip: Clip }) {
  return (
    <span className={styles.cover}>
      <img className={styles.still} src={sleeve(clip)} width={640} height={360} alt=""
        loading="lazy" decoding="async" onError={event => { event.currentTarget.hidden = true; }} />
      <span className={styles.play} aria-hidden="true"><Play size={15} fill="currentColor" /></span>
      {clip.duration && <span className={styles.time}>{clip.duration}</span>}
    </span>
  );
});

export function Videotheque() {
  const [clips, setClips] = useState<Clip[]>([]);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState('');
  const [alphabetical, setAlphabetical] = useState(false);
  const [limit, setLimit] = useState(batch);
  const [index, setIndex] = useState(0);
  const [mode, setMode] = useState<'2d' | '360'>('2d');
  const dialog = useRef<HTMLDialogElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const stop = useRef<(() => void) | null>(null);
  const radio = useRadio();

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    let live = true;
    Promise.all([read('/vr/clips.json', controller.signal), read('/api/vr/cinema', controller.signal)])
      .then(([catalog, { ids, extras = [], depths = {} }]) => {
        if (live) setClips(collection([...catalog.videos, ...extras], ids, films, depths));
      })
      .catch(() => { if (live) setError(true); })
      .finally(() => clearTimeout(timer));
    return () => { live = false; clearTimeout(timer); controller.abort(); };
  }, [attempt]);

  useEffect(() => () => { stop.current?.(); }, []);

  const key = normalize(query);
  const results = clips.filter(clip => normalize(clip.title).includes(key));
  if (alphabetical) results.sort((a, b) => a.title.localeCompare(b.title, 'fr-CA'));
  const count = results.length;

  function play(position: number, chosen: '2d' | '360' = '2d') {
    const clip = results[position];
    if (!clip || !host.current || !dialog.current) return;
    if (radio.playing || radio.loading) radio.toggle();
    stop.current?.();
    setIndex(position);
    setMode(clip.vr360 ? chosen : '2d');
    if (!dialog.current.open) dialog.current.showModal();
    stop.current = mountFilm(host.current, clip, clip.vr360 ? chosen : '2d');
  }

  return (
    <section className={styles.library} aria-labelledby="library-title">
      <div className={styles.header}>
        <div>
          <p className={styles.artist}>Nowis Morin</p>
          <h1 id="library-title">Vidéothèque</h1>
        </div>
        <div className={styles.tools}>
          <label className={styles.search}>
            <Search aria-hidden="true" size={20} />
            <input type="search" aria-label="Rechercher un titre" placeholder="Rechercher un titre"
              value={query} onChange={e => { setQuery(e.target.value); setLimit(batch); }} />
          </label>
          <button className={styles.sort} aria-pressed={alphabetical} aria-label="Trier de A à Z"
            onClick={() => { setAlphabetical(!alphabetical); setLimit(batch); }}>A à Z</button>
        </div>
      </div>
      {error ? (
        <p role="alert">Impossible de charger les vidéos.{' '}
          <button className={styles.sort} onClick={() => { setError(false); setAttempt(n => n + 1); }}>Réessayer</button>
        </p>
      ) : (
        <p className={styles.count} role="status">
          {!clips.length ? 'Chargement des vidéos…' : !count ? 'Aucun titre trouvé.' :
            count + (count === 1 ? ' vidéo' : ' vidéos') + (key ? ' sur ' + clips.length : '')}
        </p>
      )}
      <div className={styles.grid}>
        {results.slice(0, limit).map((clip, i) => (
          <button className={styles.clip} key={clip.id} onClick={() => play(i)}
            aria-label={'Lire « ' + clip.title + ' »'} aria-haspopup="dialog">
            <Cover clip={clip} />
            <strong>{clip.title}</strong>
          </button>
        ))}
      </div>
      {count > limit && (
        <button className={styles.more} onClick={() => setLimit(n => n + batch)}>
          Afficher plus de vidéos <ArrowRight size={18} aria-hidden="true" />
        </button>
      )}
      <dialog ref={dialog} className={styles.player} aria-labelledby="current-title"
        onClose={() => { stop.current?.(); stop.current = null; }}>
        <div className={styles.bar}>
          <h2 id="current-title" aria-live="polite">{results[index]?.title}</h2>
          <button aria-label="Fermer" onClick={() => dialog.current?.close()}><X size={24} /></button>
        </div>
        {(results[index]?.depth || results[index]?.stereo) && (
          <div className={styles.bar}>
            <a href={reliefHref(results[index].id)}>Voir en 3D relief dans le casque VR <ArrowRight size={16} aria-hidden="true" /></a>
          </div>
        )}
        {results[index]?.vr360 && (
          <div className={styles.bar} role="group" aria-label="Choisir la version">
            <button aria-pressed={mode === '360'} onClick={() => play(index, '360')}>
              Version VR 360
            </button>
            <button aria-pressed={mode === '2d'} onClick={() => play(index, '2d')}>
              Version 2D originale
            </button>
          </div>
        )}
        <div ref={host} className={styles.video} />
        <div className={styles.bar}>
          <button disabled={count < 2} onClick={() => play((index + count - 1) % count)}>
            <ChevronLeft size={18} aria-hidden="true" /> Précédente
          </button>
          <span>{index + 1} / {count}</span>
          <button disabled={count < 2} onClick={() => play((index + 1) % count)}>
            Suivante <ChevronRight size={18} aria-hidden="true" />
          </button>
        </div>
      </dialog>
    </section>
  );
}

