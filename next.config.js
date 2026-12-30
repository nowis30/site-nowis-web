const radioTracks = require('./src/data/radio-tracks.json');

/** @type {import('next').NextConfig} */
const retiredServiceRedirects = [
  '/services/annonce-evenement',
  '/services/campagnes-reseaux-sociaux',
  '/services/clip-video',
  '/services/exemples-projets',
  '/services/hymne-entreprise',
  '/services/site-web-interactif',
  '/services/story-instagram',
  '/services/theme-podcast',
].map((source) => ({
  source,
  destination: '/services',
  permanent: true,
}));

// Static Parchési des Arcanes build. Kept off the site-wide CSP: the page
// loads Three.js, PeerJS and a QR library from CDNs, Google Fonts, and opens
// WebRTC to the public PeerJS broker plus Google STUN. Scoped to this game
// only. The service worker stays at /jeux/parchesi/sw.js with its default
// directory scope — do not send Service-Worker-Allowed. Fullscreen is named
// in Permissions-Policy. Vibration is not: this Chrome build rejects the
// vibrate token and would print a console warning, while the default policy
// already allows navigator.vibrate on this origin.
const parchesiNoStore = 'no-cache, no-store, must-revalidate';
const parchesiContentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://unpkg.com https://cdn.jsdelivr.net",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https://fonts.gstatic.com",
  // Chrome rejects host-specific stun: URLs as invalid sources and logs a CSP warning.
  // The scheme source stun: is the form it accepts, and it covers the three Google STUN servers.
  "connect-src 'self' https://unpkg.com https://cdn.jsdelivr.net https://fonts.googleapis.com https://fonts.gstatic.com https://0.peerjs.com wss://0.peerjs.com stun:",
  "media-src 'self' blob:",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
  "upgrade-insecure-requests",
].join('; ');
const parchesiPermissionsPolicy = 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=(), fullscreen=(self)';

// La Terre commune : la page n'a besoin que d'elle-même, de ses corps (/terre/corps) et du serveur de l'île.
// La tablette de l'île ouvre seulement les pages et les chansons de ce site ('self').
const terreContentSecurityPolicy = [
  "default-src 'none'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "connect-src wss://nowis-pc.tail5386c8.ts.net:10000 'self'",
  "media-src 'self'",
  "frame-src 'self'",
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'self'",
  "upgrade-insecure-requests",
].join('; ');

const nextConfig = {
  // Keep local previews and validation builds separate when running together.
  distDir: process.env.NOWIS_NEXT_DIST_DIR || '.next',
  // Output config for Vercel
  output: 'standalone',
  turbopack: { root: __dirname },
  outputFileTracingRoot: __dirname,
  // Security hardening
  poweredByHeader: false,
  // Optimize images
  images: {
    remotePatterns: [
      ...['via.placeholder.com', 'i.ytimg.com', 'img.youtube.com', 'i.scdn.co', 'mosaic.scdn.co', 'nowis.store', 'nowis-admin.vercel.app', 'nowis-crm-files.s3.us-east-1.amazonaws.com'].map((hostname) => ({ protocol: 'https', hostname })),
      ...(process.env.NODE_ENV === 'production' ? [] : ['localhost', '127.0.0.1'].map((hostname) => ({ protocol: 'http', hostname }))),
      {
        protocol: 'https',
        hostname: '**.public.blob.vercel-storage.com',
      },
    ],
    // Preserve direct image delivery and keep the image-fetching endpoint disabled.
    unoptimized: true,
  },
  // Proxy /games/* and /audio/* vers S3 (évite les problèmes cross-origin dans les iframes)
  rewrites: async () => {
    return [
      // Riposte's published audio and chart data, same-origin in the VR salon.
      // Only these existing, read-only media endpoints are exposed.
      { source: '/vr/riposte-media/api/segment', destination: 'https://riposte-nowis.nowismorin.chatgpt.site/api/segment' },
      { source: '/vr/riposte-media/api/piste', destination: 'https://riposte-nowis.nowismorin.chatgpt.site/api/piste' },
      { source: '/vr/riposte-media/audio/album-05/:file', destination: 'https://riposte-nowis.nowismorin.chatgpt.site/audio/album-05/:file' },
      { source: '/vr/riposte-media/audio/radio-132.mp3', destination: 'https://riposte-nowis.nowismorin.chatgpt.site/audio/radio-132.mp3' },
      ...[83, 84, 118].map(id => ({
        source: `/vr/film/${id}.mp4`,
        destination: `https://riposte-nowis.nowismorin.chatgpt.site/clips/riposte-${id}.mp4`,
      })),
      { source: '/vr', destination: '/vr/index.html' },
      { source: '/jeux/mecafab', destination: '/jeux/mecafab/index.html' },
      { source: '/jeux/snatcher', destination: '/jeux/snatcher/index.html' },
      { source: '/jeux/smash-50', destination: '/jeux/smash-50/index.html' },
      // La Terre : monde 3D autonome (une page et ses corps 3D).
      { source: '/terre', destination: '/terre/index.html' },
      ...radioTracks.filter((track) => track.src.startsWith('/audio/nowis-radio-suno/')).map((track) => ({
        source: `/audio/nowis-radio/${track.id}.mp3`,
        destination: `https://nowis-crm-files.s3.us-east-1.amazonaws.com${track.src}`,
      })),
      {
        source: '/games/:path*',
        destination: 'https://nowis-crm-files.s3.us-east-1.amazonaws.com/games/:path*',
      },
      {
        source: '/audio/:path*',
        destination: 'https://nowis-crm-files.s3.us-east-1.amazonaws.com/audio/:path*',
      },
    ];
  },
  // Host and path redirects
  redirects: async () => {
    return [
      // Les anciennes sous-pages de services sont consolidées dans le nouveau hub.
      ...retiredServiceRedirects,
      // Harmoniser ancienne URL de politique vers la nouvelle
      {
        source: '/privacy',
        destination: '/confidentialite',
        permanent: true,
      },
      {
        source: '/jeux/H%C3%A9ritierMillionaire',
        destination: '/jeux/heritier-millionnaire',
        permanent: true,
      },
      {
        source: '/jeux/HéritierMillionaire',
        destination: '/jeux/heritier-millionnaire',
        permanent: true,
      },
      {
        source: '/jeux/HeritierMillionaire',
        destination: '/jeux/heritier-millionnaire',
        permanent: true,
      },
      // Relative assets (sw.js, icons, manifest) resolve against the document
      // URL. A rewrite would leave the bar on /jeux/parchesi and those URLs
      // would escape the game directory. Landing on index.html also matches
      // the build's share links (location.pathname, or pathname + index.html
      // when the path ends with a slash). Query strings such as ?salle= are
      // forwarded by the redirect.
      {
        source: '/jeux/parchesi',
        destination: '/jeux/parchesi/index.html',
        permanent: false,
      },
      {
        source: '/jeux/parchesi/',
        destination: '/jeux/parchesi/index.html',
        permanent: false,
      },
      {
        source: '/logements/:slug/reserver',
        destination: '/logements/:slug',
        permanent: true,
      },
      {
        source: '/projects/:slug',
        destination: '/portfolio',
        permanent: true,
      },
      {
        source: '/proprietaire',
        destination: '/connexion?next=/client/dashboard',
        permanent: true,
      },
      {
        source: '/proprietaire/:path*',
        destination: '/connexion?next=/client/dashboard',
        permanent: true,
      },
      // Rediriger www vers le domaine apex (si résolu côté DNS)
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'www.nowis.store' }],
        destination: 'https://nowis.store/:path*',
        permanent: true,
      },
    ];
  },
  // Security & PWA headers
  headers: async () => {
    const securityHeaders = [
      // Force HTTPS for 1 year, includeSubDomains
      {
        key: 'Strict-Transport-Security',
        value: 'max-age=31536000; includeSubDomains; preload',
      },
      // Block clickjacking — only allow framing from same origin
      {
        key: 'X-Frame-Options',
        value: 'SAMEORIGIN',
      },
      // Prevent MIME-type sniffing
      {
        key: 'X-Content-Type-Options',
        value: 'nosniff',
      },
      // Limit referrer info sent to external domains
      {
        key: 'Referrer-Policy',
        value: 'strict-origin-when-cross-origin',
      },
      // Restrict browser feature APIs. The voice-number mini game may use the microphone on this origin.
      {
        key: 'Permissions-Policy',
        value: 'camera=(), microphone=(self), geolocation=(), payment=(), usb=(), interest-cohort=()',
      },
      {
        key: 'X-DNS-Prefetch-Control',
        value: 'on',
      },
      {
        key: 'Cross-Origin-Opener-Policy',
        value: 'same-origin-allow-popups',
      },
      // Content Security Policy
      // - script-src: self + unsafe-inline required by Next.js App Router
      // - frame-src: allow YouTube embeds
      // - img-src: allow all HTTPS images + data URIs (thumbnails, blobs)
      // - connect-src: allow API calls to self and admin backend
      // - object-src: none — block Flash/plugins
      // - base-uri/form-action: restrict to self
      {
        key: 'Content-Security-Policy',
        value: [
          "default-src 'self'",
          process.env.NODE_ENV === 'production'
            ? "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com"
            : "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.googletagmanager.com",
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' data: blob: https:",
          "font-src 'self' data:",
          "frame-src 'self' https://www.youtube.com https://youtube.com https://www.youtube-nocookie.com https://open.spotify.com https://w.soundcloud.com https://nowis-crm-files.s3.us-east-1.amazonaws.com https://calendar.google.com https://calendly.com https://village-ia.vercel.app",
          "frame-ancestors 'self'",
          "connect-src 'self' https://nowis-crm-files.s3.us-east-1.amazonaws.com https://www.google-analytics.com https://region1.google-analytics.com https://analytics.google.com https://www.googletagmanager.com https://www.googleadservices.com https://googleads.g.doubleclick.net",
          "media-src 'self' blob: https: https://nowis-crm-files.s3.us-east-1.amazonaws.com",
          "worker-src 'self' blob:",
          "manifest-src 'self'",
          "object-src 'none'",
          "base-uri 'self'",
          "form-action 'self'",
          "upgrade-insecure-requests",
        ].join('; '),
      },
    ];

    return [
      {
        // Apply security headers to all routes
        source: '/(.*)',
        headers: securityHeaders,
      },
      ...['/vr', '/vr/index.html'].map(source => ({
        source,
        headers: securityHeaders.filter(h => h.key === 'Content-Security-Policy').map(h => ({
          ...h, value: h.value.replace("connect-src 'self'", "connect-src 'self' wss://mecafab-courses-nowis.onrender.com"),
        })),
      })),
      {
        source: '/jeux/mecafab/:path*',
        headers: [{
          key: 'Content-Security-Policy',
          value: [
            "default-src 'self'",
            "script-src 'self'",
            "style-src 'self' 'unsafe-inline'",
            "img-src 'self' data: blob:",
            "font-src 'self'",
            "connect-src 'self' wss://mecafab-courses-nowis.onrender.com",
            "object-src 'none'",
            "frame-ancestors 'self'",
            "base-uri 'self'",
            "form-action 'self'",
          ].join('; '),
        }],
      },
      // Responses may contain account data or document capabilities. Never let
      // browsers or shared proxies retain them, including authentication errors.
      ...[
        '/facture/:path*', '/soumission/:path*', '/facturation/:path*',
        '/crm/:path*', '/client/:path*',
        '/api/crm/:path*', '/api/client/:path*', '/api/client-portal/:path*',
        '/api/client-auth/:path*', '/api/auth/:path*', '/api/public/:path*', '/api/account/:path*', '/connexion',
        '/api/ai-music/:path*', '/communaute-ia/compte', '/communaute-ia/profil',
        '/communaute-ia/messages', '/communaute-ia/moderation',
        '/communaute-ia/mes-creations',
      ].map((source) => ({
        source,
        headers: [
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'Cache-Control', value: 'private, no-store' },
        ],
      })),
      {
        source: '/:file(.*\\.(?:ico|png|jpg|jpeg|gif|webp|avif|svg|woff2))',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        // Service worker must not be cached. This matches only the site root
        // worker; the Parchési worker must not inherit Service-Worker-Allowed.
        source: '/sw.js',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=0, must-revalidate',
          },
        ],
      },
      // These rules follow the global "/(.*)" policy so the same header keys
      // replace it for the game document only. Public files otherwise get a
      // one-year immutable cache; index.html and sw.js must stay fresh.
      ...['/terre', '/terre/index.html'].map((source) => ({
        source,
        headers: [{ key: 'Content-Security-Policy', value: terreContentSecurityPolicy }],
      })),
      {
        // Corps des habitants et des animaux : l'adresse porte leur version (?v=).
        source: '/terre/corps/:file*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=604800' }],
      },
      {
        source: '/jeux/parchesi',
        headers: [{ key: 'Cache-Control', value: parchesiNoStore }],
      },
      {
        source: '/jeux/parchesi/',
        headers: [{ key: 'Cache-Control', value: parchesiNoStore }],
      },
      {
        source: '/jeux/parchesi/index.html',
        headers: [
          { key: 'Cache-Control', value: parchesiNoStore },
          { key: 'Content-Security-Policy', value: parchesiContentSecurityPolicy },
          { key: 'Permissions-Policy', value: parchesiPermissionsPolicy },
        ],
      },
      {
        source: '/jeux/parchesi/sw.js',
        headers: [
          { key: 'Cache-Control', value: parchesiNoStore },
          { key: 'Content-Security-Policy', value: parchesiContentSecurityPolicy },
        ],
      },
      {
        source: '/jeux/parchesi/manifest.webmanifest',
        headers: [
          { key: 'Cache-Control', value: parchesiNoStore },
          { key: 'Content-Type', value: 'application/manifest+json; charset=utf-8' },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
