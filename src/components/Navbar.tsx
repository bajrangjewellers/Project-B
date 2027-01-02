import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { LanguageWidget } from './LanguageWidget';
import { RateStrip } from './RateStrip';
import { useLanguage } from '../lib/i18n';
import type { RatesSnapshot } from '../types';

interface NavbarProps {
  rates: RatesSnapshot | null;
  ratesLoading: boolean;
  hasCustomLogo?: boolean;
  langTransition?: boolean;
}

export function Navbar({
  rates,
  ratesLoading,
  hasCustomLogo = false,
  langTransition = false,
}: NavbarProps) {
  const { t } = useLanguage();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const isAboutActive = location.pathname === '/' && location.hash === '#our-showroom';
  const isCalculatorActive = location.pathname === '/' && location.hash === '#calculator';
  const isContactActive = location.pathname === '/' && location.hash === '#contact';
  const isHomeActive =
    location.pathname === '/' && !isAboutActive && !isCalculatorActive && !isContactActive;

  const links = [
    { key: 'home', to: '/', label: t.nav.home, end: true, activeOverride: isHomeActive },
    { key: 'collection', to: '/collection', label: t.nav.collection },
    { key: 'about', to: '/#our-showroom', label: t.nav.about, activeOverride: isAboutActive },
    { key: 'calculator', to: '/#calculator', label: t.nav.calculator, activeOverride: isCalculatorActive },
    { key: 'contact', to: '/#contact', label: t.nav.contact, activeOverride: isContactActive },
  ];

  const handleLinkClick = (to: string) => {
    setMenuOpen(false);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const behavior: ScrollBehavior = reduced ? 'auto' : 'smooth';
    if (to.startsWith('/#') && location.pathname === '/') {
      const targetId = to.slice(2);
      document.getElementById(targetId)?.scrollIntoView({ behavior, block: 'start' });
    } else if (to === '/' && location.pathname === '/') {
      window.scrollTo({ top: 0, behavior });
    }
  };

  return (
    <header className="sticky top-0 z-40 px-3 pt-2.5 sm:px-5 lg:pt-3.5">
      {menuOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMenuOpen(false)}
          className="fixed inset-0 z-40 bg-[#0D0303]/55 backdrop-blur-[2px] md:hidden"
        />
      )}

      <div className="relative z-50">
        <div className="glass-nav mx-auto flex h-13 max-w-7xl items-center justify-between gap-2 rounded-full px-3.5 sm:h-14 sm:gap-3 sm:px-5 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:gap-4 lg:px-6">
          {/* Left: Italic Gold Wordmark (+ custom logo when uploaded) */}
          <Link
            to="/"
            onClick={() => handleLinkClick('/')}
            className="flex h-9 shrink-0 items-center gap-2 sm:gap-2.5 lg:justify-self-start group focus-visible:rounded-full"
          >
            {hasCustomLogo && (
              <BrandLogo
                size="sm"
                useCustomLogo
                decorative
                className="h-8 sm:h-9 transition-transform group-hover:scale-105"
              />
            )}
            <span
              className={`font-display italic whitespace-nowrap text-[15.5px] sm:text-[17px] lg:text-[21px] font-medium tracking-wide text-[#DFC17F] leading-none${
                langTransition ? ' lang-fade-inline' : ''
              }`}
            >
              {t.brandName}
            </span>
          </Link>

          {/* Center: Fixed-slot editorial nav links — dead-center across EN & HI */}
          <nav
            className={`hidden md:flex md:items-center lg:justify-self-center gap-1.5 lg:gap-2.5${
              langTransition ? ' lang-fade-inline' : ''
            }`}
            aria-label={t.nav.mainAria}
          >
            {links.map((link) => (
              <NavLink
                key={link.key}
                to={link.to}
                end={link.end}
                onClick={() => handleLinkClick(link.to)}
                className={({ isActive }) => {
                  const active = link.activeOverride !== undefined ? link.activeOverride : isActive;
                  return `relative inline-flex h-7 md:min-w-[66px] lg:w-[104px] items-center justify-center px-1 text-[10.5px] lg:text-[11px] font-medium uppercase tracking-[0.1em] lg:tracking-[0.16em] whitespace-nowrap leading-none transition-colors ${
                    active
                      ? 'text-[#F4E9E3] after:absolute after:inset-x-2 lg:after:inset-x-3 after:-bottom-0.5 after:h-px after:bg-[#DFC17F]'
                      : 'text-[#CBB6AB]/80 hover:text-[#DFC17F]'
                  }`;
                }}
              >
                {link.label}
              </NavLink>
            ))}
          </nav>

          {/* Right: Language Switch + Mobile Drawer Toggle */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3 lg:justify-self-end">
            <LanguageWidget />

            <button
              id="mobile-menu-toggle"
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={menuOpen ? t.nav.menuClose : t.nav.menuOpen}
              className="glass-pill inline-flex h-8.5 w-8.5 sm:h-9 sm:w-9 items-center justify-center rounded-full text-[#DFC17F] md:hidden cursor-pointer"
            >
              {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Unified Live Rate Strip (24K · 22K · 20K · 18K · Silver 999) on desktop & mobile */}
        <div className={`mt-2 px-0.5${langTransition ? ' lang-fade-inline' : ''}`}>
          <RateStrip rates={rates} loading={ratesLoading} />
        </div>

        {/* Mobile overlay drawer — never pushes page content down */}
        {menuOpen && (
          <nav
            id="mobile-nav-drawer"
            aria-label={t.nav.mobileAria}
            className="glass-panel drawer-enter md:hidden absolute inset-x-0 top-full z-50 mx-auto mt-2 max-w-md rounded-2xl p-2.5"
          >
            <div className="flex flex-col gap-1">
              {links.map((link) => (
                <NavLink
                  key={link.key}
                  to={link.to}
                  end={link.end}
                  onClick={() => handleLinkClick(link.to)}
                  className={({ isActive }) => {
                    const active = link.activeOverride !== undefined ? link.activeOverride : isActive;
                    return `rounded-xl px-4 py-3 text-xs font-semibold uppercase tracking-[0.18em] transition-colors ${
                      active
                        ? 'bg-[#DFC17F]/16 text-[#DFC17F] border border-[#DFC17F]/30'
                        : 'text-[#EAD9D0] hover:bg-[#DFC17F]/10 border border-transparent'
                    }`;
                  }}
                >
                  {link.label}
                </NavLink>
              ))}
            </div>
          </nav>
        )}
      </div>
    </header>
  );
}
