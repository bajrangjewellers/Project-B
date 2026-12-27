import type {
  CalculateResponse,
  CaratKey,
  EnquiryEntry,
  FetchLogEntry,
  Language,
  ProductCategory,
  ProductItem,
  RateSettings,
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
    return fetchJson<{ products: ProductItem[] }>(`/api/products${qs ? `?${qs}` : ''}`);
  },
  calculateGold: (carat: CaratKey, grams: string) =>
    fetchJson<CalculateResponse>('/api/calculate', {
      method: 'POST',
      body: JSON.stringify({ carat, grams }),
    }),
  submitEnquiry: (payload: {
    name: string;
    contact: string;
    topic: string;
    message: string;
    lang: Language;
    website?: string;
  }) =>
    fetchJson<{ ok: boolean; id: number; created_at: string }>('/api/enquiries', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  adminStatus: () =>
    fetchJson<{
      authenticated: boolean;
      passwordConfigured: boolean;
      dbConnected?: boolean;
      ibjaConfigured?: boolean;
      ibjaEnv?: string;
    }>('/api/admin/status'),
  adminLogin: (password: string) =>
    fetchJson<{ ok: boolean; authenticated: boolean }>('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),
  adminLogout: () => fetchJson<{ ok: boolean }>('/api/admin/logout', { method: 'POST' }),
  adminGetSettings: () =>
    fetchJson<{
      settings: RateSettings;
      rates: RatesSnapshot;
      logs: FetchLogEntry[];
      enquiries: EnquiryEntry[];
      dbConnected: boolean;
      ibjaConfigured: boolean;
      ibjaEnv: string;
    }>('/api/admin/settings'),
  adminUpdateSettings: (payload: Omit<RateSettings, 'updated_at'>) =>
    fetchJson<{ ok: boolean; settings: RateSettings; rates: RatesSnapshot }>('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  adminRefreshRates: () =>
    fetchJson<{
      ok: boolean;
      status: string;
      recordsSaved: number;
      message: string;
      rates: RatesSnapshot;
      logs: FetchLogEntry[];
    }>('/api/admin/refresh-rates', { method: 'POST' }),
  adminGetProducts: () => fetchJson<{ products: ProductItem[] }>('/api/admin/products'),
  adminCreateProduct: (payload: {
    code: string;
    category: ProductCategory;
    name: { en: string; hi: string };
    purity: '24K' | '22K' | '20K' | '18K';
    approxWeightGrams: number;
    image?: string;
    imageDataUrl?: string;
    featured: boolean;
    finish: { en: string; hi: string };
    description: { en: string; hi: string };
  }) =>
    fetchJson<{ ok: boolean; product: ProductItem; products: ProductItem[] }>(
      '/api/admin/products',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),
  adminUpdateProduct: (
    id: string,
    payload: {
      code: string;
      category: ProductCategory;
      name: { en: string; hi: string };
      purity: '24K' | '22K' | '20K' | '18K';
      approxWeightGrams: number;
      image?: string;
      imageDataUrl?: string;
      featured: boolean;
      finish: { en: string; hi: string };
      description: { en: string; hi: string };
    },
  ) =>
    fetchJson<{ ok: boolean; product: ProductItem; products: ProductItem[] }>(
      `/api/admin/products/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
    ),
  adminDeleteProduct: (id: string) =>
    fetchJson<{ ok: boolean; products: ProductItem[] }>(
      `/api/admin/products/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
    ),
};
