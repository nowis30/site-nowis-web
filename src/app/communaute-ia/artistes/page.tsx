import { CommunityArtists } from '@/components/community/CommunityArtists';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({ title: 'Les artistes | Communauté musicale NOWIS', description: 'Découvrez les artistes de musique IA, leurs profils, leurs influences et leurs créations sur NOWIS.', path: '/communaute-ia/artistes' });

export default function CommunityArtistsPage() {
  return <article className="nm-page"><CommunityArtists /></article>;
}
