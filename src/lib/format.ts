import type { Language } from '../types';

export function formatINR(amount: number | null | undefined, maximumFractionDigits = 0): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits,
    minimumFractionDigits: 0,
  }).format(amount);
}

export function formatUpdatedTime(iso: string | null, lang: Language): string {
  if (!iso) return lang === 'hi' ? 'उपलब्ध नहीं' : 'Unavailable';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  if (lang === 'hi') {
    const parts = new Intl.DateTimeFormat('hi-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(date);
    const day = parts.find((p) => p.type === 'day')?.value ?? '';
    const month = parts.find((p) => p.type === 'month')?.value ?? '';
    const hourNum = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
    const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
    const hour12 = hourNum % 12 === 0 ? 12 : hourNum % 12;
    const period =
      hourNum < 5 ? 'रात' : hourNum < 12 ? 'सुबह' : hourNum < 17 ? 'दोपहर' : hourNum < 21 ? 'शाम' : 'रात';
    return `${day} ${month}, ${period} ${hour12}:${minute}`;
  }
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

export function cleanPhoneDigits(raw: string): string {
  return raw.replace(/\D/g, '');
}

export function buildWhatsAppUrl(rawNumber: string, message: string): string {
  const digits = cleanPhoneDigits(rawNumber);
  const encoded = encodeURIComponent(message);
  if (!digits) {
    // Graceful fallback when phone digits are empty
    return `https://wa.me/?text=${encoded}`;
  }
  return `https://wa.me/${digits}?text=${encoded}`;
}

export function buildTelUrl(rawNumber: string): string {
  const digits = cleanPhoneDigits(rawNumber);
  if (!digits) return '#call-not-configured';
  return `tel:+${digits}`;
}

export const DEFAULT_SHOP_DETAILS = {
  name: 'Bajrang Jewellers',
  address: 'Main Road, near State Bank, Tentigaon, Mant, Mathura, Uttar Pradesh 281202, India',
  phone: '+91 97206 20111',
  whatsappNumber: '919720620111',
  hoursText: 'Daily: 10:00 AM – 8:00 PM',
  openTime: '10:00',
  closeTime: '20:00',
  mapUrl: 'https://maps.app.goo.gl/b97t55QPfgMKsGjt5',
  lat: 27.727904,
  lng: 77.7369161,
} as const;

function parseClockMinutes(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

/**
 * Computes live IST open/closed status and formatted IST clock time in the browser.
 * Used on static hosts when /api/shop is unavailable and to keep long-open tabs accurate.
 */
export function computeShopStatus(
  openTime: string = DEFAULT_SHOP_DETAILS.openTime,
  closeTime: string = DEFAULT_SHOP_DETAILS.closeTime,
  closedDays: readonly number[] = [],
  now = new Date(),
): { isOpen: boolean; istTime: string } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);

  const rawHour = Number(parts.find((p) => p.type === 'hour')?.value ?? '12');
  const hour = Number.isFinite(rawHour) ? rawHour % 24 : 12;
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  const weekdayStr = (parts.find((p) => p.type === 'weekday')?.value ?? 'Mon').toLowerCase();
  const weekdayMap: Record<string, number> = {
    sun: 0,
    mon: 1,
    tue: 2,
    wed: 3,
    thu: 4,
    fri: 5,
    sat: 6,
  };
  const weekday = weekdayMap[weekdayStr] ?? 1;

  const openMin = parseClockMinutes(openTime) ?? 10 * 60;
  const closeMin = parseClockMinutes(closeTime) ?? 20 * 60;
  const currentMin = hour * 60 + minute;

  const isClosedDay = closedDays.includes(weekday);
  const isOpen = !isClosedDay && currentMin >= openMin && currentMin < closeMin;

  const istTime = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(now);

  return { isOpen, istTime };
}

export function localizeShopValue(
  serverValue: string | undefined,
  defaultEn: string,
  localized: string,
  lang: Language,
): string {
  const value = serverValue?.trim();
  if (!value || value === defaultEn) {
    return lang === 'hi' ? localized : defaultEn;
  }
  return value;
}

function isAllowedGoogleMapsUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    if (host === 'maps.app.goo.gl') return true;
    if (host === 'goo.gl') {
      return parsed.pathname === '/maps' || parsed.pathname.startsWith('/maps/');
    }
    if (host === 'google.com' || host === 'www.google.com' || host === 'maps.google.com') {
      return parsed.pathname === '/maps' || parsed.pathname.startsWith('/maps/');
    }
    return false;
  } catch {
    return false;
  }
}

export function buildMapSearchUrl(address: string, customUrl?: string): string {
  if (customUrl && isAllowedGoogleMapsUrl(customUrl.trim())) return customUrl.trim();
  const query =
    !address || address === '[ADDRESS]'
      ? `${DEFAULT_SHOP_DETAILS.name}, ${DEFAULT_SHOP_DETAILS.address}`
      : `Bajrang Jewellers, ${address}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function buildMapEmbedUrl(
  address: string,
  customEmbedUrl?: string,
  lat?: number,
  lng?: number,
): string | null {
  if (
    customEmbedUrl &&
    /^https:\/\/(www\.)?(google\.com|maps\.google\.com)\/maps(\/embed|\?)/i.test(customEmbedUrl)
  ) {
    return customEmbedUrl;
  }
  if (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng)
  ) {
    return `https://maps.google.com/maps?q=${encodeURIComponent(`${lat},${lng}`)}&t=&z=16&ie=UTF8&iwloc=&output=embed`;
  }
  const cleanAddress = address.trim();
  if (!cleanAddress || cleanAddress === '[ADDRESS]') {
    return `https://maps.google.com/maps?q=${encodeURIComponent(
      `${DEFAULT_SHOP_DETAILS.lat},${DEFAULT_SHOP_DETAILS.lng}`,
    )}&t=&z=16&ie=UTF8&iwloc=&output=embed`;
  }
  return `https://maps.google.com/maps?q=${encodeURIComponent(
    `Bajrang Jewellers, ${cleanAddress}`,
  )}&t=&z=16&ie=UTF8&iwloc=&output=embed`;
}
