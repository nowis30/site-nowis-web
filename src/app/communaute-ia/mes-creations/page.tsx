import { MyCommunityCreations } from '@/components/community/MyCommunityCreations';
import { buildMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';
export const metadata = buildMetadata({
  title: 'Mes créations | Communauté musique IA',
  description: 'Gérez et retirez vos créations de la communauté musicale NOWIS.',
  path: '/communaute-ia/mes-creations',
  noIndex: true,
});

export default function MyCommunityCreationsPage() {
  return <article className="nm-page"><MyCommunityCreations /></article>;
}
