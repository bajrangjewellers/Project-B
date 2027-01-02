import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Router } from 'express';
import { createRateLimiter } from '../auth.js';
import { config } from '../config.js';
import { CATALOG, type ProductCategory } from '../data/catalog.js';
import { insertEnquiry } from '../db.js';
import {
  computeGoldEstimate,
  computeSilverEstimate,
  validateCalculatorInput,
} from '../services/calculator.js';
import { getPublicRatesSnapshot } from '../services/rates.js';
import { getAboutPage, getCollectionProducts } from '../services/sanity.js';
import { getShopStatus } from '../services/shopStatus.js';

const checkEnquiryRateLimit = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
});

const checkCalcRateLimit = createRateLimiter({
  windowMs: 60 * 1000,
  max: 60,
});

function stripControlChars(input: string): string {
  return input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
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
    lat: config.shop.lat,
    lng: config.shop.lng,
    hasCustomLogo: fs.existsSync(customLogoPath) || fs.existsSync(publicLogoPath),
    status,
  });
});

publicRouter.get('/rates', async (_req, res) => {
  try {
    const snapshot = await getPublicRatesSnapshot();
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=15');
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

    const result = await getCollectionProducts(categoryFilter, featuredOnly);
    res.json(result);
  } catch (err) {
    console.error('[API /products] error:', (err as Error).message);
    res.json({ products: CATALOG, source: 'static-fallback' });
  }
});

publicRouter.get('/about', async (_req, res) => {
  try {
    const result = await getAboutPage();
    res.json(result);
  } catch (err) {
    console.error('[API /about] error:', (err as Error).message);
    res.json({ about: null, source: 'static-fallback' });
  }
});

/**
 * POST /api/enquiries
 * Saves customer enquiries from /contact into MySQL (or memory fallback).
 */
publicRouter.post('/enquiries', async (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;

  // Silent honeypot trap for automated spam bots
  if (typeof body.website === 'string' && body.website.trim().length > 0) {
    res.status(201).json({ ok: true, id: 0, created_at: new Date().toISOString() });
    return;
  }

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

  const name = typeof body.name === 'string' ? stripControlChars(body.name) : '';
  const contact = typeof body.contact === 'string' ? stripControlChars(body.contact) : '';
  const topic = typeof body.topic === 'string' ? stripControlChars(body.topic) : '';
  const message = typeof body.message === 'string' ? stripControlChars(body.message) : '';
  const lang = body.lang === 'hi' ? 'hi' : 'en';

  if (name.length > 120 || contact.length > 120 || topic.length > 120 || message.length > 1000) {
    res.status(400).json({
      error: 'field_too_long',
      message: {
        en: 'One of the fields is too long. Please shorten your message.',
        hi: 'कोई फ़ील्ड बहुत लंबा है। कृपया संदेश संक्षिप्त रखें।',
      },
    });
    return;
  }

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
 * Body: { metal?: "gold" | "silver", carat?: "24K" | "22K" | "20K" | "18K" | "999", grams: number | string }
 *
 * Gold returns rounded estimatedValue including making charges & GST (no breakup leaked).
 * Silver returns pure metal value only (includesMakingAndGst: false).
 * When live rates are unavailable or stale on a trading day, returns unavailable: true.
 */
publicRouter.post('/calculate', async (req, res) => {
  const ip = req.ip ?? req.socket.remoteAddress ?? 'unknown';
  if (!checkCalcRateLimit(ip)) {
    res.status(429).json({
      error: 'rate_limited',
      message: {
        en: 'Too many requests. Please wait a moment and try again.',
        hi: 'बहुत अधिक अनुरोध। कृपया थोड़ी देर बाद पुनः प्रयास करें।',
      },
    });
    return;
  }

  const body = (req.body ?? {}) as { metal?: unknown; carat?: unknown; grams?: unknown };
  const validation = validateCalculatorInput(body.carat, body.grams, body.metal);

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
        metal: validation.metal,
        carat: validation.carat,
        grams: validation.grams,
        source: snapshot.source,
        lastUpdated: snapshot.lastUpdated,
        marketUpdatedAt: snapshot.marketUpdatedAt ?? null,
      });
      return;
    }

    const ratePerGram =
      validation.metal === 'silver'
        ? snapshot.silverPerGram
        : validation.carat === '24K'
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
        metal: validation.metal,
        carat: validation.carat,
        grams: validation.grams,
        source: snapshot.source,
        lastUpdated: snapshot.lastUpdated,
        marketUpdatedAt: snapshot.marketUpdatedAt ?? null,
      });
      return;
    }

    const includesMakingAndGst = validation.metal === 'gold';
    const estimatedValue = includesMakingAndGst
      ? computeGoldEstimate(validation.grams, ratePerGram)
      : computeSilverEstimate(validation.grams, ratePerGram);

    res.json({
      unavailable: false,
      metal: validation.metal,
      carat: validation.carat,
      grams: validation.grams,
      ratePerGram,
      estimatedValue,
      includesMakingAndGst,
      isOld: snapshot.isOld,
      source: snapshot.source,
      rateDate: snapshot.rateDate,
      lastUpdated: snapshot.lastUpdated,
      marketUpdatedAt: snapshot.marketUpdatedAt ?? null,
    });
  } catch (err) {
    console.error('[API /calculate] error:', (err as Error).message);
    res.status(500).json({
      error: 'calculation_failed',
      message: {
        en: 'Could not calculate the estimate right now. Please ask us on WhatsApp.',
        hi: 'अभी अनुमान की गणना नहीं हो सकी। कृपया व्हाट्सऐप पर पूछें।',
      },
    });
  }
});
