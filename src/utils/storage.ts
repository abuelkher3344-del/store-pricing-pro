import { CURRENCIES, DEFAULT_STORE_SETTINGS, createEmptyInputs } from '../constants/currencies';
import type {
  AccentPreset,
  AppEdition,
  CurrencyCode,
  PricingInputs,
  SavedProduct,
  StoreSettings,
  ThemeMode,
} from '../types/pricing';

export function getStoragePrefix(edition: AppEdition = 'full'): string {
  return edition === 'demo' ? 'storepricingpro:demo:v1' : 'storepricingpro:v1';
}

function getKeys(edition: AppEdition = 'full') {
  const prefix = getStoragePrefix(edition);
  return {
    theme: `${prefix}:theme`,
    settings: `${prefix}:settings`,
    draft: `${prefix}:draft`,
    savedProducts: `${prefix}:products`,
    orderQuantity: `${prefix}:orderQty`,
  };
}

function safeGetItem(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetItem(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore quota or private-browsing storage errors gracefully
  }
}

function isValidCurrency(code: unknown): code is CurrencyCode {
  return typeof code === 'string' && code in CURRENCIES;
}

function isValidAccent(accent: unknown): accent is AccentPreset {
  return (
    accent === 'emerald' ||
    accent === 'indigo' ||
    accent === 'amber' ||
    accent === 'rose' ||
    accent === 'teal'
  );
}

function nonNegativeOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback;
}

export function loadTheme(edition: AppEdition = 'full'): ThemeMode {
  const saved = safeGetItem(getKeys(edition).theme);
  if (saved === 'dark' || saved === 'light') {
    return saved;
  }
  return 'light';
}

export function saveTheme(theme: ThemeMode, edition: AppEdition = 'full'): void {
  safeSetItem(getKeys(edition).theme, theme);
}

export function loadStoreSettings(edition: AppEdition = 'full'): StoreSettings {
  const raw = safeGetItem(getKeys(edition).settings);
  if (!raw) return DEFAULT_STORE_SETTINGS;
  try {
    const parsed = JSON.parse(raw) as Partial<StoreSettings>;
    return {
      storeName:
        edition === 'demo'
          ? DEFAULT_STORE_SETTINGS.storeName
          : typeof parsed.storeName === 'string' && parsed.storeName.trim()
            ? parsed.storeName
            : DEFAULT_STORE_SETTINGS.storeName,
      storeTagline:
        edition === 'demo'
          ? DEFAULT_STORE_SETTINGS.storeTagline
          : typeof parsed.storeTagline === 'string'
            ? parsed.storeTagline
            : DEFAULT_STORE_SETTINGS.storeTagline,
      storeLogo:
        edition === 'demo'
          ? DEFAULT_STORE_SETTINGS.storeLogo
          : typeof parsed.storeLogo === 'string' && parsed.storeLogo.trim()
            ? parsed.storeLogo
            : DEFAULT_STORE_SETTINGS.storeLogo,
      currency: isValidCurrency(parsed.currency) ? parsed.currency : DEFAULT_STORE_SETTINGS.currency,
      accent: isValidAccent(parsed.accent) ? parsed.accent : DEFAULT_STORE_SETTINGS.accent,
      defaultVatPercent: nonNegativeOr(parsed.defaultVatPercent, DEFAULT_STORE_SETTINGS.defaultVatPercent),
    };
  } catch {
    return DEFAULT_STORE_SETTINGS;
  }
}

export function saveStoreSettings(settings: StoreSettings, edition: AppEdition = 'full'): void {
  safeSetItem(getKeys(edition).settings, JSON.stringify(settings));
}

export function sanitizeInputs(raw: Partial<PricingInputs> | null | undefined, defaultVat = 15): PricingInputs {
  const base = createEmptyInputs(defaultVat);
  if (!raw || typeof raw !== 'object') return base;

  return {
    productName: typeof raw.productName === 'string' ? raw.productName : base.productName,
    productCost: nonNegativeOr(raw.productCost, base.productCost),
    shippingCost: nonNegativeOr(raw.shippingCost, base.shippingCost),
    paymentFeePercent: nonNegativeOr(raw.paymentFeePercent, base.paymentFeePercent),
    paymentFeeFixed: nonNegativeOr(raw.paymentFeeFixed, base.paymentFeeFixed),
    vatPercent: nonNegativeOr(raw.vatPercent, base.vatPercent),
    pricingMode: raw.pricingMode === 'multiplier' ? 'multiplier' : 'margin',
    targetMarginPercent:
      typeof raw.targetMarginPercent === 'number' && Number.isFinite(raw.targetMarginPercent)
        ? raw.targetMarginPercent
        : base.targetMarginPercent,
    priceMultiplier:
      typeof raw.priceMultiplier === 'number' && Number.isFinite(raw.priceMultiplier) && raw.priceMultiplier > 0
        ? raw.priceMultiplier
        : base.priceMultiplier,
    packagingCost: nonNegativeOr(raw.packagingCost, base.packagingCost),
    marketingCost: nonNegativeOr(raw.marketingCost, base.marketingCost),
    otherFixedCost: nonNegativeOr(raw.otherFixedCost, base.otherFixedCost),
    returnLossPercent: nonNegativeOr(raw.returnLossPercent, base.returnLossPercent),
  };
}

export function loadDraftInputs(defaultVat = 15, edition: AppEdition = 'full'): PricingInputs {
  const raw = safeGetItem(getKeys(edition).draft);
  if (!raw) return createEmptyInputs(defaultVat);
  try {
    const parsed = JSON.parse(raw) as Partial<PricingInputs>;
    return sanitizeInputs(parsed, defaultVat);
  } catch {
    return createEmptyInputs(defaultVat);
  }
}

export function saveDraftInputs(inputs: PricingInputs, edition: AppEdition = 'full'): void {
  safeSetItem(getKeys(edition).draft, JSON.stringify(inputs));
}

export function loadOrderQuantity(edition: AppEdition = 'full'): number {
  const raw = safeGetItem(getKeys(edition).orderQuantity);
  if (!raw) return 50;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 1 ? Math.floor(parsed) : 50;
}

export function saveOrderQuantity(quantity: number, edition: AppEdition = 'full'): void {
  safeSetItem(getKeys(edition).orderQuantity, String(Math.max(1, Math.floor(quantity))));
}

export function loadSavedProducts(defaultVat = 15, edition: AppEdition = 'full'): SavedProduct[] {
  const raw = safeGetItem(getKeys(edition).savedProducts);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is SavedProduct => Boolean(item && typeof item === 'object' && typeof item.id === 'string'))
      .map((item) => ({
        id: item.id,
        createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
        updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : new Date().toISOString(),
        inputs: sanitizeInputs(item.inputs, defaultVat),
        orderQuantity:
          typeof item.orderQuantity === 'number' && Number.isFinite(item.orderQuantity) && item.orderQuantity >= 1
            ? Math.floor(item.orderQuantity)
            : 50,
      }));
  } catch {
    return [];
  }
}

export function saveSavedProducts(products: SavedProduct[], edition: AppEdition = 'full'): void {
  safeSetItem(getKeys(edition).savedProducts, JSON.stringify(products));
}
