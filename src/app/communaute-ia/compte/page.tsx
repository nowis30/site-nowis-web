import { AiCommunityAccount } from '@/components/community/AiCommunityAccount';
import { getCommunityGoogleConfig } from '@/lib/community-google';
import { buildMetadata } from '@/lib/seo';

// Each private document needs fresh CSP nonces for its hydration scripts.
export const dynamic = 'force-dynamic';

export const metadata = buildMetadata({
  title: 'Compte artiste | Communauté musique IA',
  description: 'Créez votre compte artiste ou connectez-vous à la communauté musicale IA de Nowis.',
  path: '/communaute-ia/compte',
  noIndex: true,
});

export default async function AiCommunityAccountPage({ searchParams }: { searchParams: Promise<{ google?: string }> }) {
  const { google } = await searchParams;
  const googleMessage = google === 'cancelled' ? 'La connexion Google a été annulée.'
    : google === 'gmail-required' ? 'Choisissez un compte Google associé à une adresse Gmail vérifiée.'
    : google === 'failed' ? 'La connexion Google a échoué. Réessayez ou utilisez le lien par courriel.' : '';
  return <article className="nm-page"><AiCommunityAccount googleEnabled={Boolean(getCommunityGoogleConfig())} googleMessage={googleMessage} /></article>;
}
