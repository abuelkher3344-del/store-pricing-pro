import { PROMO_SHOWCASE_INPUTS } from '../constants/currencies';
import type { PricingInputs } from '../types/pricing';
import { marginToMultiplier } from './pricingEngine';

/**
 * Returns a fresh copy of the Promo Showcase default product inputs with
 * the multiplier synchronized to the target profit margin.
 */
export function createPromoShowcaseInputs(): PricingInputs {
  const syncedMultiplier = marginToMultiplier(
    PROMO_SHOWCASE_INPUTS.targetMarginPercent,
    PROMO_SHOWCASE_INPUTS.vatPercent,
    PROMO_SHOWCASE_INPUTS.paymentFeePercent,
    PROMO_SHOWCASE_INPUTS.returnLossPercent,
  );

  return {
    ...PROMO_SHOWCASE_INPUTS,
    priceMultiplier: syncedMultiplier ?? PROMO_SHOWCASE_INPUTS.priceMultiplier,
  };
}

/**
 * Checks URL query string flags (?promo=1, ?promo=true, ?showcase=1, ?showcase=true)
 * to optionally launch directly in Promo Showcase Mode.
 */
export function shouldStartInPromoMode(search: string): boolean {
  if (!search) return false;
  try {
    const params = new URLSearchParams(search);
    const promo = params.get('promo')?.trim().toLowerCase();
    const showcase = params.get('showcase')?.trim().toLowerCase();
    return promo === '1' || promo === 'true' || showcase === '1' || showcase === 'true';
  } catch {
    return false;
  }
}

/**
 * Returns true if the user has entered non-empty pricing data that should be
 * preserved and restored when exiting Promo Showcase Mode.
 */
export function hasUserEnteredPricingData(inputs: PricingInputs): boolean {
  return (
    inputs.productCost > 0 ||
    inputs.shippingCost > 0 ||
    inputs.productName.trim().length > 0
  );
}
