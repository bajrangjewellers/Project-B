import { Link, useLocation } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { LocationMapBand } from './LocationMapBand';
import { useLanguage } from '../lib/i18n';
import type { RatesSnapshot, ShopInfo } from '../types';

interface FooterProps {
  shop: ShopInfo | null;
  rates: RatesSnapshot | null;
}

export function Footer({ shop, rates }: FooterProps) {
  const { t } = useLanguage();
  const { pathname } = useLocation();
  const showMap = !pathname.startsWith('/admin');

  return (
    <footer className="mt-8 pb-8">
      {showMap && <LocationMapBand shop={shop} />}

      <div className="mx-auto max-w-2xl px-6 pb-8">
        <div className="h-px bg-gradient-to-r from-transparent via-[#D6B876]/30 to-transparent" />
      </div>

      <div className="border-t border-[#D6B876]/14">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-6 pr-4 pb-20 text-center text-[11px] text-[#CBB6AB]/75 sm:flex-row sm:px-6 sm:pb-6 sm:pr-20 sm:text-left lg:px-8 lg:pr-24">
          <div className="flex items-center gap-2.5">
            {shop?.hasCustomLogo !== false && (
              <BrandLogo size="sm" useCustomLogo />
            )}
            <span>
              {t.brandName}, {shop?.address ?? '[ADDRESS]'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span>{shop?.hoursText ?? '[HOURS]'}</span>
            {rates && (
              <span className="rounded-full border border-[#D6B876]/25 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-[#D6B876]">
                {rates.source === 'LIVE_SPOT'
                  ? t.rates.sourceLive
                  : rates.source === 'MANUAL'
                    ? t.rates.sourceManual
                    : rates.source === 'SAMPLE'
                      ? t.rates.sourceSample
                      : rates.source === 'IBJA'
                        ? t.rates.sourceIbja
                        : t.rates.sourceUnavailable}
                {rates.isOld && !rates.isSample ? ` · ${t.rates.oldBadge}` : ''}
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            <span>© {t.brandName}</span>
            <Link
              to="/admin"
              className="inline-flex items-center gap-1 text-[#CBB6AB]/60 hover:text-[#D6B876] transition-colors"
              aria-label={t.nav.admin}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>{t.nav.admin}</span>
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
