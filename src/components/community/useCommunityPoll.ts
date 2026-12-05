'use client';

import { useCallback, useEffect, useState } from 'react';

export function useCommunityPoll<T>(endpoint: string) {
  const [result, setResult] = useState<{ endpoint: string; data: T } | null>(null);
  const [error, setError] = useState('');
  const [status, setStatus] = useState<number | null>(null);
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function load() {
      if (document.visibilityState !== 'hidden') {
        try {
          const response = await fetch(endpoint, { cache: 'no-store', signal: controller.signal });
          const body = await response.json();
          if (controller.signal.aborted) return;
          setStatus(response.status);
          if (response.status === 401 || response.status === 403) setResult(null);
          if (!response.ok) throw new Error(body.message || 'Impossible de charger les échanges.');
          setResult({ endpoint, data: body as T });
          setError('');
        } catch (problem) {
          if (!controller.signal.aborted) setError(problem instanceof Error ? problem.message : 'Connexion interrompue.');
        }
      }
      if (!controller.signal.aborted) timer = setTimeout(() => void load(), 15_000);
    }
    void load();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [endpoint, revision]);

  return { data: result?.endpoint === endpoint ? result.data : null, error, status, refresh };
}

export function communityDate(value: string) {
  return new Intl.DateTimeFormat('fr-CA', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Toronto' }).format(new Date(value));
}
