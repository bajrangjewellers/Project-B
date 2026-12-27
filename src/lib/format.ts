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
    // Graceful fallback while [NUMBER] placeholder is still set
    return `https://wa.me/?text=${encoded}`;
  }
  return `https://wa.me/${digits}?text=${encoded}`;
}

export function buildTelUrl(rawNumber: string): string {
  const digits = cleanPhoneDigits(rawNumber);
  if (!digits) return '#call-not-configured';
  return `tel:+${digits}`;
}

export function buildMapSearchUrl(address: string, customUrl?: string): string {
  if (customUrl && /^https?:\/\//i.test(customUrl)) return customUrl;
  const query =
    !address || address === '[ADDRESS]' ? 'Bajrang Jewellers India' : `Bajrang Jewellers, ${address}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function buildMapEmbedUrl(address: string, customEmbedUrl?: string): string | null {
  if (
    customEmbedUrl &&
    /^https:\/\/(www\.)?(google\.com|maps\.google\.com)\/maps(\/embed|\?)/i.test(customEmbedUrl)
  ) {
    return customEmbedUrl;
  }
  const cleanAddress = address.trim();
  if (!cleanAddress || cleanAddress === '[ADDRESS]') {
    return null;
  }
  return `https://maps.google.com/maps?q=${encodeURIComponent(
    `Bajrang Jewellers, ${cleanAddress}`,
  )}&t=&z=16&ie=UTF8&iwloc=&output=embed`;
}
