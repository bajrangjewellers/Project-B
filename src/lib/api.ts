import { fetchHourlySpotFallback } from './ratesFallback';
import { fetchSanityAboutFallback, fetchSanityCollectionFallback } from './sanityFallback';
import type {
  AboutContent,
  CalculateResponse,
  CaratKey,
  Language,
  MetalKey,
  ProductCategory,
  ProductItem,
  RatesSnapshot,
  ShopInfo,
} from '../types';

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });
  const contentType = res.headers.get('content-type') ?? '';
  const isJson = contentType.includes('application/json');
  const data = (isJson ? await res.json().catch(() => ({})) : {}) as T & {
    message?: string | { en: string; hi: string };
    error?: string;
  };
  if (!res.ok) {
    const err = new Error(
      typeof data.message === 'string'
        ? data.message
        : data.message?.en ?? data.error ?? `Request failed (${res.status})`,
    ) as Error & { localizedMessage?: { en: string; hi: string }; status?: number };
    if (data.message && typeof data.message === 'object') {
      err.localizedMessage = data.message;
    }
    err.status = res.status;
    throw err;
  }
  if (!isJson) {
    throw new Error(`Expected JSON from ${url}, got ${contentType || 'non-JSON'}`);
  }
  return data;
}

const VALID_RATE_SOURCES = new Set(['LIVE_SPOT', 'IBJA', 'MANUAL', 'UNAVAILABLE']);

async function getRatesWithFallback(): Promise<RatesSnapshot> {
  try {
    const data = await fetchJson<RatesSnapshot>('/api/rates');
    if (data && typeof data.source === 'string' && VALID_RATE_SOURCES.has(data.source)) {
      return data;
    }
    throw new Error('Unexpected /api/rates payload');
  } catch (err) {
    console.warn('[rates] /api/rates unavailable, using hourly spot fallback:', (err as Error).message);
    const fallback = await fetchHourlySpotFallback();
    if (fallback) return fallback;
    throw err;
  }
}

async function getProductsWithFallback(
  category?: ProductCategory | 'all',
  featured?: boolean,
): Promise<{ products: ProductItem[]; source?: string }> {
  const params = new URLSearchParams();
  if (category && category !== 'all') params.set('category', category);
  if (featured) params.set('featured', 'true');
  const qs = params.toString();
  try {
    const data = await fetchJson<{ products: ProductItem[]; source?: string }>(
      `/api/products${qs ? `?${qs}` : ''}`,
    );
    if (data && Array.isArray(data.products)) return data;
    throw new Error('Unexpected /api/products payload');
  } catch (err) {
    const fallback = await fetchSanityCollectionFallback(category, featured);
    if (fallback) return fallback;
    throw err;
  }
}

async function getAboutWithFallback(): Promise<{ about: AboutContent | null; source?: string }> {
  try {
    const data = await fetchJson<{ about: AboutContent | null; source?: string }>('/api/about');
    if (data && 'about' in data) return data;
    throw new Error('Unexpected /api/about payload');
  } catch (err) {
    const fallback = await fetchSanityAboutFallback();
    if (fallback) return fallback;
    throw err;
  }
}

export const api = {
  getShop: () => fetchJson<ShopInfo>('/api/shop'),
  getRates: () => getRatesWithFallback(),
  getProducts: (category?: ProductCategory | 'all', featured?: boolean) =>
    getProductsWithFallback(category, featured),
  getAbout: () => getAboutWithFallback(),
  calculateMetal: (metal: MetalKey, carat: CaratKey | '999', grams: string) =>
    fetchJson<CalculateResponse>('/api/calculate', {
      method: 'POST',
      body: JSON.stringify(metal === 'silver' ? { metal, grams } : { metal, carat, grams }),
    }),
  submitEnquiry: (payload: {
    name: string;
    contact?: string;
    topic: string;
    message: string;
    lang: Language;
    website?: string;
  }) =>
    fetchJson<{ ok: boolean; id: number; created_at: string }>('/api/enquiries', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
