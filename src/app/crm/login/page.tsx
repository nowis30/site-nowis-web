'use client';

import { FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getApiErrorMessage, readApiJson } from '@/lib/api-client';

export default function CrmLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpStep, setOtpStep] = useState(false);
  const [otpChannel, setOtpChannel] = useState<'sms' | 'email'>('email');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [googleStep, setGoogleStep] = useState(false);

  useEffect(() => {
    const outcome = new URLSearchParams(window.location.search).get('google');
    if (!outcome) return;
    window.history.replaceState(window.history.state, '', '/crm/login');
    if (outcome === 'sms' || outcome === 'email') {
      setGoogleStep(true);
      setOtpChannel(outcome);
      setOtpStep(true);
      return;
    }
    const messages: Record<string, string> = {
      denied: 'Ce compte Google ne correspond pas au compte administrateur autorisé. Choisis le bon compte Google.',
      cancelled: 'Connexion Google annulée. Tu peux recommencer.',
      expired: 'La demande Google a expiré. Recommence dans ce navigateur.',
      delivery: 'Le code de vérification n’a pas pu être envoyé. Réessaie plus tard.',
      limited: 'Trop de tentatives. Attends 15 minutes avant de réessayer.',
    };
    setError(Object.prototype.hasOwnProperty.call(messages, outcome) ? messages[outcome] : 'Connexion Google indisponible. Réessaie plus tard.');
  }, []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (!otpStep) {
        const response = await fetch('/api/crm/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });

        const data = await readApiJson(response);
        if (!response.ok) {
          throw new Error(getApiErrorMessage(data, 'Connexion impossible'));
        }

        if (data.requiresOtp) {
          setOtpChannel('otpChannel' in data && data.otpChannel === 'sms' ? 'sms' : 'email');
          setPassword('');
          setOtpStep(true);
          return;
        }

        const destination = data.redirectTo || '/crm/song-requests';
        const legacyDoor = destination === '/crm' || destination === '/crm/dashboard' || destination === '/crm/historique';
        router.push(legacyDoor ? '/crm/song-requests' : destination);
        router.refresh();
        return;
      }

      const otpResponse = await fetch('/api/crm/auth/verify-sms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: otpCode }),
      });

      const otpData = await readApiJson(otpResponse);
      if (!otpResponse.ok) {
        throw new Error(getApiErrorMessage(otpData, 'Vérification du code impossible'));
      }

      router.push('/crm/song-requests');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur inconnue');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/80 p-6">
        <h1 className="text-2xl font-semibold text-white">Connexion CRM</h1>
        <p className="mt-1 text-sm text-slate-400">Accès sécurisé au back-office Nowis.</p>
        <p className="mt-2 text-xs text-slate-500">
          Cet accès est réservé aux utilisateurs internes autorisés.
        </p>

        {!otpStep && (
          <div className="mt-5">
            <a href="/api/crm/auth/google/start"
              className="flex min-h-12 w-full items-center justify-center gap-3 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-slate-950 hover:bg-slate-100">
              Continuer avec Google
            </a>
            <p className="mt-2 text-center text-xs text-slate-300">Après Google, vérifiez vos SMS ou votre boîte professionnelle @nowis.store.</p>
            <p className="mt-5 border-t border-slate-700 pt-4 text-center text-sm text-slate-400">Ou avec le mot de passe du CRM</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {!otpStep ? (
            <>
              <label className="block">
                <span className="mb-1 block text-xs uppercase tracking-wide text-slate-400">Email</span>
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
                  autoComplete="username"
                  placeholder="Adresse du compte CRM"
                  required
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs uppercase tracking-wide text-slate-400">Mot de passe</span>
                <input
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
                  placeholder="Votre mot de passe"
                  required
                />
                <div className="mt-2 text-right">
                  <a href="/crm/forgot-password" className="text-xs font-medium text-primary-300 hover:text-primary-200">
                    Mot de passe oublié ?
                  </a>
                </div>
              </label>
            </>
          ) : (
            <>
              <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">
                {otpChannel === 'sms' ? 'Un code a été envoyé par SMS.' : googleStep ? (
                  <>
                    Ouvrez votre boîte professionnelle <strong>@nowis.store</strong> pour lire le code.
                    Vérifiez aussi les indésirables.
                    <a className="my-2 block font-semibold underline" href="https://privateemail.com/" target="_blank" rel="noopener noreferrer">
                      Ouvrir Private Email dans un nouvel onglet
                    </a>
                  </>
                ) : 'Un code a été envoyé au courriel de votre compte CRM.'}{' '}
                Entrez le code à six chiffres ici. Il expire dans 10 minutes.
              </p>

              <label className="block">
                <span className="mb-1 block text-xs uppercase tracking-wide text-slate-400">{otpChannel === 'sms' ? 'Code SMS' : 'Code courriel'}</span>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  value={otpCode}
                  onChange={(event) => setOtpCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100"
                  placeholder="123456"
                  required
                />
              </label>
            </>
          )}

          {error ? <p role="alert" className="text-sm text-red-300">{error}</p> : null}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-primary-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            {loading ? 'Connexion...' : otpStep ? 'Valider le code' : 'Se connecter'}
          </button>

          {otpStep && googleStep && !loading && (
            <a className="block text-center text-sm font-medium text-primary-300 underline" href="/api/crm/auth/google/start">
              Code expiré ? Recommencer avec Google
            </a>
          )}

          {otpStep ? (
            <button
              type="button"
              className="w-full rounded-xl border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-200"
              onClick={() => {
                setGoogleStep(false);
                setOtpStep(false);
                setOtpCode('');
                setError(null);
              }}
            >
              Changer identifiants
            </button>
          ) : null}
        </form>

        <p className="mt-5 text-sm text-slate-400">
          Vous cherchez l’espace utilisateur public ?{' '}
          <a href="/connexion" className="font-medium text-primary-300 hover:text-primary-200">
            Aller à la connexion utilisateur
          </a>
        </p>
      </div>
    </main>
  );
}
