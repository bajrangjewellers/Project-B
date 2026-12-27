export type Language = 'en' | 'hi';

export type ProductCategory = 'rings' | 'necklaces' | 'earrings' | 'bangles';

export type CaratKey = '24K' | '22K' | '20K' | '18K';

export interface ProductItem {
  id: string;
  code: string;
  category: ProductCategory;
  name: { en: string; hi: string };
  purity: '24K' | '22K' | '20K' | '18K';
  approxWeightGrams: number;
  image: string;
  featured: boolean;
  description: { en: string; hi: string };
  finish: { en: string; hi: string };
}

export interface RatesSnapshot {
  gold24kPerGram: number | null;
  gold22kPerGram: number | null;
  gold20kPerGram: number | null;
  gold18kPerGram: number | null;
  silverPerGram: number | null;
  gold24kBasePerGram?: number | null;
  gold22kBasePerGram?: number | null;
  gold20kBasePerGram?: number | null;
  gold18kBasePerGram?: number | null;
  silverBasePerGram?: number | null;
  source: 'SAMPLE' | 'IBJA' | 'LIVE_SPOT' | 'MANUAL' | 'UNAVAILABLE';
  isSample: boolean;
  isLiveSpot?: boolean;
  isManualOverride: boolean;
  isOld: boolean;
  isOverDayOldOnTradingDay: boolean;
  lastFetchFailed: boolean;
  lastFetchMessage?: string | null;
  rateDate: string | null;
  sessionLabel: string | null;
  lastUpdated: string | null;
  marketUpdatedAt?: string | null;
  usdToInr?: number | null;
  providerDetail?: string | null;
  manualNote: string | null;
  tradingDayToday: boolean;
  ibjaConfigured?: boolean;
}

export interface ShopInfo {
  name: string;
  whatsappNumber: string;
  phone: string;
  address: string;
  hoursText: string;
  mapUrl: string;
  mapEmbedUrl?: string;
  lat?: number;
  lng?: number;
  hasCustomLogo?: boolean;
  status: {
    isOpen: boolean;
    isHoursPlaceholder: boolean;
    hoursLabel: string;
    openTime: string;
    closeTime: string;
    istTime: string;
  };
}

export interface CalculateResponse {
  unavailable: boolean;
  reason?: string;
  carat: CaratKey;
  grams: number;
  estimatedValue?: number;
  isSample?: boolean;
  isOld?: boolean;
  source: string;
  rateDate?: string | null;
  lastUpdated?: string | null;
}

export interface RateSettings {
  premium_24k_per_gram: number;
  premium_22k_per_gram: number;
  premium_18k_per_gram: number;
  premium_silver_per_gram: number;
  manual_override_enabled: boolean;
  manual_24k_per_gram: number | null;
  manual_22k_per_gram: number | null;
  manual_18k_per_gram: number | null;
  manual_silver_per_gram: number | null;
  manual_note: string | null;
  updated_at: string;
}

export interface FetchLogEntry {
  id: number;
  trigger_source: string;
  status: string;
  http_status: number | null;
  message: string | null;
  records_saved: number;
  created_at: string;
}

export interface EnquiryEntry {
  id: number;
  name: string;
  contact: string;
  topic: string | null;
  message: string;
  lang: string;
  created_at: string;
}
