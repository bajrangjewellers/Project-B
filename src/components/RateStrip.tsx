import { AlertTriangle } from 'lucide-react';
import { formatINR, formatUpdatedTime } from '../lib/format';
import { useLanguage } from '../lib/i18n';
import type { RatesSnapshot } from '../types';

interface RateStripProps {
  rates: RatesSnapshot | null;
  loading?: boolean;
}

export function RateStrip({ rates, loading }: RateStripProps) {
  const { lang, t } = useLanguage();

  const sourceLabel = !rates
    ? ''
    : rates.source === 'LIVE_SPOT'
      ? t.rates.sourceLive
      : rates.source === 'IBJA'
        ? t.rates.sourceIbja
        : rates.source === 'MANUAL'
          ? t.rates.sourceManual
          : t.rates.sourceUnavailable;

  const isUnavailable = !rates || rates.source === 'UNAVAILABLE';
  const showBadge = Boolean(rates) || !loading;

  const badgeTone = isUnavailable
    ? 'border-[#CBB6AB]/30 bg-[#2C1414]/70 text-[#CBB6AB]'
    : rates.isOld
      ? 'border-amber-400/50 bg-amber-500/18 text-amber-200'
      : rates.isLiveSpot
        ? 'border-emerald-400/40 bg-emerald-500/12 text-emerald-200'
        : 'border-[#DFC17F]/45 bg-[#DFC17F]/14 text-[#E5CD96]';

  const items = [
    { key: '24k', label: t.rates.label24k, dot: 'bg-[#DFC17F]', value: formatINR(rates?.gold24kPerGram) },
    { key: '22k', label: t.rates.label22k, dot: 'bg-[#E5CD96]', value: formatINR(rates?.gold22kPerGram) },
    { key: '20k', label: t.rates.label20k, dot: 'bg-[#CFAF6B]', value: formatINR(rates?.gold20kPerGram) },
    { key: '18k', label: t.rates.label18k, dot: 'bg-[#B18F4D]', value: formatINR(rates?.gold18kPerGram) },
    { key: 'ag', label: t.rates.labelSilver, dot: 'bg-[#C8C3BE]', value: formatINR(rates?.silverPerGram, 2) },
  ];

  const tooltip = rates?.lastUpdated
    ? [
        sourceLabel,
        rates.usdToInr ? `USD/INR ${rates.usdToInr}` : '',
        rates.providerDetail ?? '',
        `${t.rates.updated}: ${formatUpdatedTime(rates.marketUpdatedAt ?? rates.lastUpdated, lang)}`,
      ]
        .filter(Boolean)
        .join(' · ')
    : undefined;

  return (
    <div
      className="rate-strip mx-auto flex max-w-fit items-center justify-start gap-1 lg:gap-2 overflow-x-auto no-scrollbar rounded-full border border-[#D6B876]/18 bg-[#1E0809]/92 px-1.5 py-1 lg:px-2.5 backdrop-blur-xl shadow-[0_8px_24px_rgba(0,0,0,0.34)]"
      aria-label={t.rates.ratesTitle}
      title={tooltip}
    >
      {showBadge && (
        <span
          className={`shrink-0 inline-flex h-[20px] min-w-[46px] items-center justify-center gap-1 rounded-full border px-1.5 lg:px-2 text-[9px] font-bold tracking-wider uppercase leading-none ${badgeTone}`}
        >
          {isUnavailable ? null : rates.isOld ? (
            <AlertTriangle className="h-2.5 w-2.5" />
          ) : (
            rates.isLiveSpot && (
              <span
                className="h-1.5 w-1.5 rounded-full bg-emerald-400 motion-safe:animate-pulse"
                aria-hidden="true"
              />
            )
          )}
          {rates ? sourceLabel : t.rates.sourceUnavailable}
          {rates && !isUnavailable && rates.isOld && ` · ${t.rates.oldBadge}`}
        </span>
      )}

      {items.map((item) => (
        <div
          key={item.key}
          className="glass-rate-pill shrink-0 flex h-[22px] items-center justify-center gap-0.5 lg:gap-1 md:min-w-[106px] lg:min-w-[120px] rounded-full px-1.5 lg:px-2.5 text-[10px] lg:text-[11px] leading-none whitespace-nowrap"
        >
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${item.dot}`} aria-hidden="true" />
          <span className="text-[#CBB6AB]">{item.label}</span>
          <span className="font-semibold text-[#EAD9D0] font-numeric">
            {loading ? '…' : item.value}
          </span>
          <span className="text-[9px] lg:text-[10px] text-[#CBB6AB]/60">{t.rates.perGram}</span>
        </div>
      ))}

      {rates?.lastUpdated && (
        <span className="shrink-0 inline-flex min-w-[82px] lg:min-w-[96px] justify-center pr-0.5 lg:pr-1 text-[9.5px] lg:text-[10px] text-[#CBB6AB]/62 leading-none whitespace-nowrap font-numeric">
          {formatUpdatedTime(rates.marketUpdatedAt ?? rates.lastUpdated, lang)}
        </span>
      )}
    </div>
  );
}
