import { config } from '../config.js';

export interface ShopStatus {
  isOpen: boolean;
  isHoursPlaceholder: boolean;
  hoursLabel: string;
  openTime: string;
  closeTime: string;
  closedDays: number[];
  istTime: string;
}

function parseMinutes(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

export function getShopStatus(now = new Date()): ShopStatus {
  const isHoursPlaceholder = config.shop.hoursText === '[HOURS]' || config.shop.hoursText === '';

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

  const openMin = parseMinutes(config.shop.openTime) ?? 10 * 60;
  const closeMin = parseMinutes(config.shop.closeTime) ?? 20 * 60;
  const currentMin = hour * 60 + minute;

  const isClosedDay = config.shop.closedDays.includes(weekday);
  const isOpen = !isClosedDay && currentMin >= openMin && currentMin < closeMin;

  const istTime = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(now);

  return {
    isOpen,
    isHoursPlaceholder,
    hoursLabel: config.shop.hoursText,
    openTime: config.shop.openTime,
    closeTime: config.shop.closeTime,
    closedDays: config.shop.closedDays,
    istTime,
  };
}
