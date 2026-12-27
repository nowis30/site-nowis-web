'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useCookieConsent } from '@/components/privacy/useCookieConsent';
import { isPrivatePagePath } from '@/lib/private-page-path';
import type { SiteAudienceSnapshot as Audience } from '@/lib/site-audience-core';
import { readCookieConsent } from '@/lib/cookie-consent';

const SESSION_KEY = 'nowis_site_audience_session_v1';
const ID_LIFETIME_MS = 180 * 86_400_000;
const REFRESH_MS = 60 * 1000;
const REQUEST_TIMEOUT_MS = 12 * 1000;
const SESSION_LOCK = 'nowis-site-audience-session';
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const numberFormat = new Intl.NumberFormat('fr-CA');
const dateFormat = new Intl.DateTimeFormat('fr-CA', { dateStyle: 'medium', timeZone: 'America/Toronto' });

type CounterState =
  | { status: 'loading'; audience: null }
  | { status: 'available'; audience: Audience }
  | { status: 'unavailable'; audience: null };

function parseAudience(value: unknown): Audience | null {
  if (!value || typeof value !== 'object') return null;
  const item = value as Partial<Audience>;
  if (typeof item.totalVisits !== 'number' || !Number.isSafeInteger(item.totalVisits) || item.totalVisits < 0
    || ![item.uniqueVisitors, item.todayVisits, item.todayVisitors, item.todayReturning].every(n => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0)
    || typeof item.uniqueSince !== 'string' || !Number.isFinite(Date.parse(item.uniqueSince))
    || typeof item.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(item.day)
    || typeof item.online !== 'number' || !Number.isSafeInteger(item.online) || item.online < 0
    || typeof item.startedAt !== 'string' || !Number.isFinite(Date.parse(item.startedAt))
    || item.windowSeconds !== 180 || !['site', 'local', 'preview'].includes(item.scope || '')) return null;
  return item as Audience;
}

function clearAudienceSession() {
  try { window.localStorage.removeItem(SESSION_KEY); } catch { /* Optional audience storage. */ }
}

async function fetchAudience(signal: AbortSignal, sessionId?: string): Promise<Audience> {
  const request = new AbortController();
  const abort = () => request.abort();
  signal.addEventListener('abort', abort, { once: true });
  if (signal.aborted) abort();
  const timeout = window.setTimeout(abort, REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch('/api/site-audience', {
      referrerPolicy: 'no-referrer', method: sessionId ? 'POST' : 'GET', cache: 'no-store', signal: request.signal,
      ...(sessionId ? {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, analyticsConsent: true }),
      } : {}),
    });
    if (!response.ok) throw new Error('Audience unavailable');
    const audience = parseAudience(await response.json());
    if (!audience) throw new Error('Invalid audience response');
    return audience;
  } finally {
    window.clearTimeout(timeout);
    signal.removeEventListener('abort', abort);
  }
}

async function activeSessionId(signal: AbortSignal): Promise<string | null> {
  const readOrCreate = (allowCreation: boolean) => {
    if (signal.aborted || !readCookieConsent()?.siteAudience || document.visibilityState !== 'visible') return null;
    try {
      const now = Date.now();
      const raw = window.localStorage.getItem(SESSION_KEY);
      let saved: { sessionId?: unknown; issuedAt?: unknown } | null = null;
      try { saved = raw ? JSON.parse(raw) : null; } catch { /* Replace malformed optional storage. */ }
      const recent = typeof saved?.issuedAt === 'number' && Number.isFinite(saved.issuedAt)
        && saved.issuedAt <= now && now - saved.issuedAt < ID_LIFETIME_MS;
      const existingId = recent && typeof saved?.sessionId === 'string' && uuidPattern.test(saved.sessionId)
        ? saved.sessionId : null;
      // A browser without cross-tab locking may reuse an existing session,
      // but must not race another tab to create two visits.
      if (!existingId && !allowCreation) return null;
      const sessionId = existingId ?? window.crypto.randomUUID();
      if (!existingId) window.localStorage.setItem(SESSION_KEY, JSON.stringify({ sessionId, issuedAt: now }));
      return sessionId;
    } catch {
      // Without usable shared storage, do not create a different visit per tab.
      return null;
    }
  };
  if (navigator.locks?.request) {
    return navigator.locks.request(SESSION_LOCK, { mode: 'exclusive', signal }, () => readOrCreate(true));
  }
  return readOrCreate(false);
}

export function VisitorCounters({ silent = false }: { silent?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();
  const consent = useCookieConsent();
  const descriptionId = useId();
  const [state, setState] = useState<CounterState>({ status: 'loading', audience: null });
  const publicPage = !!pathname && !isPrivatePagePath(pathname);
  const analyticsAllowed = consent?.siteAudience === true;

  // One refresh loop chooses GET or POST, so an older aggregate response cannot
  // replace a newer heartbeat result or its availability state.
  useEffect(() => {
    if (!publicPage) return;
    if (!analyticsAllowed) {
      // The hook initially returns null. Preserve an existing consented session
      // until hydration reads it; clear a refused, missing or expired choice.
      if (!readCookieConsent()?.siteAudience) clearAudienceSession();
    }
    const controller = new AbortController();
    let pending = false;
    const refresh = async () => {
      if (pending || controller.signal.aborted || document.visibilityState !== 'visible') return;
      pending = true;
      try {
        let sessionId: string | null = null;
        if (analyticsAllowed && publicPage && readCookieConsent()?.siteAudience) {
          sessionId = await activeSessionId(controller.signal);
        }
        if (controller.signal.aborted || document.visibilityState !== 'visible') return;
        // Consent can change while the cross-tab session lock is pending.
        if (!readCookieConsent()?.siteAudience) sessionId = null;
        // GET remains available without consent or usable shared session storage.
        if (silent && !sessionId) return;
        const audience = await fetchAudience(controller.signal, sessionId ?? undefined);
        if (!controller.signal.aborted) setState({ status: 'available', audience });
      } catch {
        if (!controller.signal.aborted) setState({ status: 'unavailable', audience: null });
      } finally { pending = false; }
    };
    const visible = () => { if (document.visibilityState === 'visible') void refresh(); };
    void refresh();
    const timer = window.setInterval(() => { void refresh(); }, REFRESH_MS);
    document.addEventListener('visibilitychange', visible);
    return () => {
      controller.abort(); window.clearInterval(timer);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [analyticsAllowed, publicPage, pathname, silent]);

  if (!publicPage || silent) return null;
  const a = state.audience;
  const fmt = (n: number) => numberFormat.format(n);
  const date = (iso: string) => dateFormat.format(new Date(iso));
  return <div className="nm-visitor-counters">
    <button type="button" className="nm-count-summary" aria-haspopup="dialog"
      aria-busy={state.status === 'loading'} onClick={() => dialog.current?.showModal()}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 19V9m8 10V4m8 15v-6" /></svg>
      {a && a.scope !== 'site' && <span>{a.scope === 'local' ? 'Local' : 'Aperçu'}</span>}
      <span>Visites cumulées <strong>{a ? fmt(a.totalVisits) : '—'}</strong></span>
      {a ? <span>Visiteurs uniques <strong>{fmt(a.uniqueVisitors)}</strong></span>
        : <span>{state.status === 'loading' ? 'Chargement…' : 'Indisponible'}</span>}
      <span aria-hidden="true">›</span><span className="sr-only">Voir la fréquentation du jour</span>
    </button>
    <dialog ref={dialog} className="nm-count-dialog" aria-labelledby={descriptionId}>
      <form method="dialog"><button type="submit" aria-label="Fermer les statistiques">×</button></form>
      <h2 id={descriptionId}>Fréquentation de NOWIS</h2>
      {a ? <>
        <dl>
          <div><dt>Visites cumulées<small>Depuis le {date(a.startedAt)}, hors interruptions</small></dt><dd>{fmt(a.totalVisits)}</dd></div>
          <div><dt>Visiteurs uniques<small>Depuis le {date(a.uniqueSince)}</small></dt><dd>{fmt(a.uniqueVisitors)}</dd></div>
        </dl>
        <h3>Aujourd’hui · {date(a.day + 'T12:00:00Z')}</h3>
        <dl>
          <div><dt>Visiteurs uniques</dt><dd>{fmt(a.todayVisitors)}</dd></div>
          <div><dt>Passages</dt><dd>{fmt(a.todayVisits)}</dd></div>
          <div><dt>Visiteurs revenus au moins une fois</dt><dd>{fmt(a.todayReturning)}</dd></div>
        </dl>
        <p>Un navigateur ayant accepté le compteur vaut un visiteur. Un retour après 30 minutes sans activité visible ajoute un passage. Les chiffres du jour repartent à minuit, heure du Québec.</p>
        <p>Un autre appareil ou la suppression de l’identifiant peut compter un visiteur de plus. Le cumul inclut les anciennes visites mesurées avant l’interruption du compteur le 24 octobre 2026.</p>
      </> : <p>{state.status === 'loading' ? 'Chargement…' : 'Statistiques momentanément indisponibles.'}</p>}
    </dialog>
  </div>;
}
