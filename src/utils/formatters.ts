import { CURRENCIES } from '../constants/currencies';
import type { CurrencyCode } from '../types/pricing';

const ARABIC_INDIC_ZERO = 0x0660;
const EXTENDED_ARABIC_INDIC_ZERO = 0x06f0;

export function normalizeNumericString(raw: string): string {
  let out = '';
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    const code = ch.charCodeAt(0);
    if (code >= ARABIC_INDIC_ZERO && code <= ARABIC_INDIC_ZERO + 9) {
      out += String(code - ARABIC_INDIC_ZERO);
    } else if (code >= EXTENDED_ARABIC_INDIC_ZERO && code <= EXTENDED_ARABIC_INDIC_ZERO + 9) {
      out += String(code - EXTENDED_ARABIC_INDIC_ZERO);
    } else if (ch === '٫' || ch === '،') {
      out += '.';
    } else {
      out += ch;
    }
  }
  return out;
}

export function parseSafeNumber(raw: string, fallback = 0, allowNegative = false): number {
  const normalized = normalizeNumericString(raw).replace(/[^\d.-]/g, '');
  if (!normalized || normalized === '-' || normalized === '.') {
    return fallback;
  }
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return allowNegative ? parsed : Math.max(0, parsed);
}

export function formatNumber(value: number, decimals = 2): string {
  const safe = Number.isFinite(value) ? value : 0;
  return safe.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatCurrency(value: number, currency: CurrencyCode): string {
  const meta = CURRENCIES[currency] ?? CURRENCIES.SAR;
  const safe = Number.isFinite(value) ? value : 0;
  const sign = safe < 0 ? '-' : '';
  const absFormatted = formatNumber(Math.abs(safe), meta.decimals);
  return `${sign}${absFormatted} ${meta.symbol}`;
}

export function formatPercent(value: number, decimals = 1): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${formatNumber(safe, decimals)}%`;
}

export function formatMultiplier(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${formatNumber(safe, 2)}x`;
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return date.toLocaleDateString('ar-SA', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}
