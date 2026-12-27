import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { config } from './config.js';

const COOKIE_NAME = 'bj_admin_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const PROCESS_SALT = crypto.randomBytes(32);

export function createRateLimiter(options: {
  windowMs: number;
  max: number;
  maxKeys?: number;
}): (key: string) => boolean {
  const hits = new Map<string, { count: number; resetAt: number }>();
  const maxKeys = options.maxKeys ?? 5000;

  return (key: string): boolean => {
    const now = Date.now();
    const entry = hits.get(key);
    if (!entry || now > entry.resetAt) {
      if (hits.size >= maxKeys) {
        for (const [k, v] of hits) {
          if (now > v.resetAt) hits.delete(k);
        }
        if (hits.size >= maxKeys) {
          const oldest = hits.keys().next().value;
          if (oldest !== undefined) hits.delete(oldest);
        }
      }
      hits.set(key, { count: 1, resetAt: now + options.windowMs });
      return true;
    }
    if (entry.count >= options.max) return false;
    entry.count += 1;
    return true;
  };
}

export const checkLoginRateLimit = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 8,
});

export function verifyAdminPassword(candidate: string): boolean {
  if (!config.admin.password || !candidate || candidate.length > 256) return false;
  const expected = crypto.scryptSync(config.admin.password, PROCESS_SALT, 32);
  const actual = crypto.scryptSync(candidate, PROCESS_SALT, 32);
  return crypto.timingSafeEqual(expected, actual);
}

function signPayload(payloadB64: string): string {
  return crypto
    .createHmac('sha256', config.admin.sessionSecret)
    .update(payloadB64)
    .digest('base64url');
}

export function createSessionToken(): string {
  const payload = JSON.stringify({
    role: 'admin',
    exp: Date.now() + SESSION_TTL_MS,
    nonce: crypto.randomBytes(12).toString('hex'),
  });
  const payloadB64 = Buffer.from(payload, 'utf8').toString('base64url');
  const sig = signPayload(payloadB64);
  return `${payloadB64}.${sig}`;
}

export function verifySessionToken(token: string | undefined): boolean {
  if (!token || !token.includes('.')) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payloadB64, sig] = parts;
  const expectedSig = signPayload(payloadB64);
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    return parsed.role === 'admin' && typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

export function parseCookie(header: string | undefined, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return undefined;
      }
    }
  }
  return undefined;
}

export function setSessionCookie(res: Response, token: string): void {
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
  ];
  if (config.isProduction) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(res: Response): void {
  const parts = [`${COOKIE_NAME}=`, 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0'];
  if (config.isProduction) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

export function isRequestAuthenticated(req: Request): boolean {
  const token = parseCookie(req.headers.cookie, COOKIE_NAME);
  return verifySessionToken(token);
}

export function verifySameOrigin(req: Request, res: Response, next: NextFunction): void {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    next();
    return;
  }
  const originHeader = req.headers.origin;
  if (!originHeader || typeof originHeader !== 'string') {
    next();
    return;
  }
  let originHost = '';
  try {
    originHost = new URL(originHeader).host.toLowerCase();
  } catch {
    res.status(403).json({ error: 'csrf_origin_mismatch', message: 'Invalid request origin.' });
    return;
  }

  const forwardedHostRaw = req.headers['x-forwarded-host'];
  const forwardedHost =
    typeof forwardedHostRaw === 'string'
      ? forwardedHostRaw.split(',')[0].trim().toLowerCase()
      : '';
  const directHost = (req.get('host') ?? '').toLowerCase();
  const configuredHost = (() => {
    if (!config.siteUrl) return '';
    try {
      return new URL(config.siteUrl).host.toLowerCase();
    } catch {
      return '';
    }
  })();

  if (
    originHost === directHost ||
    (forwardedHost && originHost === forwardedHost) ||
    (configuredHost && originHost === configuredHost)
  ) {
    next();
    return;
  }

  res.status(403).json({ error: 'csrf_origin_mismatch', message: 'Cross-origin request blocked.' });
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!isRequestAuthenticated(req)) {
    res.status(401).json({ error: 'unauthorized', message: 'Admin authentication required.' });
    return;
  }
  next();
}
