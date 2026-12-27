import { WhatsAppIcon } from './WhatsAppIcon';
import { buildWhatsAppUrl } from '../lib/format';
import { useLanguage } from '../lib/i18n';
import type { ProductItem } from '../types';

interface ProductCardProps {
  product: ProductItem;
  whatsappNumber: string;
  onQuickView: (product: ProductItem) => void;
  index?: number;
  variant?: 'carousel' | 'gallery';
}

export function ProductCard({
  product,
  whatsappNumber,
  onQuickView,
  index = 0,
  variant = 'gallery',
}: ProductCardProps) {
  const { lang, t } = useLanguage();
  const title = product.name[lang];
  const finish = product.finish[lang];
  const waHref = buildWhatsAppUrl(
    whatsappNumber,
    t.collection.productWaMsg(title, product.code),
  );

  const isCarousel = variant === 'carousel';

  return (
    <article
      data-card-index={index}
      className={
        isCarousel
          ? 'group snap-start shrink-0 w-[268px] sm:w-[300px] lg:w-[320px] flex flex-col'
          : 'group flex flex-col'
      }
    >
      {/* 4:5 product frame */}
      <button
        type="button"
        onClick={() => onQuickView(product)}
        className="relative block w-full aspect-[4/5] overflow-hidden rounded-none bg-[#0E0404] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DFC17F]"
        aria-label={`${t.collection.quickView}: ${title}`}
      >
        <img
          src={product.image}
          alt={title}
          width={750}
          height={1000}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center pb-4 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        >
          <span className="glass-pill rounded-full px-4 py-1.5 text-[10px] font-medium uppercase tracking-[0.2em] text-[#EAD9D0]">
            {t.collection.quickView}
          </span>
        </span>
      </button>

      {/* Clean 4-line editorial caption below photo */}
      <div className="pt-5 flex flex-col flex-1">
        <p className="text-[10px] font-medium uppercase tracking-[0.24em] text-[#C8AE77]">
          {t.categories[product.category]}
        </p>

        <button
          type="button"
          onClick={() => onQuickView(product)}
          className="mt-2 block text-left cursor-pointer"
        >
          <h3 className="font-display text-[24px] sm:text-[27px] font-normal leading-[1.15] text-[#F2E7E1] group-hover:text-[#DFC17F] transition-colors">
            {title}
          </h3>
        </button>

        <p className="mt-1.5 text-[13px] font-light text-[#CBB6AB]/78">
          {finish} · {product.code}
        </p>

        <div className="mt-3 pt-0.5 flex items-center justify-between gap-3">
          <p className="text-[14.5px] font-normal text-[#EAD9D0] font-numeric">
            {product.purity} · {product.approxWeightGrams.toFixed(1)} {t.rates.gramUnit}
          </p>

          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${t.collection.enquireWa}: ${title}`}
            title={t.collection.enquireWa}
            className="shrink-0 inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#25D366]/90 text-[#0D1F13] transition hover:bg-[#25D366] hover:scale-105"
          >
            <WhatsAppIcon className="h-4 w-4" />
          </a>
        </div>
      </div>
    </article>
  );
}
