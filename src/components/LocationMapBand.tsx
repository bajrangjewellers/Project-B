import { ExternalLink, MapPin, Phone } from 'lucide-react';
import { GlassCard } from './GlassCard';
import { Reveal } from './Reveal';
import { WhatsAppIcon } from './WhatsAppIcon';
import {
  buildMapEmbedUrl,
  buildMapSearchUrl,
  buildTelUrl,
  buildWhatsAppUrl,
  DEFAULT_SHOP_DETAILS,
  localizeShopValue,
} from '../lib/format';
import { useLanguage } from '../lib/i18n';
import type { ShopInfo } from '../types';

interface LocationMapBandProps {
  shop: ShopInfo | null;
}

export function LocationMapBand({ shop }: LocationMapBandProps) {
  const { lang, t } = useLanguage();
  const rawAddress = shop?.address ?? DEFAULT_SHOP_DETAILS.address;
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
  const whatsappNumber = shop?.whatsappNumber ?? DEFAULT_SHOP_DETAILS.whatsappNumber;
  const mapUrl = buildMapSearchUrl(rawAddress, shop?.mapUrl ?? DEFAULT_SHOP_DETAILS.mapUrl);
  const embedUrl = buildMapEmbedUrl(
    rawAddress,
    shop?.mapEmbedUrl,
    shop?.lat ?? DEFAULT_SHOP_DETAILS.lat,
    shop?.lng ?? DEFAULT_SHOP_DETAILS.lng,
  );

  return (
    <section
      id="google-map-location"
      aria-label={t.footer.locationTitle}
      className="mx-auto w-full max-w-7xl scroll-mt-32 lg:scroll-mt-36 px-4 pb-10 sm:px-6 lg:px-8"
    >
      <Reveal>
      <GlassCard className="overflow-hidden p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.26em] text-[#D6B876]">
              {t.footer.locationEyebrow}
            </p>
            <h2 className="font-display mt-1.5 text-2xl font-medium text-[#EAD9D0] sm:text-3xl">
              {t.footer.locationTitle}
            </h2>
            <p className="mt-1.5 text-xs text-[#CBB6AB]">
              {t.brandName} · {address} · {hours}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <a
              href={buildTelUrl(phone)}
              className="btn-outline-gold px-4 py-2.5 text-xs sm:text-sm font-numeric"
            >
              <Phone className="h-3.5 w-3.5 text-[#D6B876]" />
              <span>{t.footer.callLabel}</span>
            </a>
            <a
              href={buildWhatsAppUrl(whatsappNumber, t.home.whatsappDefaultMsg)}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-whatsapp px-4 py-2.5 text-xs sm:text-sm"
            >
              <WhatsAppIcon className="h-4 w-4" />
              <span>{t.home.chatCta}</span>
            </a>
            <a
              href={mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-outline-gold px-4 py-2.5 text-xs sm:text-sm"
            >
              <MapPin className="h-3.5 w-3.5 text-[#D6B876]" />
              <span>{t.footer.openMaps}</span>
              <ExternalLink className="h-3 w-3 opacity-75" />
            </a>
          </div>
        </div>

        <div className="mt-5 overflow-hidden rounded-2xl border border-[#D6B876]/22 bg-[#160606]">
          {embedUrl ? (
            <iframe
              title={`${t.brandName} — ${t.footer.locationTitle}`}
              src={embedUrl}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="block h-64 w-full border-0 sm:h-72 lg:h-80"
            />
          ) : (
            <a
              href={mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-56 w-full flex-col items-center justify-center px-6 text-center transition-colors hover:bg-[#1E0809] sm:h-64"
            >
              <MapPin className="h-6 w-6 text-[#D6B876]" />
              <p className="font-display mt-3 text-xl font-medium text-[#EAD9D0]">
                {t.brandName}
              </p>
              <p className="mt-1 text-xs text-[#CBB6AB]">{t.footer.tapHint}</p>
            </a>
          )}
        </div>
      </GlassCard>
      </Reveal>
    </section>
  );
}
