import Link from 'next/link';
import { principalCrmUrl } from '@/lib/principal-crm';
import { buildMetadata } from '@/lib/seo';
import { rentalsPublicUrl } from '@/lib/rentals-url';
export const metadata = buildMetadata({title: 'Explorer l’univers Nowis', description: 'Retrouvez les jeux, chansons, artistes, outils de création, tirages de tarot et solutions web de Nowis Morin.', path: '/explorer'});
const groups = [
  {title: 'Jouer et explorer', links: [['Tous les jeux','/jeux'],['MécaFab','/jeux/mecafab'],['La Terre en 3D','/terre'],['Tarot, astrologie et numérologie','/tarot']]},
  {title: 'Écouter et partager', links: [['Chansons IA','/musique'],['Communauté IA','/communaute-ia'],['Radio Nowis','/radio'],['Vidéos','/videos'],['Artistes','/artistes']]},
  {title: 'Créer pour mon entreprise', links: [['Sites web et CRM sur mesure','/#web-crm'],['NOWIS Immobilier','/immobilier'],['Parler de mon projet','/contact#demande']]},
  {title: 'Offrir & créer', links: [['Chansons personnalisées','/commander-une-chanson'],['Ateliers de groupe','/ateliers'],['Demander un atelier','/ateliers/demande'],['Services créatifs','/services'],['Tarifs','/tarifs'],['Préparer mon projet','/avant-de-mecrire'],['Assistant projet','/assistant-projet']]},
  {title: 'Apprendre à créer', links: [['Ma méthode de création','/comment-je-cree'],['Guide ChatGPT, Suno et Revid','/outils-creation-musicale']]},
  {title: 'Autres réalisations', links: [['Créations','/creations'],['Portfolio','/portfolio'],['Idées','/idees'],['Boutique','/shop']]},
  {title: 'Rencontrer & échanger', links: [['À propos de Nowis','/a-propos'],['Biographie','/biographie'],['Contact','/contact'],['Autres services','/autres-services'],['Prendre rendez-vous','/booking']]},
  {title: 'Retrouver mon projet', links: [['CRM principal',principalCrmUrl],['Ancien compte existant','/connexion?next=%2Fclient%2Fdashboard'],['Confidentialité','/confidentialite'],['Conditions de vente','/conditions-de-vente'],['Mentions légales','/mentions-legales']]},
];
export default function ExplorerPage() {
  return <div className="nm-page"><section className="nm-section"><p className="nm-eyebrow">Création Nowis</p><h1 className="nm-page-title">Explorez à votre rythme.</h1><p className="nm-intro">Retrouvez les jeux, la communauté, les outils de création et les services aux entreprises.</p></section><div className="nm-explorer">{groups.map(group => <section key={group.title}><h2>{group.title}</h2><ul>{group.links.map(([label,href]) => <li key={href}>{href === '/terre' || href === '/jeux/mecafab' ? <a href={href}>{label}<span aria-hidden="true">↗</span></a> : <Link href={href}>{label}<span aria-hidden="true">↗</span></Link>}</li>)}</ul></section>)}</div><section className="nm-section nm-discover"><div><h2>Vous cherchez un logement ?</h2><p>Les annonces et les demandes de visite sont accessibles sur le site de location.</p></div><a className="cta-secondary" href={rentalsPublicUrl} target="_blank" rel="noopener noreferrer">Logements à louer ↗<span className="sr-only"> (nouvel onglet)</span></a></section></div>;
}
