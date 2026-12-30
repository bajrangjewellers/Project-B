import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { GlassCard } from '../components/GlassCard';
import { PageMeta } from '../components/PageMeta';
import { ProductCard } from '../components/ProductCard';
import { QuickViewModal } from '../components/QuickViewModal';
import { Reveal } from '../components/Reveal';
import { CalculatorPage } from './CalculatorPage';
import { ContactPage } from './ContactPage';
import { DEFAULT_SHOP_DETAILS, formatINR } from '../lib/format';
import { useLanguage } from '../lib/i18n';
import type { ProductItem, RatesSnapshot, ShopInfo } from '../types';

interface HomePageProps {
  products: ProductItem[];
  rates: RatesSnapshot | null;
  ratesLoading: boolean;
  shop: ShopInfo | null;
  onRefreshRates: () => Promise<RatesSnapshot | null>;
}

export function HomePage({ products, rates, ratesLoading, shop, onRefreshRates }: HomePageProps) {
  const { t } = useLanguage();
  const [selected, setSelected] = useState<ProductItem | null>(null);

  const whatsappNumber = shop?.whatsappNumber ?? DEFAULT_SHOP_DETAILS.whatsappNumber;
  const carouselProducts = products.slice(0, 6);

  const sourceTag = !rates
    ? ''
    : rates.source === 'LIVE_SPOT'
      ? t.rates.sourceLive
      : rates.source === 'IBJA'
        ? t.rates.sourceIbja
        : rates.source === 'MANUAL'
          ? t.rates.sourceManual
          : t.rates.sourceUnavailable;

  return (
    <>
      <PageMeta title={t.home.pageTitle} description={t.home.metaDesc} />

      {/* 1. Full-Bleed Editorial Hero with Blurred Signature Jewel Backdrop */}
      <section className="relative flex min-h-[70vh] sm:min-h-[76vh] lg:min-h-[82vh] items-center justify-center overflow-hidden px-4 pt-12 pb-16 sm:px-6 sm:pt-16 sm:pb-20">
        {/* Blurred hero backdrop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
        >
          <div
            className="relative h-[88%] w-[92%] max-w-[620px] sm:w-[72%] lg:max-w-[680px]"
            style={{
              WebkitMaskImage:
                'radial-gradient(ellipse 68% 72% at 50% 48%, rgba(0,0,0,0.95) 26%, rgba(0,0,0,0.45) 56%, transparent 80%)',
              maskImage:
                'radial-gradient(ellipse 68% 72% at 50% 48%, rgba(0,0,0,0.95) 26%, rgba(0,0,0,0.45) 56%, transparent 80%)',
            }}
          >
            <img
              src="/images/hero-necklace.webp"
              alt=""
              width={1000}
              height={750}
              fetchPriority="high"
              decoding="async"
              aria-hidden="true"
              className="h-full w-full object-cover object-center scale-105 blur-[18px] sm:blur-[24px] brightness-[1.02] saturate-[1.32] contrast-[1.14] opacity-90"
            />
          </div>
          <div className="absolute inset-0 bg-gradient-to-b from-[#1C0808]/45 via-transparent to-[#1C0808]" />
        </div>

        <div className="relative z-10 mx-auto max-w-4xl text-center">
          <p className="text-[11px] font-normal uppercase tracking-[0.36em] text-[#EAD9D0]/86 sm:text-xs">
            {t.home.eyebrow}
          </p>

          <h1 className="font-display mt-6 text-[clamp(3rem,8.4vw,6.35rem)] font-normal leading-[1.01] tracking-[-0.015em] text-[#F4E9E3] drop-shadow-[0_4px_24px_rgba(0,0,0,0.4)]">
            <span>{t.home.heroLine1} </span>
            <em className="italic font-normal text-[#DFC17F]">{t.home.heroItalic}</em>
            <br />
            <span>{t.home.heroLine2}</span>
          </h1>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
            <Link
              to="/collection"
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#DFC17F] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#1C0808] transition hover:bg-[#EAD19A] sm:text-[12px]"
            >
              <span>{t.home.ctaExplore}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <a
              href="#calculator"
              onClick={(e) => {
                e.preventDefault();
                const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
                document.getElementById('calculator')?.scrollIntoView({
                  behavior: reduced ? 'auto' : 'smooth',
                  block: 'start',
                });
              }}
              className="inline-flex items-center justify-center rounded-full border border-[#EAD9D0]/26 bg-[#1C0808]/45 px-6 py-2.5 text-xs font-medium uppercase tracking-[0.16em] text-[#EAD9D0]/92 backdrop-blur-sm transition hover:border-[#DFC17F]/65 hover:text-[#DFC17F] sm:text-[12px]"
            >
              <span>{t.home.ctaCalculate}</span>
            </a>
          </div>
        </div>
      </section>

      {/* 2. THE COLLECTION Horizontal Editorial Strip */}
      <Reveal>
        <section className="py-12 sm:py-16">
          <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8">
            <h2 className="text-center text-2xl font-light uppercase tracking-[0.34em] text-[#EAD9D0] sm:text-3xl lg:text-[42px]">
              {t.home.collectionHeading}
            </h2>
          </div>

          <div className="mt-10 overflow-x-auto no-scrollbar snap-x snap-mandatory scroll-px-4 sm:scroll-px-6 lg:scroll-px-8">
            <div className="mx-auto flex max-w-[1240px] gap-6 px-4 pb-4 sm:gap-7 sm:px-6 lg:px-8">
              {carouselProducts.map((item, idx) => (
                <ProductCard
                  key={item.id}
                  product={item}
                  whatsappNumber={whatsappNumber}
                  onQuickView={setSelected}
                  index={idx}
                  variant="carousel"
                />
              ))}
            </div>
          </div>

          <div className="mt-7 text-center">
            <Link
              to="/collection"
              className="inline-flex items-center gap-2 rounded-full border border-[#EAD9D0]/22 px-6 py-2.5 text-[11px] font-medium uppercase tracking-[0.2em] text-[#EAD9D0]/88 transition hover:border-[#DFC17F] hover:text-[#DFC17F]"
            >
              <span>{t.home.viewAll}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>
      </Reveal>

      {/* 2B. Shop by Category — Sharp-Corner Editorial 4-Column Row */}
      <section className="mx-auto max-w-[1240px] px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
        <Reveal>
          <div className="text-center">
            <p className="text-[10px] font-medium uppercase tracking-[0.3em] text-[#DFC17F]">
              {t.home.categoriesEyebrow}
            </p>
            <h2 className="font-display mt-3 text-3xl font-normal text-[#F4E9E3] sm:text-4xl lg:text-5xl">
              {t.home.categoriesHeading}
            </h2>
            <p className="mx-auto mt-3 max-w-md text-xs font-light text-[#CBB6AB]/82 sm:text-sm">
              {t.home.categoriesHint}
            </p>
          </div>
        </Reveal>

        <div className="mt-10 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
          {(
            [
              { key: 'rings', img: '/images/ring-solitaire.webp' },
              { key: 'necklaces', img: '/images/necklace-choker.webp' },
              { key: 'earrings', img: '/images/earrings-jhumka.webp' },
              { key: 'bangles', img: '/images/bangles-kada.webp' },
            ] as const
          ).map((cat, idx) => (
            <Reveal key={cat.key} delay={idx * 0.06}>
              <Link
                to={`/collection?category=${cat.key}`}
                className="group block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC17F]"
              >
                <div className="aspect-[4/5] w-full overflow-hidden rounded-none bg-[#0E0404]">
                  <img
                    src={cat.img}
                    alt={t.categories[cat.key]}
                    width={750}
                    height={1000}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                </div>
                <div className="pt-3.5">
                  <h3 className="font-display text-xl font-normal text-[#F2E7E1] transition-colors group-hover:text-[#DFC17F] sm:text-2xl">
                    {t.categories[cat.key]}
                  </h3>
                  <p className="mt-0.5 text-xs font-light text-[#CBB6AB]/75">
                    {t.home.categoryCaptions[cat.key]}
                  </p>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      {/* 3. Our Showroom — Full Split Band with Real Showroom Photo (About anchor) */}
      <section
        id="our-showroom"
        className="mt-8 scroll-mt-32 lg:scroll-mt-36 grid items-stretch border-y border-[#D6B876]/12 bg-[#140505] lg:grid-cols-12"
      >
        <Reveal className="relative aspect-[16/9] w-full overflow-hidden bg-[#140505] lg:col-span-7 lg:self-center">
          <img
            src="/images/showroom.webp"
            alt={t.home.workshopAlt}
            width={1600}
            height={900}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-contain object-center bg-[#140505]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#1C0808]/30 via-transparent to-[#1C0808]/10"
          />
        </Reveal>

        <Reveal delay={0.08} className="flex flex-col items-center justify-center bg-[#230B0C] px-4 py-9 sm:px-8 sm:py-10 lg:col-span-5 lg:px-8 lg:py-7">
          <div className="w-full max-w-md">
            <p className="text-[10px] font-medium uppercase tracking-[0.28em] text-[#DFC17F]">
              {t.home.atelierEyebrow}
            </p>
            <h2 className="font-display mt-2 text-2xl font-normal leading-tight text-[#F4E9E3] sm:text-[34px]">
              {t.home.atelierHeading}
            </h2>
            <p className="mt-2 text-xs font-light leading-relaxed text-[#CBB6AB]/85 sm:text-[13px]">
              {t.home.atelierSub}
            </p>
          </div>

          <GlassCard glow className="mt-5 w-full max-w-md p-4 sm:p-6">
            <dl className="grid grid-cols-2 gap-x-3 gap-y-4 sm:gap-x-6 sm:gap-y-5">
              <div className="min-w-0">
                <dt className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#CBB6AB]/65">
                  {t.home.craftCard.leadLabel}
                </dt>
                <dd className="font-display mt-1 text-[12px] leading-snug font-medium text-[#EAD9D0] font-numeric whitespace-nowrap sm:text-[15px]">
                  {t.home.craftCard.leadValue}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#CBB6AB]/65">
                  {t.home.craftCard.depositLabel}
                </dt>
                <dd className="font-display mt-1 text-[14px] leading-snug font-medium text-[#EAD9D0] font-numeric sm:text-[16px]">
                  {t.home.craftCard.depositValue}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#CBB6AB]/65">
                  {t.home.craftCard.metalsLabel}
                </dt>
                <dd className="font-display mt-1 text-[14px] leading-snug font-medium text-[#EAD9D0] font-numeric sm:text-[16px]">
                  {t.home.craftCard.metalsValue}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#CBB6AB]/65">
                  {t.home.craftCard.includesLabel}
                </dt>
                <dd className="font-display mt-1 text-[14px] leading-snug font-medium text-[#EAD9D0] sm:text-[16px]">
                  {t.home.craftCard.includesValue}
                </dd>
              </div>
            </dl>

            {rates && (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-[#D6B876]/18 pt-4 text-[11px] text-[#CBB6AB] font-numeric">
                <span className="whitespace-nowrap">
                  22K <strong className="text-[#EAD9D0]">{formatINR(rates.gold22kPerGram)}</strong>
                  {t.rates.perGram}
                </span>
                <span className="whitespace-nowrap">
                  20K <strong className="text-[#EAD9D0]">{formatINR(rates.gold20kPerGram)}</strong>
                  {t.rates.perGram}
                </span>
                <span className="whitespace-nowrap">
                  18K <strong className="text-[#EAD9D0]">{formatINR(rates.gold18kPerGram)}</strong>
                  {t.rates.perGram}
                </span>
                <span className="shrink-0 rounded-full border border-[#DFC17F]/35 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#DFC17F]">
                  {sourceTag}
                </span>
              </div>
            )}
          </GlassCard>
        </Reveal>
      </section>

      {/* 4. Calculator — immediately after About for seamless mobile scrolling */}
      <CalculatorPage
        rates={rates}
        ratesLoading={ratesLoading}
        shop={shop}
        onRefreshRates={onRefreshRates}
        embedded
      />

      {/* 5. Contact — immediately after Calculator for seamless mobile scrolling */}
      <ContactPage shop={shop} rates={rates} embedded />

      {/* Store promises */}
      <section className="mx-auto max-w-[1240px] px-4 pt-12 sm:px-6 sm:pt-16 lg:px-8 border-t border-[#D6B876]/14">
        <Reveal>
          <p className="text-center text-[10px] font-medium uppercase tracking-[0.3em] text-[#DFC17F]">
            {t.home.promisesEyebrow}
          </p>
        </Reveal>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {t.home.promises.map((item, idx) => (
            <Reveal key={item.title} delay={idx * 0.08}>
              <div className="h-full rounded-2xl border border-[#D6B876]/18 bg-[#220B0C]/65 p-7">
                <span className="text-[11px] font-semibold tracking-[0.2em] text-[#DFC17F]/75 font-numeric">
                  0{idx + 1}
                </span>
                <h3 className="font-display mt-3 text-2xl font-normal text-[#F4E9E3]">
                  {item.title}
                </h3>
                <p className="mt-2.5 text-xs font-light leading-relaxed text-[#CBB6AB]/82 sm:text-[13px]">
                  {item.body}
                </p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* 4. Centered Italic Pull Quote */}
      <Reveal>
        <section className="mx-auto max-w-2xl px-6 py-20 text-center sm:py-24">
          <blockquote className="font-display italic text-2xl font-normal leading-snug text-[#EAD9D0] sm:text-4xl">
            {t.home.quote}
          </blockquote>
          <p className="mt-6 text-[10px] font-semibold uppercase tracking-[0.28em] text-[#CBB6AB]/72">
            {t.home.quoteAttr}
          </p>
        </section>
      </Reveal>

      <QuickViewModal
        product={selected}
        whatsappNumber={whatsappNumber}
        onClose={() => setSelected(null)}
      />
    </>
  );
}
