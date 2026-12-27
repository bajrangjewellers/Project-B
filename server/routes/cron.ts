import crypto from 'node:crypto';
import { Router } from 'express';
import { config } from '../config.js';
import { refreshLiveSpotRates, refreshRatesFromIbja } from '../services/rates.js';

export const cronRouter = Router();

function verifySecret(provided: string | undefined): boolean {
  if (!config.cronSecret || !provided) return false;
  const a = Buffer.from(provided.trim());
  const b = Buffer.from(config.cronSecret);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * POST /api/cron/refresh-rates
 * Protected by CRON_SECRET via Authorization: Bearer <CRON_SECRET> or x-cron-secret header.
 */
cronRouter.post('/refresh-rates', async (req, res) => {
  if (!config.cronSecret) {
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
});
