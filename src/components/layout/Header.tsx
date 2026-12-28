'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { principalCrmUrl } from '@/lib/principal-crm';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { VisitorCounters } from '@/components/analytics/VisitorCounters';
import { ShareMenu } from '@/components/radio/ShareMenu';

const primary = [
  {label: 'Jeux', href: '/jeux'},
  {label: 'Chansons', href: '/musique'},
  {label: 'Radio', href: '/radio'},
  {label: 'Communauté IA', href: '/communaute-ia'},
  {label: 'Tarot', href: '/tarot'},
  {label: 'Web et CRM', href: '/#web-crm'},
  {label: 'Immobilier', href: '/immobilier'},
  {label: 'Explorer', href: '/explorer'},
];
export function Header() {
  const pathname = usePathname();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const [previousPath, setPreviousPath] = useState(pathname);
  if (previousPath !== pathname) {
    setPreviousPath(pathname);
    setOpenPath(null);
  }
  const open = openPath === pathname;
  const toggle = useRef<HTMLButtonElement>(null);
  const header = useRef<HTMLElement>(null);
  useEffect(() => {
    const element = header.current;
    if (!element) return;
    let active = true;
    const measure = () => {
      if (active) document.documentElement.style.setProperty('--nowis-public-header-height', `${Math.ceil(element.getBoundingClientRect().height)}px`);
    };
    measure();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    observer?.observe(element);
    window.addEventListener('resize', measure);
    void document.fonts?.ready.then(measure);
    return () => {
      active = false; observer?.disconnect(); window.removeEventListener('resize', measure);
      document.documentElement.style.removeProperty('--nowis-public-header-height');
    };
  }, []);
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape' && !document.querySelector('dialog[open]')) { setOpenPath(null); toggle.current?.focus(); } };
    const resize = () => { if (window.innerWidth >= 1200) setOpenPath(null); };
    document.addEventListener('keydown', escape);
    window.addEventListener('resize', resize);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', escape);
      window.removeEventListener('resize', resize);
    };
  }, [open]);
  const active = (href: string) => pathname === href || pathname.startsWith(href + '/');
  return <header className="nm-header" ref={header}>
    <nav className="nm-nav" aria-label="Navigation principale">
      <Link className="nm-brand" href="/" aria-label="Retour à l’accueil Création Nowis"><Image src="/nowis-mark.webp" width={44} height={44} alt="" /><span>NOWIS<small>Création avec l’IA</small></span></Link>
      <div className="nm-desktop-nav">{primary.map(link => link.href === '/radio'
        ? <div className="ns-nav-radio" key={link.href}><Link href={link.href} aria-current={active(link.href) ? 'page' : undefined}>{link.label}</Link><ShareMenu compact /></div>
        : <Link key={link.href} href={link.href} aria-current={active(link.href) ? 'page' : undefined}>{link.label}</Link>)}<Link href="/connexion">Mon compte</Link><a href={principalCrmUrl} referrerPolicy="no-referrer">CRM principal ↗</a><Link className="cta-primary" href="/contact#demande">Parler d’un projet ↗</Link></div>
      <button className="nm-menu-toggle" ref={toggle} type="button" aria-expanded={open} aria-controls="mobile-main-menu" aria-label={open ? 'Fermer le menu principal' : 'Ouvrir le menu principal'} onClick={() => setOpenPath(current => current === pathname ? null : pathname)}>{open ? 'Fermer ×' : 'Menu ☰'}</button>
      {open && <div id="mobile-main-menu" className="nm-mobile-menu">
        <p className="nm-eyebrow">Bienvenue chez Nowis</p>
        {primary.map(link => link.href === '/radio'
          ? <div className="ns-nav-radio" key={link.href}><Link href={link.href} aria-current={active(link.href) ? 'page' : undefined} onClick={() => setOpenPath(null)}>{link.label}<span aria-hidden="true">↗</span></Link><ShareMenu /></div>
          : <Link key={link.href} href={link.href} aria-current={active(link.href) ? 'page' : undefined} onClick={() => setOpenPath(null)}>{link.label}<span aria-hidden="true">↗</span></Link>)}
        <div className="nm-menu-secondary">{[{label:'Accueil',href:'/'},{label:'Mon compte',href:'/connexion'},{label:'Tarifs',href:'/tarifs'},{label:'Contact',href:'/contact'},{label:'Ateliers',href:'/ateliers'},{label:'À propos',href:'/a-propos'},{label:'CRM principal ↗',href:principalCrmUrl}].map(link => <Link key={link.href} href={link.href} onClick={() => setOpenPath(null)}>{link.label}</Link>)}</div>
        <Link className="cta-primary" href="/contact#demande" onClick={() => setOpenPath(null)}>Parler d’un projet ↗</Link>
      </div>}
    </nav>
    <VisitorCounters />
  </header>;
}
