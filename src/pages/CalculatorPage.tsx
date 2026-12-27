import { useState, type FormEvent } from 'react';
import { AlertTriangle } from 'lucide-react';
import { GlassCard } from '../components/GlassCard';
import { PageMeta } from '../components/PageMeta';
import { WhatsAppIcon } from '../components/WhatsAppIcon';
import { api } from '../lib/api';
import { buildWhatsAppUrl, DEFAULT_SHOP_DETAILS, formatINR, formatUpdatedTime } from '../lib/format';
import { useLanguage } from '../lib/i18n';
import type { CalculateResponse, CaratKey, RatesSnapshot, ShopInfo } from '../types';

interface CalculatorPageProps {
  rates: RatesSnapshot | null;
  shop: ShopInfo | null;
}

const CARATS: { key: CaratKey; code: string }[] = [
  { key: '24K', code: '999' },
  { key: '22K', code: '916' },
  { key: '20K', code: '833' },
  { key: '18K', code: '750' },
];

export function CalculatorPage({ rates, shop }: CalculatorPageProps) {
  const { lang, t } = useLanguage();
  const [carat, setCarat] = useState<CaratKey>('22K');
  const [grams, setGrams] = useState<string>('10');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CalculateResponse | null>(null);

  const whatsappNumber = shop?.whatsappNumber ?? DEFAULT_SHOP_DETAILS.whatsappNumber;
  const showStaleAskOnly = Boolean(
    rates?.isOverDayOldOnTradingDay || rates?.source === 'UNAVAILABLE',
  );

  const sourceLabel = !rates
    ? ''
    : rates.source === 'LIVE_SPOT'
      ? t.rates.sourceLive
      : rates.source === 'SAMPLE'
        ? t.rates.sourceSample
        : rates.source === 'IBJA'
          ? t.rates.sourceIbja
          : rates.source === 'MANUAL'
            ? t.rates.sourceManual
            : t.rates.sourceUnavailable;

  const badgeTone = rates?.isOld
    ? 'border-amber-400/50 bg-amber-500/18 text-amber-200'
    : rates?.isLiveSpot
      ? 'border-emerald-400/40 bg-emerald-500/12 text-emerald-200'
      : 'border-[#DFC17F]/45 bg-[#DFC17F]/14 text-[#E5CD96]';

  const validateClient = (raw: string): string | null => {
    const trimmed = raw.trim();
    if (!trimmed) return t.calculator.errEmpty;
    if (!/^-?\d+(\.\d+)?$/.test(trimmed)) return t.calculator.errNumber;
    const n = Number(trimmed);
    if (!Number.isFinite(n) || n <= 0) return t.calculator.errRange;
    return null;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const validationMsg = validateClient(grams);
    if (validationMsg) {
      setResult(null);
      setError(validationMsg);
      return;
    }

    setLoading(true);
    try {
      const response = await api.calculateGold(carat, grams.trim());
      setResult(response);
    } catch (err) {
      const localized = (err as { localizedMessage?: { en: string; hi: string } })
        .localizedMessage;
      setResult(null);
      setError(localized ? localized[lang] : t.calculator.errNetwork);
    } finally {
      setLoading(false);
    }
  };

  const formattedEstimate =
    result && !result.unavailable && result.estimatedValue !== undefined
      ? formatINR(result.estimatedValue, 0)
      : '';

  return (
    <>
      <PageMeta title={t.calculator.pageTitle} description={t.calculator.metaDesc} />

      <section className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="text-center">
          <p className="text-[10px] font-medium uppercase tracking-[0.32em] text-[#DFC17F]">
            {t.rates.ratesTitle} · 24K · 22K · 20K · 18K
          </p>
          <h1 className="font-display mt-3 text-3xl font-normal text-[#F4E9E3] sm:text-5xl leading-[1.08]">
            {t.calculator.heading}
          </h1>
          <p className="mx-auto mt-2.5 text-xs font-light text-[#CBB6AB] sm:text-sm">
            {t.calculator.subtitle}
          </p>
        </div>

        <GlassCard glow className="mt-7 rounded-2xl p-6 sm:p-8">
          {rates && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-[#D6B876]/16 pb-3.5 text-xs">
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${badgeTone}`}
              >
                {rates.isOld && <AlertTriangle className="h-2.5 w-2.5" />}
                {sourceLabel}
                {rates.isOld && !rates.isSample && ` · ${t.rates.oldBadge}`}
              </span>
              {rates.lastUpdated && (
                <span className="text-[11px] text-[#CBB6AB]/75 font-numeric">
                  {t.rates.updated}: {formatUpdatedTime(rates.marketUpdatedAt ?? rates.lastUpdated, lang)}
                </span>
              )}
            </div>
          )}

          {showStaleAskOnly ? (
            <div className="rounded-2xl border border-amber-400/35 bg-amber-500/10 p-6 text-center">
              <AlertTriangle className="mx-auto h-6 w-6 text-amber-300" />
              <h2 className="font-display mt-3 text-2xl font-normal text-[#EAD9D0]">
                {t.calculator.askWaTitle}
              </h2>
              <p className="mx-auto mt-2 max-w-sm text-xs text-[#CBB6AB]">
                {t.calculator.askWaBody}
              </p>
              <a
                href={buildWhatsAppUrl(whatsappNumber, t.calculator.waAskMsg(carat, grams))}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-whatsapp mt-5 px-6 py-3 text-sm"
              >
                <WhatsAppIcon className="h-4.5 w-4.5" />
                <span>{t.calculator.askWaBtn}</span>
              </a>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-5">
              <div>
                <span
                  id="purity-label"
                  className="block text-[11px] font-semibold uppercase tracking-[0.2em] text-[#DFC17F]"
                >
                  {t.calculator.caratLabel}
                </span>
                <div
                  role="group"
                  aria-labelledby="purity-label"
                  className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4"
                >
                  {CARATS.map((option) => {
                    const active = carat === option.key;
                    const rateValue =
                      option.key === '24K'
                        ? rates?.gold24kPerGram
                        : option.key === '22K'
                          ? rates?.gold22kPerGram
                          : option.key === '20K'
                            ? rates?.gold20kPerGram
                            : rates?.gold18kPerGram;
                    return (
                      <button
                        key={option.key}
                        id={`carat-${option.key}`}
                        type="button"
                        onClick={() => {
                          setCarat(option.key);
                          setResult(null);
                        }}
                        aria-pressed={active}
                        className={`rounded-2xl border px-2.5 py-3 text-center transition cursor-pointer ${
                          active
                            ? 'border-[#DFC17F] bg-[#DFC17F]/16 text-[#F4E9E3]'
                            : 'border-[#EAD9D0]/18 bg-[#1C0808]/55 text-[#CBB6AB] hover:border-[#DFC17F]/50'
                        }`}
                      >
                        <span className="block text-lg font-semibold tracking-tight text-[#F4E9E3] font-numeric">
                          {option.key}
                        </span>
                        <span className="mt-0.5 block text-[10px] text-[#DFC17F] font-numeric">
                          {option.code}
                        </span>
                        {rateValue !== null && rateValue !== undefined && (
                          <span className="mt-1 block text-[11px] text-[#CBB6AB]/80 font-numeric">
                            {formatINR(rateValue)}
                            {t.rates.perGram}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="gold-weight-input"
                  className="block text-[11px] font-semibold uppercase tracking-[0.2em] text-[#DFC17F]"
                >
                  {t.calculator.weightLabel}
                </label>
                <div className="relative mt-2">
                  <input
                    id="gold-weight-input"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={grams}
                    onChange={(e) => {
                      setGrams(e.target.value);
                      if (error) setError(null);
                      setResult(null);
                    }}
                    placeholder={t.calculator.weightPlaceholder}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? 'weight-error' : undefined}
                    className="w-full rounded-2xl border border-[#EAD9D0]/22 bg-[#160505]/80 px-4 py-3.5 pr-14 text-base font-medium text-[#EAD9D0] font-numeric placeholder:text-[#CBB6AB]/45 transition focus:border-[#DFC17F] focus:outline-none focus:ring-2 focus:ring-[#DFC17F]/20"
                  />
                  <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-xs font-semibold text-[#DFC17F]">
                    {t.rates.gramUnit}
                  </span>
                </div>
                {error && (
                  <p id="weight-error" role="alert" className="mt-1.5 text-xs font-medium text-rose-300">
                    {error}
                  </p>
                )}
              </div>

              <button
                id="calculate-submit-btn"
                type="submit"
                disabled={loading}
                className="w-full rounded-full bg-[#DFC17F] px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#1C0808] transition hover:bg-[#EAD19A] disabled:opacity-65 cursor-pointer sm:text-sm"
              >
                {loading ? t.calculator.calculating : t.calculator.calculateBtn}
              </button>
            </form>
          )}

          {/* Estimated value output */}
          {result && !showStaleAskOnly && (
            <div
              key={result.unavailable ? 'unavail' : `${result.carat}-${result.grams}-${result.estimatedValue}`}
              className="page-enter mt-6 rounded-2xl border border-[#DFC17F]/28 bg-[#180606]/82 p-6 text-center"
            >
              {result.unavailable ? (
                <>
                  <p className="font-display text-2xl font-normal text-[#EAD9D0]">
                    {t.calculator.askWaTitle}
                  </p>
                  <p className="mt-2 text-xs text-[#CBB6AB]">{t.calculator.askWaBody}</p>
                  <a
                    href={buildWhatsAppUrl(whatsappNumber, t.calculator.waAskMsg(carat, grams))}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-whatsapp mt-4 px-6 py-2.5 text-sm"
                  >
                    <WhatsAppIcon className="h-4.5 w-4.5" />
                    <span>{t.calculator.askWaBtn}</span>
                  </a>
                </>
              ) : (
                <>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#DFC17F]">
                    {t.calculator.estimatedLabel}
                  </p>
                  <p
                    id="estimated-value-output"
                    className="mt-1.5 text-4xl font-semibold tracking-tight text-[#F4E9E3] font-numeric sm:text-5xl"
                  >
                    {formattedEstimate}
                  </p>
                  <p className="mx-auto mt-2.5 max-w-sm text-xs leading-relaxed text-[#CBB6AB]">
                    {t.calculator.disclaimer}
                  </p>
                  {result.isSample && (
                    <p className="mt-1.5 text-[10px] text-[#E5CD96]/80">
                      {t.calculator.sampleAlert}
                    </p>
                  )}
                  {result.source === 'LIVE_SPOT' && !result.isOld && (
                    <p className="mt-1.5 text-[10px] text-emerald-200/80">
                      {t.calculator.liveAlert}
                    </p>
                  )}
                  {result.isOld && !result.isSample && (
                    <p className="mt-1.5 text-[10px] text-amber-200">
                      {t.calculator.oldAlert}
                    </p>
                  )}
                  <a
                    id="calculator-whatsapp-btn"
                    href={buildWhatsAppUrl(
                      whatsappNumber,
                      t.calculator.waEstimateMsg(
                        result.carat,
                        String(result.grams),
                        formattedEstimate,
                        Boolean(result.isSample),
                      ),
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-whatsapp mt-5 w-full px-6 py-3 text-sm sm:w-auto"
                  >
                    <WhatsAppIcon className="h-4.5 w-4.5" />
                    <span>{t.calculator.sendWa}</span>
                  </a>
                </>
              )}
            </div>
          )}
        </GlassCard>

        {/* Compact Live Reference Summary */}
        {rates && (
          <div className="mt-5 text-center text-[11px] text-[#CBB6AB]/75 font-numeric">
            <span className="text-[#DFC17F]/80">{t.calculator.rateRefLabel}:</span>{' '}
            24K {formatINR(rates.gold24kPerGram)} · 22K {formatINR(rates.gold22kPerGram)} · 20K{' '}
            {formatINR(rates.gold20kPerGram)} · 18K {formatINR(rates.gold18kPerGram)} ·{' '}
            {t.rates.labelSilver} {formatINR(rates.silverPerGram, 2)}
            {t.rates.perGram}
          </div>
        )}
      </section>
    </>
  );
}
