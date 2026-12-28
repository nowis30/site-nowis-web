'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { GoogleClientAuthCard } from '@/features/client-portal/components/GoogleClientAuthCard';

export function PublicAccountCard({ nextPath }: { nextPath: string }) {
  const [user, setUser] = useState<{ id: string; fullName: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/account/me', { cache: 'no-store', signal: controller.signal })
      .then(async response => { if (!response.ok) throw new Error(); return response.json(); })
      .then(data => { if (!controller.signal.aborted) { setUser(data.user); setLoading(false); } })
      .catch(() => { if (!controller.signal.aborted) { setError('Impossible de vérifier votre session. Vous pouvez réessayer la connexion.'); setLoading(false); } });
    return () => controller.abort();
  }, []);
  async function logout() {
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/ai-music/account/logout', { method: 'POST' });
      if (!response.ok) throw new Error();
      setUser(null);
    } catch { setError('La déconnexion a échoué. Réessayez.'); }
    finally { setBusy(false); }
  }
  return <div>
    {loading ? <p role="status">Vérification de votre compte…</p> : user ? <div className="warm-spotlight-panel rounded-[1.6rem] p-5 sm:p-6">
      <h2 className="text-xl font-semibold">Vous êtes connecté, {user.fullName}.</h2>
      <p className="mt-2 text-sm">Votre compte fonctionne dans les espaces publics NOWIS.</p>
      <Link className="cta-primary mt-5 inline-flex" href={nextPath}>Continuer</Link>
      <button className="ml-4 min-h-12 underline" onClick={() => void logout()} disabled={busy}>{busy ? 'Déconnexion…' : 'Me déconnecter'}</button>
    </div> : <GoogleClientAuthCard nextPath={nextPath} publicAccess title="Continuer avec Google" description="Nouveau membre ou déjà inscrit ? Utilisez le même compte Google. Aucun mot de passe supplémentaire à créer." />}
    {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
  </div>;
}
