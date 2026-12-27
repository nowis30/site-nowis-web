// Standalone public games have no React layout or cookie banner. Honor only an
// existing explicit NOWIS choice. Leave embedded games to their parent page.
(() => {
  if (window.self !== window.top) return;
  const key = 'nowis_site_audience_session_v1';
  const maxAge = 180 * 86400000;
  const allowed = () => {
    const c = JSON.parse(localStorage.getItem('nowis_cookie_consent_v2') || 'null');
    const age = Date.now() - c?.decidedAt;
    return c?.version === 2 && c.siteAudience === true && typeof c.decidedAt === 'number'
      && age >= 0 && age <= maxAge && document.visibilityState === 'visible';
  };
  let busy = false;
  async function signal() {
    if (busy) return;
    busy = true;
    try {
      if (!allowed()) return;
      const readId = () => {
        if (!allowed()) return null;
        const saved = JSON.parse(localStorage.getItem(key) || 'null');
        const now = Date.now();
        if (saved?.issuedAt <= now && now - saved.issuedAt < maxAge && typeof saved.sessionId === 'string') return saved.sessionId;
        if (!navigator.locks?.request) return null;
        const sessionId = crypto.randomUUID();
        localStorage.setItem(key, JSON.stringify({ sessionId, issuedAt: now }));
        return sessionId;
      };
      const sessionId = navigator.locks?.request
        ? await navigator.locks.request('nowis-site-audience-session', readId) : readId();
      if (sessionId && allowed()) {
        await fetch('/api/site-audience', { method: 'POST', cache: 'no-store', referrerPolicy: 'no-referrer',
          headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(12000),
          body: JSON.stringify({ sessionId, analyticsConsent: true }) });
      }
    } catch { /* Optional storage or network failure must never affect a game. */ }
    finally { busy = false; }
  }
  document.addEventListener('visibilitychange', signal);
  window.setInterval(signal, 60000);
  void signal();
})();
