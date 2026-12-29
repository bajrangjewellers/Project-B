import { config } from '../config.js';
import { CATALOG, type ProductCategory, type ProductItem } from '../data/catalog.js';

export interface SanityConfig {
  configured: boolean;
  projectId: string;
  dataset: string;
  apiVersion: string;
  readToken: string;
  useCdn: boolean;
  cacheTtlMs: number;
}

export type CollectionSource = 'sanity' | 'static' | 'static-fallback';

export interface CollectionResult {
  products: ProductItem[];
  source: CollectionSource;
}

const ALLOWED_CATEGORIES: ProductCategory[] = ['rings', 'necklaces', 'earrings', 'bangles'];
const ALLOWED_PURITIES: Array<ProductItem['purity']> = ['24K', '22K', '20K', '18K'];
const SANITY_TIMEOUT_MS = 8000;
const MAX_SANITY_RESPONSE_BYTES = 2 * 1024 * 1024;
const ERROR_BACKOFF_MS = 15 * 1000;

const COLLECTION_GROQ_QUERY = `*[_type == "product"] | order(coalesce(sortOrder, 9999) asc, _createdAt asc) {
  _id,
  code,
  category,
  nameEn,
  nameHi,
  purity,
  approxWeightGrams,
  featured,
  finishEn,
  finishHi,
  descriptionEn,
  descriptionHi,
  sortOrder,
  "imageUrl": image.asset->url,
  imagePath
}`;

interface CacheEntry {
  key: string;
  products: ProductItem[];
  fetchedAtMs: number;
}

let cache: CacheEntry | null = null;
let lastErrorAtMs = 0;
let inFlight: Promise<ProductItem[] | null> | null = null;

function hasDotDotSegment(val: string): boolean {
  if (val.includes('..') || /%2e%2e/i.test(val)) return true;
  try {
    return decodeURIComponent(val).includes('..');
  } catch {
    return true;
  }
}

function scrubToken(message: string, token: string): string {
  if (!token) return message;
  return message.split(token).join('[REDACTED]');
}

/**
 * Builds a strictly validated Sanity GROQ HTTP Query API URL (SSRF-safe).
 */
export function buildSanityQueryUrl(cfg: SanityConfig, query: string): URL | null {
  const projectId = cfg.projectId.trim().toLowerCase();
  const dataset = cfg.dataset.trim();
  const apiVersion = cfg.apiVersion.trim();
  if (
    !projectId ||
    !/^[a-z0-9-]+$/.test(projectId) ||
    !/^[a-z0-9_-]+$/.test(dataset) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(apiVersion)
  ) {
    return null;
  }
  const hostSuffix = cfg.useCdn ? 'apicdn' : 'api';
  const url = new URL(
    `https://${projectId}.${hostSuffix}.sanity.io/v${apiVersion}/data/query/${encodeURIComponent(dataset)}`,
  );
  url.searchParams.set('query', query);
  url.searchParams.set('perspective', 'published');
  return url;
}

/**
 * Allows only Sanity CDN image URLs (https://cdn.sanity.io/images/...)
 * or safe relative local paths under /images/...
 */
export function sanitizeSanityImageUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500 || /[\s"'<>]/.test(trimmed)) return null;

  if (/^\/images\/[a-zA-Z0-9._\-/?=&%]+$/.test(trimmed)) {
    return hasDotDotSegment(trimmed) ? null : trimmed;
  }

  if (trimmed.toLowerCase().startsWith('https://')) {
    try {
      const parsed = new URL(trimmed);
      if (
        parsed.protocol !== 'https:' ||
        parsed.hostname !== 'cdn.sanity.io' ||
        parsed.port !== '' ||
        parsed.username ||
        parsed.password ||
        !parsed.pathname.startsWith('/images/') ||
        hasDotDotSegment(parsed.pathname)
      ) {
        return null;
      }
      if (!parsed.search) {
        const optimized = `${parsed.toString()}?auto=format&w=900&q=82`;
        return optimized.length <= 500 ? optimized : parsed.toString();
      }
      return parsed.toString().length <= 500 ? parsed.toString() : null;
    } catch {
      return null;
    }
  }

  return null;
}

function cleanText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

/**
 * Validates and maps a raw Sanity product document into ProductItem.
 * Drops malformed, incomplete, or unsafe records.
 */
export function normalizeSanityProduct(raw: unknown): ProductItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const doc = raw as Record<string, unknown>;

  const id = cleanText(doc._id, 64);
  if (!id || !/^[a-zA-Z0-9._-]+$/.test(id)) return null;

  const code = cleanText(doc.code, 32).toUpperCase();
  if (!code || !/^[A-Z0-9][A-Z0-9._\-/ ]{1,31}$/i.test(code)) return null;

  const rawCat = typeof doc.category === 'string' ? doc.category.trim().toLowerCase() : '';
  if (!ALLOWED_CATEGORIES.includes(rawCat as ProductCategory)) return null;

  const rawPurity = typeof doc.purity === 'string' ? doc.purity.trim().toUpperCase() : '';
  if (!ALLOWED_PURITIES.includes(rawPurity as ProductItem['purity'])) return null;

  const weight = Number(doc.approxWeightGrams);
  if (!Number.isFinite(weight) || weight <= 0 || weight > 10000) return null;

  const nameEn = cleanText(doc.nameEn, 120);
  if (!nameEn) return null;
  const nameHi = cleanText(doc.nameHi, 160) || nameEn;

  const image = sanitizeSanityImageUrl(doc.imageUrl) ?? sanitizeSanityImageUrl(doc.imagePath);
  if (!image) return null;

  return {
    id,
    code,
    category: rawCat as ProductCategory,
    name: { en: nameEn, hi: nameHi },
    purity: rawPurity as ProductItem['purity'],
    approxWeightGrams: Math.round(weight * 100) / 100,
    image,
    featured: Boolean(doc.featured),
    description: {
      en: cleanText(doc.descriptionEn, 600),
      hi: cleanText(doc.descriptionHi, 800),
    },
    finish: {
      en: cleanText(doc.finishEn, 120),
      hi: cleanText(doc.finishHi, 160),
    },
  };
}

export function normalizeSanityResponse(result: unknown): ProductItem[] {
  if (!Array.isArray(result)) return [];
  const items: ProductItem[] = [];
  for (const raw of result) {
    const item = normalizeSanityProduct(raw);
    if (item) items.push(item);
  }
  return items;
}

async function readJsonWithByteLimit(res: Response, maxBytes: number): Promise<unknown> {
  const contentLength = res.headers.get('content-length');
  if (contentLength) {
    const declared = Number(contentLength);
    if (Number.isFinite(declared) && declared > maxBytes) {
      throw new Error(`Sanity response exceeded ${maxBytes} bytes`);
    }
  }
  if (!res.body) {
    const text = await res.text();
    if (Buffer.byteLength(text, 'utf8') > maxBytes) {
      throw new Error('Sanity response exceeded 2 MB limit');
    }
    return JSON.parse(text) as unknown;
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      throw new Error('Sanity response exceeded 2 MB limit');
    }
    chunks.push(value);
  }
  const merged = Buffer.concat(chunks.map((chunk) => Buffer.from(chunk)));
  return JSON.parse(merged.toString('utf8')) as unknown;
}

async function fetchFromSanity(cfg: SanityConfig): Promise<ProductItem[] | null> {
  const url = buildSanityQueryUrl(cfg, COLLECTION_GROQ_QUERY);
  if (!url) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), SANITY_TIMEOUT_MS);

  try {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (cfg.readToken) {
      headers.Authorization = `Bearer ${cfg.readToken}`;
    }

    const res = await fetch(url.toString(), {
      method: 'GET',
      headers,
      redirect: 'manual',
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`Sanity API returned HTTP ${res.status}`);
    }

    const payload = (await readJsonWithByteLimit(res, MAX_SANITY_RESPONSE_BYTES)) as {
      result?: unknown;
    } | null;

    if (!payload || !Array.isArray(payload.result)) {
      throw new Error('Sanity API returned unexpected JSON shape');
    }

    return normalizeSanityResponse(payload.result);
  } catch (err) {
    const message = scrubToken(err instanceof Error ? err.message : String(err), cfg.readToken);
    console.error('[SANITY] Collection fetch failed:', message);
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function filterProducts(
  products: ProductItem[],
  category: ProductCategory | 'all',
  featuredOnly: boolean,
): ProductItem[] {
  let items = products;
  if (category !== 'all') {
    items = items.filter((p) => p.category === category);
  }
  if (featuredOnly) {
    items = items.filter((p) => p.featured);
  }
  return items;
}

/**
 * Loads the jewellery Collection from Sanity CMS (with 60s TTL cache and stale-if-error retention).
 * Falls back cleanly to static CATALOG when Sanity is unconfigured or unavailable.
 */
export async function getCollectionProducts(
  category: ProductCategory | 'all' = 'all',
  featuredOnly = false,
): Promise<CollectionResult> {
  const cfg = config.sanity;
  if (!cfg.configured) {
    return {
      products: filterProducts(CATALOG, category, featuredOnly),
      source: 'static',
    };
  }

  const cacheKey = `${cfg.projectId}|${cfg.dataset}|${cfg.apiVersion}|${cfg.useCdn ? 'cdn' : 'api'}`;
  const now = Date.now();

  if (cache && cache.key === cacheKey && now - cache.fetchedAtMs < cfg.cacheTtlMs) {
    return {
      products: filterProducts(cache.products, category, featuredOnly),
      source: 'sanity',
    };
  }

  // Avoid hammering Sanity on repeated errors while retaining stale cache or static fallback
  if (now - lastErrorAtMs < ERROR_BACKOFF_MS && !inFlight) {
    if (cache && cache.key === cacheKey) {
      return {
        products: filterProducts(cache.products, category, featuredOnly),
        source: 'sanity',
      };
    }
    return {
      products: filterProducts(CATALOG, category, featuredOnly),
      source: 'static-fallback',
    };
  }

  if (!inFlight) {
    inFlight = fetchFromSanity(cfg).finally(() => {
      inFlight = null;
    });
  }

  const fresh = await inFlight;
  if (fresh !== null) {
    cache = { key: cacheKey, products: fresh, fetchedAtMs: Date.now() };
    return {
      products: filterProducts(fresh, category, featuredOnly),
      source: 'sanity',
    };
  }

  lastErrorAtMs = Date.now();
  if (cache && cache.key === cacheKey) {
    return {
      products: filterProducts(cache.products, category, featuredOnly),
      source: 'sanity',
    };
  }

  return {
    products: filterProducts(CATALOG, category, featuredOnly),
    source: 'static-fallback',
  };
}
