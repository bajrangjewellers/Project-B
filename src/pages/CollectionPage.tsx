import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PageMeta } from '../components/PageMeta';
import { ProductCard } from '../components/ProductCard';
import { QuickViewModal } from '../components/QuickViewModal';
import { Reveal } from '../components/Reveal';
import { DEFAULT_SHOP_DETAILS } from '../lib/format';
import { useLanguage } from '../lib/i18n';
import type { ProductCategory, ProductItem, ShopInfo } from '../types';

interface CollectionPageProps {
  products: ProductItem[];
  shop: ShopInfo | null;
}

type FilterKey = 'all' | ProductCategory;

const FILTERS: FilterKey[] = ['all', 'rings', 'necklaces', 'earrings', 'bangles'];

export function CollectionPage({ products, shop }: CollectionPageProps) {
  const { t } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const [selected, setSelected] = useState<ProductItem | null>(null);

  const whatsappNumber = shop?.whatsappNumber ?? DEFAULT_SHOP_DETAILS.whatsappNumber;
  const paramCat = (searchParams.get('category') ?? 'all').toLowerCase() as FilterKey;
  const activeFilter: FilterKey = FILTERS.includes(paramCat) ? paramCat : 'all';

  const filtered = useMemo(() => {
    if (activeFilter === 'all') return products;
    return products.filter((p) => p.category === activeFilter);
  }, [products, activeFilter]);

  const setFilter = (key: FilterKey) => {
    if (key === 'all') {
      searchParams.delete('category');
      setSearchParams(searchParams, { replace: true });
    } else {
      setSearchParams({ category: key }, { replace: true });
    }
  };

  return (
    <>
      <PageMeta title={t.collection.pageTitle} description={t.collection.metaDesc} />

      <section className="mx-auto max-w-[1240px] px-4 pt-12 pb-20 sm:px-6 sm:pt-16 lg:px-8">
        <h1 className="text-center text-[clamp(2.1rem,4.4vw,3.35rem)] font-light uppercase tracking-[0.34em] text-[#EAD9D0]">
          {t.collection.heading}
        </h1>

        <div
          className="mt-9 flex flex-wrap items-center justify-center gap-2.5 sm:mt-11 sm:gap-3"
          role="tablist"
          aria-label={t.collection.categoriesAria}
        >
          {FILTERS.map((key) => {
            const active = activeFilter === key;
            return (
              <button
                key={key}
                id={`filter-${key}`}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(key)}
                className={`rounded-full px-5 sm:px-6 py-2.5 text-[11px] font-medium uppercase tracking-[0.2em] transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#DFC17F] text-[#1C0808]'
                    : 'border border-[#EAD9D0]/22 bg-transparent text-[#EAD9D0]/86 hover:border-[#DFC17F]/65 hover:text-[#DFC17F]'
                }`}
              >
                {t.categories[key]}
              </button>
            );
          })}
        </div>

        <p className="mt-6 text-center text-xs font-light text-[#CBB6AB]/80 sm:text-[13px]">
          {t.collection.categoryDescs[activeFilter]}{' '}
          <span className="text-[#DFC17F]/90 font-numeric">
            · {filtered.length}{' '}
            {filtered.length === 1 ? t.collection.piecesSingular : t.collection.piecesPlural}
          </span>
        </p>

        {filtered.length === 0 ? (
          <div className="glass-panel mt-12 rounded-2xl p-10 text-center text-sm text-[#CBB6AB]">
            {t.collection.empty}
          </div>
        ) : (
          <div className="mt-12 grid grid-cols-1 gap-x-8 gap-y-12 sm:mt-14 sm:grid-cols-2 sm:gap-y-14 lg:grid-cols-3">
            {filtered.map((item, idx) => (
              <Reveal key={item.id} delay={Math.min((idx % 3) * 0.06, 0.12)}>
                <ProductCard
                  product={item}
                  whatsappNumber={whatsappNumber}
                  onQuickView={setSelected}
                  index={idx}
                  variant="gallery"
                />
              </Reveal>
            ))}
          </div>
        )}

        <Reveal>
          <div className="mx-auto mt-24 max-w-md text-center">
            <h2 className="font-display italic text-3xl font-normal text-[#DFC17F] sm:text-4xl">
              {t.collection.bespokeTitle}
            </h2>
            <p className="mt-3 text-sm font-light leading-relaxed text-[#CBB6AB]">
              {t.collection.bespokeBody}
            </p>
            <Link
              to="/contact"
              className="mt-7 inline-flex items-center justify-center rounded-full border border-[#EAD9D0]/24 px-7 py-2.5 text-[11px] font-medium uppercase tracking-[0.2em] text-[#EAD9D0] transition hover:border-[#DFC17F] hover:text-[#DFC17F]"
            >
              {t.collection.bespokeCta}
            </Link>
          </div>
        </Reveal>
      </section>

      <QuickViewModal
        product={selected}
        whatsappNumber={whatsappNumber}
        onClose={() => setSelected(null)}
      />
    </>
  );
}
