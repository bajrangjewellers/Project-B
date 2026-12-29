/**
 * Official IBJA Rates API Client
 * Documentation: https://www.indiagoldratesapi.com/Documentation.aspx
 *
 * Production (non-encrypted JSON):
 *   https://ibjarates.com/API/GoldRates/?ACCESS_TOKEN=<KEY>&START_DATE=dd/MM/yyyy&END_DATE=dd/MM/yyyy
 * UAT (non-encrypted JSON — returns rates from 4 days before current date):
 *   https://uat.ibjarates.com/API/GoldRates/?ACCESS_TOKEN=<KEY>&START_DATE=dd/MM/yyyy&END_DATE=dd/MM/yyyy
 *
 * Official notes:
 *   - Rates published twice daily at ~12:30 hrs IST ("12AM" in API RateTime) and ~18:30 hrs IST ("6PM").
 *   - Not published on Saturday, Sunday, or public/bank holidays.
 *   - Production hit limit: 40 requests/day. Keep polling to AM/PM cron runs.
 *   - GoldRate is INR per 10 grams; SilverRate is INR per 1 kg.
 */

import { config } from '../config.js';

export interface IbjaParsedRecord {
  rateDateIso: string; // YYYY-MM-DD
  sessionLabel: 'AM' | 'PM';
  purity: string; // '999', '995', '916', '750', '585'
  goldPer10g: number;
  goldPerGram: number;
  silverPerKg: number | null;
  silverPerGram: number | null;
  raw: Record<string, unknown>;
}

export interface IbjaFetchResult {
  ok: boolean;
  status: 'success' | 'empty' | 'error' | 'skipped';
  httpStatus: number | null;
  message: string;
  records: IbjaParsedRecord[];
}

function getEndpointBase(): string {
  return config.ibja.env === 'uat'
    ? 'https://uat.ibjarates.com/API/GoldRates/'
    : 'https://ibjarates.com/API/GoldRates/';
}

/**
 * Formats a Date into dd/MM/yyyy in IST (Asia/Kolkata).
 */
export function formatIstDateForIbja(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(date);
  const dd = parts.find((p) => p.type === 'day')?.value ?? '01';
  const mm = parts.find((p) => p.type === 'month')?.value ?? '01';
  const yyyy = parts.find((p) => p.type === 'year')?.value ?? '2026';
  return `${dd}/${mm}/${yyyy}`;
}

/**
 * Converts dd/MM/yyyy (IBJA RateDate) to YYYY-MM-DD for MySQL DATE.
 * Rejects impossible calendar dates such as 32/13/2026 or 31/02/2026.
 */
export function ibjaDateToIso(ddMmYyyy: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(ddMmYyyy.trim());
  if (!match) return null;
  const [, ddStr, mmStr, yyyyStr] = match;
  const dd = Number(ddStr);
  const mm = Number(mmStr);
  const yyyy = Number(yyyyStr);
  if (yyyy < 2000 || yyyy > 2100 || mm < 1 || mm > 12 || dd < 1 || dd > 31) return null;
  const date = new Date(Date.UTC(yyyy, mm - 1, dd));
  if (
    date.getUTCFullYear() !== yyyy ||
    date.getUTCMonth() !== mm - 1 ||
    date.getUTCDate() !== dd
  ) {
    return null;
  }
  return `${yyyyStr}-${mmStr}-${ddStr}`;
}

/**
 * Normalizes IBJA RateTime field ("12AM" = 12:10-12:30 hrs AM opening, "6PM" = 18:10-18:30 hrs PM closing).
 */
function normalizeSession(rateTime: unknown): 'AM' | 'PM' {
  const s = String(rateTime ?? '').trim().toUpperCase();
  if (s.includes('PM') || s.includes('18') || s.includes('6:')) return 'PM';
  return 'AM';
}

const MAX_GOLD_PER_10G = 1000000;
const MAX_SILVER_PER_KG = 2000000;
const MAX_IBJA_RESPONSE_BYTES = 2 * 1024 * 1024;

function parseNumber(value: unknown, max: number): number | null {
  if (value === null || value === undefined || value === '') return null;
  const cleaned = String(value).replace(/,/g, '').trim();
  const n = Number(cleaned);
  return Number.isFinite(n) && n > 0 && n <= max ? n : null;
}

function scrubApiKey(message: string): string {
  if (!config.ibja.apiKey) return message;
  return message.split(config.ibja.apiKey).join('[REDACTED]');
}

async function readJsonWithByteLimit(res: Response, maxBytes: number): Promise<unknown> {
  const contentLength = res.headers.get('content-length');
  if (contentLength) {
    const declared = Number(contentLength);
    if (Number.isFinite(declared) && declared > maxBytes) {
      throw new Error(`IBJA response exceeded ${maxBytes} bytes`);
    }
  }
  if (!res.body) {
    const text = await res.text();
    if (Buffer.byteLength(text, 'utf8') > maxBytes) {
      throw new Error('IBJA response exceeded 2 MB limit');
    }
    return JSON.parse(text) as unknown;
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
      throw new Error('IBJA response exceeded 2 MB limit');
    }
    chunks.push(value);
  }
  const merged = Buffer.concat(chunks.map((chunk) => Buffer.from(chunk)));
  return JSON.parse(merged.toString('utf8')) as unknown;
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Fetches official IBJA rates for a single date (dd/MM/yyyy).
 * Never logs or leaks the ACCESS_TOKEN.
 */
export async function fetchIbjaRatesForDate(targetDate?: Date): Promise<IbjaFetchResult> {
  if (!config.ibja.configured) {
    return {
      ok: false,
      status: 'skipped',
      httpStatus: null,
      message: 'IBJA_API_KEY is not configured. Using live spot fallback until key is added.',
      records: [],
    };
  }

  // Per official IBJA docs: UAT API serves data from 4 days before current date
  const baseDate = targetDate
    ? new Date(targetDate.getTime())
    : config.ibja.env === 'uat'
      ? new Date(Date.now() - 4 * 86400_000)
      : new Date();
  const dateParam = formatIstDateForIbja(baseDate);

  const url = new URL(getEndpointBase());
  url.searchParams.set('ACCESS_TOKEN', config.ibja.apiKey);
  url.searchParams.set('START_DATE', dateParam);
  url.searchParams.set('END_DATE', dateParam);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const res = await fetch(url.toString(), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      redirect: 'manual',
      signal: controller.signal,
    });

    const httpStatus = res.status;
    if (!res.ok) {
      return {
        ok: false,
        status: 'error',
        httpStatus,
        message: `IBJA API returned HTTP ${httpStatus} for ${dateParam}`,
        records: [],
      };
    }

    const body = await readJsonWithByteLimit(res, MAX_IBJA_RESPONSE_BYTES);
    if (!Array.isArray(body) || body.length === 0) {
      return {
        ok: false,
        status: 'empty',
        httpStatus,
        message: `Unexpected or empty JSON response for ${dateParam}`,
        records: [],
      };
    }

    // Check documented error/empty messages:
    // [{"status":"Invalid","message":"..."}]
    // [{"status":"success","message":"No Record Found"}]
    // [{"status":"success","message":"You have reached the maximum API hit limit."}]
    const first = body[0] as Record<string, unknown>;
    if (first && typeof first.message === 'string' && !('GoldRate' in first)) {
      const statusStr = String(first.status ?? '').toLowerCase();
      const msg = scrubApiKey(first.message.trim());
      if (statusStr === 'invalid' || msg.toLowerCase().includes('hit limit')) {
        return {
          ok: false,
          status: 'error',
          httpStatus,
          message: `IBJA (${dateParam}): ${msg}`,
          records: [],
        };
      }
      return {
        ok: false,
        status: 'empty',
        httpStatus,
        message: `IBJA (${dateParam}): ${msg}`,
        records: [],
      };
    }

    const records: IbjaParsedRecord[] = [];
    for (const item of body) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      const purity = String(obj.Purity ?? '').trim();
      const goldPer10g = parseNumber(obj.GoldRate, MAX_GOLD_PER_10G);
      const rateDateIso = ibjaDateToIso(String(obj.RateDate ?? ''));

      if (!purity || !goldPer10g || !rateDateIso) continue;
      // Keep documented purities we care about (and preserve all 5 if returned)
      if (!['999', '995', '916', '750', '585'].includes(purity)) continue;

      const silverPerKg = parseNumber(obj.SilverRate, MAX_SILVER_PER_KG);
      records.push({
        rateDateIso,
        sessionLabel: normalizeSession(obj.RateTime),
        purity,
        goldPer10g: round2(goldPer10g),
        goldPerGram: round2(goldPer10g / 10),
        silverPerKg: silverPerKg !== null ? round2(silverPerKg) : null,
        silverPerGram: silverPerKg !== null ? round2(silverPerKg / 1000) : null,
        raw: obj,
      });
    }

    if (records.length === 0) {
      return {
        ok: false,
        status: 'empty',
        httpStatus,
        message: `No valid purity records parsed from IBJA response for ${dateParam}`,
        records: [],
      };
    }

    return {
      ok: true,
      status: 'success',
      httpStatus,
      message: `Fetched ${records.length} record(s) from IBJA (${config.ibja.env}) for ${dateParam}`,
      records,
    };
  } catch (err) {
    const message = scrubApiKey(err instanceof Error ? err.message : String(err));
    return {
      ok: false,
      status: 'error',
      httpStatus: null,
      message: `IBJA request failed for ${dateParam}: ${message}`,
      records: [],
    };
  } finally {
    clearTimeout(timeout);
  }
}
