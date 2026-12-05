import { CommunityChat } from '@/components/community/CommunityChat';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({ title: 'Salon des créateurs | Communauté NOWIS', description: 'Échangez entre créateurs de musique IA dans un salon modéré.', path: '/communaute-ia/salon' });

export default function CommunityChatPage() {
  return <article className="nm-page"><CommunityChat /></article>;
}
