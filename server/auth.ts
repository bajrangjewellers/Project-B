import crypto from 'node:crypto';
import type { Request, Response, NextFunction, RequestHandler } from 'express';
import { config } from './config.js';

const COOKIE_NAME = 'bj_admin_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const PROCESS_SALT = crypto.randomBytes(32);
const SCRYPT_KEYLEN = 32;
const SCRYPT_OPTIONS: crypto.ScryptOptions = { N: 16384, r: 8, p: 1 };

const EXPECTED_PASSWORD_HASH: Buffer | null = config.admin.configured
  ? crypto.scryptSync(config.admin.password, PROCESS_SALT, SCRYPT_KEYLEN, SCRYPT_OPTIONS)
  : null;

let sessionEpoch = 1;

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

export const checkLoginRateLimit = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 8,
});

export function resetLoginRateLimit(ip: string): void {
  checkLoginRateLimit.reset(ip);
}

function scryptAsync(
  password: string,
  salt: Buffer,
  keylen: number,
  options: crypto.ScryptOptions,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, keylen, options, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey);
    });
  });
}

export async function verifyAdminPassword(candidate: unknown): Promise<boolean> {
  if (
    !config.admin.configured ||
    !EXPECTED_PASSWORD_HASH ||
    typeof candidate !== 'string' ||
    candidate.length === 0 ||
    candidate.length > 256
  ) {
    return false;
  }
  const actual = await scryptAsync(candidate, PROCESS_SALT, SCRYPT_KEYLEN, SCRYPT_OPTIONS);
  if (actual.length !== EXPECTED_PASSWORD_HASH.length) return false;
  return crypto.timingSafeEqual(EXPECTED_PASSWORD_HASH, actual);
}

export function bumpSessionEpoch(): void {
  sessionEpoch += 1;
}

export function getSessionEpoch(): number {
  return sessionEpoch;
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
    epoch: sessionEpoch,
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
      role?: unknown;
      exp?: unknown;
      epoch?: unknown;
    };
    return (
      parsed.role === 'admin' &&
      typeof parsed.exp === 'number' &&
      Number.isFinite(parsed.exp) &&
      parsed.exp > Date.now() &&
      typeof parsed.epoch === 'number' &&
      parsed.epoch === sessionEpoch
    );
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
  if (config.isProduction && !config.admin.sessionSecretConfigured) return false;
  const token = parseCookie(req.headers.cookie, COOKIE_NAME);
  return verifySessionToken(token);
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
    if (isRequestAuthenticated(req)) {
      res.status(403).json({
        error: 'csrf_origin_mismatch',
        message: 'Missing Origin or Referer header on authenticated request.',
      });
      return;
    }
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

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!isRequestAuthenticated(req)) {
    res.status(401).json({ error: 'unauthorized', message: 'Admin authentication required.' });
    return;
  }
  next();
}
