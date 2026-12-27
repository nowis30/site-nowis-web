export const SITE_AUDIENCE_WINDOW_SECONDS = 180 as const;
export const SITE_AUDIENCE_SESSION_TIMEOUT_MS = 30 * 60 * 1000;
export const AUDIENCE_RETENTION_MS = 180 * 86_400_000;
const calendar = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit',
});
export function audienceDay(ms: number) { return calendar.format(ms); }

export function audienceMidnight(ms: number) {
  const date = audienceDay(ms);
  // Québec is UTC−4 or UTC−5. The change of offset happens after midnight.
  const summer = Date.parse(date + 'T04:00:00Z');
  return audienceDay(summer) === date ? summer : summer + 3_600_000;
}

export function classifyVisit(last: number | undefined, now: number) {
  const first = last === undefined || last <= now - AUDIENCE_RETENTION_MS;
  const firstToday = first || last === undefined || last < audienceMidnight(now);
  const newSession = first || last === undefined || last <= now - SITE_AUDIENCE_SESSION_TIMEOUT_MS;
  return { first, firstToday, newSession, dailyVisit: firstToday || newSession };
}

export type SiteAudienceScope = 'site' | 'local' | 'preview';

export type SiteAudienceSnapshot = {
  totalVisits: number;
  uniqueVisitors: number;
  uniqueSince: string;
  day: string;
  todayVisitors: number;
  todayVisits: number;
  todayReturning: number;
  online: number;
  startedAt: string;
  windowSeconds: typeof SITE_AUDIENCE_WINDOW_SECONDS;
  scope: SiteAudienceScope;
};

export type SiteAudienceState = {
  totalVisits: number;
  startedAt: string;
  sessions: Record<string, number>;
  uniqueVisitors?: number;
  uniqueSince?: string;
  day?: string;
  todayVisits?: number;
  returns?: Record<string, number>;
};

export type SiteAudienceFile = {
  version: 1;
  namespaces: Record<string, SiteAudienceState>;
};

export function createSiteAudienceState(now: number): SiteAudienceState {
  return { totalVisits: 0, startedAt: new Date(now).toISOString(), sessions: {}, uniqueVisitors: 0, uniqueSince: new Date(now).toISOString(), day: audienceDay(now), todayVisits: 0, returns: {} };
}

export function pruneSiteAudienceSessions(state: SiteAudienceState, now: number): SiteAudienceState {
  const day = audienceDay(now);
  const keep = (items: Record<string, number>, since: number) =>
    Object.fromEntries(Object.entries(items).filter(([, seen]) => seen >= since));
  return {
    ...state, day, uniqueVisitors: state.uniqueVisitors ?? 0,
    uniqueSince: state.uniqueSince ?? new Date(now).toISOString(),
    todayVisits: state.day === day ? state.todayVisits ?? 0 : 0,
    sessions: state.uniqueSince ? keep(state.sessions, now - AUDIENCE_RETENTION_MS + 1) : {},
    returns: keep(state.returns ?? {}, audienceMidnight(now)),
  };
}

export function recordSiteAudienceSession(state: SiteAudienceState, sessionHash: string, now: number): SiteAudienceState {
  const next = pruneSiteAudienceSessions(state, now);
  const previous = next.sessions[sessionHash];
  const visit = classifyVisit(previous, now);
  if (visit.newSession) next.totalVisits++;
  if (visit.first) next.uniqueVisitors = (next.uniqueVisitors ?? 0) + 1;
  if (visit.dailyVisit) next.todayVisits = (next.todayVisits ?? 0) + 1;
  if (visit.newSession && !visit.firstToday) next.returns = { ...next.returns, [sessionHash]: now };
  if (!Number.isSafeInteger(next.totalVisits)) throw new Error('Audience counter exceeds the JSON integer range.');
  next.sessions[sessionHash] = Math.max(previous ?? now, now);
  return next;
}

export function siteAudienceSnapshot(input: SiteAudienceState, now: number, scope: SiteAudienceScope): SiteAudienceSnapshot {
  const state = pruneSiteAudienceSessions(input, now);
  const midnight = audienceMidnight(now);
  const cutoff = now - SITE_AUDIENCE_WINDOW_SECONDS * 1000;
  return {
    totalVisits: state.totalVisits, uniqueVisitors: state.uniqueVisitors ?? 0,
    uniqueSince: state.uniqueSince ?? state.startedAt, day: audienceDay(now),
    todayVisits: state.todayVisits ?? 0,
    todayVisitors: Object.values(state.sessions).filter(t => t >= midnight).length,
    todayReturning: Object.keys(state.returns ?? {}).length,
    online: Object.values(state.sessions).filter(t => t > cutoff).length,
    startedAt: state.startedAt,
    windowSeconds: SITE_AUDIENCE_WINDOW_SECONDS,
    scope,
  };
}

/** A damaged local file must fail visibly, never reset a real count to zero. */
export function parseSiteAudienceFile(value: unknown): SiteAudienceFile {
  if (!value || typeof value !== 'object') throw new Error('Invalid audience file.');
  const file = value as Partial<SiteAudienceFile>;
  if (file.version !== 1 || !file.namespaces || typeof file.namespaces !== 'object' || Array.isArray(file.namespaces)) {
    throw new Error('Invalid audience file.');
  }
  for (const [namespace, state] of Object.entries(file.namespaces)) {
    if (!namespace || namespace.length > 128 || !state || typeof state !== 'object'
      || !Number.isSafeInteger(state.totalVisits) || state.totalVisits < 0
      || typeof state.startedAt !== 'string' || !Number.isFinite(Date.parse(state.startedAt))
      || !state.sessions || typeof state.sessions !== 'object' || Array.isArray(state.sessions)) {
      throw new Error('Invalid audience namespace.');
    }
    if (state.uniqueSince !== undefined && (!Number.isFinite(Date.parse(state.uniqueSince))
      || !Number.isSafeInteger(state.uniqueVisitors) || (state.uniqueVisitors ?? -1) < 0
      || !Number.isSafeInteger(state.todayVisits) || (state.todayVisits ?? -1) < 0
      || !state.returns || typeof state.returns !== 'object' || Array.isArray(state.returns)
      || !/^\d{4}-\d{2}-\d{2}$/.test(state.day ?? ''))) throw new Error('Invalid audience totals.');
    for (const [hash, lastSeen] of [...Object.entries(state.sessions), ...Object.entries(state.returns ?? {})]) {
      if (!/^[a-f0-9]{64}$/.test(hash) || !Number.isSafeInteger(lastSeen) || lastSeen < 0) {
        throw new Error('Invalid audience session.');
      }
    }
  }
  return file as SiteAudienceFile;
}
