import dotenv from 'dotenv';

dotenv.config();

const rawKey = (process.env.IBJA_API_KEY ?? '').trim();
const isIbjaKeyConfigured = rawKey.length > 0 && rawKey !== '[IBJA_KEY]';

const rawDbPass = process.env.DB_PASSWORD ?? '';
const rawDbHost = (process.env.DB_HOST ?? '').trim();
const rawDbName = (process.env.DB_NAME ?? '').trim();
const rawDbUser = (process.env.DB_USER ?? '').trim();
const isDbConfigured =
  rawDbHost.length > 0 &&
  rawDbName.length > 0 &&
  rawDbUser.length > 0 &&
  rawDbPass.length > 0 &&
  rawDbPass !== 'replace_with_strong_db_password';

function sanitizeSiteUrl(raw: string | undefined): string {
  const trimmed = (raw ?? '').trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return `${parsed.protocol}//${parsed.host}`;
    }
  } catch {
    // Ignore malformed SITE_URL
  }
  return '';
}

const isProduction = process.env.NODE_ENV === 'production';
const rawCronSecret = (process.env.CRON_SECRET ?? '').trim();
const isCronConfigured =
  rawCronSecret.length >= 24 && rawCronSecret !== 'replace_with_random_cron_secret';

const rawSanityProjectId = (process.env.SANITY_PROJECT_ID ?? '').trim();
const isSanityProjectIdValid = /^[a-z0-9-]+$/i.test(rawSanityProjectId);
const rawSanityDataset = (process.env.SANITY_DATASET ?? 'production').trim() || 'production';
const isSanityDatasetValid = /^[a-z0-9_-]+$/i.test(rawSanityDataset);
const rawSanityApiVersion = (process.env.SANITY_API_VERSION ?? '2025-01-01').trim() || '2025-01-01';
const isSanityApiVersionValid = /^\d{4}-\d{2}-\d{2}$/.test(rawSanityApiVersion);
const rawSanityReadToken = (process.env.SANITY_READ_TOKEN ?? '').trim();
const rawSanityUseCdn = (process.env.SANITY_USE_CDN ?? '').trim().toLowerCase();
const sanityUseCdn =
  rawSanityUseCdn === 'true'
    ? true
    : rawSanityUseCdn === 'false'
      ? false
      : !rawSanityReadToken;
const isSanityConfigured =
  rawSanityProjectId.length > 0 &&
  isSanityProjectIdValid &&
  isSanityDatasetValid &&
  isSanityApiVersionValid;

function parseTrustProxy(raw: string | undefined): boolean | number {
  const trimmed = (raw ?? '').trim().toLowerCase();
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  if (/^\d+$/.test(trimmed)) return Number.parseInt(trimmed, 10);
  return 1;
}

if (isProduction && rawCronSecret.length > 0 && !isCronConfigured) {
  console.warn('[SECURITY] CRON_SECRET is weak or shorter than 24 chars; HTTP cron endpoint disabled.');
}
if (rawSanityProjectId.length > 0 && !isSanityConfigured) {
  console.warn('[SANITY] Invalid SANITY_PROJECT_ID, SANITY_DATASET, or SANITY_API_VERSION; using static catalog fallback.');
}

const parsedLat = Number(process.env.SHOP_LAT ?? '27.727904');
const parsedLng = Number(process.env.SHOP_LNG ?? '77.7369161');

export const config = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  isProduction,
  port: Number.parseInt(process.env.PORT ?? '3000', 10) || 3000,
  trustProxy: parseTrustProxy(process.env.TRUST_PROXY),
  siteUrl: sanitizeSiteUrl(process.env.SITE_URL),

  shop: {
    name: (process.env.SHOP_NAME ?? 'Bajrang Jewellers').trim(),
    whatsappNumber: (process.env.SHOP_WHATSAPP_NUMBER ?? '919720620111').trim(),
    phone: (process.env.SHOP_PHONE ?? '+91 97206 20111').trim(),
    address: (
      process.env.SHOP_ADDRESS ??
      'Main Road, near State Bank, Tentigaon, Mant, Mathura, Uttar Pradesh 281202, India'
    ).trim(),
    hoursText: (process.env.SHOP_HOURS ?? 'Daily: 10:00 AM – 8:00 PM').trim(),
    mapUrl: (process.env.SHOP_MAP_URL ?? 'https://maps.app.goo.gl/b97t55QPfgMKsGjt5').trim(),
    mapEmbedUrl: (process.env.SHOP_MAP_EMBED_URL ?? '').trim(),
    lat: Number.isFinite(parsedLat) ? parsedLat : 27.727904,
    lng: Number.isFinite(parsedLng) ? parsedLng : 77.7369161,
    openTime: (process.env.SHOP_OPEN_TIME ?? '10:00').trim(),
    closeTime: (process.env.SHOP_CLOSE_TIME ?? '20:00').trim(),
    closedDays: (process.env.SHOP_CLOSED_DAYS ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s !== '')
      .map((s) => Number.parseInt(s, 10))
      .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6),
  },

  db: {
    configured: isDbConfigured,
    host: rawDbHost || 'localhost',
    port: Number.parseInt(process.env.DB_PORT ?? '3306', 10) || 3306,
    database: rawDbName,
    user: rawDbUser,
    password: rawDbPass,
    ssl: (process.env.DB_SSL ?? '').trim().toLowerCase() === 'true',
  },

  sanity: {
    configured: isSanityConfigured,
    projectId: isSanityProjectIdValid ? rawSanityProjectId.toLowerCase() : '',
    dataset: isSanityDatasetValid ? rawSanityDataset : 'production',
    apiVersion: isSanityApiVersionValid ? rawSanityApiVersion : '2025-01-01',
    readToken: rawSanityReadToken,
    useCdn: sanityUseCdn,
    cacheTtlMs: 60 * 1000,
  },

  ibja: {
    configured: isIbjaKeyConfigured,
    apiKey: rawKey,
    env: (process.env.IBJA_ENV ?? 'production').trim().toLowerCase() === 'uat' ? 'uat' : 'production',
  },

  spot: {
    // When IBJA_API_KEY is not set, fetch live internet spot gold/silver rates
    enabled: (process.env.ENABLE_LIVE_SPOT_FALLBACK ?? 'true').trim().toLowerCase() !== 'false',
    // India gold/silver customs duty factor over international spot (1.15 = 15% duty effective May 2026)
    importDutyFactor: (() => {
      const n = Number(process.env.SPOT_IMPORT_DUTY_FACTOR ?? '1.15');
      return Number.isFinite(n) && n >= 0.8 && n <= 1.6 ? n : 1.15;
    })(),
    // Refresh interval in milliseconds (default 1 minute; override with SPOT_CACHE_MINUTES)
    cacheTtlMs: (() => {
      const minutes = Number(process.env.SPOT_CACHE_MINUTES ?? '1');
      const clamped = Number.isFinite(minutes) && minutes >= 1 && minutes <= 1440 ? minutes : 1;
      return Math.round(clamped * 60 * 1000);
    })(),
  },

  cronSecret: rawCronSecret,
  cronConfigured: isCronConfigured,
};
