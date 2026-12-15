import type { AccentPreset, CurrencyCode, PricingInputs, StoreSettings } from '../types/pricing';

export interface CurrencyMeta {
  code: CurrencyCode;
  symbol: string;
  nameAr: string;
  decimals: number;
}

export const CURRENCIES: Record<CurrencyCode, CurrencyMeta> = {
  SAR: { code: 'SAR', symbol: 'ر.س', nameAr: 'ريال سعودي', decimals: 2 },
  AED: { code: 'AED', symbol: 'د.إ', nameAr: 'درهم إماراتي', decimals: 2 },
  KWD: { code: 'KWD', symbol: 'د.ك', nameAr: 'دينار كويتي', decimals: 3 },
  QAR: { code: 'QAR', symbol: 'ر.ق', nameAr: 'ريال قطري', decimals: 2 },
  BHD: { code: 'BHD', symbol: 'د.ب', nameAr: 'دينار بحريني', decimals: 3 },
  OMR: { code: 'OMR', symbol: 'ر.ع', nameAr: 'ريال عماني', decimals: 3 },
  EGP: { code: 'EGP', symbol: 'ج.م', nameAr: 'جنيه مصري', decimals: 2 },
  JOD: { code: 'JOD', symbol: 'د.أ', nameAr: 'دينار أردني', decimals: 3 },
  USD: { code: 'USD', symbol: '$', nameAr: 'دولار أمريكي', decimals: 2 },
  EUR: { code: 'EUR', symbol: '€', nameAr: 'يورو', decimals: 2 },
};

export const CURRENCY_LIST: CurrencyMeta[] = Object.values(CURRENCIES);

export interface VatPreset {
  label: string;
  value: number;
}

export const VAT_PRESETS: VatPreset[] = [
  { label: '0% (معفى)', value: 0 },
  { label: '5%', value: 5 },
  { label: '14%', value: 14 },
  { label: '15%', value: 15 },
];

export interface PaymentGatewayPreset {
  id: string;
  label: string;
  percent: number;
  fixed: number;
}

export const PAYMENT_GATEWAY_PRESETS: PaymentGatewayPreset[] = [
  { id: 'none', label: 'بدون عمولة', percent: 0, fixed: 0 },
  { id: 'mada', label: 'مدى (1% + 1)', percent: 1, fixed: 1 },
  { id: 'cards', label: 'بطاقات ائتمانية (2.5% + 1)', percent: 2.5, fixed: 1 },
  { id: 'bnpl', label: 'تابي / تمارا (6.99% + 1.5)', percent: 6.99, fixed: 1.5 },
  { id: 'stripe', label: 'Stripe / دولي (2.9% + 0.3)', percent: 2.9, fixed: 0.3 },
];

export const MARGIN_PRESETS = [20, 30, 40, 50] as const;
export const MULTIPLIER_PRESETS = [1.5, 2, 2.5, 3, 4] as const;
export const ORDER_QUANTITY_PRESETS = [10, 25, 50, 100, 250, 500] as const;
export const DISCOUNT_PRESETS = [5, 10, 15, 20, 25, 30] as const;

export const STORE_LOGO_SYMBOLS = ['🛍️', '💎', '🏪', '📦', '⚡', '🌿', '👑', '🏷️'] as const;

export interface AccentPresetMeta {
  id: AccentPreset;
  label: string;
  swatch: string;
}

export const ACCENT_PRESETS: AccentPresetMeta[] = [
  { id: 'emerald', label: 'زمردي تجاري', swatch: '#059669' },
  { id: 'indigo', label: 'نيلي عصري', swatch: '#4f46e5' },
  { id: 'teal', label: 'فيروزي تقني', swatch: '#0d9488' },
  { id: 'amber', label: 'ذهبي فاخر', swatch: '#d97706' },
  { id: 'rose', label: 'ياقوتي جريء', swatch: '#e11d48' },
];

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  storeName: 'متجري الإلكتروني',
  storeTagline: 'لوحة تسعير ذكية وحساب صافي الأرباح',
  storeLogo: '🛍️',
  currency: 'SAR',
  accent: 'emerald',
  defaultVatPercent: 15,
};

export function createEmptyInputs(vatPercent = 15): PricingInputs {
  return {
    productName: '',
    productCost: 0,
    shippingCost: 0,
    paymentFeePercent: 0,
    paymentFeeFixed: 0,
    vatPercent,
    pricingMode: 'margin',
    targetMarginPercent: 30,
    priceMultiplier: Number((1 / (1 - vatPercent / (100 + vatPercent) - 0.3)).toFixed(4)),
    packagingCost: 0,
    marketingCost: 0,
    otherFixedCost: 0,
    returnLossPercent: 0,
  };
}

export const DEMO_MAX_SAVED_PRODUCTS = 2;
export const DEMO_BANNER_TEXT = 'نسخة عرض تجريبية - للطلب باسم متجرك تواصل مع البائع';

export const DEMO_EXAMPLE_INPUTS: PricingInputs = {
  productName: 'سماعة لاسلكية برو (مثال تجريبي)',
  productCost: 65,
  shippingCost: 18,
  paymentFeePercent: 2.5,
  paymentFeeFixed: 1,
  vatPercent: 15,
  pricingMode: 'margin',
  targetMarginPercent: 30,
  priceMultiplier: 1.8364,
  packagingCost: 4,
  marketingCost: 12,
  otherFixedCost: 0,
  returnLossPercent: 2,
};

export const PROMO_SHOWCASE_ORDER_QUANTITY = 50;
export const PROMO_SHOWCASE_DISCOUNT_PERCENT = 15;

export const PROMO_SHOWCASE_INPUTS: PricingInputs = {
  productName: 'سماعة بلوتوث لاسلكية برو — إصدار العرض',
  productCost: 75,
  shippingCost: 18,
  paymentFeePercent: 2.5,
  paymentFeeFixed: 1,
  vatPercent: 15,
  pricingMode: 'margin',
  targetMarginPercent: 32,
  priceMultiplier: 1.9819,
  packagingCost: 4,
  marketingCost: 12,
  otherFixedCost: 0,
  returnLossPercent: 2,
};
