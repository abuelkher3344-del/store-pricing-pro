import { describe, expect, it } from 'vitest';
import { DEMO_BANNER_TEXT, DEMO_MAX_SAVED_PRODUCTS } from '../constants/currencies';
import { getStoragePrefix } from './storage';

describe('editions & storage isolation', () => {
  it('isolates full and demo localStorage prefixes', () => {
    const fullPrefix = getStoragePrefix('full');
    const demoPrefix = getStoragePrefix('demo');

    expect(fullPrefix).toBe('storepricingpro:v1');
    expect(demoPrefix).toBe('storepricingpro:demo:v1');
    expect(fullPrefix).not.toBe(demoPrefix);
  });

  it('defines expected demo banner text and save limit', () => {
    expect(DEMO_MAX_SAVED_PRODUCTS).toBe(2);
    expect(DEMO_BANNER_TEXT).toBe('نسخة عرض تجريبية - للطلب باسم متجرك تواصل مع البائع');
  });
});
