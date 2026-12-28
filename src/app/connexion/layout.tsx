// CSP nonces require rendering private HTML for each request.
export const dynamic = 'force-dynamic';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Connexion à NOWIS | Création Nowis',
  description: 'Un compte NOWIS pour la communauté, la radio et les outils IA.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function ConnexionLayout({ children }: { children: React.ReactNode }) {
  return children;
}
