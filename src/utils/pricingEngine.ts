import type {
  BreakdownItem,
  DiscountScenario,
  PricingInputs,
  PricingResult,
  ProfitStatus,
  VolumeSummary,
} from '../types/pricing';

function clampNonNegative(n: number): number {
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function roundTo(value: number, decimals = 4): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function computeVariableRateAlpha(
  vatPercent: number,
  paymentFeePercent: number,
  returnLossPercent: number,
): number {
  const vat = clampNonNegative(vatPercent);
  const gateway = clampNonNegative(paymentFeePercent);
  const returns = clampNonNegative(returnLossPercent);

  const vRate = vat > 0 ? vat / (100 + vat) : 0;
  const gRate = gateway / 100;
  const rRate = returns / 100;

  return vRate + gRate + rRate;
}

export function marginToMultiplier(
  marginPercent: number,
  vatPercent: number,
  paymentFeePercent: number,
  returnLossPercent: number,
): number | null {
  const alpha = computeVariableRateAlpha(vatPercent, paymentFeePercent, returnLossPercent);
  const m = marginPercent / 100;
  const denominator = 1 - alpha - m;
  if (!Number.isFinite(denominator) || denominator <= 0.0001) {
    return null;
  }
  return roundTo(1 / denominator, 4);
}

export function multiplierToMargin(
  multiplier: number,
  vatPercent: number,
  paymentFeePercent: number,
  returnLossPercent: number,
): number | null {
  if (!Number.isFinite(multiplier) || multiplier <= 0) {
    return null;
  }
  const alpha = computeVariableRateAlpha(vatPercent, paymentFeePercent, returnLossPercent);
  const margin = (1 - alpha - 1 / multiplier) * 100;
  return roundTo(margin, 2);
}

function classifyProfitStatus(isEmpty: boolean, netProfit: number, actualMarginPercent: number): ProfitStatus {
  if (isEmpty) return 'empty';
  if (netProfit < -0.0001) return 'loss';
  if (actualMarginPercent < 15) return 'thin';
  if (actualMarginPercent < 30) return 'good';
  return 'excellent';
}

export function calculatePricing(inputs: PricingInputs): PricingResult {
  const productCost = clampNonNegative(inputs.productCost);
  const shippingCost = clampNonNegative(inputs.shippingCost);
  const paymentFeePercent = clampNonNegative(inputs.paymentFeePercent);
  const paymentFeeFixed = clampNonNegative(inputs.paymentFeeFixed);
  const vatPercent = clampNonNegative(inputs.vatPercent);
  const packagingCost = clampNonNegative(inputs.packagingCost);
  const marketingCost = clampNonNegative(inputs.marketingCost);
  const otherFixedCost = clampNonNegative(inputs.otherFixedCost);
  const returnLossPercent = clampNonNegative(inputs.returnLossPercent);

  const vRate = vatPercent > 0 ? vatPercent / (100 + vatPercent) : 0;
  const gRate = paymentFeePercent / 100;
  const rRate = returnLossPercent / 100;
  const alpha = vRate + gRate + rRate;
  const maxAllowedMarginPercent = Math.max(0, (1 - alpha) * 100);

  const fixedCostsTotal =
    productCost +
    shippingCost +
    packagingCost +
    marketingCost +
    otherFixedCost +
    paymentFeeFixed;

  const emptyResult = (
    error: PricingResult['error'],
    overrideAlphaLimit = maxAllowedMarginPercent,
  ): PricingResult => ({
    isEmpty: fixedCostsTotal <= 0 && error === 'NONE',
    error,
    maxAllowedMarginPercent: overrideAlphaLimit,
    fixedCostsTotal,
    extraCostsTotal: packagingCost + marketingCost + otherFixedCost,
    finalPrice: 0,
    priceBeforeVat: 0,
    vatAmount: 0,
    paymentFeeVariable: 0,
    paymentFeeTotal: 0,
    returnLossAmount: 0,
    netProfit: 0,
    actualMarginPercent: 0,
    effectiveMultiplier: 0,
    roiPercent: 0,
    breakEvenPrice: 0,
    maxSafeDiscountPercent: 0,
    profitStatus: 'empty',
    breakdown: [],
  });

  if (alpha >= 0.9999) {
    return emptyResult('VARIABLE_RATE_EXCEEDED', 0);
  }

  if (inputs.pricingMode === 'margin') {
    const m = inputs.targetMarginPercent / 100;
    if (!Number.isFinite(m) || 1 - alpha - m <= 0.0001) {
      return emptyResult('MARGIN_EXCEEDS_LIMIT');
    }
  } else if (!Number.isFinite(inputs.priceMultiplier) || inputs.priceMultiplier <= 0) {
    return emptyResult('INVALID_MULTIPLIER');
  }

  if (fixedCostsTotal <= 0) {
    return emptyResult('NONE');
  }

  let finalPrice = 0;
  if (inputs.pricingMode === 'margin') {
    const m = inputs.targetMarginPercent / 100;
    finalPrice = fixedCostsTotal / (1 - alpha - m);
  } else {
    finalPrice = fixedCostsTotal * inputs.priceMultiplier;
  }

  const vatAmount = finalPrice * vRate;
  const priceBeforeVat = finalPrice - vatAmount;
  const paymentFeeVariable = finalPrice * gRate;
  const paymentFeeTotal = paymentFeeVariable + paymentFeeFixed;
  const returnLossAmount = finalPrice * rRate;
  const extraFixedCosts = packagingCost + marketingCost + otherFixedCost;
  const extraCostsTotal = extraFixedCosts + returnLossAmount;

  const netProfit = finalPrice * (1 - alpha) - fixedCostsTotal;
  const actualMarginPercent = finalPrice > 0 ? (netProfit / finalPrice) * 100 : 0;
  const effectiveMultiplier = fixedCostsTotal > 0 ? finalPrice / fixedCostsTotal : 0;
  const roiPercent = fixedCostsTotal > 0 ? (netProfit / fixedCostsTotal) * 100 : 0;
  const breakEvenPrice = fixedCostsTotal / (1 - alpha);
  const maxSafeDiscountPercent =
    finalPrice > 0 ? Math.max(0, (1 - breakEvenPrice / finalPrice) * 100) : 0;

  const rawItems: Array<{ key: string; label: string; amount: number; color: string }> = [
    { key: 'product', label: 'تكلفة المنتج', amount: productCost, color: '#3b82f6' },
    { key: 'shipping', label: 'الشحن', amount: shippingCost, color: '#0ea5e9' },
    { key: 'payment', label: 'عمولة الدفع', amount: paymentFeeTotal, color: '#f59e0b' },
    { key: 'vat', label: 'ضريبة القيمة المضافة', amount: vatAmount, color: '#8b5cf6' },
    { key: 'extra', label: 'التكاليف الإضافية والهالك', amount: extraCostsTotal, color: '#ec4899' },
    {
      key: 'profit',
      label: netProfit >= 0 ? 'صافي الربح' : 'صافي الخسارة',
      amount: netProfit,
      color: netProfit >= 0 ? '#10b981' : '#ef4444',
    },
  ];

  const breakdown: BreakdownItem[] = rawItems
    .filter((item) => item.key === 'profit' || item.amount > 0.0001)
    .map((item) => ({
      ...item,
      percentOfPrice: finalPrice > 0 ? (item.amount / finalPrice) * 100 : 0,
    }));

  return {
    isEmpty: false,
    error: 'NONE',
    maxAllowedMarginPercent,
    fixedCostsTotal,
    extraCostsTotal,
    finalPrice,
    priceBeforeVat,
    vatAmount,
    paymentFeeVariable,
    paymentFeeTotal,
    returnLossAmount,
    netProfit,
    actualMarginPercent,
    effectiveMultiplier,
    roiPercent,
    breakEvenPrice,
    maxSafeDiscountPercent,
    profitStatus: classifyProfitStatus(false, netProfit, actualMarginPercent),
    breakdown,
  };
}

export function calculateVolumeSummary(result: PricingResult, rawQuantity: number): VolumeSummary {
  const quantity = Math.max(1, Math.floor(Number.isFinite(rawQuantity) ? rawQuantity : 1));
  if (result.isEmpty || result.error !== 'NONE') {
    return {
      quantity,
      totalRevenue: 0,
      totalCostsAndFees: 0,
      totalVat: 0,
      totalPaymentFees: 0,
      totalNetProfit: 0,
    };
  }

  const totalRevenue = result.finalPrice * quantity;
  const totalNetProfit = result.netProfit * quantity;
  const totalVat = result.vatAmount * quantity;
  const totalPaymentFees = result.paymentFeeTotal * quantity;
  const totalCostsAndFees = totalRevenue - totalNetProfit;

  return {
    quantity,
    totalRevenue,
    totalCostsAndFees,
    totalVat,
    totalPaymentFees,
    totalNetProfit,
  };
}

export function calculateDiscountScenario(
  inputs: PricingInputs,
  result: PricingResult,
  rawDiscountPercent: number,
  rawQuantity: number,
): DiscountScenario {
  const discountPercent = Math.min(99, Math.max(0, Number.isFinite(rawDiscountPercent) ? rawDiscountPercent : 0));
  const quantity = Math.max(1, Math.floor(Number.isFinite(rawQuantity) ? rawQuantity : 1));

  if (result.isEmpty || result.error !== 'NONE' || result.finalPrice <= 0) {
    return {
      discountPercent,
      discountedPrice: 0,
      discountAmount: 0,
      vatAmount: 0,
      paymentFeeTotal: 0,
      returnLossAmount: 0,
      netProfit: 0,
      netMarginPercent: 0,
      totalProfitForOrder: 0,
      status: 'thin',
    };
  }

  const vatPercent = clampNonNegative(inputs.vatPercent);
  const paymentFeePercent = clampNonNegative(inputs.paymentFeePercent);
  const paymentFeeFixed = clampNonNegative(inputs.paymentFeeFixed);
  const returnLossPercent = clampNonNegative(inputs.returnLossPercent);

  const vRate = vatPercent > 0 ? vatPercent / (100 + vatPercent) : 0;
  const gRate = paymentFeePercent / 100;
  const rRate = returnLossPercent / 100;
  const alpha = vRate + gRate + rRate;

  const discountedPrice = result.finalPrice * (1 - discountPercent / 100);
  const discountAmount = result.finalPrice - discountedPrice;
  const vatAmount = discountedPrice * vRate;
  const paymentFeeTotal = discountedPrice * gRate + paymentFeeFixed;
  const returnLossAmount = discountedPrice * rRate;
  const netProfit = discountedPrice * (1 - alpha) - result.fixedCostsTotal;
  const netMarginPercent = discountedPrice > 0 ? (netProfit / discountedPrice) * 100 : 0;
  const totalProfitForOrder = netProfit * quantity;

  let status: DiscountScenario['status'] = 'profitable';
  if (netProfit < -0.0001) {
    status = 'loss';
  } else if (netMarginPercent < 10) {
    status = 'thin';
  }

  return {
    discountPercent,
    discountedPrice,
    discountAmount,
    vatAmount,
    paymentFeeTotal,
    returnLossAmount,
    netProfit,
    netMarginPercent,
    totalProfitForOrder,
    status,
  };
}
