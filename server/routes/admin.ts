import { Router } from 'express';
import {
  checkLoginRateLimit,
  clearSessionCookie,
  createSessionToken,
  isRequestAuthenticated,
  requireAdmin,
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
import { getPublicRatesSnapshot, refreshLiveSpotRates, refreshRatesFromIbja } from '../services/rates.js';

export const adminRouter = Router();

const ALLOWED_CATEGORIES: ProductCategory[] = ['rings', 'necklaces', 'earrings', 'bangles'];
const ALLOWED_PURITIES = ['24K', '22K', '20K', '18K'] as const;

function sanitizeImageUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (/^\/(images|api\/products)\/[a-zA-Z0-9._\-/?=&%]+$/.test(trimmed)) return trimmed;
  if (/^https:\/\/[^\s"'<>]+$/i.test(trimmed)) return trimmed.slice(0, 500);
  return undefined;
}

function parseProductPayload(body: Record<string, unknown>):
  | { ok: true; input: ProductWriteInput; imageUpload: ReturnType<typeof parseUploadedImageDataUrl> }
  | { ok: false; message: string } {
  const code = String(body.code ?? '').trim().toUpperCase().slice(0, 32);
  const rawCat = String(body.category ?? '').trim().toLowerCase();
  const rawPurity = String(body.purity ?? '22K').trim().toUpperCase();
  const nameObj = (body.name ?? {}) as Record<string, unknown>;
  const nameEn = String(nameObj.en ?? body.nameEn ?? '').trim().slice(0, 120);
  const nameHi = String(nameObj.hi ?? body.nameHi ?? nameEn).trim().slice(0, 160);
  const weight = Number(body.approxWeightGrams);
  const finishObj = (body.finish ?? {}) as Record<string, unknown>;
  const descObj = (body.description ?? {}) as Record<string, unknown>;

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

  const safeImageUrl = sanitizeImageUrl(body.image);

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

function parseOptionalPositiveNumber(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0 || n > 1000000) return null;
  return Math.round(n * 100) / 100;
}

function parsePremium(val: unknown): number {
  if (val === null || val === undefined || val === '') return 0;
  const n = Number(val);
  if (!Number.isFinite(n) || n < -5000 || n > 25000) return 0;
  return Math.round(n * 100) / 100;
}

adminRouter.get('/status', (req, res) => {
  res.json({
    authenticated: isRequestAuthenticated(req),
    passwordConfigured: config.admin.configured,
    dbConnected: isDbConnected(),
    ibjaConfigured: config.ibja.configured,
    ibjaEnv: config.ibja.env,
  });
});

adminRouter.post('/login', (req, res) => {
  const clientIp = req.ip ?? req.socket.remoteAddress ?? 'unknown';
  if (!checkLoginRateLimit(clientIp)) {
    res.status(429).json({
      error: 'rate_limited',
      message: 'Too many login attempts. Please wait 15 minutes and try again.',
    });
    return;
  }

  if (!config.admin.password) {
    res.status(503).json({
      error: 'admin_unconfigured',
      message: 'ADMIN_PASSWORD is not configured in environment variables.',
    });
    return;
  }

  const password = String((req.body as { password?: unknown } | undefined)?.password ?? '');
  if (!password || !verifyAdminPassword(password)) {
    res.status(401).json({
      error: 'invalid_password',
      message: 'Incorrect admin password.',
    });
    return;
  }

  const token = createSessionToken();
  setSessionCookie(res, token);
  res.json({ ok: true, authenticated: true });
});

adminRouter.post('/logout', (_req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

adminRouter.get('/settings', requireAdmin, async (_req, res) => {
  const [settings, rates, logs, enquiries] = await Promise.all([
    getRateSettings(),
    getPublicRatesSnapshot(),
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
});

adminRouter.put('/settings', requireAdmin, async (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const manualOverrideEnabled = Boolean(body.manual_override_enabled);
  const manual24 = parseOptionalPositiveNumber(body.manual_24k_per_gram);
  const manual22 = parseOptionalPositiveNumber(body.manual_22k_per_gram);
  const manual18 = parseOptionalPositiveNumber(body.manual_18k_per_gram);
  const manualSilver = parseOptionalPositiveNumber(body.manual_silver_per_gram);

  if (manualOverrideEnabled && (manual24 === null || manual22 === null || manual18 === null)) {
    res.status(400).json({
      error: 'invalid_manual_rates',
      message: 'Enter valid positive per-gram rates for 24K, 22K, and 18K when manual override is enabled.',
    });
    return;
  }

  const saved = await updateRateSettings({
    premium_24k_per_gram: parsePremium(body.premium_24k_per_gram),
    premium_22k_per_gram: parsePremium(body.premium_22k_per_gram),
    premium_18k_per_gram: parsePremium(body.premium_18k_per_gram),
    premium_silver_per_gram: parsePremium(body.premium_silver_per_gram),
    manual_override_enabled: manualOverrideEnabled,
    manual_24k_per_gram: manual24,
    manual_22k_per_gram: manual22,
    manual_18k_per_gram: manual18,
    manual_silver_per_gram: manualSilver,
    manual_note: typeof body.manual_note === 'string' ? body.manual_note.trim().slice(0, 200) || null : null,
  });

  const rates = await getPublicRatesSnapshot();
  res.json({ ok: true, settings: saved, rates });
});

adminRouter.post('/refresh-rates', requireAdmin, async (_req, res) => {
  const result = config.ibja.configured
    ? await refreshRatesFromIbja('admin-manual')
    : await refreshLiveSpotRates('admin-manual');
  const [rates, logs] = await Promise.all([
    getPublicRatesSnapshot(),
    getRecentFetchLogs(15),
  ]);
  res.json({ ...result, rates, logs });
});

// =============================================================================
// Collection Management (Add / Edit / Delete + Direct Photo Upload)
// =============================================================================

adminRouter.get('/products', requireAdmin, async (_req, res) => {
  const products = await getAllProducts('all');
  res.json({ products });
});

adminRouter.post('/products', requireAdmin, async (req, res) => {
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
});

adminRouter.put('/products/:id', requireAdmin, async (req, res) => {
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
});

adminRouter.delete('/products/:id', requireAdmin, async (req, res) => {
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
});
