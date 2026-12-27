import { Link } from 'react-router-dom';
import { GlassCard } from '../components/GlassCard';
import { PageMeta } from '../components/PageMeta';
import { useLanguage } from '../lib/i18n';

export function NotFoundPage() {
  const { t } = useLanguage();
  return (
    <>
      <PageMeta title={`${t.notFound.title} — ${t.brandName}`} description={t.notFound.body} noIndex />
      <section className="mx-auto max-w-lg px-4 py-24 text-center">
        <GlassCard className="rounded-2xl p-10">
          <p className="text-xs font-medium uppercase tracking-[0.28em] text-[#DFC17F]">404</p>
          <h1 className="font-display mt-3 text-4xl font-normal text-[#F4E9E3]">
            {t.notFound.title}
          </h1>
          <p className="mt-3 text-sm font-light text-[#CBB6AB]">{t.notFound.body}</p>
          <Link
            to="/"
            className="mt-7 inline-flex items-center justify-center rounded-full bg-[#DFC17F] px-7 py-2.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#1C0808] transition hover:bg-[#EAD19A]"
          >
            {t.notFound.cta}
          </Link>
        </GlassCard>
      </section>
    </>
  );
}
