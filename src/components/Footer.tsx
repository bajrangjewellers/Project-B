import { Link, useLocation } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { LocationMapBand } from './LocationMapBand';
import { buildTelUrl, DEFAULT_SHOP_DETAILS, localizeShopValue } from '../lib/format';
import { useLanguage } from '../lib/i18n';
import type { RatesSnapshot, ShopInfo } from '../types';

interface FooterProps {
  shop: ShopInfo | null;
  rates: RatesSnapshot | null;
}

export function Footer({ shop, rates }: FooterProps) {
  const { lang, t } = useLanguage();
  const { pathname } = useLocation();
  const showMap = !pathname.startsWith('/admin');
  const address = localizeShopValue(
    shop?.address,
    DEFAULT_SHOP_DETAILS.address,
    t.shopDetails.address,
    lang,
  );
  const hours = localizeShopValue(
    shop?.hoursText,
    DEFAULT_SHOP_DETAILS.hoursText,
    t.shopDetails.hours,
    lang,
  );
  const phone = shop?.phone ?? DEFAULT_SHOP_DETAILS.phone;

  return (
    <footer className="mt-8 pb-8">
      {showMap && <LocationMapBand shop={shop} />}

      <div className="mx-auto max-w-2xl px-6 pb-8">
        <div className="h-px bg-gradient-to-r from-transparent via-[#D6B876]/30 to-transparent" />
      </div>

      <div className="border-t border-[#D6B876]/14">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-6 pb-24 text-center text-[11px] text-[#CBB6AB]/80 sm:flex-row sm:px-6 sm:pb-6 sm:pr-20 sm:text-left lg:px-8 lg:pr-24">
          <div className="flex flex-col items-center gap-2 sm:flex-row sm:items-center sm:gap-2.5">
            {shop?.hasCustomLogo !== false && <BrandLogo size="sm" useCustomLogo decorative />}
            <span className="max-w-sm">
              {t.brandName}, {address}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
            <a
              href={buildTelUrl(phone)}
              className="font-medium text-[#EAD9D0] hover:text-[#DFC17F] font-numeric transition-colors"
            >
              {phone}
            </a>
            <span aria-hidden="true" className="text-[#D6B876]/40">·</span>
            <span>{hours}</span>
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

          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/privacy"
              className="text-[#CBB6AB]/75 hover:text-[#D6B876] transition-colors"
            >
              {t.footer.privacy}
            </Link>
            <span aria-hidden="true" className="text-[#D6B876]/30">·</span>
            <Link
              to="/admin"
              className="inline-flex items-center gap-1 text-[#CBB6AB]/65 hover:text-[#D6B876] transition-colors"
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
