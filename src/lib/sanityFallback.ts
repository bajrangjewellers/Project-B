import type { AboutContent, AboutHighlight, ProductCategory, ProductItem } from '../types';

const DEFAULT_PROJECT_ID = 't9i5t02s';
const DEFAULT_DATASET = 'production';
const DEFAULT_API_VERSION = '2025-01-01';
const CACHE_TTL_MS = 60 * 1000;
const ALLOWED_CATEGORIES: readonly ProductCategory[] = ['rings', 'necklaces', 'earrings', 'bangles'];
const ALLOWED_PURITIES: readonly ProductItem['purity'][] = ['24K', '22K', '20K', '18K'];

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

const ABOUT_GROQ_QUERY = `*[_id == "aboutPage"][0] {
  eyebrowEn,
  eyebrowHi,
  headingEn,
  headingHi,
  subtitleEn,
  subtitleHi,
  "showroomImageUrl": showroomImage.asset->url,
  showroomImagePath,
  imageAltEn,
  imageAltHi,
  highlights[]{
    _key,
    labelEn,
    labelHi,
    valueEn,
    valueHi
  }
}`;

let cachedAll: { key: string; products: ProductItem[]; fetchedAtMs: number } | null = null;
let cachedAbout: { key: string; about: AboutContent | null; fetchedAtMs: number } | null = null;

function hasDotDotSegment(val: string): boolean {
  if (val.includes('..') || /%2e%2e/i.test(val)) return true;
  try {
    return decodeURIComponent(val).includes('..');
  } catch {
    return true;
  }
}

function sanitizeImageUrl(raw: unknown): string | null {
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

function normalizeProduct(raw: unknown): ProductItem | null {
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

  const image = sanitizeImageUrl(doc.imageUrl) ?? sanitizeImageUrl(doc.imagePath);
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

function getSanityPublicConfig(): { projectId: string; dataset: string; apiVersion: string } | null {
  const projectId = String(import.meta.env.VITE_SANITY_PROJECT_ID ?? DEFAULT_PROJECT_ID)
    .trim()
    .toLowerCase();
  const dataset = String(import.meta.env.VITE_SANITY_DATASET ?? DEFAULT_DATASET).trim();
  const apiVersion = String(import.meta.env.VITE_SANITY_API_VERSION ?? DEFAULT_API_VERSION).trim();
  if (
    !projectId ||
    !/^[a-z0-9-]+$/.test(projectId) ||
    !/^[a-z0-9_-]+$/.test(dataset) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(apiVersion)
  ) {
    return null;
  }
  return { projectId, dataset, apiVersion };
}

function filterProducts(
  products: ProductItem[],
  category?: ProductCategory | 'all',
  featured?: boolean,
): ProductItem[] {
  let items = products;
  if (category && category !== 'all') {
    items = items.filter((p) => p.category === category);
  }
  if (featured) {
    items = items.filter((p) => p.featured);
  }
  return items;
}

/**
 * Public read-only Sanity CDN fallback used ONLY when /api/products is unavailable
 * (e.g. static-only test deployments). Uses no API token and reads published docs only.
 */
export async function fetchSanityCollectionFallback(
  category?: ProductCategory | 'all',
  featured?: boolean,
): Promise<{ products: ProductItem[]; source: 'sanity' } | null> {
  const cfg = getSanityPublicConfig();
  if (!cfg) return null;

  const key = `${cfg.projectId}|${cfg.dataset}|${cfg.apiVersion}`;
  if (cachedAll && cachedAll.key === key && Date.now() - cachedAll.fetchedAtMs < CACHE_TTL_MS) {
    return {
      products: filterProducts(cachedAll.products, category, featured),
      source: 'sanity',
    };
  }

  const url = new URL(
    `https://${cfg.projectId}.apicdn.sanity.io/v${cfg.apiVersion}/data/query/${encodeURIComponent(cfg.dataset)}`,
  );
  url.searchParams.set('query', COLLECTION_GROQ_QUERY);
  url.searchParams.set('perspective', 'published');

  try {
    const res = await fetch(url.toString(), {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const payload = (await res.json()) as { result?: unknown } | null;
    if (!payload || !Array.isArray(payload.result)) return null;

    const products: ProductItem[] = [];
    for (const raw of payload.result) {
      const item = normalizeProduct(raw);
      if (item) products.push(item);
    }

    cachedAll = { key, products, fetchedAtMs: Date.now() };
    return {
      products: filterProducts(products, category, featured),
      source: 'sanity',
    };
  } catch {
    return null;
  }
}

function normalizeAbout(raw: unknown): AboutContent | null {
  if (!raw || typeof raw !== 'object') return null;
  const doc = raw as Record<string, unknown>;

  const headingEn = cleanText(doc.headingEn, 120);
  const headingHi = cleanText(doc.headingHi, 160);
  if (!headingEn && !headingHi) return null;

  const eyebrowEn = cleanText(doc.eyebrowEn, 60);
  const eyebrowHi = cleanText(doc.eyebrowHi, 80);
  const subtitleEn = cleanText(doc.subtitleEn, 600);
  const subtitleHi = cleanText(doc.subtitleHi, 800);
  const imageAltEn = cleanText(doc.imageAltEn, 160);
  const imageAltHi = cleanText(doc.imageAltHi, 200);
  const image = sanitizeImageUrl(doc.showroomImageUrl) ?? sanitizeImageUrl(doc.showroomImagePath);

  const highlights: AboutHighlight[] = [];
  if (Array.isArray(doc.highlights)) {
    for (let i = 0; i < doc.highlights.length && highlights.length < 4; i += 1) {
      const entry = doc.highlights[i];
      if (!entry || typeof entry !== 'object') continue;
      const h = entry as Record<string, unknown>;
      const labelEn = cleanText(h.labelEn, 40);
      const labelHi = cleanText(h.labelHi, 60);
      const valueEn = cleanText(h.valueEn, 60);
      const valueHi = cleanText(h.valueHi, 80);
      if ((!labelEn && !labelHi) || (!valueEn && !valueHi)) continue;
      const rawKey = cleanText(h._key, 48);
      const key = rawKey && /^[a-zA-Z0-9._-]+$/.test(rawKey) ? rawKey : `highlight-${i}`;
      highlights.push({
        _key: key,
        label: { en: labelEn || labelHi, hi: labelHi || labelEn },
        value: { en: valueEn || valueHi, hi: valueHi || valueEn },
      });
    }
  }

  return {
    eyebrow: { en: eyebrowEn || eyebrowHi, hi: eyebrowHi || eyebrowEn },
    heading: { en: headingEn || headingHi, hi: headingHi || headingEn },
    subtitle: { en: subtitleEn || subtitleHi, hi: subtitleHi || subtitleEn },
    image,
    imageAlt: { en: imageAltEn || imageAltHi, hi: imageAltHi || imageAltEn },
    highlights,
  };
}

/**
 * Public read-only Sanity CDN fallback for About / Our Showroom when /api/about is unavailable.
 */
export async function fetchSanityAboutFallback(): Promise<{ about: AboutContent | null; source: 'sanity' } | null> {
  const cfg = getSanityPublicConfig();
  if (!cfg) return null;

  const key = `${cfg.projectId}|${cfg.dataset}|${cfg.apiVersion}`;
  if (cachedAbout && cachedAbout.key === key && Date.now() - cachedAbout.fetchedAtMs < CACHE_TTL_MS) {
    return { about: cachedAbout.about, source: 'sanity' };
  }

  const url = new URL(
    `https://${cfg.projectId}.apicdn.sanity.io/v${cfg.apiVersion}/data/query/${encodeURIComponent(cfg.dataset)}`,
  );
  url.searchParams.set('query', ABOUT_GROQ_QUERY);
  url.searchParams.set('perspective', 'published');

  try {
    const res = await fetch(url.toString(), {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const payload = (await res.json()) as { result?: unknown } | null;
    if (!payload || !('result' in payload)) return null;

    const about = normalizeAbout(payload.result);
    cachedAbout = { key, about, fetchedAtMs: Date.now() };
    return { about, source: 'sanity' };
  } catch {
    return null;
  }
}
