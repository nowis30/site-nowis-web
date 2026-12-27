import { buildMetadata } from '@/lib/seo';
import { HomeScreen } from '@/screens';

export const metadata = buildMetadata({
  title: 'Création Nowis | Jeux VR, chansons IA, sites web et CRM',
  description: 'Jouez sur le Web, sur cellulaire ou en VR, écoutez mes chansons créées avec ChatGPT et Suno, rejoignez la communauté IA et découvrez mes sites et CRM sur mesure.',
  path: '/',
  image: '/atelier-nowis.webp',
  keywords: ['Nowis Morin', 'jeux VR', 'jeux web et mobiles', 'musique IA', 'Suno', 'ChatGPT', 'communauté IA', 'tarot', 'création de sites web', 'CRM sur mesure', 'Drummondville'],
});

export default function Home() {
  return <HomeScreen />;
}
