import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  CheckCheck,
  Clock,
  ExternalLink,
  MapPin,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { GlassCard } from '../components/GlassCard';
import { PageMeta } from '../components/PageMeta';
import { Reveal } from '../components/Reveal';
import { WhatsAppIcon } from '../components/WhatsAppIcon';
import { api } from '../lib/api';
import {
  buildMapSearchUrl,
  buildTelUrl,
  buildWhatsAppUrl,
  cleanPhoneDigits,
  computeShopStatus,
  DEFAULT_SHOP_DETAILS,
  localizeShopValue,
} from '../lib/format';
import { useLanguage } from '../lib/i18n';
import type { ShopInfo } from '../types';

interface ContactPageProps {
  shop: ShopInfo | null;
  embedded?: boolean;
}

export function ContactPage({ shop, embedded = false }: ContactPageProps) {
  const { lang, t } = useLanguage();
  const [name, setName] = useState('');
  const [topicIndex, setTopicIndex] = useState<number | null>(null);
  const [enquiry, setEnquiry] = useState('');
  const [website, setWebsite] = useState('');
  const [quickReplyIndex, setQuickReplyIndex] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [formNotice, setFormNotice] = useState<
    | { type: 'ok'; key: 'saved' | 'waOnly' }
    | { type: 'err'; key: 'empty'; custom?: { en: string; hi: string } }
    | null
  >(null);

  useEffect(() => {
    const sync = () => setNow(new Date());
    const id = window.setInterval(sync, 60_000);
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('focus', sync);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('focus', sync);
    };
  }, []);

  const activeTopic =
    topicIndex !== null ? t.contact.topics[topicIndex] ?? '' : '';
  const activeEnquiry =
    quickReplyIndex !== null
      ? t.contact.quickReplies[quickReplyIndex] ?? enquiry
      : enquiry;

  const whatsappNumber = shop?.whatsappNumber ?? DEFAULT_SHOP_DETAILS.whatsappNumber;
  const phone = shop?.phone ?? DEFAULT_SHOP_DETAILS.phone;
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
  const hasPhone = cleanPhoneDigits(phone).length > 0;
  const mapUrl = buildMapSearchUrl(rawAddress, shop?.mapUrl ?? DEFAULT_SHOP_DETAILS.mapUrl);
  const liveStatus = computeShopStatus(
    shop?.status.openTime ?? DEFAULT_SHOP_DETAILS.openTime,
    shop?.status.closeTime ?? DEFAULT_SHOP_DETAILS.closeTime,
    shop?.status.closedDays ?? [],
    now,
  );
  const isOpen = liveStatus.isOpen;
  const istTime = liveStatus.istTime;

  const waMessage =
    name.trim() || activeTopic || activeEnquiry.trim()
      ? t.contact.waFormMsg(name.trim(), activeTopic, activeEnquiry.trim())
      : t.home.whatsappDefaultMsg;

  const waHref = buildWhatsAppUrl(whatsappNumber, waMessage);

  const handleEnquirySubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormNotice(null);

    if (activeEnquiry.trim().length < 2 && name.trim().length < 2) {
      setFormNotice({ type: 'err', key: 'empty' });
      return;
    }

    setSubmitting(true);
    try {
      await api.submitEnquiry({
        name: name.trim(),
        topic: activeTopic,
        message: activeEnquiry.trim(),
        lang,
        website,
      });
      setFormNotice({ type: 'ok', key: 'saved' });
    } catch (err) {
      const apiErr = err as Error & { localizedMessage?: { en: string; hi: string }; status?: number };
      if (apiErr.status === 400 || apiErr.status === 429) {
        setFormNotice({
          type: 'err',
          key: 'empty',
          custom: apiErr.localizedMessage,
        });
        setSubmitting(false);
        return;
      }
      setFormNotice({ type: 'ok', key: 'waOnly' });
    } finally {
      setSubmitting(false);
    }

    window.open(waHref, '_blank', 'noopener,noreferrer');
  };

  const formNoticeText = formNotice
    ? formNotice.type === 'ok'
      ? formNotice.key === 'saved'
        ? t.contact.savedNotice
        : t.contact.waOnlyNotice
      : formNotice.custom?.[lang] ?? t.contact.savedErr
    : '';

  return (
    <>
      {!embedded && <PageMeta title={t.contact.pageTitle} description={t.contact.metaDesc} />}

      <div
        id={embedded ? 'contact' : undefined}
        className={
          embedded
            ? 'relative scroll-mt-32 lg:scroll-mt-36 overflow-hidden border-t border-[#D6B876]/14'
            : 'relative overflow-hidden'
        }
      >
        {/* Subtle atmospheric emerald-meets-gold radial glow behind top status banner */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 h-[380px] w-[720px] rounded-full blur-3xl opacity-45"
          style={{
            background: isOpen
              ? 'radial-gradient(ellipse at center, rgba(37,211,102,0.18) 0%, rgba(214,184,118,0.08) 46%, transparent 74%)'
              : 'radial-gradient(ellipse at center, rgba(214,184,118,0.14) 0%, rgba(114,34,36,0.16) 50%, transparent 76%)',
          }}
        />

        <div className="relative mx-auto max-w-[1160px] px-4 pt-9 pb-16 sm:px-6 sm:pt-12 lg:px-8">
          {/* 1. Prominent WhatsApp Live Status Pill Banner */}
          <div className="mx-auto max-w-[560px]">
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className={`group flex items-center justify-between gap-3 rounded-2xl px-4 py-3 sm:px-5 sm:py-3.5 transition-transform duration-200 hover:-translate-y-0.5 ${
                isOpen
                  ? 'bg-[#25D366] text-[#091A10] shadow-[0_14px_44px_rgba(37,211,102,0.28)]'
                  : 'glass-panel text-[#EAD9D0]'
              }`}
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <span
                  className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-transform duration-200 group-hover:scale-105 ${
                    isOpen ? 'bg-[#091A10] text-[#25D366]' : 'bg-[#25D366]/16 text-[#25D366] border border-[#25D366]/35'
                  }`}
                >
                  <WhatsAppIcon className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold tracking-tight">
                    {t.brandName}
                  </p>
                  <p
                    className={`truncate text-xs ${
                      isOpen ? 'text-[#091A10]/80 font-medium' : 'text-[#CBB6AB]'
                    }`}
                  >
                    {isOpen ? t.contact.openNow : t.contact.closedNow} · {t.contact.bannerSub}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 flex-col items-end gap-1">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] ${
                    isOpen
                      ? 'bg-[#091A10] text-[#25D366]'
                      : 'border border-[#D6B876]/30 bg-[#1C0808]/80 text-[#CBB6AB]'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isOpen ? 'bg-[#25D366] motion-safe:animate-pulse' : 'bg-[#CBB6AB]/60'
                    }`}
                    aria-hidden="true"
                  />
                  {isOpen ? t.contact.liveBadge : t.contact.closedBadge}
                </span>
                {istTime && (
                  <span
                    className={`text-[10px] leading-none font-numeric ${
                      isOpen ? 'text-[#091A10]/80 font-medium' : 'text-[#CBB6AB]/75'
                    }`}
                  >
                    {istTime} {t.contact.istLabel}
                  </span>
                )}
              </div>
            </a>
          </div>

          {/* 2. Centered Editorial Contact Hero */}
          <section className="mx-auto mt-11 max-w-3xl text-center sm:mt-14">
            <p className="text-[11px] font-medium uppercase tracking-[0.3em] text-[#DFC17F]">
              {t.contact.eyebrow}
            </p>
            {embedded ? (
              <h2 className="font-display mt-4 text-[clamp(2.5rem,6vw,4.5rem)] font-normal leading-[1.03] tracking-[-0.015em] text-[#F4E9E3]">
                <span>{t.contact.heroLine1}</span>
                <br />
                <em className="italic font-normal text-[#DFC17F]">{t.contact.heroLine2}</em>
              </h2>
            ) : (
              <h1 className="font-display mt-4 text-[clamp(2.8rem,6.8vw,5.1rem)] font-normal leading-[1.03] tracking-[-0.015em] text-[#F4E9E3]">
                <span>{t.contact.heroLine1}</span>
                <br />
                <em className="italic font-normal text-[#DFC17F]">{t.contact.heroLine2}</em>
              </h1>
            )}
            <p className="mx-auto mt-5 max-w-xl text-sm font-light leading-relaxed text-[#E3D3CB]/82 sm:text-[15.5px]">
              {t.contact.subtitle}
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-whatsapp px-7 py-3 text-xs sm:text-sm"
              >
                <WhatsAppIcon className="h-4 w-4" />
                <span>{t.contact.ctaPrimary}</span>
                <ArrowRight className="h-4 w-4" />
              </a>
              <a
                href="#enquiry-section"
                className="inline-flex items-center justify-center rounded-full border border-[#EAD9D0]/26 bg-[#1C0808]/55 px-7 py-3 text-xs font-medium text-[#EAD9D0] backdrop-blur-sm transition hover:border-[#DFC17F] hover:text-[#DFC17F] sm:text-sm"
              >
                <span>{t.contact.ctaSecondary}</span>
              </a>
            </div>
          </section>

          {/* Contact options */}
          <Reveal>
          <section className="mt-14 grid gap-5 sm:mt-16 md:grid-cols-3 lg:gap-6">
            <GlassCard className="group flex flex-col justify-between rounded-2xl p-7 transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#25D366]/45">
              <div>
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#25D366]/35 bg-[#25D366]/12 text-[#25D366]">
                  <Phone className="h-5 w-5" />
                </div>
                <h2 className="font-display mt-6 text-2xl font-normal text-[#F4E9E3]">
                  {t.contact.cards.callTitle}
                </h2>
                <p className="mt-2.5 text-[13px] font-light leading-relaxed text-[#CBB6AB]">
                  {t.contact.cards.callBody}
                </p>
                <p className="mt-3 text-xs font-medium text-[#EAD9D0] font-numeric">
                  {t.contact.cards.callLabel}: {phone}
                </p>
              </div>
              <div className="mt-6 flex items-center justify-between pt-4 border-t border-[#D6B876]/14">
                {hasPhone ? (
                  <a
                    href={buildTelUrl(phone)}
                    className="text-xs font-semibold text-[#DFC17F] hover:text-[#F0DCAC]"
                  >
                    {t.contact.callNow} →
                  </a>
                ) : (
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-semibold text-[#25D366] hover:underline underline-offset-2"
                  >
                    {t.home.chatCta} →
                  </a>
                )}
                <Check className="h-4 w-4 text-[#25D366]" />
              </div>
            </GlassCard>

            <GlassCard className="group flex flex-col justify-between rounded-2xl p-7 transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#DFC17F]/45">
              <div>
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#D6B876]/32 bg-[#D6B876]/12 text-[#DFC17F]">
                  <MapPin className="h-5 w-5" />
                </div>
                <h2 className="font-display mt-6 text-2xl font-normal text-[#F4E9E3]">
                  {t.contact.cards.visitTitle}
                </h2>
                <p className="mt-2.5 text-[13px] font-light leading-relaxed text-[#CBB6AB]">
                  {address}
                </p>
                <p className="mt-2 text-xs text-[#CBB6AB]/80">
                  {t.contact.cards.hoursLabelShort}: {hours}
                </p>
              </div>
              <div className="mt-6 flex items-center justify-between pt-4 border-t border-[#D6B876]/14">
                <a
                  href={mapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#DFC17F] hover:text-[#F0DCAC]"
                >
                  <span>{t.contact.openMap}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
                <Check className="h-4 w-4 text-[#DFC17F]" />
              </div>
            </GlassCard>

            <GlassCard className="group flex flex-col justify-between rounded-2xl p-7 transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#DFC17F]/45">
              <div>
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#D6B876]/32 bg-[#D6B876]/12 text-[#DFC17F]">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <h2 className="font-display mt-6 text-2xl font-normal text-[#F4E9E3]">
                  {t.contact.cards.estimateTitle}
                </h2>
                <p className="mt-2.5 text-[13px] font-light leading-relaxed text-[#CBB6AB]">
                  {t.contact.cards.estimateBody}
                </p>
              </div>
              <div className="mt-6 flex items-center justify-between pt-4 border-t border-[#D6B876]/14">
                {embedded ? (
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
                    className="text-xs font-semibold text-[#DFC17F] hover:text-[#F0DCAC]"
                  >
                    {t.nav.calculator} ↑
                  </a>
                ) : (
                  <Link
                    to="/calculator"
                    className="text-xs font-semibold text-[#DFC17F] hover:text-[#F0DCAC]"
                  >
                    {t.nav.calculator} →
                  </Link>
                )}
                <Check className="h-4 w-4 text-[#DFC17F]" />
              </div>
            </GlassCard>
          </section>
          </Reveal>

          {/* 4. Split Enquiry Form + Live WhatsApp Chat Card Preview */}
          <Reveal>
          <section id="enquiry-section" className="mt-24 scroll-mt-32 lg:scroll-mt-36 grid items-start gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5 space-y-6">
              <div>
                <h2 className="font-display text-4xl font-normal leading-[1.06] text-[#F4E9E3] sm:text-5xl">
                  <span>{t.contact.formTitle1}</span>
                  <br />
                  <em className="italic font-normal text-[#DFC17F]">{t.contact.formTitle2}</em>
                </h2>
                <p className="mt-3 text-sm font-light text-[#CBB6AB]">{t.contact.formSub}</p>
              </div>

              <div className="divide-y divide-[#D6B876]/16 border-t border-b border-[#D6B876]/16">
                <div className="flex flex-wrap items-center justify-between gap-2 py-3.5">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#DFC17F]">
                    {t.contact.phoneLabel}
                  </span>
                  <span className="text-sm font-medium text-[#EAD9D0] font-numeric">{phone}</span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 py-3.5">
                  <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#DFC17F]">
                    <Clock className="h-3 w-3" />
                    {t.contact.hoursLabel}
                  </span>
                  <span className="text-sm font-medium text-[#EAD9D0]">{hours}</span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 py-3.5">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#DFC17F]">
                    {t.contact.addressLabel}
                  </span>
                  <span className="text-sm font-medium text-[#EAD9D0] text-right">{address}</span>
                </div>
              </div>

              {/* Live WhatsApp-style Message Preview */}
              <div className="overflow-hidden rounded-2xl border border-[#25D366]/24 bg-[#111914]/90 shadow-[0_14px_32px_rgba(0,0,0,0.38)]">
                <div className="flex items-center justify-between gap-2 border-b border-[#25D366]/18 bg-[#16231B] px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <WhatsAppIcon className="h-4 w-4 text-[#25D366]" />
                    <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#B7E3C6]">
                      {t.contact.previewLabel}
                    </span>
                  </div>
                  <span className="text-[10px] text-[#9CC9AC] font-numeric">
                    {istTime || t.contact.istLabel}
                  </span>
                </div>
                <div className="p-4">
                  <div className="ml-auto max-w-[92%] rounded-2xl rounded-tr-sm bg-[#0E4427] px-3.5 py-2.5 text-xs leading-relaxed text-[#E7F8ED] whitespace-pre-line shadow-sm">
                    {waMessage}
                    <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-[#9FE4BA]/80">
                      <span>{t.contact.previewTyping}</span>
                      <CheckCheck className="h-3.5 w-3.5 text-[#53BDEB]" />
                    </div>
                  </div>
                </div>
              </div>

              <a
                href="#google-map-location"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#DFC17F] hover:text-[#F0DCAC]"
              >
                <MapPin className="h-4 w-4" />
                <span>{t.contact.openMap} ↓</span>
              </a>
            </div>

            <GlassCard glow className="lg:col-span-7 rounded-2xl p-6 sm:p-8">
              <form onSubmit={handleEnquirySubmit} noValidate className="space-y-5">
                <div>
                  <p className="mb-2.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#DFC17F]">
                    {t.contact.quickRepliesLabel}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {t.contact.quickReplies.map((reply, idx) => (
                      <button
                        key={idx}
                        type="button"
                        aria-pressed={quickReplyIndex === idx}
                        onClick={() => {
                          setQuickReplyIndex(idx);
                          setEnquiry(reply);
                          if (formNotice?.type === 'err') setFormNotice(null);
                        }}
                        className={`flex min-h-[40px] items-center justify-center rounded-full border px-3 py-1.5 text-center text-[11px] font-medium leading-tight transition cursor-pointer ${
                          quickReplyIndex === idx
                            ? 'border-[#25D366] bg-[#25D366]/18 text-[#E7F8ED]'
                            : 'border-[#D6B876]/26 bg-[#1C0808]/65 text-[#CBB6AB] hover:border-[#DFC17F] hover:text-[#EAD9D0]'
                        }`}
                      >
                        {reply}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#CBB6AB]/80">
                      {t.contact.nameLabel}
                    </span>
                    <input
                      id="enquiry-name"
                      type="text"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (formNotice?.type === 'err') setFormNotice(null);
                      }}
                      placeholder={t.contact.namePlaceholder}
                      className="mt-2 w-full rounded-xl border border-[#D6B876]/24 bg-[#140505]/75 px-3.5 py-2.5 text-sm text-[#EAD9D0] placeholder:text-[#CBB6AB]/40 focus:border-[#DFC17F] focus:outline-none"
                    />
                  </label>

                  <label className="block">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#CBB6AB]/80">
                      {t.contact.topicLabel}
                    </span>
                    <select
                      id="enquiry-topic"
                      value={topicIndex === null ? '' : String(topicIndex)}
                      onChange={(e) => setTopicIndex(e.target.value === '' ? null : Number(e.target.value))}
                      className="mt-2 w-full rounded-xl border border-[#D6B876]/24 bg-[#140505]/90 px-3.5 py-2.5 text-sm text-[#EAD9D0] focus:border-[#DFC17F] focus:outline-none"
                    >
                      <option value="">{t.contact.topicPlaceholder}</option>
                      {t.contact.topics.map((item, idx) => (
                        <option key={item} value={String(idx)}>
                          {item}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="block">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#CBB6AB]/80">
                    {t.contact.enquiryLabel}
                  </span>
                  <textarea
                    id="enquiry-message"
                    rows={4}
                    value={activeEnquiry}
                    onChange={(e) => {
                      setQuickReplyIndex(null);
                      setEnquiry(e.target.value);
                      if (formNotice?.type === 'err') setFormNotice(null);
                    }}
                    placeholder={t.contact.enquiryPlaceholder}
                    className="mt-2 w-full resize-y rounded-xl border border-[#D6B876]/24 bg-[#140505]/75 px-3.5 py-2.5 text-sm text-[#EAD9D0] placeholder:text-[#CBB6AB]/40 focus:border-[#DFC17F] focus:outline-none"
                  />
                </label>

                {formNotice && (
                  <div
                    role={formNotice.type === 'err' ? 'alert' : 'status'}
                    className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                      formNotice.type === 'ok'
                        ? 'border-emerald-400/40 bg-emerald-500/12 text-emerald-200'
                        : 'border-rose-400/40 bg-rose-500/12 text-rose-200'
                    }`}
                  >
                    <span>{formNoticeText}</span>
                    {formNotice.type === 'ok' && (
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ml-2 font-semibold underline underline-offset-2 text-emerald-100"
                      >
                        {t.contact.openWaNow}
                      </a>
                    )}
                  </div>
                )}

                {/* Hidden honeypot field against spam bots */}
                <div aria-hidden="true" className="hidden">
                  <label htmlFor="enquiry-website">Website</label>
                  <input
                    id="enquiry-website"
                    name="website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                  />
                </div>

                <button
                  id="contact-wa-send"
                  type="submit"
                  disabled={submitting}
                  className="btn-whatsapp w-full px-6 py-3.5 text-sm cursor-pointer disabled:opacity-65"
                >
                  <WhatsAppIcon className="h-4.5 w-4.5" />
                  <span>{submitting ? t.contact.sending : t.contact.sendWa}</span>
                </button>

                <p className="text-center text-[11px] text-[#CBB6AB]/72">
                  {t.privacy.formNote}{' '}
                  <Link
                    to="/privacy"
                    className="underline underline-offset-2 text-[#DFC17F] hover:text-[#F0DCAC]"
                  >
                    {t.privacy.linkLabel}
                  </Link>
                </p>
              </form>
            </GlassCard>
          </section>
          </Reveal>
        </div>
      </div>
    </>
  );
}
