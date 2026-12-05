import { CommunityModeration } from '@/components/community/CommunityModeration';
import { buildMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata = buildMetadata({ title: 'Modération | Communauté NOWIS', description: 'Espace de modération de la communauté musicale NOWIS.', path: '/communaute-ia/moderation', noIndex: true });

export default function CommunityModerationPage() {
  return <article className="nm-page"><CommunityModeration /></article>;
}
