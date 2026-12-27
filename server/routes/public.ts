import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Router } from 'express';
import { config } from '../config.js';
import { CATALOG, type ProductCategory } from '../data/catalog.js';
import { getAllProducts, getProductImage, insertEnquiry, isDbConnected } from '../db.js';
import { computeGoldEstimate, validateCalculatorInput } from '../services/calculator.js';
import { getPublicRatesSnapshot } from '../services/rates.js';
import { getShopStatus } from '../services/shopStatus.js';

const enquiryHits = new Map<string, { count: number; resetAt: number }>();

function checkEnquiryRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = enquiryHits.get(ip);
  if (!entry || now > entry.resetAt) {
    enquiryHits.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return true;
  }
  if (entry.count >= 12) return false;
  entry.count += 1;
  return true;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const customLogoPath = path.resolve(__dirname, '../../dist/brand/logo.png');
const publicLogoPath = path.resolve(__dirname, '../../public/brand/logo.png');

export const publicRouter = Router();

publicRouter.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'bajrang-jewellers-api',
    dbConnected: isDbConnected(),
    ibjaConfigured: config.ibja.configured,
    timestamp: new Date().toISOString(),
  });
});

publicRouter.get('/shop', (_req, res) => {
  const status = getShopStatus();
  res.json({
    name: config.shop.name,
    whatsappNumber: config.shop.whatsappNumber,
    phone: config.shop.phone,
    address: config.shop.address,
    hoursText: config.shop.hoursText,
    mapUrl: config.shop.mapUrl,
    mapEmbedUrl: config.shop.mapEmbedUrl,
    hasCustomLogo: fs.existsSync(customLogoPath) || fs.existsSync(publicLogoPath),
    status,
  });
});

publicRouter.get('/rates', async (_req, res) => {
  try {
    const snapshot = await getPublicRatesSnapshot();
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    res.json(snapshot);
  } catch (err) {
    console.error('[API /rates] error:', (err as Error).message);
    res.status(500).json({ error: 'rates_unavailable' });
  }
});

publicRouter.get('/products', async (req, res) => {
  try {
    const rawCategory = String(req.query.category ?? 'all').trim().toLowerCase();
    const allowedCategories: ProductCategory[] = ['rings', 'necklaces', 'earrings', 'bangles'];
    const categoryFilter = allowedCategories.includes(rawCategory as ProductCategory)
      ? (rawCategory as ProductCategory)
      : 'all';
    const featuredOnly = req.query.featured === 'true';

    const items = await getAllProducts(categoryFilter, featuredOnly);
    res.json({ products: items });
  } catch (err) {
    console.error('[API /products] error:', (err as Error).message);
    res.json({ products: CATALOG });
  }
});

publicRouter.get('/products/:id/image', async (req, res) => {
  try {
    const id = String(req.params.id ?? '').trim();
    if (!id || id.length > 64) {
      res.status(400).end();
      return;
    }
    const img = await getProductImage(id);
    if (!img) {
      res.status(404).end();
      return;
    }
    res.setHeader('Content-Type', img.mime);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(img.buffer);
  } catch (err) {
    console.error('[API /products/:id/image] error:', (err as Error).message);
    res.status(500).end();
  }
});

/**
 * POST /api/enquiries
 * Saves customer enquiries from /contact into MySQL (or memory preview store).
 */
publicRouter.post('/enquiries', async (req, res) => {
  const ip = req.ip ?? req.socket.remoteAddress ?? 'unknown';
  if (!checkEnquiryRateLimit(ip)) {
    res.status(429).json({
      error: 'rate_limited',
      message: {
        en: 'Too many enquiries submitted. Please message us directly on WhatsApp.',
        hi: 'बहुत अधिक पूछताछ भेजी गई हैं। कृपया सीधे व्हाट्सऐप पर संदेश भेजें।',
      },
    });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const contact = typeof body.contact === 'string' ? body.contact.trim() : '';
  const topic = typeof body.topic === 'string' ? body.topic.trim() : '';
  const message = typeof body.message === 'string' ? body.message.trim() : '';
  const lang = body.lang === 'hi' ? 'hi' : 'en';

  if (message.length < 2 && name.length < 2) {
    res.status(400).json({
      error: 'invalid_enquiry',
      message: {
        en: 'Please enter your name or a brief message.',
        hi: 'कृपया अपना नाम या संक्षिप्त संदेश दर्ज करें।',
      },
    });
    return;
  }

  try {
    const saved = await insertEnquiry({
      name: name || (lang === 'hi' ? 'ग्राहक' : 'Visitor'),
      contact: contact || '—',
      topic: topic || null,
      message: message || topic || (lang === 'hi' ? 'सामान्य पूछताछ' : 'General enquiry'),
      lang,
    });
    res.status(201).json({ ok: true, id: saved.id, created_at: saved.created_at });
  } catch (err) {
    console.error('[API /enquiries] error:', (err as Error).message);
    res.status(500).json({
      error: 'save_failed',
      message: {
        en: 'Could not save right now. You can still send on WhatsApp.',
        hi: 'अभी सहेजा नहीं जा सका। आप सीधे व्हाट्सऐप पर भेज सकते हैं।',
      },
    });
  }
});

/**
 * POST /api/calculate
 * Body: { carat: "24K" | "22K" | "20K" | "18K", grams: number | string }
 *
 * Returns only the rounded estimatedValue in INR.
 * When rates are unavailable or stale on a trading day, returns unavailable=true
 * so the UI directs visitors to WhatsApp.
 */
publicRouter.post('/calculate', async (req, res) => {
  const body = (req.body ?? {}) as { carat?: unknown; grams?: unknown };
  const validation = validateCalculatorInput(body.carat, body.grams);

  if (!validation.ok) {
    res.status(400).json({
      error: validation.code,
      message: validation.message,
    });
    return;
  }

  try {
    const snapshot = await getPublicRatesSnapshot();

    // Never compute from stale trading-day rates or missing rates
    if (snapshot.isOverDayOldOnTradingDay || snapshot.source === 'UNAVAILABLE') {
      res.json({
        unavailable: true,
        reason: 'stale_or_unavailable',
        carat: validation.carat,
        grams: validation.grams,
        source: snapshot.source,
        isSample: snapshot.isSample,
        lastUpdated: snapshot.lastUpdated,
      });
      return;
    }

    const ratePerGram =
      validation.carat === '24K'
        ? snapshot.gold24kPerGram
        : validation.carat === '22K'
          ? snapshot.gold22kPerGram
          : validation.carat === '20K'
            ? snapshot.gold20kPerGram
            : snapshot.gold18kPerGram;

    if (ratePerGram === null || ratePerGram <= 0) {
      res.json({
        unavailable: true,
        reason: 'missing_purity_rate',
        carat: validation.carat,
        grams: validation.grams,
        source: snapshot.source,
        isSample: snapshot.isSample,
        lastUpdated: snapshot.lastUpdated,
      });
      return;
    }

    const estimatedValue = computeGoldEstimate(validation.grams, ratePerGram);

    res.json({
      unavailable: false,
      carat: validation.carat,
      grams: validation.grams,
      estimatedValue,
      isSample: snapshot.isSample,
      isOld: snapshot.isOld,
      source: snapshot.source,
      rateDate: snapshot.rateDate,
      lastUpdated: snapshot.lastUpdated,
    });
  } catch (err) {
    console.error('[API /calculate] error:', (err as Error).message);
    res.status(500).json({
      error: 'calculation_failed',
      message: {
        en: 'Could not calculate the estimate right now. Please ask us on WhatsApp.',
        hi: 'अभी अनुमान की गणना नहीं हो सकी। कृपया WhatsApp पर पूछें।',
      },
    });
  }
});
