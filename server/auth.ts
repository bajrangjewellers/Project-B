import crypto from 'node:crypto';
import type { Request, Response, NextFunction, RequestHandler } from 'express';
import { config } from './config.js';

export type AsyncRouteHandler = (
  req: Request,
  res: Response,
  next: NextFunction,
) => Promise<void>;

export function asyncHandler(fn: AsyncRouteHandler): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export interface RateLimiter {
  (key: string): boolean;
  reset: (key: string) => void;
}

export function createRateLimiter(options: {
  windowMs: number;
  max: number;
  maxKeys?: number;
}): RateLimiter {
  const hits = new Map<string, { count: number; resetAt: number }>();
  const maxKeys = options.maxKeys ?? 5000;

  const check = ((key: string): boolean => {
    const now = Date.now();
    const entry = hits.get(key);
    if (!entry || now > entry.resetAt) {
      if (hits.size >= maxKeys) {
        for (const [k, v] of hits) {
          if (now > v.resetAt) hits.delete(k);
        }
        // Fail-safe backoff when saturated with active entries so blocked lockouts are never evicted.
        if (hits.size >= maxKeys) return false;
      }
      hits.set(key, { count: 1, resetAt: now + options.windowMs });
      return true;
    }
    if (entry.count >= options.max) return false;
    entry.count += 1;
    return true;
  }) as RateLimiter;

  check.reset = (key: string): void => {
    hits.delete(key);
  };

  return check;
}

/**
 * Constant-time secret comparison using SHA-256 digests so secret length is not leaked.
 */
export function safeCompareSecrets(
  provided: string | undefined,
  expected: string | undefined,
): boolean {
  if (!provided || !expected) return false;
  const providedHash = crypto.createHash('sha256').update(provided.trim(), 'utf8').digest();
  const expectedHash = crypto.createHash('sha256').update(expected, 'utf8').digest();
  return crypto.timingSafeEqual(providedHash, expectedHash);
}

export function parseValidatedHost(raw: string | undefined): { host: string; hostname: string } | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (!/^(?:[a-z0-9.-]+|\[[0-9a-f:]+\])(?::\d{1,5})?$/.test(trimmed)) return null;
  try {
    const parsed = new URL(`http://${trimmed}`);
    if (
      parsed.username ||
      parsed.password ||
      parsed.pathname !== '/' ||
      parsed.search ||
      parsed.hash ||
      parsed.hostname.includes('..')
    ) {
      return null;
    }
    return { host: trimmed, hostname: parsed.hostname.toLowerCase() };
  } catch {
    return null;
  }
}

export function isLoopbackHostname(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
}

function parseOrigin(raw: string): string | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return `${parsed.protocol}//${parsed.host}`.toLowerCase();
  } catch {
    return null;
  }
}

export function verifySameOrigin(req: Request, res: Response, next: NextFunction): void {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    next();
    return;
  }

  const originHeader = req.headers.origin;
  const refererHeader = req.headers.referer;
  let candidateOrigin: string | null = null;

  if (typeof originHeader === 'string' && originHeader.trim().length > 0) {
    candidateOrigin = parseOrigin(originHeader.trim());
    if (!candidateOrigin) {
      res.status(403).json({ error: 'csrf_origin_mismatch', message: 'Invalid request origin.' });
      return;
    }
  } else if (typeof refererHeader === 'string' && refererHeader.trim().length > 0) {
    candidateOrigin = parseOrigin(refererHeader.trim());
    if (!candidateOrigin) {
      res.status(403).json({ error: 'csrf_origin_mismatch', message: 'Invalid request referer.' });
      return;
    }
  } else {
    // Allow non-browser clients calling public state-changing endpoints without Origin/Referer
    next();
    return;
  }

  const proto = req.protocol === 'https' ? 'https' : 'http';
  const hostInfo = parseValidatedHost(req.get('host'));
  const directOrigin = hostInfo ? parseOrigin(`${proto}://${hostInfo.host}`) : null;

  if (config.siteUrl) {
    const configuredOrigin = parseOrigin(config.siteUrl);
    if (configuredOrigin && candidateOrigin === configuredOrigin) {
      next();
      return;
    }
    if (
      !config.isProduction &&
      hostInfo &&
      isLoopbackHostname(hostInfo.hostname) &&
      directOrigin &&
      candidateOrigin === directOrigin
    ) {
      next();
      return;
    }
    res.status(403).json({ error: 'csrf_origin_mismatch', message: 'Cross-origin request blocked.' });
    return;
  }

  if (directOrigin && candidateOrigin === directOrigin) {
    next();
    return;
  }

  res.status(403).json({ error: 'csrf_origin_mismatch', message: 'Cross-origin request blocked.' });
}
