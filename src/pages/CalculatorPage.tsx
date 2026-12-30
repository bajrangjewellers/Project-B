import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { GlassCard } from '../components/GlassCard';
import { PageMeta } from '../components/PageMeta';
import { Reveal } from '../components/Reveal';
import { WhatsAppIcon } from '../components/WhatsAppIcon';
import { api } from '../lib/api';
import { buildWhatsAppUrl, DEFAULT_SHOP_DETAILS, formatINR, formatUpdatedTime } from '../lib/format';
import { useLanguage } from '../lib/i18n';
import type { CalculateResponse, CaratKey, MetalKey, RatesSnapshot, ShopInfo } from '../types';

interface CalculatorPageProps {
  rates: RatesSnapshot | null;
  ratesLoading?: boolean;
  shop: ShopInfo | null;
  onRefreshRates: () => Promise<RatesSnapshot | null>;
  embedded?: boolean;
}

const CARATS: { key: CaratKey; code: string }[] = [
  { key: '24K', code: '999' },
  { key: '22K', code: '916' },
  { key: '20K', code: '833' },
  { key: '18K', code: '750' },
];

const MAX_GOLD_GRAMS = 10_000;
const MAX_SILVER_GRAMS = 50_000;

function getActiveRate(rates: RatesSnapshot | null, metal: MetalKey, carat: CaratKey): number | null {
  if (!rates) return null;
  if (metal === 'silver') return rates.silverPerGram;
  if (carat === '24K') return rates.gold24kPerGram;
  if (carat === '22K') return rates.gold22kPerGram;
  if (carat === '20K') return rates.gold20kPerGram;
  return rates.gold18kPerGram;
}

export function CalculatorPage({
  rates,
  ratesLoading = false,
  shop,
  onRefreshRates,
  embedded = false,
}: CalculatorPageProps) {
  const { lang, t } = useLanguage();
  const [metal, setMetal] = useState<MetalKey>('gold');
  const [carat, setCarat] = useState<CaratKey>('22K');
  const [grams, setGrams] = useState<string>('10');
  const [calculating, setCalculating] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CalculateResponse | null>(null);

  const requestIdRef = useRef(0);
  const immediateNextRef = useRef(true);

  const whatsappNumber = shop?.whatsappNumber ?? DEFAULT_SHOP_DETAILS.whatsappNumber;
  const activeRate = getActiveRate(rates, metal, carat);
  const isRateUnavailable =
    !ratesLoading &&
    (!rates ||
      rates.source === 'UNAVAILABLE' ||
      rates.isOverDayOldOnTradingDay ||
      activeRate === null ||
      !Number.isFinite(activeRate));

  const sourceLabel = !rates
    ? ''
    : rates.source === 'LIVE_SPOT'
      ? t.rates.sourceLive
      : rates.source === 'IBJA'
        ? t.rates.sourceIbja
        : rates.source === 'MANUAL'
          ? t.rates.sourceManual
          : t.rates.sourceUnavailable;

  const badgeTone = !rates || rates.source === 'UNAVAILABLE'
    ? 'border-[#CBB6AB]/30 bg-[#2C1414]/70 text-[#CBB6AB]'
    : rates.isOld
      ? 'border-amber-400/50 bg-amber-500/18 text-amber-200'
      : rates.isLiveSpot
        ? 'border-emerald-400/40 bg-emerald-500/12 text-emerald-200'
        : 'border-[#DFC17F]/45 bg-[#DFC17F]/14 text-[#E5CD96]';

  const validateClient = useCallback(
    (raw: string, selectedMetal: MetalKey): string | null => {
      const trimmed = raw.trim();
      if (!trimmed) return t.calculator.errEmpty;
      if (!/^-?\d+(\.\d+)?$/.test(trimmed)) return t.calculator.errNumber;
      const n = Number(trimmed);
      if (!Number.isFinite(n) || n <= 0) return t.calculator.errRange;
      const max = selectedMetal === 'silver' ? MAX_SILVER_GRAMS : MAX_GOLD_GRAMS;
      if (n > max) {
        return selectedMetal === 'silver' ? t.calculator.errMaxSilver : t.calculator.errMaxGold;
      }
      return null;
    },
    [t.calculator.errEmpty, t.calculator.errNumber, t.calculator.errRange, t.calculator.errMaxGold, t.calculator.errMaxSilver],
  );

  const runCalculation = useCallback(
    async (selectedMetal: MetalKey, selectedCarat: CaratKey, rawGrams: string) => {
      const trimmed = rawGrams.trim();
      const validationMsg = validateClient(trimmed, selectedMetal);
      if (validationMsg) {
        requestIdRef.current += 1;
        setCalculating(false);
        setResult(null);
        setError(validationMsg);
        return;
      }

      const reqId = ++requestIdRef.current;
      setError(null);
      setCalculating(true);
      try {
        const response = await api.calculateMetal(
          selectedMetal,
          selectedMetal === 'silver' ? '999' : selectedCarat,
          trimmed,
        );
        if (reqId !== requestIdRef.current) return;
        setResult(response);
      } catch (err) {
        if (reqId !== requestIdRef.current) return;
        const localized = (err as { localizedMessage?: { en: string; hi: string } })
          .localizedMessage;
        setResult(null);
        setError(localized ? localized[lang] : t.calculator.errNetwork);
      } finally {
        if (reqId === requestIdRef.current) {
          setCalculating(false);
        }
      }
    },
    [lang, t.calculator.errNetwork, validateClient],
  );

  // Auto-calculate whenever metal, purity, weight, or live rates snapshot changes.
  useEffect(() => {
    if (ratesLoading) return undefined;
    if (isRateUnavailable) {
      requestIdRef.current += 1;
      setCalculating(false);
      setResult(null);
      return undefined;
    }

    const validationMsg = validateClient(grams, metal);
    if (validationMsg) {
      requestIdRef.current += 1;
      setCalculating(false);
      setResult(null);
      setError(validationMsg);
      return undefined;
    }

    setError(null);
    const delay = immediateNextRef.current ? 0 : 300;
    immediateNextRef.current = false;

    const timer = window.setTimeout(() => {
      void runCalculation(metal, carat, grams);
    }, delay);

    return () => window.clearTimeout(timer);
  }, [
    metal,
    carat,
    grams,
    ratesLoading,
    isRateUnavailable,
    activeRate,
    rates?.lastUpdated,
    rates?.marketUpdatedAt,
    runCalculation,
    validateClient,
  ]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isRateUnavailable || ratesLoading) return;
    void runCalculation(metal, carat, grams);
  };

  const handleRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    immediateNextRef.current = true;
    try {
      await onRefreshRates();
    } finally {
      setRefreshing(false);
    }
  };

  const handleMetalChange = (next: MetalKey) => {
    if (next === metal) return;
    immediateNextRef.current = true;
    setMetal(next);
    setError(null);
  };

  const handleCaratChange = (next: CaratKey) => {
    if (next === carat) return;
    immediateNextRef.current = true;
    setCarat(next);
    setError(null);
  };

  const formattedEstimate =
    result && !result.unavailable && result.estimatedValue !== undefined
      ? formatINR(result.estimatedValue, 0)
      : '';

  const appliedRate =
    result && !result.unavailable && typeof result.ratePerGram === 'number'
      ? formatINR(result.ratePerGram, result.metal === 'silver' ? 2 : 0)
      : '';

  const appliedSourceLabel = !result
    ? ''
    : result.source === 'LIVE_SPOT'
      ? t.rates.sourceLive
      : result.source === 'IBJA'
        ? t.rates.sourceIbja
        : result.source === 'MANUAL'
          ? t.rates.sourceManual
          : t.rates.sourceUnavailable;

  const isSilverResult = result?.metal === 'silver';
  const resultLabel = isSilverResult
    ? t.calculator.estimatedSilverLabel
    : t.calculator.estimatedGoldLabel;
  const resultDisclaimer = isSilverResult
    ? t.calculator.silverDisclaimer
    : t.calculator.disclaimer;
  const resultTime = result?.marketUpdatedAt ?? result?.lastUpdated ?? rates?.marketUpdatedAt ?? rates?.lastUpdated ?? null;

  return (
    <>
      {!embedded && <PageMeta title={t.calculator.pageTitle} description={t.calculator.metaDesc} />}

      <div
        id={embedded ? 'calculator' : undefined}
        className={embedded ? 'scroll-mt-32 lg:scroll-mt-36 border-t border-[#D6B876]/14' : undefined}
      >
        <section
          className={
            embedded
              ? 'mx-auto max-w-2xl px-4 pt-16 pb-14 sm:px-6 sm:pt-20 sm:pb-16'
              : 'mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-12'
          }
        >
        <div className="text-center">
          <p className="text-[10px] font-medium uppercase tracking-[0.32em] text-[#DFC17F]">
            {t.calculator.eyebrow}
          </p>
          {embedded ? (
            <h2 className="font-display mt-3 text-3xl font-normal text-[#F4E9E3] sm:text-5xl leading-[1.08]">
              {t.calculator.heading}
            </h2>
          ) : (
            <h1 className="font-display mt-3 text-3xl font-normal text-[#F4E9E3] sm:text-5xl leading-[1.08]">
              {t.calculator.heading}
            </h1>
          )}
          <p className="mx-auto mt-2.5 max-w-lg text-xs font-light text-[#CBB6AB] sm:text-sm">
            {t.calculator.subtitle}
          </p>
        </div>

        <Reveal y={14}>
        <GlassCard glow className="mt-7 rounded-2xl p-5 sm:p-8">
          {/* Live source bar + manual refresh button */}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2.5 border-b border-[#D6B876]/16 pb-3.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              {ratesLoading && !rates ? (
                <span className="h-5 w-20 animate-pulse rounded-full bg-[#DFC17F]/14" />
              ) : (
                rates && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${badgeTone}`}
                  >
                    {rates.source === 'UNAVAILABLE' ? null : rates.isOld ? (
                      <AlertTriangle className="h-2.5 w-2.5" />
                    ) : (
                      rates.isLiveSpot && (
                        <span
                          className="h-1.5 w-1.5 rounded-full bg-emerald-400 motion-safe:animate-pulse"
                          aria-hidden="true"
                        />
                      )
                    )}
                    {sourceLabel}
                    {rates.source !== 'UNAVAILABLE' && rates.isOld && ` · ${t.rates.oldBadge}`}
                  </span>
                )
              )}
              {rates?.lastUpdated && (
                <span className="text-[11px] text-[#CBB6AB]/75 font-numeric">
                  {t.rates.updated}: {formatUpdatedTime(rates.marketUpdatedAt ?? rates.lastUpdated, lang)}
                </span>
              )}
            </div>

            <button
              id="calculator-refresh-btn"
              type="button"
              onClick={handleRefresh}
              disabled={refreshing || ratesLoading}
              aria-label={refreshing ? t.calculator.refreshingRate : t.calculator.refreshRate}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#D6B876]/28 bg-[#1C0808]/65 px-3 py-1 text-[11px] font-medium text-[#EAD9D0]/88 transition hover:border-[#DFC17F] hover:text-[#DFC17F] disabled:opacity-55 cursor-pointer"
            >
              <RefreshCw className={`h-3 w-3 text-[#DFC17F] ${refreshing ? 'animate-spin' : ''}`} />
              <span>{refreshing ? t.calculator.refreshingRate : t.calculator.refreshRate}</span>
            </button>
          </div>

          {/* Segmented Gold / Silver toggle */}
          <div className="mb-6">
            <span id="metal-toggle-label" className="sr-only">
              {t.calculator.metalLabel}
            </span>
            <div
              role="group"
              aria-labelledby="metal-toggle-label"
              className="metal-switch mx-auto max-w-xs"
            >
              <span
                aria-hidden="true"
                className={`metal-switch-thumb ${metal === 'silver' ? 'translate-x-full' : 'translate-x-0'}`}
              />
              <button
                id="metal-gold-btn"
                type="button"
                aria-pressed={metal === 'gold'}
                onClick={() => handleMetalChange('gold')}
                className={`metal-switch-btn ${
                  metal === 'gold' ? 'text-[#1C0808]' : 'text-[#EAD9D0]/80 hover:text-[#DFC17F]'
                }`}
              >
                {t.calculator.metalGold}
              </button>
              <button
                id="metal-silver-btn"
                type="button"
                aria-pressed={metal === 'silver'}
                onClick={() => handleMetalChange('silver')}
                className={`metal-switch-btn ${
                  metal === 'silver' ? 'text-[#1C0808]' : 'text-[#EAD9D0]/80 hover:text-[#DFC17F]'
                }`}
              >
                {t.calculator.metalSilver}
              </button>
            </div>
          </div>

          {isRateUnavailable ? (
            <div className="rounded-2xl border border-amber-400/35 bg-amber-500/10 p-6 text-center">
              <AlertTriangle className="mx-auto h-6 w-6 text-amber-300" />
              <h2 className="font-display mt-3 text-2xl font-normal text-[#EAD9D0]">
                {t.calculator.askWaTitle}
              </h2>
              <p className="mx-auto mt-2 max-w-sm text-xs text-[#CBB6AB]">
                {t.calculator.askWaBody}
              </p>
              <a
                href={buildWhatsAppUrl(
                  whatsappNumber,
                  t.calculator.waAskMsg(metal, metal === 'silver' ? '999' : carat, grams.trim()),
                )}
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
              {metal === 'gold' ? (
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
                      const rateValue = getActiveRate(rates, 'gold', option.key);
                      return (
                        <button
                          key={option.key}
                          id={`carat-${option.key}`}
                          type="button"
                          onClick={() => handleCaratChange(option.key)}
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
                          <span className="mt-1 block text-[11px] text-[#CBB6AB]/80 font-numeric">
                            {ratesLoading && rateValue === null
                              ? '…'
                              : `${formatINR(rateValue)}${t.rates.perGram}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div>
                  <span className="block text-[11px] font-semibold uppercase tracking-[0.2em] text-[#DFC17F]">
                    {t.calculator.caratLabel}
                  </span>
                  <div
                    id="silver-purity-card"
                    className="mt-2.5 flex items-center justify-between gap-4 rounded-2xl border border-[#DFC17F]/45 bg-[#DFC17F]/10 px-4 py-3.5"
                  >
                    <div>
                      <p className="text-base font-semibold text-[#F4E9E3]">
                        {t.calculator.silverTitle}
                      </p>
                      <p className="text-[11px] text-[#DFC17F] font-numeric">
                        {t.calculator.silverCode}
                      </p>
                    </div>
                    <p className="text-lg font-semibold text-[#F4E9E3] font-numeric">
                      {ratesLoading && activeRate === null
                        ? '…'
                        : `${formatINR(activeRate, 2)}${t.rates.perGram}`}
                    </p>
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="metal-weight-input"
                  className="block text-[11px] font-semibold uppercase tracking-[0.2em] text-[#DFC17F]"
                >
                  {t.calculator.weightLabel}
                </label>
                <div className="relative mt-2">
                  <input
                    id="metal-weight-input"
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={grams}
                    onChange={(e) => {
                      setGrams(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder={t.calculator.weightPlaceholder}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? 'weight-error' : undefined}
                    className="w-full rounded-2xl border border-[#EAD9D0]/22 bg-[#160505]/80 px-4 py-3.5 pr-16 text-base font-medium text-[#EAD9D0] font-numeric placeholder:text-[#CBB6AB]/45 transition focus:border-[#DFC17F] focus:outline-none focus:ring-2 focus:ring-[#DFC17F]/20"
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
                disabled={calculating || ratesLoading}
                className="w-full rounded-full bg-[#DFC17F] px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#1C0808] transition hover:bg-[#EAD19A] disabled:opacity-65 cursor-pointer sm:text-sm"
              >
                {calculating ? t.calculator.calculating : t.calculator.calculateBtn}
              </button>
            </form>
          )}

          {/* Estimated value output */}
          {!isRateUnavailable && result && !error && (
            <div
              key={result.unavailable ? 'unavail' : `${result.metal}-${result.carat}-${result.grams}-${result.estimatedValue}`}
              className="page-enter mt-6 rounded-2xl border border-[#DFC17F]/28 bg-[#180606]/82 p-5 text-center sm:p-6"
            >
              {result.unavailable ? (
                <>
                  <p className="font-display text-2xl font-normal text-[#EAD9D0]">
                    {t.calculator.askWaTitle}
                  </p>
                  <p className="mt-2 text-xs text-[#CBB6AB]">{t.calculator.askWaBody}</p>
                  <a
                    href={buildWhatsAppUrl(
                      whatsappNumber,
                      t.calculator.waAskMsg(metal, metal === 'silver' ? '999' : carat, grams.trim()),
                    )}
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
                    {resultLabel}
                  </p>
                  <p
                    id="estimated-value-output"
                    className="mt-1.5 text-4xl font-semibold tracking-tight text-[#F4E9E3] font-numeric sm:text-5xl"
                  >
                    {formattedEstimate}
                  </p>
                  {appliedRate && (
                    <p
                      id="applied-rate-summary"
                      className="mt-2 text-[11px] text-[#EAD9D0]/80 font-numeric"
                    >
                      {t.calculator.rateUsedLabel}: @ {appliedRate}
                      {t.rates.perGram} · {appliedSourceLabel}
                      {resultTime ? ` · ${formatUpdatedTime(resultTime, lang)}` : ''}
                    </p>
                  )}
                  <p className="mx-auto mt-2.5 max-w-sm text-xs leading-relaxed text-[#CBB6AB]">
                    {resultDisclaimer}
                  </p>
                  {result.isOld && (
                    <p className="mt-1.5 text-[10px] text-amber-200">
                      {t.calculator.oldAlert}
                    </p>
                  )}
                  <a
                    id="calculator-whatsapp-btn"
                    href={buildWhatsAppUrl(
                      whatsappNumber,
                      t.calculator.waEstimateMsg(
                        result.metal,
                        result.carat,
                        String(result.grams),
                        formattedEstimate,
                        Boolean(result.includesMakingAndGst),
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
        </Reveal>

        {/* Compact Live Reference Summary */}
        {rates && rates.source !== 'UNAVAILABLE' && (
          <Reveal delay={0.08}>
            <div className="mt-5 text-center text-[11px] text-[#CBB6AB]/75 font-numeric">
              <span className="text-[#DFC17F]/80">{t.calculator.rateRefLabel}:</span>{' '}
              24K {formatINR(rates.gold24kPerGram)} · 22K {formatINR(rates.gold22kPerGram)} · 20K{' '}
              {formatINR(rates.gold20kPerGram)} · 18K {formatINR(rates.gold18kPerGram)} ·{' '}
              {t.rates.labelSilver} {formatINR(rates.silverPerGram, 2)}
              {t.rates.perGram}
            </div>
          </Reveal>
        )}
        </section>
      </div>
    </>
  );
}
