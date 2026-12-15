import { describe, expect, it } from 'vitest';
import { createEmptyInputs } from '../constants/currencies';
import { normalizeNumericString, parseSafeNumber } from './formatters';
import {
  calculateDiscountScenario,
  calculatePricing,
  calculateVolumeSummary,
  marginToMultiplier,
  multiplierToMargin,
} from './pricingEngine';

describe('pricingEngine', () => {
  it('returns empty zero-state when all fixed costs are zero (no fake profits)', () => {
    const inputs = createEmptyInputs(15);
    const result = calculatePricing(inputs);

    expect(result.isEmpty).toBe(true);
    expect(result.error).toBe('NONE');
    expect(result.finalPrice).toBe(0);
    expect(result.netProfit).toBe(0);
    expect(result.breakEvenPrice).toBe(0);
    expect(result.breakdown).toHaveLength(0);
  });

  it('computes exact 2x multiplier with 0% VAT and 0% payment fees', () => {
    const inputs = {
      ...createEmptyInputs(0),
      productCost: 100,
      vatPercent: 0,
      pricingMode: 'multiplier' as const,
      priceMultiplier: 2,
    };

    const result = calculatePricing(inputs);
    expect(result.isEmpty).toBe(false);
    expect(result.finalPrice).toBeCloseTo(200, 6);
    expect(result.netProfit).toBeCloseTo(100, 6);
    expect(result.actualMarginPercent).toBeCloseTo(50, 6);
    expect(result.breakEvenPrice).toBeCloseTo(100, 6);
    expect(result.maxSafeDiscountPercent).toBeCloseTo(50, 6);
  });

  it('maintains exact sum invariant: all breakdown components sum to finalPrice with VAT, gateway fees, and extras', () => {
    const inputs = {
      ...createEmptyInputs(15),
      productName: 'حقيبة سفر ذكية',
      productCost: 85,
      shippingCost: 22,
      paymentFeePercent: 2.5,
      paymentFeeFixed: 1.5,
      vatPercent: 15,
      packagingCost: 4.5,
      marketingCost: 14,
      otherFixedCost: 2,
      returnLossPercent: 3,
      pricingMode: 'margin' as const,
      targetMarginPercent: 25,
    };

    const result = calculatePricing(inputs);
    expect(result.error).toBe('NONE');
    expect(result.actualMarginPercent).toBeCloseTo(25, 4);

    const sumOfBreakdown = result.breakdown.reduce((sum, item) => sum + item.amount, 0);
    expect(sumOfBreakdown).toBeCloseTo(result.finalPrice, 6);
    expect(result.priceBeforeVat + result.vatAmount).toBeCloseTo(result.finalPrice, 6);
  });

  it('verifies break-even price yields exactly 0 net profit', () => {
    const inputs = {
      ...createEmptyInputs(15),
      productCost: 70,
      shippingCost: 15,
      paymentFeePercent: 2.9,
      paymentFeeFixed: 1,
      vatPercent: 15,
      returnLossPercent: 2,
      pricingMode: 'margin' as const,
      targetMarginPercent: 20,
    };

    const result = calculatePricing(inputs);
    const discountAtMaxSafe = calculateDiscountScenario(
      inputs,
      result,
      result.maxSafeDiscountPercent,
      10,
    );

    expect(discountAtMaxSafe.discountedPrice).toBeCloseTo(result.breakEvenPrice, 4);
    expect(discountAtMaxSafe.netProfit).toBeCloseTo(0, 4);
  });

  it('synchronizes margin and multiplier cleanly in both directions', () => {
    const mult = marginToMultiplier(30, 15, 2.5, 2);
    expect(mult).not.toBeNull();
    const backToMargin = multiplierToMargin(mult!, 15, 2.5, 2);
    expect(backToMargin).toBeCloseTo(30, 1);
  });

  it('flags MARGIN_EXCEEDS_LIMIT when target margin >= 100% - variable rates', () => {
    const inputs = {
      ...createEmptyInputs(15),
      productCost: 100,
      vatPercent: 15,
      paymentFeePercent: 5,
      pricingMode: 'margin' as const,
      targetMarginPercent: 85,
    };

    const result = calculatePricing(inputs);
    expect(result.error).toBe('MARGIN_EXCEEDS_LIMIT');
    expect(result.finalPrice).toBe(0);
  });

  it('detects loss when multiplier is set below break-even', () => {
    const inputs = {
      ...createEmptyInputs(15),
      productCost: 100,
      vatPercent: 15,
      paymentFeePercent: 5,
      pricingMode: 'multiplier' as const,
      priceMultiplier: 1.1,
    };

    const result = calculatePricing(inputs);
    expect(result.error).toBe('NONE');
    expect(result.netProfit).toBeLessThan(0);
    expect(result.profitStatus).toBe('loss');
  });

  it('calculates order volume totals and discount loss threshold accurately', () => {
    const inputs = {
      ...createEmptyInputs(15),
      productCost: 50,
      shippingCost: 10,
      paymentFeePercent: 2,
      paymentFeeFixed: 1,
      vatPercent: 15,
      pricingMode: 'margin' as const,
      targetMarginPercent: 20,
    };

    const result = calculatePricing(inputs);
    const volume = calculateVolumeSummary(result, 100);
    expect(volume.quantity).toBe(100);
    expect(volume.totalRevenue).toBeCloseTo(result.finalPrice * 100, 6);
    expect(volume.totalNetProfit).toBeCloseTo(result.netProfit * 100, 6);

    const safeOffer = calculateDiscountScenario(inputs, result, 10, 100);
    expect(safeOffer.netProfit).toBeGreaterThan(0);
    expect(safeOffer.status).not.toBe('loss');

    const heavyDiscount = calculateDiscountScenario(inputs, result, 35, 100);
    expect(heavyDiscount.netProfit).toBeLessThan(0);
    expect(heavyDiscount.status).toBe('loss');
    expect(heavyDiscount.totalProfitForOrder).toBeCloseTo(heavyDiscount.netProfit * 100, 6);
  });

  it('normalizes Eastern Arabic digits and decimal separators', () => {
    expect(normalizeNumericString('١٢٥٫٥٠')).toBe('125.50');
    expect(parseSafeNumber('٢٥٠')).toBe(250);
    expect(parseSafeNumber('-40')).toBe(0);
  });
});
