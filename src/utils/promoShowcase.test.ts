import { describe, expect, it } from 'vitest';
import { createEmptyInputs } from '../constants/currencies';
import { calculatePricing } from './pricingEngine';
import {
  createPromoShowcaseInputs,
  hasUserEnteredPricingData,
  shouldStartInPromoMode,
} from './promoShowcase';

describe('promoShowcase', () => {
  it('creates valid synced promo showcase inputs with realistic retail values', () => {
    const inputs = createPromoShowcaseInputs();

    expect(inputs.productName).toContain('عرض');
    expect(inputs.productCost).toBe(75);
    expect(inputs.shippingCost).toBe(18);
    expect(inputs.vatPercent).toBe(15);
    expect(inputs.paymentFeePercent).toBe(2.5);
    expect(inputs.paymentFeeFixed).toBe(1);
    expect(inputs.targetMarginPercent).toBe(32);
    expect(inputs.priceMultiplier).toBeCloseTo(1.9819, 3);
  });

  it('produces clear profitable pricing, break-even, and net profit metrics', () => {
    const result = calculatePricing(createPromoShowcaseInputs());

    expect(result.error).toBe('NONE');
    expect(result.isEmpty).toBe(false);
    expect(result.finalPrice).toBeGreaterThan(0);
    expect(result.netProfit).toBeGreaterThan(0);
    expect(result.breakEvenPrice).toBeGreaterThan(0);
    expect(result.breakEvenPrice).toBeLessThan(result.finalPrice);
    expect(['good', 'excellent']).toContain(result.profitStatus);
  });

  it('parses promo and showcase query parameters accurately', () => {
    expect(shouldStartInPromoMode('?promo=1')).toBe(true);
    expect(shouldStartInPromoMode('?promo=true')).toBe(true);
    expect(shouldStartInPromoMode('?showcase=1')).toBe(true);
    expect(shouldStartInPromoMode('?foo=bar&promo=1')).toBe(true);
    expect(shouldStartInPromoMode('?showcase=TRUE')).toBe(true);

    expect(shouldStartInPromoMode('')).toBe(false);
    expect(shouldStartInPromoMode('?promo=0')).toBe(false);
    expect(shouldStartInPromoMode('?other=1')).toBe(false);
  });

  it('detects whether user entered pricing data prior to entering promo mode', () => {
    expect(hasUserEnteredPricingData(createEmptyInputs(15))).toBe(false);
    expect(hasUserEnteredPricingData({ ...createEmptyInputs(15), productCost: 50 })).toBe(true);
    expect(hasUserEnteredPricingData({ ...createEmptyInputs(15), shippingCost: 15 })).toBe(true);
    expect(hasUserEnteredPricingData({ ...createEmptyInputs(15), productName: 'عطر' })).toBe(true);
  });
});
