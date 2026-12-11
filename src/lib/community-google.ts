export const callbackPath = '/api/ai-music/account/google/callback';
export const flowCookie = 'nowis_community_google';
export const flowCookieOptions = {
  path: callbackPath, httpOnly: true, sameSite: 'lax' as const, secure: process.env.NODE_ENV === 'production',
};

export function getCommunityGoogleConfig() {
  const { COMMUNITY_GOOGLE_CLIENT_ID: clientId, COMMUNITY_GOOGLE_CLIENT_SECRET: clientSecret, COMMUNITY_GOOGLE_REDIRECT_URI: redirectUri } = process.env;
  if (!clientId || !clientSecret || !redirectUri) return null;
  try {
    const url = new URL(redirectUri);
    const local = process.env.NODE_ENV !== 'production' && url.origin === 'http://localhost:3000';
    if ((!local && url.protocol !== 'https:') || redirectUri !== url.origin + callbackPath) return null;
    return { clientId, clientSecret, redirectUri, origin: url.origin };
  } catch {
    return null;
  }
}
