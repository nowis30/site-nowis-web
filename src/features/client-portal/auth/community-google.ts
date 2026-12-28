import { readNamedCookie } from '@/lib/auth-grants';

// Separate from the client-portal state cookie: the shared Google callback uses
// it to send a returning person back to the community, never to the client portal.
export const COMMUNITY_GOOGLE_STATE_COOKIE_NAME = 'nowis_community_google_state';
export const COMMUNITY_GOOGLE_NEXT_COOKIE_NAME = 'nowis_community_google_next';

const secure = () => (process.env.NODE_ENV === 'production' ? ' Secure;' : '');

export function createCommunityGoogleStateCookie(state: string) {
  return `${COMMUNITY_GOOGLE_STATE_COOKIE_NAME}=${state}; Path=/; HttpOnly; SameSite=Lax; Max-Age=600;${secure()}`;
}

export function clearCommunityGoogleStateCookie() {
  return `${COMMUNITY_GOOGLE_STATE_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0;${secure()}`;
}

export function createCommunityGoogleNextCookie(path: string) {
  return `${COMMUNITY_GOOGLE_NEXT_COOKIE_NAME}=${encodeURIComponent(path)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=600;${secure()}`;
}

export function clearCommunityGoogleNextCookie() {
  return `${COMMUNITY_GOOGLE_NEXT_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0;${secure()}`;
}

/** True when this Google callback answers a sign-in started from the community. */
export function isCommunityGoogleCallback(cookieHeader: string | null, state: string | null) {
  const expected = readNamedCookie(cookieHeader, COMMUNITY_GOOGLE_STATE_COOKIE_NAME);
  return Boolean(state && expected && state === expected);
}
