// A temporary per-game pass only exists after a launch from the NOWIS podium.
const key = 'nowis.gamePass.v1';
let current = '';
let submitted = 0;
export function readGamePass() {
  if (typeof window === 'undefined' || !window.location) return;
  try {
    const match = /^#nowis-podium=([a-f0-9]{64})$/.exec(window.location.hash);
    if (match && match[1]) {
      current = match[1];
      submitted = 0;
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
      window.sessionStorage.setItem(key, current);
    } else if (!current) current = window.sessionStorage.getItem(key) || '';
  } catch { /* Private browsing can disable storage. */ }
}

export function reportNowisScore(raw) {
  readGamePass();
  const score = Math.round(raw);
  if (!current || !Number.isSafeInteger(score) || score <= submitted) return;
  submitted = score;
  void fetch('https://nowis.store/api/jeux/resultat', {
    method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer',
    body: current + ':' + score, keepalive: true,
  }).then(response => {
    if (!response.ok && submitted === score) submitted = 0;
  }).catch(() => { if (submitted === score) submitted = 0; });
}
