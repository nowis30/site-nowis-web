"use client";

import { useEffect, useRef, useState } from 'react';
import { reportResult } from './reportResult';
import Link from 'next/link';
import { ArrowLeft, House } from 'lucide-react';
import type { GameEntry } from './gameCatalog';
import { upgradeEmbeddedGame } from './gameUpgrades';

type GameDetailScreenProps = {
  game: GameEntry;
};

const sourceGameShell = (slug: string) => `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,viewport-fit=cover"><script src="/jeux/arcade-xr.js" data-game="${encodeURIComponent(slug)}"></script></head><body></body></html>`;
const VILLAGE_URL = process.env.NEXT_PUBLIC_VILLAGE_URL || 'https://village-ia.vercel.app';

export function GameDetailScreen({ game }: GameDetailScreenProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [isReady, setIsReady] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const initializedDocuments = useRef(new WeakSet<Document>());
  const allowMicrophone = game.slug === 'speak-number-guessing';

  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const previousHtmlOverflow = html.style.overflow;
    const previousBodyOverflow = body.style.overflow;
    const previousBodyOverscroll = body.style.overscrollBehavior;

    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    body.style.overscrollBehavior = 'none';

    return () => {
      html.style.overflow = previousHtmlOverflow;
      body.style.overflow = previousBodyOverflow;
      body.style.overscrollBehavior = previousBodyOverscroll;
    };
  }, []);

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    setIsReady(false);
    setLoadError(false);
    let finished = false;
    const timeout = window.setTimeout(() => {
      if (!finished) setLoadError(true);
    }, 10_000);
    const initialize = () => {
      try {
        const doc = iframe.contentDocument;
        const win = iframe.contentWindow;
        // The srcDoc load event can fire before React hydrates the page.
        if (!doc || !win || doc.URL !== 'about:srcdoc' || !doc.body || doc.readyState === 'loading') return;
        if (!initializedDocuments.current.has(doc)) {
          if (!upgradeEmbeddedGame(doc, win, game.slug)) throw new Error('Game initialization failed');
          doc.addEventListener('nowis:score', (event) => {
            if (iframeRef.current?.contentDocument === doc) reportResult(game.slug, (event as CustomEvent<number>).detail);
          });
          initializedDocuments.current.add(doc);
          doc.dispatchEvent(new Event('nowis:ready'));
        }
        finished = true;
        window.clearTimeout(timeout);
        setLoadError(false);
        setIsReady(true);
      } catch {
        finished = true;
        window.clearTimeout(timeout);
        setLoadError(true);
      }
    };
    iframe.addEventListener('load', initialize);
    initialize();
    return () => {
      iframe.removeEventListener('load', initialize);
      window.clearTimeout(timeout);
    };
  }, [game.slug, attempt]);

  return (
    <main className="fixed inset-0 z-[1000] h-[100dvh] w-screen overflow-hidden bg-black text-white">
      <iframe
        key={`${game.slug}-${attempt}`}
        ref={iframeRef}
        srcDoc={sourceGameShell(game.slug)}
        title={game.name}
        className="absolute inset-0 h-full w-full border-0 bg-black"
        allow={allowMicrophone ? 'xr-spatial-tracking; microphone' : 'xr-spatial-tracking'}
      />

      {!isReady ? (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-black px-6 text-center">
          {loadError ? (
            <div className="max-w-sm" role="alert">
              <p className="text-sm font-medium text-white/80">Le jeu n’a pas pu démarrer. Vous pouvez réessayer sans quitter cette page.</p>
              <button type="button" className="mt-5 rounded-xl bg-white px-6 py-3 font-semibold text-black" onClick={() => setAttempt((value) => value + 1)}>Réessayer le jeu</button>
            </div>
          ) : (
            <div className="h-9 w-9 animate-spin rounded-full border-4 border-white/20 border-t-white" aria-label="Chargement du jeu" />
          )}
        </div>
      ) : null}

      <Link
        href="/jeux"
        aria-label="Retour aux jeux"
        className="absolute left-[max(0.6rem,env(safe-area-inset-left))] top-[max(0.6rem,env(safe-area-inset-top))] z-20 inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-white/20 bg-black/55 px-3 text-white shadow-[0_8px_28px_rgba(0,0,0,0.45)] backdrop-blur-md transition active:scale-95 sm:min-h-12 sm:min-w-12"
      >
        <ArrowLeft size={22} strokeWidth={2.5} />
        <span className="sr-only">Retour aux jeux</span>
      </Link>

      <a
        href={VILLAGE_URL}
        aria-label="Retour au Village IA"
        className="absolute right-[max(0.6rem,env(safe-area-inset-right))] top-[max(0.6rem,env(safe-area-inset-top))] z-20 inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-emerald-200/30 bg-emerald-950/80 px-3.5 text-sm font-black text-emerald-50 shadow-[0_8px_28px_rgba(0,0,0,0.45)] backdrop-blur-md transition active:scale-95 sm:min-h-12 sm:px-4"
      >
        <House size={19} strokeWidth={2.5} aria-hidden="true" />
        <span>Village</span>
      </a>
    </main>
  );
}
