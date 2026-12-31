import { config } from '../config.js';
import {
  getLatestFetchLog,
  getLatestRatesByPurity,
  getRateSettings,
  insertFetchLog,
  upsertRateRow,
  type RateSettings,
  type StoredRateRow,
} from '../db.js';
import { fetchIbjaRatesForDate, round2 } from './ibja.js';
import { fetchLiveSpotRates, validateMarketUpdatedAt } from './spot.js';

export interface AdminRatesSnapshot {
  gold24kPerGram: number | null; // Purity 999
  gold22kPerGram: number | null; // Purity 916
  gold20kPerGram: number | null; // Purity 833
  gold18kPerGram: number | null; // Purity 750
  silverPerGram: number | null; // Purity 999 silver
  gold24kBasePerGram: number | null;
  gold22kBasePerGram: number | null;
  gold20kBasePerGram: number | null;
  gold18kBasePerGram: number | null;
  silverBasePerGram: number | null;
  source: 'IBJA' | 'LIVE_SPOT' | 'MANUAL' | 'UNAVAILABLE';
  isLiveSpot: boolean;
  isManualOverride: boolean;
  isOld: boolean; // True when last fetch failed or rate is stale
  isOverDayOldOnTradingDay: boolean; // True => replace estimate with "Ask us on WhatsApp"
  lastFetchFailed: boolean;
  lastFetchMessage: string | null;
  rateDate: string | null; // YYYY-MM-DD
  sessionLabel: string | null; // AM | PM | SPOT | MANUAL
  lastUpdated: string | null; // ISO timestamp
  marketUpdatedAt?: string | null; // Upstream market quote timestamp
  usdToInr?: number | null; // Live FX used for INR conversion
  providerDetail?: string | null;
  manualNote: string | null;
  tradingDayToday: boolean;
  ibjaConfigured: boolean;
}

export type PublicRatesSnapshot = Omit<
  AdminRatesSnapshot,
  | 'gold24kBasePerGram'
  | 'gold22kBasePerGram'
  | 'gold20kBasePerGram'
  | 'gold18kBasePerGram'
  | 'silverBasePerGram'
  | 'lastFetchMessage'
  | 'providerDetail'
  | 'ibjaConfigured'
>;

const COLD_RETRY_COOLDOWN_MS = 5 * 1000;
let spotAttemptedAtMs = 0;
let spotLastFailedAtMs = 0;
let spotInFlight: Promise<unknown> | null = null;

/**
 * Returns YYYY-MM-DD string in IST (Asia/Kolkata).
 */
export function getIstTodayIso(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(now);
  const dd = parts.find((p) => p.type === 'day')?.value ?? '01';
  const mm = parts.find((p) => p.type === 'month')?.value ?? '01';
  const yyyy = parts.find((p) => p.type === 'year')?.value ?? '2026';
  return `${yyyy}-${mm}-${dd}`;
}

export function isIstTradingDay(date: Date): boolean {
  const weekday = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
  }).format(date);
  return weekday !== 'Sat' && weekday !== 'Sun';
}

export function countTradingDaysSince(rateDateIso: string, now = new Date()): number {
  const todayIso = getIstTodayIso(now);
  if (rateDateIso >= todayIso) return 0;

  const start = new Date(`${rateDateIso}T00:00:00Z`);
  const end = new Date(`${todayIso}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 999;

  let tradingDays = 0;
  const cursor = new Date(start.getTime());
  cursor.setUTCDate(cursor.getUTCDate() + 1);
  while (cursor <= end) {
    const dow = cursor.getUTCDay();
    if (dow !== 0 && dow !== 6) tradingDays += 1;
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return tradingDays;
}

export function evaluateStaleness(
  rateDateIso: string | null,
  freshnessTimestampIso: string | null,
  now = new Date(),
): { isOld: boolean; isOverDayOldOnTradingDay: boolean; tradingDayToday: boolean } {
  const tradingDayToday = isIstTradingDay(now);
  if (!rateDateIso) {
    return { isOld: true, isOverDayOldOnTradingDay: true, tradingDayToday };
  }

  const tradingDaysDiff = countTradingDaysSince(rateDateIso, now);
  const rawAgeHours = freshnessTimestampIso
    ? (now.getTime() - new Date(freshnessTimestampIso).getTime()) / (1000 * 60 * 60)
    : 999;
  const ageHours = Number.isFinite(rawAgeHours) ? rawAgeHours : 999;

  const isOverDayOldOnTradingDay =
    tradingDayToday && (tradingDaysDiff > 1 || (tradingDaysDiff === 1 && ageHours > 36));
  const isOld = tradingDaysDiff >= 1 || ageHours > 20;

  return { isOld, isOverDayOldOnTradingDay, tradingDayToday };
}

function findPurity(rows: StoredRateRow[], purity: string): StoredRateRow | undefined {
  return rows.find((r) => r.purity === purity);
}

function addPremium(base: number | null, premium: number): number | null {
  if (base === null) return null;
  return round2(Math.max(0, base + premium));
}

/**
 * Returns true when no spot fetch has run or saved within intervalMs (default 1 hour).
 * Uses the newest of in-memory attempt time and persisted DB fetched_at so restarts honor the interval.
 */
export function isSpotFetchDue(
  nowMs: number,
  lastAttemptedAtMs: number,
  lastSavedFetchedAtMs: number | null,
  intervalMs = config.spot.cacheTtlMs,
): boolean {
  const latestMemoryMs = Number.isFinite(lastAttemptedAtMs) && lastAttemptedAtMs > 0 ? lastAttemptedAtMs : 0;
  const latestSavedMs =
    lastSavedFetchedAtMs !== null && Number.isFinite(lastSavedFetchedAtMs) && lastSavedFetchedAtMs > 0
      ? lastSavedFetchedAtMs
      : 0;
  const lastMs = Math.max(latestMemoryMs, latestSavedMs);
  if (lastMs === 0) return true;
  return nowMs - lastMs >= intervalMs;
}

function getLatestSpotFetchedAtMs(rows: StoredRateRow[]): number | null {
  let latestMs: number | null = null;
  for (const row of rows) {
    if (row.source !== 'LIVE_SPOT') continue;
    const ms = Date.parse(row.fetched_at);
    if (Number.isFinite(ms) && (latestMs === null || ms > latestMs)) {
      latestMs = ms;
    }
  }
  return latestMs;
}

/**
 * Fetches live gold & silver spot rates at most once per hour (cacheTtlMs) unless forced.
 * Persists quotes in MySQL/memory so restarts never trigger redundant upstream calls.
 */
export async function refreshLiveSpotRates(
  triggerSource: 'cron-cli' | 'cron-http' | 'startup' | 'auto-refresh',
  options: { force?: boolean } = {},
): Promise<{
  ok: boolean;
  status: string;
  recordsSaved: number;
  message: string;
}> {
  if (!config.spot.enabled) {
    return {
      ok: false,
      status: 'skipped',
      recordsSaved: 0,
      message: 'Live spot fallback is disabled (ENABLE_LIVE_SPOT_FALLBACK=false).',
    };
  }

  if (spotInFlight) {
    await spotInFlight;
    return { ok: true, status: 'deduped', recordsSaved: 0, message: 'Spot refresh already running.' };
  }

  if (!options.force) {
    const existingRows = await getLatestRatesByPurity(undefined);
    const lastSavedMs = getLatestSpotFetchedAtMs(existingRows);
    if (!isSpotFetchDue(Date.now(), spotAttemptedAtMs, lastSavedMs)) {
      const mins = Math.round(config.spot.cacheTtlMs / 60_000);
      return {
        ok: true,
        status: 'cached',
        recordsSaved: 0,
        message: `Using cached spot rates (refreshes every ${mins} min).`,
      };
    }
  }

  spotAttemptedAtMs = Date.now();
  const run = async () => {
    const result = await fetchLiveSpotRates();
    let recordsSaved = 0;

    if (result.ok && result.quote) {
      const q = result.quote;
      const entries: Array<{ purity: string; perGram: number; silverPerGram: number | null }> = [
        { purity: '999', perGram: q.gold24kPerGram, silverPerGram: q.silverPerGram },
        { purity: '916', perGram: q.gold22kPerGram, silverPerGram: q.silverPerGram },
        { purity: '833', perGram: q.gold20kPerGram, silverPerGram: q.silverPerGram },
        { purity: '750', perGram: q.gold18kPerGram, silverPerGram: q.silverPerGram },
      ];
      for (const e of entries) {
        await upsertRateRow({
          rate_date: q.rateDateIso,
          session_label: 'SPOT',
          purity: e.purity,
          gold_per_10g: round2(e.perGram * 10),
          gold_per_gram: e.perGram,
          silver_per_kg: e.silverPerGram !== null ? round2(e.silverPerGram * 1000) : null,
          silver_per_gram: e.silverPerGram,
          source: 'LIVE_SPOT',
          raw_payload: { ...q },
        });
        recordsSaved += 1;
      }
    }

    if (result.ok && result.quote) {
      spotLastFailedAtMs = 0;
    } else {
      spotLastFailedAtMs = Date.now();
    }

    if (triggerSource !== 'auto-refresh' || result.ok) {
      await insertFetchLog({
        trigger_source: triggerSource,
        status: result.ok ? 'success' : 'error',
        http_status: result.httpStatus,
        message: result.message,
        records_saved: recordsSaved,
      });
    }

    return {
      ok: result.ok,
      status: result.ok ? 'success' : 'error',
      recordsSaved,
      message: result.message,
    };
  };

  spotInFlight = run()
    .catch((err) => {
      spotLastFailedAtMs = Date.now();
      throw err;
    })
    .finally(() => {
      spotInFlight = null;
    });

  return spotInFlight as Promise<{
    ok: boolean;
    status: string;
    recordsSaved: number;
    message: string;
  }>;
}

/**
 * Triggers a non-blocking hourly spot refresh when TTL has elapsed (only when IBJA key isn't set).
 */
export function ensureSpotRefreshIfDue(lastSavedFetchedAtMs: number | null = null): void {
  if (config.ibja.configured || !config.spot.enabled) return;
  if (spotInFlight) return;
  if (!isSpotFetchDue(Date.now(), spotAttemptedAtMs, lastSavedFetchedAtMs)) return;
  void refreshLiveSpotRates('auto-refresh').catch(() => {
    // Failure already logged safely; retain last saved rate or UNAVAILABLE
  });
}

/**
 * Starts the hourly background spot-rate scheduler (skips upstream call if cached < 1h in MySQL).
 * Returns a stop function for graceful shutdown.
 */
export function startHourlySpotRateScheduler(): () => void {
  if (config.ibja.configured || !config.spot.enabled) {
    return () => {};
  }

  void refreshLiveSpotRates('startup')
    .then((res) => {
      console.log(`[SPOT] startup status=${res.status} — ${res.message}`);
    })
    .catch((err) => {
      console.error('[SPOT] startup refresh failed:', err instanceof Error ? err.message : err);
    });

  const timer = setInterval(() => {
    void refreshLiveSpotRates('auto-refresh').catch((err) => {
      console.error('[SPOT] scheduled refresh failed:', err instanceof Error ? err.message : err);
    });
  }, config.spot.cacheTtlMs);
  timer.unref();

  return () => clearInterval(timer);
}

async function buildRatesSnapshot(now = new Date()): Promise<AdminRatesSnapshot> {
  let [rows, settings, lastLog] = await Promise.all([
    getLatestRatesByPurity(config.ibja.configured ? 'IBJA' : undefined),
    getRateSettings(),
    getLatestFetchLog(),
  ]);

  const tradingDayToday = isIstTradingDay(now);

  // 1. Optional MySQL manual override takes top priority if enabled
  if (settings.manual_override_enabled) {
    const r24 = settings.manual_24k_per_gram;
    const r22 = settings.manual_22k_per_gram;
    const r20 = r24 !== null ? round2(r24 * (833 / 999)) : r22 !== null ? round2(r22 * (833 / 916)) : null;
    const r18 = settings.manual_18k_per_gram;
    const rAg = settings.manual_silver_per_gram;
    return {
      gold24kPerGram: r24 !== null ? round2(r24) : null,
      gold22kPerGram: r22 !== null ? round2(r22) : null,
      gold20kPerGram: r20,
      gold18kPerGram: r18 !== null ? round2(r18) : null,
      silverPerGram: rAg !== null ? round2(rAg) : null,
      gold24kBasePerGram: r24 !== null ? round2(r24) : null,
      gold22kBasePerGram: r22 !== null ? round2(r22) : null,
      gold20kBasePerGram: r20,
      gold18kBasePerGram: r18 !== null ? round2(r18) : null,
      silverBasePerGram: rAg !== null ? round2(rAg) : null,
      source: 'MANUAL',
      isLiveSpot: false,
      isManualOverride: true,
      isOld: false,
      isOverDayOldOnTradingDay: false,
      lastFetchFailed: false,
      lastFetchMessage: null,
      rateDate: settings.updated_at.slice(0, 10),
      sessionLabel: 'MANUAL',
      lastUpdated: settings.updated_at,
      marketUpdatedAt: null,
      usdToInr: null,
      providerDetail: null,
      manualNote: settings.manual_note,
      tradingDayToday,
      ibjaConfigured: config.ibja.configured,
    };
  }

  // On cold cache with live spot enabled, await the fetch so the first visitor gets real rates (never fake samples).
  if (!config.ibja.configured && config.spot.enabled) {
    if (rows.length === 0) {
      if (spotInFlight || Date.now() - spotLastFailedAtMs >= COLD_RETRY_COOLDOWN_MS) {
        try {
          await refreshLiveSpotRates('auto-refresh');
        } catch {
          // Safe fallback to UNAVAILABLE below
        }
        [rows, lastLog] = await Promise.all([
          getLatestRatesByPurity(undefined),
          getLatestFetchLog(),
        ]);
      }
    } else {
      ensureSpotRefreshIfDue(getLatestSpotFetchedAtMs(rows));
    }
  }

  const lastFetchFailed = lastLog?.status === 'error';

  // 2. Saved live rates from MySQL/memory (prefer IBJA rows when IBJA_API_KEY is configured)
  const usableRows = config.ibja.configured
    ? rows.filter((r) => r.source === 'IBJA')
    : rows;

  if (usableRows.length > 0) {
    const p999 = findPurity(usableRows, '999');
    const p916 = findPurity(usableRows, '916');
    const p833 = findPurity(usableRows, '833');
    const p750 = findPurity(usableRows, '750');
    const primary = p916 ?? p999 ?? p750 ?? usableRows[0];
    const silverRow = p999 ?? usableRows.find((r) => r.silver_per_gram !== null);

    const isLiveSpot = primary.source === 'LIVE_SPOT';
    const raw = (p999 ?? primary).raw_payload;
    const marketUpdatedAt =
      raw && raw.marketUpdatedAt !== undefined
        ? validateMarketUpdatedAt(raw.marketUpdatedAt, now)
        : null;
    const usdToInr =
      raw && typeof raw.usdToInr === 'number' && Number.isFinite(raw.usdToInr)
        ? raw.usdToInr
        : null;
    const providerDetail =
      raw && typeof raw.sourceDetail === 'string' ? raw.sourceDetail : null;

    const staleness = evaluateStaleness(
      primary.rate_date,
      marketUpdatedAt ?? primary.fetched_at,
      now,
    );

    const base24 = p999 ? p999.gold_per_gram : null;
    const base22 = p916 ? p916.gold_per_gram : null;
    const base20 = p833
      ? p833.gold_per_gram
      : base24 !== null
        ? round2(base24 * (833 / 999))
        : base22 !== null
          ? round2(base22 * (833 / 916))
          : null;
    const base18 = p750 ? p750.gold_per_gram : null;
    const baseAg = silverRow?.silver_per_gram ?? null;
    const premium20 =
      settings.premium_24k_per_gram !== 0
        ? round2(settings.premium_24k_per_gram * (833 / 999))
        : 0;

    return {
      gold24kPerGram: addPremium(base24, settings.premium_24k_per_gram),
      gold22kPerGram: addPremium(base22, settings.premium_22k_per_gram),
      gold20kPerGram: addPremium(base20, premium20),
      gold18kPerGram: addPremium(base18, settings.premium_18k_per_gram),
      silverPerGram: addPremium(baseAg, settings.premium_silver_per_gram),
      gold24kBasePerGram: base24,
      gold22kBasePerGram: base22,
      gold20kBasePerGram: base20,
      gold18kBasePerGram: base18,
      silverBasePerGram: baseAg,
      source: isLiveSpot ? 'LIVE_SPOT' : 'IBJA',
      isLiveSpot,
      isManualOverride: false,
      isOld: staleness.isOld || (lastFetchFailed && !isLiveSpot),
      isOverDayOldOnTradingDay: staleness.isOverDayOldOnTradingDay,
      lastFetchFailed,
      lastFetchMessage: lastFetchFailed ? (lastLog?.message ?? 'Last rate refresh failed.') : null,
      rateDate: primary.rate_date,
      sessionLabel: primary.session_label,
      lastUpdated: primary.fetched_at,
      marketUpdatedAt,
      usdToInr,
      providerDetail,
      manualNote: null,
      tradingDayToday: staleness.tradingDayToday,
      ibjaConfigured: config.ibja.configured,
    };
  }

  // 3. No live rate available — NEVER serve fake/sample numbers.
  return {
    gold24kPerGram: null,
    gold22kPerGram: null,
    gold20kPerGram: null,
    gold18kPerGram: null,
    silverPerGram: null,
    gold24kBasePerGram: null,
    gold22kBasePerGram: null,
    gold20kBasePerGram: null,
    gold18kBasePerGram: null,
    silverBasePerGram: null,
    source: 'UNAVAILABLE',
    isLiveSpot: false,
    isManualOverride: false,
    isOld: true,
    isOverDayOldOnTradingDay: true,
    lastFetchFailed,
    lastFetchMessage:
      lastLog?.message ??
      (config.ibja.configured
        ? 'No IBJA rates saved yet. Run the rate refresh job.'
        : 'Live bullion rate is currently unavailable.'),
    rateDate: null,
    sessionLabel: null,
    lastUpdated: null,
    marketUpdatedAt: null,
    usdToInr: null,
    providerDetail: null,
    manualNote: null,
    tradingDayToday,
    ibjaConfigured: config.ibja.configured,
  };
}

export async function getAdminRatesSnapshot(now = new Date()): Promise<AdminRatesSnapshot> {
  return buildRatesSnapshot(now);
}

export async function getPublicRatesSnapshot(now = new Date()): Promise<PublicRatesSnapshot> {
  const full = await buildRatesSnapshot(now);
  const {
    gold24kBasePerGram: _b24,
    gold22kBasePerGram: _b22,
    gold20kBasePerGram: _b20,
    gold18kBasePerGram: _b18,
    silverBasePerGram: _bAg,
    lastFetchMessage: _lfm,
    providerDetail: _pd,
    ibjaConfigured: _ic,
    ...publicSnapshot
  } = full;
  return publicSnapshot;
}

export async function refreshRatesFromIbja(
  triggerSource: 'cron-cli' | 'cron-http' | 'startup',
): Promise<{
  ok: boolean;
  status: string;
  recordsSaved: number;
  message: string;
}> {
  const result = await fetchIbjaRatesForDate();
  let recordsSaved = 0;

  if (result.ok && result.records.length > 0) {
    for (const rec of result.records) {
      await upsertRateRow({
        rate_date: rec.rateDateIso,
        session_label: rec.sessionLabel,
        purity: rec.purity,
        gold_per_10g: rec.goldPer10g,
        gold_per_gram: rec.goldPerGram,
        silver_per_kg: rec.silverPerKg,
        silver_per_gram: rec.silverPerGram,
        source: 'IBJA',
        raw_payload: rec.raw,
      });
      recordsSaved += 1;
    }
  }

  await insertFetchLog({
    trigger_source: triggerSource,
    status: result.status,
    http_status: result.httpStatus,
    message: result.message,
    records_saved: recordsSaved,
  });

  return {
    ok: result.ok,
    status: result.status,
    recordsSaved,
    message: result.message,
  };
}

export type { RateSettings };
