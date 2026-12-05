import { AiMusicCommunity } from '@/components/community/AiMusicCommunity';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({
  title: 'Communauté musique IA | Écoutez, créez, échangez',
  description: 'Découvrez les créateurs de musique IA sur NOWIS : chansons, vidéos, pages artistes, étoiles et échanges respectueux. Rejoignez la communauté et partagez votre univers.',
  path: '/communaute-ia',
  keywords: ['musique IA', 'chanson IA', 'Suno', 'Udio', 'partage musique IA', 'Création Nowis'],
});

export default async function AiMusicCommunityPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const query = await searchParams;
  return (
    <article className="nm-page">
      <header className="nm-section">
        <p className="nm-eyebrow">La scène des créateurs de musique IA</p>
        <h1 className="nm-page-title">
          Votre musique.<br />
          <em>Notre communauté.</em>
        </h1>
        <p className="nm-intro">
          Découvrez de nouvelles voix, écoutez leurs créations et échangez avec les artistes.
          Suno, Udio ou un autre outil : ici, chaque univers a sa place.
        </p>
      </header>

      <AiMusicCommunity initialSearch={typeof query.q === 'string' ? query.q.slice(0, 80) : ''} />
    </article>
  );
}
