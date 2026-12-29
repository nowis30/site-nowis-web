import { buildMetadata } from '@/lib/seo';
import { Videotheque } from './Videotheque';

export const metadata = buildMetadata({
  title: 'Vidéothèque de Nowis Morin | Création Nowis',
  description: 'Recherchez et regardez les vidéoclips de Nowis Morin sur votre cellulaire, tablette ou ordinateur.',
  path: '/videotheque',
});

export default function Page() {
  return <Videotheque />;
}
