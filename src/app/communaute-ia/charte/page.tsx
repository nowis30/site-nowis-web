import Link from 'next/link';
import { buildMetadata } from '@/lib/seo';

export const metadata = buildMetadata({ title: 'Charte de la communauté musicale IA', description: 'Les règles de partage et de discussion de la communauté musicale NOWIS.', path: '/communaute-ia/charte' });

export default function CommunityCharterPage() {
  return <article className="nm-page"><section className="nm-section mx-auto max-w-3xl">
    <Link href="/communaute-ia" className="nm-text-link">← La communauté</Link>
    <p className="nm-eyebrow mt-6">Un espace pour créer ensemble</p>
    <h1 className="nm-page-title">La musique nous rassemble.</h1>
    <div className="mt-7 space-y-7 text-base leading-8 text-[color:var(--site-muted)]">
      <section><h2 className="text-xl font-semibold text-[color:var(--site-heading)]">Des avis constructifs</h2><p>Vous pouvez aimer un morceau ou expliquer ce qui vous plaît moins. Parlez de la musique avec respect. Les insultes, menaces, propos haineux, humiliations et messages publicitaires répétitifs ne sont pas acceptés.</p></section>
      <section><h2 className="text-xl font-semibold text-[color:var(--site-heading)]">Publication des profils et modération</h2><p>Dès la connexion, vous pouvez publier, commenter et discuter. Un pseudo modifiable est créé à votre première participation si vous n’avez pas encore de profil. Les créations, commentaires, profils et messages du salon sont publics immédiatement. Les messages privés sont transmis directement au destinataire et restent consultables par les responsables de la modération. Ils ne sont pas chiffrés de bout en bout. L’équipe NOWIS peut retirer un contenu ou masquer un profil qui enfreint la charte.</p></section>
      <section><h2 className="text-xl font-semibold text-[color:var(--site-heading)]">Vos créations et vos votes</h2><p>Partagez uniquement les musiques, images et liens que vous avez le droit de publier. Vous pouvez ajouter les liens de plusieurs plateformes et préciser votre outil de création. Respectez l’identité et la voix des autres personnes. Chaque membre peut attribuer une note de une à cinq étoiles par morceau ou artiste, puis la modifier. Vous ne pouvez pas noter vos propres créations ou votre propre profil.</p></section>
      <section><h2 className="text-xl font-semibold text-[color:var(--site-heading)]">Vos coordonnées vous appartiennent</h2><p>Le courriel de connexion sert à vérifier votre accès. Il n’apparaît pas sur votre profil. Vous pouvez choisir un courriel de contact public, accepter ou refuser les messages, et autoriser séparément NOWIS à vous contacter au sujet de la communauté. Vous pouvez retirer ces choix dans votre profil.</p></section>
      <section><h2 className="text-xl font-semibold text-[color:var(--site-heading)]">Écouter et signaler</h2><p>Les lecteurs externes se chargent lorsque vous choisissez de les ouvrir; la plateforme d’origine reçoit alors une connexion depuis votre navigateur. Pour signaler un contenu, demander son retrait ou obtenir de l’aide concernant votre compte, écrivez à <a className="underline" href="mailto:simonmorin@nowis.store">simonmorin@nowis.store</a> en indiquant le lien concerné.</p></section>
      <section><h2 className="text-xl font-semibold text-[color:var(--site-heading)]">Retirer vos musiques à tout moment</h2><p>Vous pouvez retirer vos propres musiques de NOWIS à tout moment depuis <Link className="underline" href="/communaute-ia/mes-creations">Mes créations</Link>, même si elles sont en attente de validation ou n’ont pas été approuvées. Après votre confirmation, elles disparaissent immédiatement du catalogue et de votre page artiste, sans autorisation de la modération. Les fichiers, liens et publications d’origine restent chez leur fournisseur externe; leur suppression sur YouTube, Suno ou une autre plateforme se fait directement auprès de ce fournisseur.</p></section>
    </div>
  </section></article>;
}
