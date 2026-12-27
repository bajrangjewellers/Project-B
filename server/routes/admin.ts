import express, { Router } from 'express';
import {
  asyncHandler,
  bumpSessionEpoch,
  checkLoginRateLimit,
  clearSessionCookie,
  createSessionToken,
  isRequestAuthenticated,
  requireAdmin,
  resetLoginRateLimit,
  setSessionCookie,
  verifyAdminPassword,
} from '../auth.js';
import { config } from '../config.js';
import {
  createProduct,
  deleteProduct,
  getAllProducts,
  getRateSettings,
  getRecentEnquiries,
  getRecentFetchLogs,
  isDbConnected,
  parseUploadedImageDataUrl,
  updateProduct,
  updateRateSettings,
  type ProductWriteInput,
} from '../db.js';
import type { ProductCategory } from '../data/catalog.js';
import { getAdminRatesSnapshot, refreshLiveSpotRates, refreshRatesFromIbja } from '../services/rates.js';

export const adminRouter = Router();

const ALLOWED_CATEGORIES: ProductCategory[] = ['rings', 'necklaces', 'earrings', 'bangles'];
const ALLOWED_PURITIES = ['24K', '22K', '20K', '18K'] as const;

function hasDotDotSegment(val: string): boolean {
  if (val.includes('..') || /%2e%2e/i.test(val)) return true;
  try {
    return decodeURIComponent(val).includes('..');
  } catch {
    return true;
  }
}

function sanitizeImageUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return undefined;
  if (/^\/(images|api\/products)\/[a-zA-Z0-9._\-/?=&%]+$/.test(trimmed)) {
    return hasDotDotSegment(trimmed) ? undefined : trimmed;
  }
  if (/^https:\/\/[^\s"'<>]+$/i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return undefined;
      return trimmed;
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function parseProductPayload(body: Record<string, unknown>):
  | { ok: true; input: ProductWriteInput; imageUpload: ReturnType<typeof parseUploadedImageDataUrl> }
  | { ok: false; message: string } {
  const code = typeof body.code === 'string' ? body.code.trim().toUpperCase().slice(0, 32) : '';
  const rawCat = typeof body.category === 'string' ? body.category.trim().toLowerCase() : '';
  const rawPurity = typeof body.purity === 'string' ? body.purity.trim().toUpperCase() : '22K';
  const nameObj =
    body.name && typeof body.name === 'object' ? (body.name as Record<string, unknown>) : {};
  const rawNameEn = typeof nameObj.en === 'string' ? nameObj.en : typeof body.nameEn === 'string' ? body.nameEn : '';
  const rawNameHi =
    typeof nameObj.hi === 'string' ? nameObj.hi : typeof body.nameHi === 'string' ? body.nameHi : rawNameEn;
  const nameEn = rawNameEn.trim().slice(0, 120);
  const nameHi = rawNameHi.trim().slice(0, 160);
  const weight = Number(body.approxWeightGrams);
  const finishObj =
    body.finish && typeof body.finish === 'object' ? (body.finish as Record<string, unknown>) : {};
  const descObj =
    body.description && typeof body.description === 'object'
      ? (body.description as Record<string, unknown>)
      : {};

  if (!/^[A-Z0-9][A-Z0-9._\-/ ]{1,31}$/i.test(code)) {
    return { ok: false, message: 'Product code is required (letters, numbers, dashes; e.g. BJ-NK-205).' };
  }
  if (!ALLOWED_CATEGORIES.includes(rawCat as ProductCategory)) {
    return { ok: false, message: 'Category must be rings, necklaces, earrings, or bangles.' };
  }
  if (!ALLOWED_PURITIES.includes(rawPurity as (typeof ALLOWED_PURITIES)[number])) {
    return { ok: false, message: 'Purity must be 24K, 22K, 20K, or 18K.' };
  }
  if (!nameEn) {
    return { ok: false, message: 'Product name (English) is required.' };
  }
  if (!Number.isFinite(weight) || weight <= 0 || weight > 10000) {
    return { ok: false, message: 'Enter a valid approximate weight in grams (> 0).' };
  }

  let imageUpload: ReturnType<typeof parseUploadedImageDataUrl> = null;
  if (typeof body.imageDataUrl === 'string' && body.imageDataUrl.trim()) {
    imageUpload = parseUploadedImageDataUrl(body.imageDataUrl.trim());
    if (!imageUpload) {
      return {
        ok: false,
        message: 'Uploaded photo must be a valid JPG, PNG, or WebP image under 2 MB.',
      };
    }
  }

  const rawImage = typeof body.image === 'string' ? body.image.trim() : '';
  const safeImageUrl = sanitizeImageUrl(body.image);
  if (!imageUpload && rawImage && !safeImageUrl) {
    return {
      ok: false,
      message: 'Image URL must be a valid /images/ path or https:// URL (max 500 chars, no credentials or "..").',
    };
  }

  return {
    ok: true,
    imageUpload,
    input: {
      code,
      category: rawCat as ProductCategory,
      name: { en: nameEn, hi: nameHi || nameEn },
      purity: rawPurity as (typeof ALLOWED_PURITIES)[number],
      approxWeightGrams: Math.round(weight * 100) / 100,
      image: safeImageUrl,
      featured: Boolean(body.featured),
      description: {
        en: String(descObj.en ?? body.descriptionEn ?? '').trim().slice(0, 600),
        hi: String(descObj.hi ?? body.descriptionHi ?? '').trim().slice(0, 800),
      },
      finish: {
        en: String(finishObj.en ?? body.finishEn ?? '').trim().slice(0, 120),
        hi: String(finishObj.hi ?? body.finishHi ?? '').trim().slice(0, 160),
      },
    },
  };
}

function parseOptionalPositiveNumber(val: unknown): { ok: true; value: number | null } | { ok: false } {
  if (val === null || val === undefined || val === '') return { ok: true, value: null };
  if (typeof val === 'string' && val.trim() === '') return { ok: true, value: null };
  if (typeof val !== 'number' && typeof val !== 'string') return { ok: false };
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0 || n > 1000000) return { ok: false };
  return { ok: true, value: Math.round(n * 100) / 100 };
}

function parsePremium(val: unknown): { ok: true; value: number } | { ok: false } {
  if (val === null || val === undefined || val === '') return { ok: true, value: 0 };
  if (typeof val === 'string' && val.trim() === '') return { ok: true, value: 0 };
  if (typeof val !== 'number' && typeof val !== 'string') return { ok: false };
  const n = Number(val);
  if (!Number.isFinite(n) || n < -5000 || n > 25000) return { ok: false };
  return { ok: true, value: Math.round(n * 100) / 100 };
}

adminRouter.get('/status', (req, res) => {
  res.json({
    authenticated: isRequestAuthenticated(req),
    passwordConfigured: config.admin.configured,
  });
});

adminRouter.post(
  '/login',
  asyncHandler(async (req, res) => {
    const clientIp = req.ip ?? req.socket.remoteAddress ?? 'unknown';
    if (!checkLoginRateLimit(clientIp)) {
      res.status(429).json({
        error: 'rate_limited',
        message: 'Too many login attempts. Please wait 15 minutes and try again.',
      });
      return;
    }

    if (!config.admin.configured) {
      res.status(503).json({
        error: 'admin_unconfigured',
        message: 'ADMIN_PASSWORD is not configured in environment variables.',
      });
      return;
    }

    if (config.isProduction && !config.admin.sessionSecretConfigured) {
      res.status(503).json({
        error: 'session_secret_unconfigured',
        message: 'SESSION_SECRET (32+ characters) must be configured in production.',
      });
      return;
    }

    const rawPassword = (req.body as { password?: unknown } | undefined)?.password;
    if (typeof rawPassword !== 'string') {
      res.status(400).json({
        error: 'invalid_password',
        message: 'Password must be a string.',
      });
      return;
    }

    if (!rawPassword || !(await verifyAdminPassword(rawPassword))) {
      res.status(401).json({
        error: 'invalid_password',
        message: 'Incorrect admin password.',
      });
      return;
    }

    resetLoginRateLimit(clientIp);
    const token = createSessionToken();
    setSessionCookie(res, token);
    res.json({ ok: true, authenticated: true });
  }),
);

adminRouter.post('/logout', (req, res) => {
  if (isRequestAuthenticated(req)) {
    bumpSessionEpoch();
  }
  clearSessionCookie(res);
  res.json({ ok: true });
});

adminRouter.get(
  '/settings',
  requireAdmin,
  asyncHandler(async (_req, res) => {
    const [settings, rates, logs, enquiries] = await Promise.all([
      getRateSettings(),
      getAdminRatesSnapshot(),
      getRecentFetchLogs(15),
      getRecentEnquiries(25),
    ]);
    res.json({
      settings,
      rates,
      logs,
      enquiries,
      dbConnected: isDbConnected(),
      ibjaConfigured: config.ibja.configured,
      ibjaEnv: config.ibja.env,
    });
  }),
);

adminRouter.put(
  '/settings',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const manualOverrideEnabled = Boolean(body.manual_override_enabled);
    const premium24 = parsePremium(body.premium_24k_per_gram);
    const premium22 = parsePremium(body.premium_22k_per_gram);
    const premium18 = parsePremium(body.premium_18k_per_gram);
    const premiumSilver = parsePremium(body.premium_silver_per_gram);
    const manual24 = parseOptionalPositiveNumber(body.manual_24k_per_gram);
    const manual22 = parseOptionalPositiveNumber(body.manual_22k_per_gram);
    const manual18 = parseOptionalPositiveNumber(body.manual_18k_per_gram);
    const manualSilver = parseOptionalPositiveNumber(body.manual_silver_per_gram);

    if (!premium24.ok || !premium22.ok || !premium18.ok || !premiumSilver.ok) {
      res.status(400).json({
        error: 'invalid_premium',
        message: 'Premium adjustments must be finite numbers between -5,000 and 25,000.',
      });
      return;
    }

    if (!manual24.ok || !manual22.ok || !manual18.ok || !manualSilver.ok) {
      res.status(400).json({
        error: 'invalid_manual_rates',
        message: 'Manual rates must be valid positive numbers up to 1,000,000.',
      });
      return;
    }

    if (
      manualOverrideEnabled &&
      (manual24.value === null || manual22.value === null || manual18.value === null)
    ) {
      res.status(400).json({
        error: 'invalid_manual_rates',
        message: 'Enter valid positive per-gram rates for 24K, 22K, and 18K when manual override is enabled.',
      });
      return;
    }

    const saved = await updateRateSettings({
      premium_24k_per_gram: premium24.value,
      premium_22k_per_gram: premium22.value,
      premium_18k_per_gram: premium18.value,
      premium_silver_per_gram: premiumSilver.value,
      manual_override_enabled: manualOverrideEnabled,
      manual_24k_per_gram: manual24.value,
      manual_22k_per_gram: manual22.value,
      manual_18k_per_gram: manual18.value,
      manual_silver_per_gram: manualSilver.value,
      manual_note: typeof body.manual_note === 'string' ? body.manual_note.trim().slice(0, 200) || null : null,
    });

    const rates = await getAdminRatesSnapshot();
    res.json({ ok: true, settings: saved, rates });
  }),
);

adminRouter.post(
  '/refresh-rates',
  requireAdmin,
  asyncHandler(async (_req, res) => {
    const result = config.ibja.configured
      ? await refreshRatesFromIbja('admin-manual')
      : await refreshLiveSpotRates('admin-manual');
    const [rates, logs] = await Promise.all([
      getAdminRatesSnapshot(),
      getRecentFetchLogs(15),
    ]);
    res.json({ ...result, rates, logs });
  }),
);

// =============================================================================
// Collection Management (Add / Edit / Delete + Direct Photo Upload)
// Enforce requireAdmin BEFORE parsing up to 4 MB JSON payloads.
// =============================================================================

adminRouter.use('/products', requireAdmin, express.json({ limit: '4mb' }));

adminRouter.get(
  '/products',
  requireAdmin,
  asyncHandler(async (_req, res) => {
    const products = await getAllProducts('all');
    res.json({ products });
  }),
);

adminRouter.post(
  '/products',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const parsed = parseProductPayload((req.body ?? {}) as Record<string, unknown>);
    if (!parsed.ok) {
      res.status(400).json({ error: 'invalid_product', message: parsed.message });
      return;
    }
    if (!parsed.imageUpload && !parsed.input.image) {
      res.status(400).json({
        error: 'missing_image',
        message: 'Please upload a product photo (JPG, PNG, or WebP) before saving.',
      });
      return;
    }
    const created = await createProduct(parsed.input, parsed.imageUpload);
    const products = await getAllProducts('all');
    res.status(201).json({ ok: true, product: created, products });
  }),
);

adminRouter.put(
  '/products/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const id = String(req.params.id ?? '').trim();
    if (!/^[a-zA-Z0-9._-]{1,64}$/.test(id)) {
      res.status(400).json({ error: 'invalid_id', message: 'Invalid product ID.' });
      return;
    }
    const parsed = parseProductPayload((req.body ?? {}) as Record<string, unknown>);
    if (!parsed.ok) {
      res.status(400).json({ error: 'invalid_product', message: parsed.message });
      return;
    }
    const updated = await updateProduct(id, parsed.input, parsed.imageUpload);
    if (!updated) {
      res.status(404).json({ error: 'not_found', message: 'Product not found.' });
      return;
    }
    const products = await getAllProducts('all');
    res.json({ ok: true, product: updated, products });
  }),
);

adminRouter.delete(
  '/products/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const id = String(req.params.id ?? '').trim();
    if (!/^[a-zA-Z0-9._-]{1,64}$/.test(id)) {
      res.status(400).json({ error: 'invalid_id', message: 'Invalid product ID.' });
      return;
    }
    const removed = await deleteProduct(id);
    if (!removed) {
      res.status(404).json({ error: 'not_found', message: 'Product not found.' });
      return;
    }
    const products = await getAllProducts('all');
    res.json({ ok: true, products });
  }),
);
