import type {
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
  const data = (await res.json().catch(() => ({}))) as T & {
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
  return data;
}

export const api = {
  getShop: () => fetchJson<ShopInfo>('/api/shop'),
  getRates: () => fetchJson<RatesSnapshot>('/api/rates'),
  getProducts: (category?: ProductCategory | 'all', featured?: boolean) => {
    const params = new URLSearchParams();
    if (category && category !== 'all') params.set('category', category);
    if (featured) params.set('featured', 'true');
    const qs = params.toString();
    return fetchJson<{ products: ProductItem[]; source?: string }>(
      `/api/products${qs ? `?${qs}` : ''}`,
    );
  },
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
