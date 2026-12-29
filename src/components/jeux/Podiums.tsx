'use client';
import {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useRef,
  type ReactNode,
  type FormEvent,
} from 'react';
import { Trophy } from 'lucide-react';
import { metric, showScore, type Standings } from '@/lib/podium-rules';

const Context = createContext<{ data: Standings | null; failed: boolean }>({ data: null, failed: false });

export function Podiums({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Standings | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState('');
  const latest = useRef(0);
  const load = useCallback(async () => {
    const id = ++latest.current;
    try {
      const r = await fetch('/api/jeux/podium', { cache: 'no-store' });
      if (!r.ok) throw Error();
      const body = await r.json();
      if (id === latest.current) {
        setData(body);
        setFailed(false);
      }
    } catch {
      if (id === latest.current) setFailed(true);
    }
  }, []);
  useEffect(() => {
    const refresh = () => {
      if (!document.hidden) void load();
    };
    refresh();
    window.addEventListener('pageshow', refresh);
    document.addEventListener('visibilitychange', refresh);
    const timer = setInterval(refresh, 60000);
    return () => {
      clearInterval(timer);
      window.removeEventListener('pageshow', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [load]);
  async function change(action: 'join' | 'leave', nickname?: string) {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      const r = await fetch('/api/jeux/podium', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, nickname }),
      });
      if (!r.ok) {
        setMessage((await r.json()).message || 'Réessaie dans un instant.');
        return;
      }
      setEditing(false);
      await load();
      setMessage(
        action === 'join'
          ? 'Ton pseudo est enregistré. À toi de jouer !'
          : 'Ton pseudo et tes records ont été retirés.',
      );
    } catch {
      setMessage('Enregistrement impossible. Réessaie.');
    } finally {
      setBusy(false);
    }
  }
  function join(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void change('join', String(new FormData(e.currentTarget).get('nickname') ?? ''));
  }
  const button =
    'inline-flex min-h-11 items-center justify-center rounded-full bg-amber-200 px-5 text-sm font-black text-slate-950 hover:bg-amber-100 disabled:opacity-60';
  return (
    <Context.Provider value={{ data, failed }}>
      <section
        id="podium"
        aria-label="Participer aux podiums"
        className="mb-9 scroll-mt-5 rounded-3xl border border-amber-200/25 bg-gradient-to-r from-amber-900/25 via-slate-950 to-indigo-950/80 px-5 py-5 text-white sm:px-7"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-xl">
            <h2 className="flex items-center gap-2 text-xl font-black">
              <Trophy className="text-amber-200" size={22} />
              Une place sur le podium ?
            </h2>
            <p className="mt-1 text-sm leading-6 text-slate-200">
              Les trois meilleurs joueurs de chaque jeu. Un seul record par personne, tous modes confondus. En
              cas d’égalité, le premier arrivé garde sa place.
            </p>
            <p className="mt-1 text-xs leading-5 text-slate-300">
              {data?.nickname
                ? 'Joue depuis cette page pour enregistrer tes records sous ton pseudo public.'
                : 'Joue librement ou connecte-toi et choisis un pseudo public pour enregistrer tes prochains records. Ton courriel reste privé.'}
            </p>
          </div>
          {failed ? (
            <button className={button} onClick={() => void load()}>
              Réessayer le classement
            </button>
          ) : !data ? (
            <p>Chargement…</p>
          ) : !data.connected ? (
            <a className={button} href="/api/ai-music/account/google/start?next=%2Fjeux%23podium">
              Participer avec Google
            </a>
          ) : data.nickname && !editing ? (
            <div className="flex flex-wrap items-center gap-3">
              <strong className="text-amber-100">{data.nickname}</strong>
              <button
                className="min-h-11 text-sm underline"
                onClick={() => {
                  setMessage('');
                  setEditing(true);
                }}
              >
                Gérer mon pseudo
              </button>
            </div>
          ) : (
            <form className="max-w-full" onSubmit={join}>
              <label className="text-xs font-bold">
                Pseudo public · 3 à 18 caractères
                <input
                  name="nickname"
                  className="mt-1 block min-h-11 w-full rounded-xl border border-white/30 bg-slate-950 px-3 text-base text-white"
                  placeholder="Ex. LynxBleu"
                  defaultValue={data.nickname ?? ''}
                  minLength={3}
                  maxLength={18}
                  required
                  autoComplete="off"
                />
              </label>
              <div className="mt-2 flex flex-wrap gap-3">
                <button className={button} disabled={busy}>
                  {editing ? 'Enregistrer' : 'Participer au classement'}
                </button>
                {editing && (
                  <button type="button" onClick={() => setEditing(false)}>
                    Annuler
                  </button>
                )}
              </div>
              {editing && (
                <button
                  type="button"
                  className="mt-2 min-h-10 text-sm text-rose-200 underline"
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm('Retirer ton pseudo et supprimer tous tes records publics ?'))
                      void change('leave');
                  }}
                >
                  Retirer mes records
                </button>
              )}
            </form>
          )}
        </div>
        <div role="status" className="text-sm text-amber-100">
          {failed ? 'Classement temporairement indisponible. Tu peux quand même jouer.' : message}
        </div>
      </section>
      {children}
    </Context.Provider>
  );
}
export function Podium({ game }: { game: string }) {
  const { data, failed } = useContext(Context);
  const entries = data?.boards[game] ?? [];
  return (
    <div className="relative mt-3 rounded-2xl border border-white/10 bg-slate-950/65 px-3 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-x-2 text-xs">
        <strong className="font-black uppercase tracking-wider text-amber-200">Top 3</strong>
        <span className="text-slate-300">{metric(game)}</span>
      </div>
      {!data ? (
        <p className="mt-1 text-xs text-slate-300">{failed ? 'Classement indisponible' : 'Chargement…'}</p>
      ) : (
        <ol aria-label="Meilleurs joueurs" className="mt-1">
          {['🥇', '🥈', '🥉'].map((medal, i) => {
            const entry = entries[i];
            return (
              <li key={i} className="flex min-h-6 items-center gap-1.5 text-[13px]">
                <span aria-hidden>{medal}</span>
                {entry ? (
                  <>
                    <span
                      title={entry.name}
                      className={
                        'min-w-0 flex-1 truncate font-semibold ' +
                        (entry.name === data.nickname ? 'text-cyan-200' : 'text-white')
                      }
                    >
                      {entry.name}
                    </span>
                    <strong className="shrink-0 tabular-nums text-amber-50">
                      {showScore(game, entry.score)}
                    </strong>
                  </>
                ) : (
                  <span className="text-slate-400">{!i ? 'À toi de jouer !' : 'Place libre'}</span>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
