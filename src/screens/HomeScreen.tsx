import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight, ArrowUpRight, Building2, CodeXml, Database, Drum,
  Gamepad2, Globe, Headphones, MoonStar, Radio, Users, Wrench, X, ZoomIn,
} from 'lucide-react';
import styles from './HomeScreen.module.css';

const cover = '/nowis-morin-fin-2026.webp';

const destinations = [
  { title: 'Jeux', href: '/jeux', icon: Gamepad2, tone: styles.teal,
    copy: 'Jouez en solo ou entre amis sur le Web, sur cellulaire ou en réalité virtuelle.' },
  { title: 'Chansons IA', href: '/musique', icon: Headphones, tone: styles.orange,
    copy: 'Écoutez les chansons que j’écris avec ChatGPT et que je mets en musique avec Suno.' },
  { title: 'Communauté IA', href: '/communaute-ia', icon: Users, tone: styles.gold,
    copy: 'Partagez vos créations, découvrez des artistes et échangez avec eux.' },
  { title: 'Tarot', href: '/tarot', icon: MoonStar, tone: styles.indigo,
    copy: 'Tirez les cartes, explorez votre carte du ciel ou essayez la numérologie.' },
];

const games = [
  { title: 'MécaFab', href: '/jeux/mecafab', icon: Wrench,
    copy: 'Assemblez votre véhicule pièce par pièce, puis défiez vos amis sur la piste.' },
  { title: 'Riposte', href: 'https://riposte-nowis.nowismorin.chatgpt.site/', icon: Drum,
    copy: 'Inventez un rythme de batterie et demandez à vos amis de le reproduire sur leur cellulaire.' },
  { title: 'La Terre', href: '/terre', icon: Globe,
    copy: 'Explorez une île partagée en 3D, ramassez du bois et allumez votre premier feu. Aussi en VR.' },
];

const services = [
  { title: 'Sites et pages web', icon: CodeXml,
    copy: 'Je crée votre vitrine sur le Web, de la page qui présente vos services au site où vos clients prennent rendez-vous.',
    action: 'Discuter de mon site', message: 'Bonjour Nowis, je voudrais créer un site web pour ' },
  { title: 'CRM sur mesure', icon: Database,
    copy: 'Je réunis vos contacts, vos soumissions et vos factures dans un outil qui vous indique qui relancer et quand.',
    action: 'Discuter de mon CRM', message: 'Bonjour Nowis, j’aimerais un CRM pour gérer ' },
  { title: 'NOWIS Immobilier', icon: Building2,
    copy: 'Un exemple de mon travail en gestion immobilière. Retrouvez les baux, les loyers et les demandes de travaux de chaque logement.',
    action: 'Découvrir le logiciel', href: '/immobilier' },
];

export function HomeScreen() {
  return (
    <div className={styles.home}>
      <div className={styles.wrap}>
        <section className={styles.hero} aria-labelledby="home-title">
          <div className={styles.intro}>
            <p className={styles.label}>Nowis Morin · Drummondville, Québec</p>
            <h1 id="home-title">Jeux, musique<br /><em>et applis IA.</em></h1>
            <button type="button" className={styles.album} popoverTarget="fin-2026"
              aria-label="Agrandir la pochette de Fin 2026 de Nowis Morin">
              <Image src={cover} alt="" width={2048} height={2048} loading="eager" unoptimized />
              <span>
                <span className={styles.label}>Nouvel album</span>
                <strong>Fin 2026</strong>
                <span>Nowis Morin</span>
                <span className={styles.zoom}><ZoomIn size={16} aria-hidden="true" />Voir la pochette</span>
              </span>
            </button>
            <div popover="auto" id="fin-2026" className={styles.enlarged}>
              <Image src={cover} width={2048} height={2048} unoptimized
                alt="Nowis Morin — Fin 2026. Une silhouette marche dans la neige devant Québec, entre la lune et le soleil couchant." />
              <button type="button" popoverTarget="fin-2026" popoverTargetAction="hide" aria-label="Fermer la pochette">
                <X aria-hidden="true" size={24} />
              </button>
            </div>
            <p className={styles.lead}>
              Je crée des jeux pour le Web, le cellulaire et la réalité virtuelle. Je compose avec ChatGPT et Suno, et je développe des sites web et des CRM sur mesure.
            </p>
            <div className={styles.actions}>
              <Link href="/jeux"><Gamepad2 aria-hidden="true" size={21} />Voir les jeux</Link>
              <Link href="#web-crm">Sites web et CRM <ArrowRight aria-hidden="true" size={18} /></Link>
            </div>
          </div>
          <Image src="/atelier-nowis.webp" alt="" width={1320} height={880} preload
            sizes="(max-width: 760px) 90vw, (max-width: 1300px) 52vw, 660px" className={styles.art} />
        </section>

        <nav className={styles.destinations} aria-label="Explorer les créations de Nowis">
          {destinations.map(({ title, href, icon: Icon, tone, copy }) => (
            <Link key={href} href={href} className={tone}>
              <span className={styles.icons}><Icon size={32} aria-hidden="true" /><ArrowUpRight size={23} aria-hidden="true" /></span>
              <strong>{title}</strong>
              <span className={styles.detail}>{copy}</span>
            </Link>
          ))}
        </nav>

        <section className={styles.section} aria-labelledby="games-title">
          <div className={styles.heading}>
            <h2 id="games-title">À vous de jouer</h2>
            <Link href="/jeux">Tous les jeux <ArrowRight size={18} aria-hidden="true" /></Link>
          </div>
          <div className={styles.columns}>
            {games.map(({ title, href, icon: Icon, copy }) => (
              <a key={href} href={href} className={styles.game}>
                <Icon aria-hidden="true" size={25} />
                <h3>{title} <ArrowUpRight size={19} aria-hidden="true" /></h3>
                <p>{copy}</p>
              </a>
            ))}
          </div>
        </section>

        <section id="web-crm" className={styles.business} aria-labelledby="web-title">
          <p className={styles.label}>Pour votre entreprise</p>
          <h2 id="web-title">Sites web, CRM et applications</h2>
          <div className={styles.columns}>
            {services.map(({ title, icon: Icon, copy, action, href, message }) => (
              <article key={title}>
                <Icon size={27} aria-hidden="true" />
                <h3>{title}</h3>
                <p>{copy}</p>
                <Link href={href ?? { pathname: '/contact', query: { projectType: 'autre', message }, hash: 'demande' }}>
                  {action} <ArrowRight size={18} aria-hidden="true" />
                </Link>
              </article>
            ))}
          </div>
        </section>

        <section className={styles.section} aria-labelledby="more-title">
          <div className={styles.heading}>
            <h2 id="more-title">Musique et création</h2>
            <Link href="/musique">Écouter mes chansons <Headphones size={19} aria-hidden="true" /></Link>
          </div>
          <p className={styles.story}>
            Je pars d’une histoire vécue ou d’une phrase qui me reste en tête. Avec ChatGPT, je retravaille les paroles. Dans Suno, j’essaie plusieurs voix et arrangements jusqu’à ce que la chanson sonne juste.
          </p>
          <nav className={styles.resources} aria-label="Autres créations et outils">
            <Link href="/album">L’amour de Nowis · 32 chansons <ArrowUpRight size={17} aria-hidden="true" /></Link>
            <Link href="/radio"><Radio size={19} aria-hidden="true" />Radio Nowis <ArrowUpRight size={17} aria-hidden="true" /></Link>
            <Link href="/videos">Vidéoclips <ArrowUpRight size={17} aria-hidden="true" /></Link>
            <Link href="/outils-creation-musicale">Guide ChatGPT et Suno <ArrowUpRight size={17} aria-hidden="true" /></Link>
            <Link href="/ateliers">Ateliers de création <ArrowUpRight size={17} aria-hidden="true" /></Link>
            <Link href="/assistant-projet">Assistant projet <ArrowUpRight size={17} aria-hidden="true" /></Link>
            <Link href="/artistes">Artistes <ArrowUpRight size={17} aria-hidden="true" /></Link>
            <Link href="/communaute-ia">Communauté IA <ArrowUpRight size={17} aria-hidden="true" /></Link>
            <Link href="/explorer">Tout le site <ArrowUpRight size={17} aria-hidden="true" /></Link>
          </nav>
        </section>
      </div>
    </div>
  );
}
