import { describe, expect, it } from 'vitest';
import { DEFAULT_STORE_SETTINGS, DEMO_EXAMPLE_INPUTS } from '../constants/currencies';
import type { SavedProduct } from '../types/pricing';
import { buildProductsCsv, buildWhatsAppSummary, sanitizeCsvCell } from './exporters';
import { calculateDiscountScenario, calculatePricing } from './pricingEngine';

describe('exporters', () => {
  it('builds formatted WhatsApp summary including store name, price, profit, and discount simulation', () => {
    const result = calculatePricing(DEMO_EXAMPLE_INPUTS);
    const discount = calculateDiscountScenario(DEMO_EXAMPLE_INPUTS, result, 15, 25);
    const text = buildWhatsAppSummary(
      DEFAULT_STORE_SETTINGS,
      DEMO_EXAMPLE_INPUTS,
      result,
      25,
      discount,
    );

    expect(text).toContain(DEFAULT_STORE_SETTINGS.storeName);
    expect(text).toContain(DEMO_EXAMPLE_INPUTS.productName);
    expect(text).toContain('السعر النهائي المقترح');
    expect(text).toContain('صافي الربح للقطعة');
    expect(text).toContain('توقع 25 طلب');
    expect(text).toContain('محاكاة خصم 15%');
  });

  it('protects CSV cells against formula injection and quotes commas/quotes', () => {
    expect(sanitizeCsvCell('=SUM(A1:A2)')).toBe('"\'=SUM(A1:A2)"');
    expect(sanitizeCsvCell('منتج "مميز", عرض')).toBe('"منتج ""مميز"", عرض"');
  });

  it('builds UTF-8 BOM CSV with header and saved product rows', () => {
    const saved: SavedProduct[] = [
      {
        id: 'p1',
        createdAt: '2026-12-15T00:00:00.000Z',
        updatedAt: '2026-12-15T00:00:00.000Z',
        inputs: DEMO_EXAMPLE_INPUTS,
        orderQuantity: 50,
      },
    ];

    const csv = buildProductsCsv(saved, DEFAULT_STORE_SETTINGS);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    const lines = csv.split('\r\n');
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain('اسم المنتج');
    expect(lines[1]).toContain(DEMO_EXAMPLE_INPUTS.productName);
  });
});
