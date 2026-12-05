import { CommunityMessages } from '@/components/community/CommunityMessages';
import { buildMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export const metadata = buildMetadata({ title: 'Mes messages | Communauté NOWIS', description: 'Échangez en privé avec les artistes de la communauté musicale NOWIS.', path: '/communaute-ia/messages', noIndex: true });

export default async function CommunityMessagesPage({ searchParams }: { searchParams: Promise<{ to?: string; congratulate?: string }> }) {
  const params = await searchParams;
  const recipientId = typeof params.to === 'string' ? params.to : '';
  return <article className="nm-page"><CommunityMessages key={recipientId} recipientId={recipientId} congratulate={params.congratulate === '1'} /></article>;
}
