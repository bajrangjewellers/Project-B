import type { RatesSnapshot } from '../types';

const CACHE_KEY = 'bj_spot_rates_cache_v1';
const HOURLY_TTL_MS = 60 * 60 * 1000;
const TROY_OZ_TO_GRAMS = 31.1034768;
const INDIA_CUSTOMS_DUTY_FACTOR = 1.15;
const REQUEST_TIMEOUT_MS = 8000;

interface GoldApiPayload {
  price?: unknown;
  currency?: unknown;
  exchangeRate?: unknown;
  updatedAt?: unknown;
}

interface FrankfurterPayload {
  rates?: { INR?: unknown };
}

interface CachedEntry {
  fetchedAtMs: number;
  snapshot: RatesSnapshot;
}

let inFlight: Promise<RatesSnapshot | null> | null = null;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function getIstDateIso(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(date);
  const dd = parts.find((p) => p.type === 'day')?.value ?? '01';
  const mm = parts.find((p) => p.type === 'month')?.value ?? '01';
  const yyyy = parts.find((p) => p.type === 'year')?.value ?? '2026';
  return `${yyyy}-${mm}-${dd}`;
}

function isIstTradingDay(date = new Date()): boolean {
  const weekday = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
  }).format(date);
  return weekday !== 'Sat' && weekday !== 'Sun';
}

function validateMarketUpdatedAt(raw: unknown, now = new Date()): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const ms = Date.parse(trimmed);
  if (!Number.isFinite(ms)) return null;
  const nowMs = now.getTime();
  if (ms > nowMs + 60 * 60 * 1000) return null;
  if (nowMs - ms > 7 * 86400_000) return null;
  return new Date(ms).toISOString();
}

function readCachedSnapshot(allowExpired = false): RatesSnapshot | null {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedEntry;
    if (!parsed || typeof parsed.fetchedAtMs !== 'number' || !parsed.snapshot) return null;
    if (parsed.snapshot.source !== 'LIVE_SPOT') return null;
    const ageMs = Date.now() - parsed.fetchedAtMs;
    if (!allowExpired && (ageMs < 0 || ageMs >= HOURLY_TTL_MS)) return null;
    return allowExpired && ageMs >= HOURLY_TTL_MS
      ? { ...parsed.snapshot, isOld: true }
      : parsed.snapshot;
  } catch {
    return null;
  }
}

function writeCachedSnapshot(snapshot: RatesSnapshot): void {
  try {
    const entry: CachedEntry = { fetchedAtMs: Date.now(), snapshot };
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(entry));
  } catch {
    // Ignore storage quota/privacy mode errors
  }
}

function buildSnapshotFrom24k(
  gold24kPerGram: number,
  silverPerGram: number,
  usdToInr: number | null,
  marketUpdatedAt: string | null,
): RatesSnapshot | null {
  if (
    !Number.isFinite(gold24kPerGram) ||
    !Number.isFinite(silverPerGram) ||
    gold24kPerGram < 1000 ||
    gold24kPerGram > 100000 ||
    silverPerGram < 10 ||
    silverPerGram > 5000
  ) {
    return null;
  }
  const now = new Date();
  return {
    gold24kPerGram: round2(gold24kPerGram),
    gold22kPerGram: round2(gold24kPerGram * (916 / 999)),
    gold20kPerGram: round2(gold24kPerGram * (833 / 999)),
    gold18kPerGram: round2(gold24kPerGram * (750 / 999)),
    silverPerGram: round2(silverPerGram),
    source: 'LIVE_SPOT',
    isLiveSpot: true,
    isManualOverride: false,
    isOld: false,
    isOverDayOldOnTradingDay: false,
    lastFetchFailed: false,
    rateDate: getIstDateIso(now),
    sessionLabel: 'SPOT',
    lastUpdated: now.toISOString(),
    marketUpdatedAt,
    usdToInr: usdToInr !== null && Number.isFinite(usdToInr) ? round2(usdToInr) : null,
    manualNote: null,
    tradingDayToday: isIstTradingDay(now),
  };
}

async function fetchJson<T>(url: string): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(timer);
  }
}

async function fetchSpotDirectly(): Promise<RatesSnapshot | null> {
  // Primary: direct INR endpoints (CORS-enabled, keyless, no API secrets)
  try {
    const [xau, xag] = await Promise.all([
      fetchJson<GoldApiPayload>('https://api.gold-api.com/price/XAU/INR'),
      fetchJson<GoldApiPayload>('https://api.gold-api.com/price/XAG/INR'),
    ]);
    const xauCurrency = String(xau?.currency ?? '').toUpperCase();
    const xagCurrency = String(xag?.currency ?? '').toUpperCase();
    const xauInr = Number(xau?.price);
    const xagInr = Number(xag?.price);
    const fx = Number(xau?.exchangeRate);
    const marketUpdatedAt = validateMarketUpdatedAt(xau?.updatedAt);
    if (
      xauCurrency === 'INR' &&
      xagCurrency === 'INR' &&
      Number.isFinite(xauInr) &&
      xauInr > 50000 &&
      Number.isFinite(xagInr) &&
      xagInr > 500
    ) {
      const snap = buildSnapshotFrom24k(
        (xauInr * INDIA_CUSTOMS_DUTY_FACTOR) / TROY_OZ_TO_GRAMS,
        (xagInr * INDIA_CUSTOMS_DUTY_FACTOR) / TROY_OZ_TO_GRAMS,
        Number.isFinite(fx) && fx >= 40 && fx <= 200 ? fx : null,
        marketUpdatedAt,
      );
      if (snap) return snap;
    }
  } catch {
    // Fall through to secondary USD + FX endpoints
  }

  // Secondary fallback: USD spot + Frankfurter FX
  try {
    const [xau, xag, fxRes] = await Promise.all([
      fetchJson<GoldApiPayload>('https://api.gold-api.com/price/XAU'),
      fetchJson<GoldApiPayload>('https://api.gold-api.com/price/XAG'),
      fetchJson<FrankfurterPayload>('https://api.frankfurter.dev/v1/latest?base=USD&symbols=INR'),
    ]);
    const xauUsd = Number(xau?.price);
    const xagUsd = Number(xag?.price);
    const usdInr = Number(fxRes?.rates?.INR);
    const marketUpdatedAt = validateMarketUpdatedAt(xau?.updatedAt);
    if (
      Number.isFinite(xauUsd) &&
      xauUsd > 0 &&
      Number.isFinite(xagUsd) &&
      xagUsd > 0 &&
      Number.isFinite(usdInr) &&
      usdInr >= 40 &&
      usdInr <= 200
    ) {
      return buildSnapshotFrom24k(
        (xauUsd * usdInr * INDIA_CUSTOMS_DUTY_FACTOR) / TROY_OZ_TO_GRAMS,
        (xagUsd * usdInr * INDIA_CUSTOMS_DUTY_FACTOR) / TROY_OZ_TO_GRAMS,
        usdInr,
        marketUpdatedAt,
      );
    }
  } catch {
    // Both upstream sources unavailable
  }

  return null;
}

/**
 * Hourly browser fallback used ONLY when the backend /api/rates route is unavailable
 * (e.g., static hosting or transient backend failure). Never returns fake/sample numbers.
 */
export async function fetchHourlySpotFallback(): Promise<RatesSnapshot | null> {
  const fresh = readCachedSnapshot(false);
  if (fresh) return fresh;

  if (!inFlight) {
    inFlight = fetchSpotDirectly()
      .then((snap) => {
        if (snap) {
          writeCachedSnapshot(snap);
          return snap;
        }
        return readCachedSnapshot(true);
      })
      .finally(() => {
        inFlight = null;
      });
  }

  return inFlight;
}
