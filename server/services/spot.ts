/**
 * Free Keyless Real-Time Gold & Silver Spot Client (Fallback when IBJA_API_KEY is unset)
 *
 * Documented public JSON sources (no API key, no scraping):
 *   PRIMARY (single fast INR round-trip):
 *     - https://api.gold-api.com/price/XAU/INR (returns price in INR/troy oz, exchangeRate USD->INR, updatedAt)
 *     - https://api.gold-api.com/price/XAG/INR (returns price in INR/troy oz, exchangeRate USD->INR, updatedAt)
 *   FALLBACK (USD spot + ECB/central-bank FX):
 *     - https://api.gold-api.com/price/XAU & /price/XAG
 *     - https://api.frankfurter.dev/v1/latest?base=USD&symbols=INR
 *
 * Conversion:
 *   1 troy ounce = 31.1034768 grams
 *   Applies configurable Indian import duty factor (SPOT_IMPORT_DUTY_FACTOR, default 1.15
 *   reflecting India's 15% customs duty effective May 2026) so rates align closely with
 *   domestic Indian bullion rates (excluding GST & making charges).
 *
 * Derives purities proportionally from 24K (999):
 *   22K (916) = rate24K * (916 / 999)
 *   18K (750) = rate24K * (750 / 999)
 */

import { config } from '../config.js';
import { round2 } from './ibja.js';

export const TROY_OZ_TO_GRAMS = 31.1034768;

export interface LiveSpotQuote {
  gold24kPerGram: number;
  gold22kPerGram: number;
  gold20kPerGram: number;
  gold18kPerGram: number;
  silverPerGram: number;
  usdToInr: number | null;
  sourceDetail: string;
  marketUpdatedAt: string | null;
  fetchedAt: string;
  rateDateIso: string;
}

export interface SpotFetchResult {
  ok: boolean;
  quote: LiveSpotQuote | null;
  message: string;
  httpStatus: number | null;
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

export function deriveInrPerGramFromOz(
  pricePerOz: number,
  usdToInr: number,
  importDutyFactor: number,
): number {
  return round2((pricePerOz * usdToInr * importDutyFactor) / TROY_OZ_TO_GRAMS);
}

export function buildSpotQuoteFromPerGram24k(
  gold24kPerGram: number,
  silverPerGram: number,
  usdToInr: number | null,
  sourceDetail: string,
  now = new Date(),
  marketUpdatedAt: string | null = null,
): LiveSpotQuote | null {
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

  return {
    gold24kPerGram: round2(gold24kPerGram),
    gold22kPerGram: round2(gold24kPerGram * (916 / 999)),
    gold20kPerGram: round2(gold24kPerGram * (833 / 999)),
    gold18kPerGram: round2(gold24kPerGram * (750 / 999)),
    silverPerGram: round2(silverPerGram),
    usdToInr: usdToInr !== null && Number.isFinite(usdToInr) ? round2(usdToInr) : null,
    sourceDetail,
    marketUpdatedAt,
    fetchedAt: now.toISOString(),
    rateDateIso: getIstDateIso(now),
  };
}

const MAX_SPOT_RESPONSE_BYTES = 2 * 1024 * 1024;
const MAX_QUOTE_AGE_MS = 7 * 86400_000;
const MAX_FUTURE_SKEW_MS = 60 * 60 * 1000;

export function validateMarketUpdatedAt(raw: unknown, now = new Date()): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const ms = Date.parse(trimmed);
  if (!Number.isFinite(ms)) return null;
  const nowMs = now.getTime();
  if (ms > nowMs + MAX_FUTURE_SKEW_MS) return null;
  if (nowMs - ms > MAX_QUOTE_AGE_MS) return null;
  return new Date(ms).toISOString();
}

async function readJsonWithByteLimit<T>(res: Response, maxBytes: number): Promise<T> {
  const contentLength = res.headers.get('content-length');
  if (contentLength) {
    const declared = Number(contentLength);
    if (Number.isFinite(declared) && declared > maxBytes) {
      throw new Error(`Spot response exceeded ${maxBytes} bytes`);
    }
  }
  if (!res.body) {
    const text = await res.text();
    if (Buffer.byteLength(text, 'utf8') > maxBytes) {
      throw new Error('Spot response exceeded 2 MB limit');
    }
    return JSON.parse(text) as T;
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      throw new Error('Spot response exceeded 2 MB limit');
    }
    chunks.push(value);
  }
  const merged = Buffer.concat(chunks.map((chunk) => Buffer.from(chunk)));
  return JSON.parse(merged.toString('utf8')) as T;
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 8000): Promise<{ status: number; data: T }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      redirect: 'manual',
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from ${url}`);
    }
    const data = await readJsonWithByteLimit<T>(res, MAX_SPOT_RESPONSE_BYTES);
    return { status: res.status, data };
  } finally {
    clearTimeout(timer);
  }
}

interface GoldApiResponse {
  price?: unknown;
  symbol?: unknown;
  currency?: unknown;
  exchangeRate?: unknown;
  updatedAt?: unknown;
}

interface FrankfurterResponse {
  rates?: { INR?: unknown };
}

export type GoldApiSymbol = 'XAU' | 'XAG';

export function buildGoldApiUrl(symbol: GoldApiSymbol, currency?: string): string {
  const safeSymbol = symbol === 'XAU' || symbol === 'XAG' ? symbol : null;
  if (!safeSymbol) {
    throw new Error('Unsupported metal symbol');
  }
  const base = `https://api.gold-api.com/price/${safeSymbol}`;
  if (currency === undefined || currency === null || String(currency).trim() === '') {
    return base;
  }
  const code = String(currency).trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(code)) {
    throw new Error('Invalid ISO currency code');
  }
  return `${base}/${code}`;
}

/**
 * Fetches a spot quote from GET https://api.gold-api.com/price/{symbol}/{?currency}.
 * Enforces HTTPS, redirect: 'manual', timeout, and a 2 MB streaming byte limit.
 */
export async function fetchGoldApiPrice(
  symbol: GoldApiSymbol,
  currency?: string,
  timeoutMs = 8000,
): Promise<{ status: number; data: GoldApiResponse }> {
  const url = buildGoldApiUrl(symbol, currency);
  return fetchJsonWithTimeout<GoldApiResponse>(url, timeoutMs);
}

/**
 * Fetches gold (XAU) & silver (XAG) in INR from documented public JSON endpoints.
 */
export async function fetchLiveSpotRates(): Promise<SpotFetchResult> {
  const duty = config.spot.importDutyFactor;

  // Attempt 1 (PRIMARY): Direct INR spot + exchangeRate + updatedAt in one parallel call
  let primaryError = '';
  try {
    const [xauInrRes, xagInrRes] = await Promise.all([
      fetchGoldApiPrice('XAU', 'INR'),
      fetchGoldApiPrice('XAG', 'INR'),
    ]);

    const xauCurrency = String(xauInrRes.data?.currency ?? '').toUpperCase();
    const xagCurrency = String(xagInrRes.data?.currency ?? '').toUpperCase();
    const xauInr = Number(xauInrRes.data?.price);
    const xagInr = Number(xagInrRes.data?.price);
    const fx = Number(xauInrRes.data?.exchangeRate);
    const marketUpdatedAt = validateMarketUpdatedAt(xauInrRes.data?.updatedAt);

    if (
      xauCurrency === 'INR' &&
      xagCurrency === 'INR' &&
      Number.isFinite(xauInr) &&
      xauInr > 50000 &&
      Number.isFinite(xagInr) &&
      xagInr > 500
    ) {
      const gold24 = round2((xauInr * duty) / TROY_OZ_TO_GRAMS);
      const silver999 = round2((xagInr * duty) / TROY_OZ_TO_GRAMS);
      const quote = buildSpotQuoteFromPerGram24k(
        gold24,
        silver999,
        Number.isFinite(fx) && fx >= 40 && fx <= 200 ? fx : null,
        `gold-api.com/INR (duty ×${duty})`,
        new Date(),
        marketUpdatedAt,
      );
      if (quote) {
        return {
          ok: true,
          quote,
          httpStatus: xauInrRes.status,
          message: `Live INR spot: 24K ₹${quote.gold24kPerGram}/g, Silver ₹${quote.silverPerGram}/g${quote.usdToInr ? ` (USD/INR ${quote.usdToInr})` : ''}`,
        };
      }
    }
    primaryError = 'Unexpected INR payload format';
  } catch (err) {
    primaryError = err instanceof Error ? err.message : String(err);
  }

  // Attempt 2 (FALLBACK): Gold-API USD + Frankfurter USD->INR
  try {
    const [xauRes, xagRes, fxRes] = await Promise.all([
      fetchGoldApiPrice('XAU'),
      fetchGoldApiPrice('XAG'),
      fetchJsonWithTimeout<FrankfurterResponse>('https://api.frankfurter.dev/v1/latest?base=USD&symbols=INR'),
    ]);

    const xauUsd = Number(xauRes.data?.price);
    const xagUsd = Number(xagRes.data?.price);
    const usdInr = Number(fxRes.data?.rates?.INR);
    const marketUpdatedAt = validateMarketUpdatedAt(xauRes.data?.updatedAt);

    if (
      Number.isFinite(xauUsd) &&
      xauUsd > 0 &&
      Number.isFinite(xagUsd) &&
      xagUsd > 0 &&
      Number.isFinite(usdInr) &&
      usdInr >= 40 &&
      usdInr <= 200
    ) {
      const gold24 = deriveInrPerGramFromOz(xauUsd, usdInr, duty);
      const silver999 = deriveInrPerGramFromOz(xagUsd, usdInr, duty);
      const quote = buildSpotQuoteFromPerGram24k(
        gold24,
        silver999,
        usdInr,
        `gold-api.com + frankfurter.dev (duty ×${duty})`,
        new Date(),
        marketUpdatedAt,
      );
      if (quote) {
        return {
          ok: true,
          quote,
          httpStatus: xauRes.status,
          message: `Live spot fallback: 24K ₹${quote.gold24kPerGram}/g, Silver ₹${quote.silverPerGram}/g (USD/INR ${quote.usdToInr})`,
        };
      }
    }
    return {
      ok: false,
      quote: null,
      httpStatus: null,
      message: `Live spot returned unexpected values (primary: ${primaryError})`,
    };
  } catch (fallbackErr) {
    const fbMsg = fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr);
    return {
      ok: false,
      quote: null,
      httpStatus: null,
      message: `Live spot unavailable (primary: ${primaryError}; fallback: ${fbMsg})`,
    };
  }
}
