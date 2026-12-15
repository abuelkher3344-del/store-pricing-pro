export type CurrencyCode =
  | 'SAR'
  | 'AED'
  | 'KWD'
  | 'QAR'
  | 'BHD'
  | 'OMR'
  | 'EGP'
  | 'JOD'
  | 'USD'
  | 'EUR';

export type ThemeMode = 'light' | 'dark';

export type AppEdition = 'full' | 'demo';

export type AccentPreset = 'emerald' | 'indigo' | 'amber' | 'rose' | 'teal';

export type PricingMode = 'margin' | 'multiplier';

export interface StoreSettings {
  storeName: string;
  storeTagline: string;
  storeLogo: string;
  currency: CurrencyCode;
  accent: AccentPreset;
  defaultVatPercent: number;
}

export interface PricingInputs {
  productName: string;
  productCost: number;
  shippingCost: number;
  paymentFeePercent: number;
  paymentFeeFixed: number;
  vatPercent: number;
  pricingMode: PricingMode;
  targetMarginPercent: number;
  priceMultiplier: number;
  packagingCost: number;
  marketingCost: number;
  otherFixedCost: number;
  returnLossPercent: number;
}

export interface BreakdownItem {
  key: string;
  label: string;
  amount: number;
  percentOfPrice: number;
  color: string;
}

export type PricingError =
  | 'NONE'
  | 'VARIABLE_RATE_EXCEEDED'
  | 'MARGIN_EXCEEDS_LIMIT'
  | 'INVALID_MULTIPLIER';

export type ProfitStatus = 'empty' | 'loss' | 'thin' | 'good' | 'excellent';

export interface PricingResult {
  isEmpty: boolean;
  error: PricingError;
  maxAllowedMarginPercent: number;
  fixedCostsTotal: number;
  extraCostsTotal: number;
  finalPrice: number;
  priceBeforeVat: number;
  vatAmount: number;
  paymentFeeVariable: number;
  paymentFeeTotal: number;
  returnLossAmount: number;
  netProfit: number;
  actualMarginPercent: number;
  effectiveMultiplier: number;
  roiPercent: number;
  breakEvenPrice: number;
  maxSafeDiscountPercent: number;
  profitStatus: ProfitStatus;
  breakdown: BreakdownItem[];
}

export interface VolumeSummary {
  quantity: number;
  totalRevenue: number;
  totalCostsAndFees: number;
  totalVat: number;
  totalPaymentFees: number;
  totalNetProfit: number;
}

export type DiscountStatus = 'loss' | 'thin' | 'profitable';

export interface DiscountScenario {
  discountPercent: number;
  discountedPrice: number;
  discountAmount: number;
  vatAmount: number;
  paymentFeeTotal: number;
  returnLossAmount: number;
  netProfit: number;
  netMarginPercent: number;
  totalProfitForOrder: number;
  status: DiscountStatus;
}

export interface SavedProduct {
  id: string;
  createdAt: string;
  updatedAt: string;
  inputs: PricingInputs;
  orderQuantity: number;
}
