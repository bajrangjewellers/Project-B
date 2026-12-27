import crypto from 'node:crypto';
import { Router } from 'express';
import { asyncHandler, createRateLimiter } from '../auth.js';
import { config } from '../config.js';
import { refreshLiveSpotRates, refreshRatesFromIbja } from '../services/rates.js';

export const cronRouter = Router();

const checkCronRateLimit = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 10,
});

function verifySecret(provided: string | undefined): boolean {
  if (!config.cronConfigured || !provided) return false;
  const providedHash = crypto.createHash('sha256').update(provided.trim(), 'utf8').digest();
  const expectedHash = crypto.createHash('sha256').update(config.cronSecret, 'utf8').digest();
  return crypto.timingSafeEqual(providedHash, expectedHash);
}

/**
 * POST /api/cron/refresh-rates
 * Protected by CRON_SECRET via Authorization: Bearer <CRON_SECRET> or x-cron-secret header.
 */
cronRouter.post(
  '/refresh-rates',
  asyncHandler(async (req, res) => {
    const clientIp = req.ip ?? req.socket.remoteAddress ?? 'unknown';
    if (!checkCronRateLimit(clientIp)) {
      res.status(429).json({ error: 'rate_limited' });
      return;
    }

    if (!config.cronConfigured) {
      res.status(503).json({ error: 'cron_secret_not_configured' });
      return;
    }

    const authHeader = req.headers.authorization;
    const bearer = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;
    const headerToken =
      typeof req.headers['x-cron-secret'] === 'string' ? req.headers['x-cron-secret'] : undefined;

    if (!verifySecret(bearer ?? headerToken)) {
      res.status(401).json({ error: 'invalid_cron_secret' });
      return;
    }

    const result = config.ibja.configured
      ? await refreshRatesFromIbja('cron-http')
      : await refreshLiveSpotRates('cron-http');
    res.status(result.ok ? 200 : 202).json(result);
  }),
);
