import { Link } from 'react-router-dom';
import { Phone } from 'lucide-react';
import { GlassCard } from '../components/GlassCard';
import { PageMeta } from '../components/PageMeta';
import { Reveal } from '../components/Reveal';
import { buildTelUrl, DEFAULT_SHOP_DETAILS, localizeShopValue } from '../lib/format';
import { useLanguage } from '../lib/i18n';
import type { ShopInfo } from '../types';

interface PrivacyPageProps {
  shop: ShopInfo | null;
}

export function PrivacyPage({ shop }: PrivacyPageProps) {
  const { lang, t } = useLanguage();
  const phone = shop?.phone ?? DEFAULT_SHOP_DETAILS.phone;
  const address = localizeShopValue(
    shop?.address,
    DEFAULT_SHOP_DETAILS.address,
    t.shopDetails.address,
    lang,
  );

  return (
    <>
      <PageMeta title={t.privacy.pageTitle} description={t.privacy.metaDesc} />

      <section className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
        <p className="text-[10px] font-medium uppercase tracking-[0.3em] text-[#DFC17F]">
          {t.brandName}
        </p>
        <h1 className="font-display mt-3 text-4xl font-normal text-[#F4E9E3] sm:text-5xl">
          {t.privacy.heading}
        </h1>
        <p className="mt-3 text-sm font-light leading-relaxed text-[#CBB6AB]">
          {t.privacy.intro}
        </p>

        <Reveal>
        <GlassCard className="mt-8 space-y-6 rounded-2xl p-6 sm:p-8">
          {t.privacy.sections.map((section) => (
            <div key={section.title} className="space-y-2 border-b border-[#D6B876]/14 pb-5 last:border-b-0 last:pb-0">
              <h2 className="font-display text-2xl font-normal text-[#EAD9D0]">
                {section.title}
              </h2>
              <p className="text-sm font-light leading-relaxed text-[#CBB6AB]">
                {section.body}
              </p>
            </div>
          ))}

          <div className="rounded-xl border border-[#D6B876]/24 bg-[#180606]/70 p-4 text-xs text-[#CBB6AB]">
            <p className="font-semibold text-[#EAD9D0]">{t.brandName}</p>
            <p className="mt-1">{address}</p>
            <a
              href={buildTelUrl(phone)}
              className="mt-2 inline-flex items-center gap-1.5 font-medium text-[#DFC17F] hover:text-[#F0DCAC]"
            >
              <Phone className="h-3.5 w-3.5" />
              <span className="font-numeric">{phone}</span>
            </a>
          </div>
        </GlassCard>
        </Reveal>

        <div className="mt-8">
          <Link
            to="/contact"
            className="inline-flex items-center rounded-full border border-[#EAD9D0]/24 px-6 py-2.5 text-xs font-medium uppercase tracking-[0.16em] text-[#EAD9D0] transition hover:border-[#DFC17F] hover:text-[#DFC17F]"
          >
            {t.nav.contact}
          </Link>
        </div>
      </section>
    </>
  );
}
