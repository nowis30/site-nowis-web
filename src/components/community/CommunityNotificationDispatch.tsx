'use client';

import { useRef, useState } from 'react';
import { useCommunityPoll } from './useCommunityPoll';

const endpoint = '/api/ai-music/notifications/dispatch';
const statusLabels = {
  PENDING: 'En attente',
  PROCESSING: 'En cours',
  SENT: 'Envoyés',
  CANCELLED: 'Annulés',
  REVIEW: 'Envois à vérifier',
} as const;
type Counts = Record<keyof typeof statusLabels, number>;
type DispatchResult = { claimed: number; sent: number; cancelled: number; retried: number; review: number; disabled: boolean; errors: number };
const resultLabels = { claimed: 'Pris en charge', sent: 'Envoyés', cancelled: 'Annulés', retried: 'Remis en attente', review: 'À vérifier', errors: 'Erreurs rencontrées' } as const;
const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

export function CommunityNotificationDispatch() {
  const { data, error, status, refresh } = useCommunityPoll<{ counts: Counts }>(endpoint);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [accessLost, setAccessLost] = useState(false);
  const [result, setResult] = useState<DispatchResult | null>(null);
  const sending = useRef(false);
  const forbidden = accessLost || status === 401 || status === 403;
  const counts = data?.counts && Object.keys(statusLabels).every(key => isCount(data.counts[key as keyof Counts])) ? data.counts : null;
  const loadFailed = Boolean(error || (data && !counts));

  async function dispatch() {
    if (sending.current || forbidden || !counts) return;
    sending.current = true;
    setBusy(true);
    setFailed(false);
    setResult(null);
    try {
      const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      if (response.status === 401 || response.status === 403) {
        setAccessLost(true);
        refresh();
        return;
      }
      if (!response.ok) throw new Error('Dispatch failed');
      const body: DispatchResult = await response.json();
      if (!body || typeof body.disabled !== 'boolean' || !Object.keys(resultLabels).every(key => isCount(body[key as keyof typeof resultLabels]))) {
        throw new Error('Invalid dispatch summary');
      }
      setResult(body);
      refresh();
    } catch {
      // Do not surface provider response bodies, addresses, or internal errors.
      setFailed(true);
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  return <section className="brand-card mt-8 rounded-2xl p-5 sm:p-6" aria-labelledby="community-notification-dispatch" aria-busy={busy}>
    <h2 id="community-notification-dispatch" className="font-display text-2xl text-[color:var(--site-heading)]">Alertes de la communauté</h2>
    <p className="mt-3 text-sm leading-6 text-[color:var(--site-muted)]">Consultez l’état des alertes d’activité et reprenez les envois en attente.</p>
    {forbidden ? <p role="alert" className="mt-4 text-sm text-[color:var(--site-heading)]">Votre accès administrateur doit être vérifié. Reconnectez-vous puis actualisez la page.</p> : <>
      {loadFailed ? <p role="alert" className="mt-4 text-sm font-medium text-[color:var(--site-heading)]">Le suivi des alertes est momentanément indisponible. Actualisez-le pour réessayer.</p> : null}
      {!data && !error ? <p role="status" className="mt-4 text-sm text-[color:var(--site-muted)]">Chargement du suivi des alertes…</p> : null}
      {counts ? <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{(Object.entries(statusLabels) as [keyof Counts, string][]).map(([key, label]) => <div key={key} className="rounded-xl border border-[color:var(--site-border)] p-4">
        <dt className="text-sm text-[color:var(--site-muted)]">{label}</dt><dd className="mt-2 text-2xl font-semibold text-[color:var(--site-heading)]">{counts[key]}</dd>
      </div>)}</dl> : null}
      <p className="mt-4 text-sm leading-6 text-[color:var(--site-muted)]">Les « envois à vérifier » demandent une vérification manuelle. Ils ne sont pas renvoyés automatiquement, pour éviter un doublon.</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" className="cta-primary" disabled={busy || !counts || loadFailed} onClick={() => void dispatch()}>{busy ? 'Relance en cours…' : 'Relancer les alertes en attente'}</button>
        <button type="button" className="cta-secondary" disabled={busy} onClick={refresh}>Actualiser le suivi</button>
      </div>
      {failed ? <p role="alert" className="mt-4 text-sm font-medium text-[color:var(--site-heading)]">La relance n’a pas pu être confirmée. Actualisez le suivi avant de réessayer.</p> : null}
      {result ? <div className="mt-5 rounded-xl bg-[color:var(--site-bg-soft)] p-4">
        <p role="status" className="text-sm font-semibold text-[color:var(--site-heading)]">{result.disabled ? 'L’envoi des alertes est désactivé pour le moment. Aucune relance n’a été effectuée.' : 'Relance terminée. Le suivi est en cours d’actualisation.'}</p>
        {!result.disabled ? <dl className="mt-3 grid gap-x-5 gap-y-2 text-sm sm:grid-cols-2">{(Object.entries(resultLabels) as [keyof typeof resultLabels, string][]).map(([key, label]) => <div key={key} className="flex justify-between gap-3"><dt className="text-[color:var(--site-muted)]">{label}</dt><dd className="font-semibold text-[color:var(--site-heading)]">{result[key]}</dd></div>)}</dl> : null}
      </div> : null}
    </>}
  </section>;
}
