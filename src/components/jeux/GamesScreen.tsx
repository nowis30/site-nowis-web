import { Podium, Podiums } from './Podiums';
import type { ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Crown,
  Drum,
  ExternalLink,
  Gamepad2,
  Globe,
  MessageCircleQuestionMark,
  Spade,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import { gameCatalog } from './gameCatalog';
import { GamesGrid } from './GamesGrid';

type FeaturedGame = {
  slug: string;
  name: string;
  eyebrow: string;
  description: string;
  href: string;
  cta: string;
  icon?: ReactNode;
  image?: string;
  external?: boolean;
  staticDocument?: boolean;
  border: string;
  glow: string;
  iconStyle: string;
  badgeStyle: string;
  buttonStyle: string;
};

const featuredGames: FeaturedGame[] = [
  {
    slug: 'smash-50',
    name: 'Smash 50',
    eyebrow: 'Ping-pong 3D · Casque VR',
    description:
      'Bats 50 adversaires de plus en plus forts dans des tournois en pyramide et gagne de l’argent pour t’équiper. En mode arcade, joue avec une poêle à frire et un canard de bain. Sur cellulaire, ordinateur ou casque VR.',
    href: '/jeux/smash-50',
    cta: 'Jouer à Smash 50',
    image: '/jeux/smash-50/icone.png',
    staticDocument: true,
    border: 'border-orange-300/25 hover:border-orange-200/55',
    glow: 'from-emerald-500/25 via-orange-400/10 to-transparent',
    iconStyle: 'border-orange-200/30 bg-emerald-300/15 text-orange-100',
    badgeStyle: 'border-orange-200/20 bg-orange-300/10 text-orange-100',
    buttonStyle: 'bg-orange-300 text-orange-950 hover:bg-orange-200',
  },
  {
    slug: 'lutins-tannants',
    name: 'Les lutins tannants',
    eyebrow: 'Noël · Casque VR',
    description:
      'Les lutins du Pôle Nord sortent du bol, du pot à café et des cadeaux ! Attrape-les avec les mains, lance-les dans le passage secret et range leurs farces, sur la chanson de Nowis Morin.',
    href: '/vr?jeu=lutins-tannants',
    cta: 'Attraper les lutins',
    image: '/vr/art/lutins-tannants.webp',
    staticDocument: true,
    border: 'border-red-300/25 hover:border-red-200/55',
    glow: 'from-red-500/25 via-emerald-400/10 to-transparent',
    iconStyle: 'border-red-200/30 bg-emerald-300/15 text-red-100',
    badgeStyle: 'border-red-200/20 bg-red-300/10 text-red-100',
    buttonStyle: 'bg-red-300 text-red-950 hover:bg-red-200',
  },
  {
    slug: 'terre',
    name: 'La Terre',
    eyebrow: 'Monde 3D partagé · Casque VR',
    description:
      'Une seule île pour tout le monde, gratuite et sans compte. Croise les autres joueurs, ramasse des branches, fais un feu et rencontre l’homme et la femme qui y vivent.',
    href: '/terre',
    cta: 'Entrer dans la Terre',
    icon: <Globe size={28} />,
    staticDocument: true,
    border: 'border-green-300/25 hover:border-green-200/55',
    glow: 'from-green-500/20 via-sky-400/10 to-transparent',
    iconStyle: 'border-green-200/30 bg-green-300/15 text-green-100',
    badgeStyle: 'border-green-200/20 bg-green-300/10 text-green-100',
    buttonStyle: 'bg-green-300 text-green-950 hover:bg-green-200',
  },
  {
    slug: 'mecafab',
    name: 'MécaFab',
    eyebrow: 'Construction 3D · 1 à 4',
    description:
      'Visse des plaquettes, monte un treuil et fais tourner des engrenages. Découvre 36 plans, construis librement et pilote tes véhicules en solo ou entre amis sur cellulaire, ordinateur ou casque VR.',
    href: '/jeux/mecafab',
    cta: 'Jouer à MécaFab',
    image: '/jeux/mecafab/buggy.png',
    staticDocument: true,
    border: 'border-amber-300/25 hover:border-amber-200/55',
    glow: 'from-blue-500/25 via-amber-400/10 to-transparent',
    iconStyle: 'border-amber-200/30 bg-blue-300/15 text-amber-100',
    badgeStyle: 'border-amber-200/20 bg-amber-300/10 text-amber-100',
    buttonStyle: 'bg-amber-300 text-amber-950 hover:bg-amber-200',
  },
  {
    slug: 'riposte',
    name: 'Riposte',
    eyebrow: 'Musique · 1 à 4 joueurs',
    description:
      'Joue de la batterie sur les chansons de NOWIS en solo ou invente une séquence et défie tes amis de la reproduire sur leur cellulaire.',
    href: 'https://riposte-nowis.nowismorin.chatgpt.site/',
    cta: 'Jouer à Riposte',
    icon: <Drum size={28} />,
    external: true,
    border: 'border-lime-300/25 hover:border-lime-200/55',
    glow: 'from-violet-500/25 via-pink-400/10 to-transparent',
    iconStyle: 'border-lime-200/30 bg-lime-300/15 text-lime-100',
    badgeStyle: 'border-lime-200/20 bg-lime-300/10 text-lime-100',
    buttonStyle: 'bg-lime-300 text-lime-950 hover:bg-lime-200',
  },
  {
    slug: 'snatcher',
    name: 'Snatcher 3D',
    eyebrow: 'Aventure familiale · 1 joueur',
    description:
      'Guide Pistache, esquive les bulles roses et fais rire les golems ! Collectionne 12 serpents élémentaires et découvre les boss des neuf mondes.',
    href: '/jeux/snatcher',
    cta: 'Jouer à Snatcher 3D',
    image: '/jeux/snatcher/pistache.png',
    staticDocument: true,
    border: 'border-teal-300/25 hover:border-teal-200/55',
    glow: 'from-teal-400/20 via-amber-300/10 to-transparent',
    iconStyle: 'border-teal-200/30 bg-teal-300/15 text-teal-100',
    badgeStyle: 'border-teal-200/20 bg-teal-300/10 text-teal-100',
    buttonStyle: 'bg-teal-300 text-teal-950 hover:bg-teal-200',
  },
  {
    slug: 'combien-de-oui',
    name: 'Combien de Oui?',
    eyebrow: 'Party · Cellulaires',
    description:
      'Tout le monde répond oui ou non en secret sur son cellulaire. Devine combien ont dit oui! Code QR, sans installation, iPhone et Android.',
    href: '/jeux/combien-de-oui',
    cta: 'Lancer une partie',
    icon: <MessageCircleQuestionMark size={28} />,
    border: 'border-cyan-300/25 hover:border-cyan-200/55',
    glow: 'from-cyan-400/20 via-sky-400/10 to-transparent',
    iconStyle: 'border-cyan-200/30 bg-cyan-300/15 text-cyan-100',
    badgeStyle: 'border-cyan-200/20 bg-cyan-300/10 text-cyan-100',
    buttonStyle: 'bg-cyan-300 text-cyan-950 hover:bg-cyan-200',
  },
  {
    slug: 'village',
    name: 'Village IA',
    eyebrow: 'Univers social',
    description:
      'Explore ton village, développe ta maison, retrouve d’autres joueurs et découvre l’univers social NOWIS.',
    href: 'https://village-ia.vercel.app',
    cta: 'Entrer dans le village',
    icon: <Users size={28} />,
    external: true,
    border: 'border-emerald-300/25 hover:border-emerald-200/55',
    glow: 'from-emerald-400/20 via-cyan-400/10 to-transparent',
    iconStyle: 'border-emerald-200/30 bg-emerald-300/15 text-emerald-100',
    badgeStyle: 'border-emerald-200/20 bg-emerald-300/10 text-emerald-100',
    buttonStyle: 'bg-emerald-300 text-emerald-950 hover:bg-emerald-200',
  },
  {
    slug: 'poker',
    name: 'Poker Menteur',
    eyebrow: 'Jeu multijoueur',
    description:
      'Bluffe, lis les autres joueurs et tente de survivre aux manches dans le jeu de cartes social de NOWIS.',
    href: 'https://poker-menteur-self.vercel.app',
    cta: 'Jouer à Poker Menteur',
    icon: <Spade size={28} />,
    external: true,
    border: 'border-fuchsia-300/25 hover:border-fuchsia-200/55',
    glow: 'from-fuchsia-400/20 via-violet-400/10 to-transparent',
    iconStyle: 'border-fuchsia-200/30 bg-fuchsia-300/15 text-fuchsia-100',
    badgeStyle: 'border-fuchsia-200/20 bg-fuchsia-300/10 text-fuchsia-100',
    buttonStyle: 'bg-fuchsia-300 text-fuchsia-950 hover:bg-fuchsia-200',
  },
  {
    slug: 'heritier',
    name: 'Héritier Millionnaire',
    eyebrow: 'Grande aventure',
    description:
      'Construis ta progression et relève les défis de l’expérience Héritier Millionnaire directement dans NOWIS.',
    href: 'https://client-jeux-millionnaire.vercel.app/',
    cta: 'Jouer à Héritier Millionnaire',
    icon: <Crown size={28} />,
    external: true,
    border: 'border-amber-300/25 hover:border-amber-200/55',
    glow: 'from-amber-400/20 via-orange-400/10 to-transparent',
    iconStyle: 'border-amber-200/30 bg-amber-300/15 text-amber-100',
    badgeStyle: 'border-amber-200/20 bg-amber-300/10 text-amber-100',
    buttonStyle: 'bg-amber-300 text-amber-950 hover:bg-amber-200',
  },
  {
    slug: 'parchesi',
    name: 'Parchési des Arcanes',
    eyebrow: 'Parchési 3D',
    description:
      'Le parchési médiéval et magique en 3D, classique ou à 3 dés et 8 pitons. Joue contre l’ordinateur ou en ligne avec tes amis, chacun sur son cellulaire.',
    href: '/jeux/parchesi',
    cta: 'Jouer à Parchési',
    image: '/jeux/parchesi/icons/icon-512.png',
    staticDocument: true,
    border: 'border-violet-300/30 hover:border-amber-200/60',
    glow: 'from-violet-500/25 via-amber-300/10 to-transparent',
    iconStyle: 'border-amber-200/40 bg-[#1a0f2e] text-amber-100',
    badgeStyle: 'border-amber-200/25 bg-amber-300/10 text-amber-100',
    buttonStyle: 'bg-amber-300 text-amber-950 hover:bg-amber-200',
  },
];

function FeaturedGameCard({ game }: { game: FeaturedGame }) {
  const content = (
    <>
      <div
        className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${game.glow} opacity-80 transition duration-300 group-hover:opacity-100`}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-white/35 to-transparent"
        aria-hidden="true"
      />

      <div className="relative flex h-full flex-col p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <Image
            src={`/vr/art/${game.slug}.webp`}
            alt=""
            width={144}
            height={144}
            unoptimized
            className={`h-24 w-24 shrink-0 rounded-3xl border object-cover shadow-lg transition-transform group-hover:scale-105 sm:h-28 sm:w-28 ${game.iconStyle}`}
          />
          <span className={`rounded-full border px-3 py-1.5 text-[11px] font-black uppercase tracking-[0.15em] ${game.badgeStyle}`}>
            {game.eyebrow}
          </span>
        </div>

        <div className="mt-7 flex-1">
          <h3 className="text-2xl font-black tracking-tight text-white sm:text-3xl">{game.name}</h3>
          <Podium game={game.slug} />
          <p className="mt-3 max-w-md text-sm leading-6 text-slate-300">{game.description}</p>
        </div>

        <div className={`mt-7 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-black shadow-lg transition ${game.buttonStyle}`}>
          <span>{game.cta}</span>
          {game.external ? <ExternalLink size={16} /> : <ArrowRight size={16} />}
        </div>
      </div>
    </>
  );

  const className = `group relative min-h-[300px] overflow-hidden rounded-[1.7rem] border bg-slate-950/75 shadow-[0_22px_70px_rgba(0,0,0,0.38)] backdrop-blur-xl transition duration-300 hover:-translate-y-1 hover:shadow-[0_28px_85px_rgba(0,0,0,0.48)] ${game.border}`;

  if (game.external || game.staticDocument) {
    return (
      <a
        href={game.external ? '/api/jeux/lancer?jeu=' + game.slug : game.href}
        {...(game.external ? { target: '_blank', rel: 'noopener' } : {})}
        className={className}
      >
        {content}
      </a>
    );
  }

  return (
    <Link href={game.href} className={className}>
      {content}
    </Link>
  );
}

export function GamesScreen() {
  return (
    <div className="relative min-h-screen overflow-hidden bg-[#02030a] text-white">
      <div className="pointer-events-none fixed inset-0" aria-hidden="true">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_15%,rgba(37,99,235,0.18),transparent_28%),radial-gradient(circle_at_82%_22%,rgba(168,85,247,0.14),transparent_26%),radial-gradient(circle_at_50%_92%,rgba(6,182,212,0.13),transparent_30%),linear-gradient(180deg,#010207_0%,#040714_48%,#02030a_100%)]" />
        <div className="absolute inset-0 opacity-80 [background-image:radial-gradient(circle,rgba(255,255,255,0.95)_1px,transparent_1.4px),radial-gradient(circle,rgba(125,211,252,0.7)_1px,transparent_1.5px),radial-gradient(circle,rgba(196,181,253,0.65)_1px,transparent_1.5px)] [background-position:0_0,37px_53px,91px_19px] [background-size:73px_73px,113px_113px,157px_157px]" />
        <div className="absolute left-[-12rem] top-[18%] h-[28rem] w-[28rem] rounded-full bg-cyan-500/10 blur-[110px]" />
        <div className="absolute right-[-10rem] top-[8%] h-[30rem] w-[30rem] rounded-full bg-fuchsia-500/10 blur-[120px]" />
        <div className="absolute bottom-[-12rem] left-[28%] h-[30rem] w-[30rem] rounded-full bg-blue-500/10 blur-[120px]" />
      </div>

      <div className="relative z-10 mx-auto w-full max-w-7xl px-4 pb-16 pt-8 sm:px-6 md:pt-12">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-4 text-sm font-bold text-slate-200 backdrop-blur-xl transition hover:border-cyan-300/40 hover:bg-cyan-300/10 hover:text-white"
          >
            <ArrowLeft size={16} />
            <span>Retour</span>
          </Link>

          <div className="inline-flex min-h-11 items-center gap-2 rounded-full border border-cyan-300/20 bg-cyan-300/10 px-4 text-xs font-black uppercase tracking-[0.16em] text-cyan-100 backdrop-blur-xl">
            <Gamepad2 size={15} />
            Arcade NOWIS
          </div>
        </div>

        <section className="relative mx-auto max-w-4xl pb-8 pt-12 text-center sm:pt-16 md:pb-12">
          <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-violet-300/20 bg-violet-400/10 px-4 py-2 text-xs font-black uppercase tracking-[0.16em] text-violet-100 shadow-[0_0_35px_rgba(139,92,246,0.12)]">
            <Sparkles size={14} />
            Entre dans le monde des jeux
          </div>

          <h1 className="mt-5 text-4xl font-black leading-[0.95] tracking-[-0.055em] text-white sm:text-5xl md:text-7xl">
            Choisis ton univers.
            <span className="mt-2 block bg-[linear-gradient(90deg,#67e8f9,#a78bfa,#f0abfc)] bg-clip-text text-transparent">
              Joue tout de suite.
            </span>
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-sm leading-6 text-slate-300 sm:text-base sm:leading-7">
            {featuredGames.length} grandes expériences NOWIS et {gameCatalog.length} mini-jeux à découvrir sur téléphone, ordinateur ou casque VR.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5 text-xs font-bold text-slate-200">
            <span className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-2">🎮 {featuredGames.length + gameCatalog.length} expériences</span>
            <span className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-2">⭐ {featuredGames.length} univers vedettes</span>
            <span className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-2">🥽 Mode VR</span>
            <span className="rounded-full border border-white/10 bg-white/[0.05] px-3 py-2">⚡ {gameCatalog.length} mini-jeux instantanés</span>
          </div>
          <a href="/vr#jeux" className="mt-6 inline-flex min-h-12 items-center gap-3 rounded-full bg-cyan-200 px-6 py-3 font-bold text-slate-950 hover:bg-white">
            Explorer le salon VR <ArrowRight size={19} aria-hidden="true" />
          </a>
          <details className="mx-auto mt-5 max-w-2xl rounded-2xl border border-cyan-300/20 bg-cyan-950/30 px-5 text-left text-sm leading-6 text-cyan-50">
            <summary className="cursor-pointer py-3 font-bold text-cyan-200">Comment jouer avec mon casque VR ?</summary>
            <div className="space-y-2 pb-4">
              <p>Dans le navigateur de ton casque, ouvre le salon VR et sélectionne « Entrer en VR ».</p>
              <p>Choisis un jeu avec la gâchette. Il démarre directement en immersion. Utilise Y pour recentrer la vue dans le salon.</p>
              <p>Pour revenir au salon 3D, maintiens B une seconde. Tu peux passer aux vidéos ou au tarot et rester dans le casque.</p>
            </div>
          </details>
        </section>

        <Podiums>
        <section className="relative mb-14 sm:mb-16">
          <div className="mb-6 flex items-end justify-between gap-4 border-b border-white/10 pb-4 sm:mb-8">
            <div>
              <div className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.18em] text-violet-200">
                <Sparkles size={14} />
                Expériences NOWIS
              </div>
              <h2 className="mt-2 text-2xl font-black tracking-tight text-white sm:text-3xl">Les grands univers à découvrir</h2>
            </div>
            <span className="hidden text-sm font-semibold text-slate-400 sm:block">{featuredGames.length} expériences, autant de styles de jeu</span>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:gap-5">
            {featuredGames.map((game) => (
              <FeaturedGameCard key={game.name} game={game} />
            ))}
          </div>
        </section>

        <section className="relative">
          <div className="mb-6 flex items-end justify-between gap-4 border-b border-white/10 pb-4 sm:mb-8">
            <div>
              <div className="flex items-center gap-2 text-xs font-black uppercase tracking-[0.18em] text-cyan-200">
                <Zap size={14} />
                {gameCatalog.length} mini-jeux
              </div>
              <h2 className="mt-2 text-2xl font-black tracking-tight text-white sm:text-3xl">À quoi veux-tu jouer maintenant?</h2>
            </div>
            <span className="hidden text-sm font-semibold text-slate-400 sm:block">Touche une carte pour commencer</span>
          </div>

          <GamesGrid />
        </section>
        </Podiums>
      </div>
    </div>
  );
}
