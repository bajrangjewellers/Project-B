import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LocalBusinessSchema } from './components/LocalBusinessSchema';
import { WhatsAppIcon } from './components/WhatsAppIcon';
import { HomePage } from './pages/HomePage';
import { CollectionPage } from './pages/CollectionPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { api } from './lib/api';
import { buildWhatsAppUrl, DEFAULT_SHOP_DETAILS } from './lib/format';
import { useLanguage } from './lib/i18n';
import type { AboutContent, ProductItem, RatesSnapshot, ShopInfo } from './types';

function AnimatedRoutes({
  products,
  about,
  rates,
  ratesLoading,
  shop,
  onRefreshRates,
}: {
  products: ProductItem[];
  about: AboutContent | null;
  rates: RatesSnapshot | null;
  ratesLoading: boolean;
  shop: ShopInfo | null;
  onRefreshRates: () => Promise<RatesSnapshot | null>;
}) {
  const location = useLocation();

  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (location.hash) {
      const targetId = location.hash.slice(1);
      const scrollToTarget = (triesLeft: number) => {
        const el = document.getElementById(targetId);
        if (el) {
          el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
          return;
        }
        if (triesLeft > 0) {
          window.requestAnimationFrame(() => scrollToTarget(triesLeft - 1));
        }
      };
      const timer = window.setTimeout(() => scrollToTarget(10), 120);
      return () => window.clearTimeout(timer);
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    return undefined;
  }, [location.pathname, location.hash]);

  return (
    <ErrorBoundary resetKey={location.pathname}>
      <div key={location.pathname} className="page-enter w-full">
        <Routes location={location}>
          <Route
            path="/"
            element={
              <HomePage
                products={products}
                about={about}
                rates={rates}
                ratesLoading={ratesLoading}
                shop={shop}
                onRefreshRates={onRefreshRates}
              />
            }
          />
          <Route path="/index.html" element={<Navigate to="/" replace />} />
          <Route path="/about" element={<Navigate to="/#our-showroom" replace />} />
          <Route
            path="/collection"
            element={<CollectionPage products={products} shop={shop} />}
          />
          <Route path="/calculator" element={<Navigate to="/#calculator" replace />} />
          <Route path="/contact" element={<Navigate to="/#contact" replace />} />
          <Route path="/privacy" element={<PrivacyPage shop={shop} />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </div>
    </ErrorBoundary>
  );
}

function FloatingWhatsApp({ shop }: { shop: ShopInfo | null }) {
  const { t } = useLanguage();

  const waHref = buildWhatsAppUrl(
    shop?.whatsappNumber ?? DEFAULT_SHOP_DETAILS.whatsappNumber,
    t.home.whatsappDefaultMsg,
  );

  return (
    <a
      id="floating-whatsapp-btn"
      href={waHref}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t.contact.ctaPrimary}
      title={t.contact.ctaPrimary}
      className="fixed right-4 bottom-4 sm:right-5 sm:bottom-5 z-30 inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#25D366] text-[#091A10] shadow-[0_10px_28px_rgba(37,211,102,0.42)] transition hover:scale-105 hover:bg-[#2AE06E]"
    >
      <WhatsAppIcon className="h-5.5 w-5.5" />
    </a>
  );
}

export function App() {
  const { lang, t } = useLanguage();
  const [rates, setRates] = useState<RatesSnapshot | null>(null);
  const [ratesLoading, setRatesLoading] = useState(true);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [about, setAbout] = useState<AboutContent | null>(null);
  const [shop, setShop] = useState<ShopInfo | null>(null);
  const [langTransition, setLangTransition] = useState(false);
  const firstLangRef = useRef(true);
  const activeRef = useRef(true);

  useEffect(() => {
    if (firstLangRef.current) {
      firstLangRef.current = false;
      return undefined;
    }
    setLangTransition(false);
    const raf = window.requestAnimationFrame(() => setLangTransition(true));
    const timer = window.setTimeout(() => setLangTransition(false), 320);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [lang]);

  const refreshRates = useCallback(async (): Promise<RatesSnapshot | null> => {
    try {
      const next = await api.getRates();
      if (activeRef.current && next) {
        setRates(next);
        return next;
      }
      return null;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    activeRef.current = true;

    const loadInitial = () => {
      Promise.all([
        api.getRates().catch(() => null),
        api.getProducts('all').catch(() => ({ products: [] })),
        api.getAbout().catch(() => ({ about: null })),
        api.getShop().catch(() => null),
      ]).then(([ratesData, catalogData, aboutData, shopData]) => {
        if (!activeRef.current) return;
        if (ratesData) setRates(ratesData);
        setProducts(catalogData.products);
        setAbout(aboutData.about);
        if (shopData) setShop(shopData);
        setRatesLoading(false);
      });
    };

    const refreshLive = () => {
      if (document.visibilityState !== 'visible') return;
      api.getRates().then((next) => {
        if (activeRef.current && next) setRates(next);
      }).catch(() => {});
      api.getShop().then((next) => {
        if (activeRef.current && next) setShop(next);
      }).catch(() => {});
    };

    loadInitial();
    const intervalId = window.setInterval(refreshLive, 60 * 1000);
    document.addEventListener('visibilitychange', refreshLive);
    window.addEventListener('focus', refreshLive);

    return () => {
      activeRef.current = false;
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', refreshLive);
      window.removeEventListener('focus', refreshLive);
    };
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <LocalBusinessSchema shop={shop} />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-full focus:bg-[#DFC17F] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-[#1C0808]"
      >
        {t.nav.skipToContent}
      </a>
      <div className="flex min-h-screen flex-col">
        <Navbar
          rates={rates}
          ratesLoading={ratesLoading}
          hasCustomLogo={shop?.hasCustomLogo !== false}
          langTransition={langTransition}
        />
        <main id="main-content" className={`flex-1${langTransition ? ' lang-transition' : ''}`}>
          <AnimatedRoutes
            products={products}
            about={about}
            rates={rates}
            ratesLoading={ratesLoading}
            shop={shop}
            onRefreshRates={refreshRates}
          />
        </main>
        <div className={langTransition ? 'lang-transition' : ''}>
          <Footer shop={shop} rates={rates} />
        </div>
      </div>
      <FloatingWhatsApp shop={shop} />
    </MotionConfig>
  );
}
