import { ExternalLink, MapPin } from 'lucide-react';
import { GlassCard } from './GlassCard';
import { WhatsAppIcon } from './WhatsAppIcon';
import { buildMapEmbedUrl, buildMapSearchUrl, buildWhatsAppUrl } from '../lib/format';
import { useLanguage } from '../lib/i18n';
import type { ShopInfo } from '../types';

interface LocationMapBandProps {
  shop: ShopInfo | null;
}

export function LocationMapBand({ shop }: LocationMapBandProps) {
  const { t } = useLanguage();
  const address = shop?.address ?? '[ADDRESS]';
  const hours = shop?.hoursText ?? '[HOURS]';
  const whatsappNumber = shop?.whatsappNumber ?? '[NUMBER]';
  const mapUrl = buildMapSearchUrl(address, shop?.mapUrl);
  const embedUrl = buildMapEmbedUrl(address, shop?.mapEmbedUrl);

  return (
    <section
      id="google-map-location"
      aria-label={t.footer.locationTitle}
      className="mx-auto w-full max-w-7xl px-4 pb-10 sm:px-6 lg:px-8"
    >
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
              href={buildWhatsAppUrl(whatsappNumber, t.home.whatsappDefaultMsg)}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-whatsapp px-5 py-2.5 text-xs sm:text-sm"
            >
              <WhatsAppIcon className="h-4 w-4" />
              <span>{t.home.chatCta}</span>
            </a>
            <a
              href={mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-outline-gold px-5 py-2.5 text-xs sm:text-sm"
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
              className="group relative flex h-56 w-full flex-col items-center justify-center overflow-hidden px-6 text-center transition-colors hover:bg-[#1E0809] sm:h-64"
            >
              {/* Subtle architectural street-grid backdrop */}
              <svg
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.16]"
                xmlns="http://www.w3.org/2000/svg"
              >
                <defs>
                  <pattern id="bj-map-grid" width="44" height="44" patternUnits="userSpaceOnUse">
                    <path
                      d="M 44 0 L 0 0 0 44"
                      fill="none"
                      stroke="#D6B876"
                      strokeWidth="0.6"
                    />
                  </pattern>
                </defs>
                <rect width="100%" height="100%" fill="url(#bj-map-grid)" />
                <path
                  d="M0 140 Q 260 95 540 165 T 1280 120"
                  fill="none"
                  stroke="#D6B876"
                  strokeWidth="1.2"
                  strokeDasharray="4 6"
                />
                <path
                  d="M180 0 Q 340 130 290 280"
                  fill="none"
                  stroke="#D6B876"
                  strokeWidth="0.9"
                  opacity="0.7"
                />
                <path
                  d="M840 0 Q 760 120 960 280"
                  fill="none"
                  stroke="#D6B876"
                  strokeWidth="0.9"
                  opacity="0.7"
                />
              </svg>

              {/* Soft radial gold beacon behind pin */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute h-44 w-44 rounded-full bg-[radial-gradient(circle,rgba(214,184,118,0.22)_0%,transparent_72%)] transition-transform duration-300 group-hover:scale-110"
              />

              <span className="relative inline-flex h-12 w-12 items-center justify-center rounded-full border border-[#D6B876]/55 bg-[#2B1011]/90 text-[#D6B876] shadow-[0_0_24px_rgba(214,184,118,0.28)] transition-transform duration-300 group-hover:-translate-y-0.5">
                <MapPin className="h-5 w-5" />
              </span>

              <p className="relative font-display mt-3.5 text-xl font-medium text-[#EAD9D0] sm:text-2xl">
                {t.brandName}
              </p>
              <p className="relative mt-1 text-xs text-[#CBB6AB]">
                {t.footer.tapHint}
              </p>
              <span className="relative mt-3 inline-flex items-center gap-1.5 rounded-full border border-[#D6B876]/35 bg-[#D6B876]/12 px-3.5 py-1 text-[11px] font-semibold text-[#E5CD96] transition-colors group-hover:bg-[#D6B876]/22">
                <span>{mapUrl.replace(/^https?:\/\//i, '')}</span>
                <ExternalLink className="h-3 w-3" />
              </span>
            </a>
          )}
        </div>
      </GlassCard>
    </section>
  );
}
