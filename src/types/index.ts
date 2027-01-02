export type Language = 'en' | 'hi';

export type ProductCategory = 'rings' | 'necklaces' | 'earrings' | 'bangles';

export type CaratKey = '24K' | '22K' | '20K' | '18K';

export type MetalKey = 'gold' | 'silver';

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

export interface AboutHighlight {
  _key: string;
  label: { en: string; hi: string };
  value: { en: string; hi: string };
}

export interface AboutContent {
  eyebrow: { en: string; hi: string };
  heading: { en: string; hi: string };
  subtitle: { en: string; hi: string };
  image: string | null;
  imageAlt: { en: string; hi: string };
  highlights: AboutHighlight[];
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
  source: 'IBJA' | 'LIVE_SPOT' | 'MANUAL' | 'UNAVAILABLE';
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
    closedDays?: number[];
    istTime: string;
  };
}

export interface CalculateResponse {
  unavailable: boolean;
  reason?: string;
  metal: MetalKey;
  carat: CaratKey | '999';
  grams: number;
  ratePerGram?: number;
  estimatedValue?: number;
  includesMakingAndGst?: boolean;
  isOld?: boolean;
  source: string;
  rateDate?: string | null;
  lastUpdated?: string | null;
  marketUpdatedAt?: string | null;
}
