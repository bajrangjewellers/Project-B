import dotenv from 'dotenv';
import crypto from 'node:crypto';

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

export const config = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  isProduction: process.env.NODE_ENV === 'production',
  port: Number.parseInt(process.env.PORT ?? '3000', 10) || 3000,

  shop: {
    name: (process.env.SHOP_NAME ?? 'Bajrang Jewellers').trim(),
    whatsappNumber: (process.env.SHOP_WHATSAPP_NUMBER ?? '[NUMBER]').trim(),
    phone: (process.env.SHOP_PHONE ?? '[NUMBER]').trim(),
    address: (process.env.SHOP_ADDRESS ?? '[ADDRESS]').trim(),
    hoursText: (process.env.SHOP_HOURS ?? '[HOURS]').trim(),
    mapUrl: (process.env.SHOP_MAP_URL ?? 'https://maps.app.goo.gl/T5QQALNoNPiXenSH8').trim(),
    mapEmbedUrl: (process.env.SHOP_MAP_EMBED_URL ?? '').trim(),
    openTime: (process.env.SHOP_OPEN_TIME ?? '10:30').trim(),
    closeTime: (process.env.SHOP_CLOSE_TIME ?? '20:30').trim(),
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
  },

  ibja: {
    configured: isIbjaKeyConfigured,
    apiKey: rawKey,
    env: (process.env.IBJA_ENV ?? 'production').trim().toLowerCase() === 'uat' ? 'uat' : 'production',
  },

  spot: {
    // When IBJA_API_KEY is not set, fetch live internet spot gold/silver rates
    enabled: (process.env.ENABLE_LIVE_SPOT_FALLBACK ?? 'true').trim().toLowerCase() !== 'false',
    // India gold/silver customs duty factor over international spot (1.15 = 15% duty since May 2026)
    importDutyFactor: (() => {
      const n = Number(process.env.SPOT_IMPORT_DUTY_FACTOR ?? '1.15');
      return Number.isFinite(n) && n >= 0.8 && n <= 1.6 ? n : 1.15;
    })(),
    cacheTtlMs: 60 * 1000, // 60 seconds for real-time updates (gold-api.com allows 6 req/s)
  },

  admin: {
    password: process.env.ADMIN_PASSWORD ?? '',
    configured: (process.env.ADMIN_PASSWORD ?? '').trim().length > 0 &&
      process.env.ADMIN_PASSWORD !== 'change_me_to_a_strong_password',
    sessionSecret:
      (process.env.SESSION_SECRET ?? '').trim() ||
      crypto.createHash('sha256').update(`bj-ephemeral-${process.pid}-${Date.now()}`).digest('hex'),
  },

  cronSecret: (process.env.CRON_SECRET ?? '').trim(),
};
