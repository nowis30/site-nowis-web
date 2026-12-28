import { redirect } from 'next/navigation';
import { buildMetadata } from '@/lib/seo';
export const metadata = buildMetadata({ title: 'Mon compte Radio Nowis', description: 'Retrouvez vos chansons préférées de Radio Nowis.', path: '/radio/compte', noIndex: true });
export default function RadioAccountPage() { redirect('/connexion?next=%2Fradio%23mes-favoris'); }
