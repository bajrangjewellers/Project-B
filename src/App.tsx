import { useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LocalBusinessSchema } from './components/LocalBusinessSchema';
import { WhatsAppIcon } from './components/WhatsAppIcon';
import { HomePage } from './pages/HomePage';
import { CollectionPage } from './pages/CollectionPage';
import { CalculatorPage } from './pages/CalculatorPage';
import { ContactPage } from './pages/ContactPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { AdminPage } from './pages/AdminPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { api } from './lib/api';
import { buildWhatsAppUrl, DEFAULT_SHOP_DETAILS } from './lib/format';
import { useLanguage } from './lib/i18n';
import type { ProductItem, RatesSnapshot, ShopInfo } from './types';

function AnimatedRoutes({
  products,
  rates,
  shop,
  onRatesChanged,
  onProductsChanged,
}: {
  products: ProductItem[];
  rates: RatesSnapshot | null;
  shop: ShopInfo | null;
  onRatesChanged: (next: RatesSnapshot) => void;
  onProductsChanged: (next: ProductItem[]) => void;
}) {
  const location = useLocation();

  useEffect(() => {
    if (location.hash) {
      const targetId = location.hash.slice(1);
      const timer = window.setTimeout(() => {
        document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' });
      }, 160);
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
            element={<HomePage products={products} rates={rates} shop={shop} />}
          />
          <Route path="/index.html" element={<Navigate to="/" replace />} />
          <Route
            path="/collection"
            element={<CollectionPage products={products} shop={shop} />}
          />
          <Route
            path="/calculator"
            element={<CalculatorPage rates={rates} shop={shop} />}
          />
          <Route path="/contact" element={<ContactPage shop={shop} rates={rates} />} />
          <Route path="/privacy" element={<PrivacyPage shop={shop} />} />
          <Route
            path="/admin"
            element={
              <AdminPage
                onRatesChanged={onRatesChanged}
                onProductsChanged={onProductsChanged}
              />
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </div>
    </ErrorBoundary>
  );
}

function FloatingWhatsApp({ shop }: { shop: ShopInfo | null }) {
  const { pathname } = useLocation();
  const { t } = useLanguage();
  if (pathname.startsWith('/admin')) return null;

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
  const { t } = useLanguage();
  const [rates, setRates] = useState<RatesSnapshot | null>(null);
  const [ratesLoading, setRatesLoading] = useState(true);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [shop, setShop] = useState<ShopInfo | null>(null);

  useEffect(() => {
    let active = true;

    const loadInitial = () => {
      Promise.all([
        api.getRates().catch(() => null),
        api.getProducts('all').catch(() => ({ products: [] })),
        api.getShop().catch(() => null),
      ]).then(([ratesData, catalogData, shopData]) => {
        if (!active) return;
        if (ratesData) setRates(ratesData);
        setProducts(catalogData.products);
        if (shopData) setShop(shopData);
        setRatesLoading(false);
      });
    };

    const refreshLive = () => {
      if (document.visibilityState !== 'visible') return;
      api.getRates().then((next) => {
        if (active && next) setRates(next);
      }).catch(() => {});
      api.getShop().then((next) => {
        if (active && next) setShop(next);
      }).catch(() => {});
    };

    loadInitial();
    const intervalId = window.setInterval(refreshLive, 60_000);
    document.addEventListener('visibilitychange', refreshLive);
    window.addEventListener('focus', refreshLive);

    return () => {
      active = false;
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
        <Navbar rates={rates} ratesLoading={ratesLoading} hasCustomLogo={shop?.hasCustomLogo !== false} />
        <main id="main-content" className="flex-1">
          <AnimatedRoutes
            products={products}
            rates={rates}
            shop={shop}
            onRatesChanged={(next) => setRates(next)}
            onProductsChanged={(next) => setProducts(next)}
          />
        </main>
        <Footer shop={shop} rates={rates} />
      </div>
      <FloatingWhatsApp shop={shop} />
    </MotionConfig>
  );
}
