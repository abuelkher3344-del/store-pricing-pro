import { describe, expect, it } from 'vitest';
import {
  DEFAULT_STORE_SETTINGS,
  DEMO_EXAMPLE_INPUTS,
  createEmptyInputs,
} from '../constants/currencies';
import type { SavedProduct } from '../types/pricing';
import { calculatePricing } from './pricingEngine';
import { buildPrintReportDocument, escapeHtml } from './printReport';

describe('printReport', () => {
  it('escapes HTML special characters safely', () => {
    expect(escapeHtml(`<script>alert("x'&")</script>`)).toBe(
      '&lt;script&gt;alert(&quot;x&#39;&amp;&quot;)&lt;/script&gt;',
    );
  });

  it('builds a clean lightweight RTL print document with active product, discounts, and saved products', () => {
    const result = calculatePricing(DEMO_EXAMPLE_INPUTS);
    const saved: SavedProduct[] = [
      {
        id: 'p1',
        createdAt: '2026-12-15T00:00:00.000Z',
        updatedAt: '2026-12-15T00:00:00.000Z',
        inputs: DEMO_EXAMPLE_INPUTS,
        orderQuantity: 50,
      },
    ];

    const html = buildPrintReportDocument({
      edition: 'demo',
      settings: DEFAULT_STORE_SETTINGS,
      inputs: DEMO_EXAMPLE_INPUTS,
      result,
      orderQuantity: 50,
      discountPercent: 15,
      savedProducts: saved,
      printedAt: new Date('2026-12-15T10:00:00.000Z'),
    });

    expect(html).toContain('lang="ar" dir="rtl"');
    expect(html).toContain('@page');
    expect(html).toContain(DEFAULT_STORE_SETTINGS.storeName);
    expect(html).toContain(DEMO_EXAMPLE_INPUTS.productName);
    expect(html).toContain('190.63');
    expect(html).toContain('57.19');
    expect(html).toContain('سجل المنتجات المحفوظة');
    expect(html).toContain('2,859.51');
    expect(html).toContain('مربح');
    expect(html).not.toContain('@font-face');
    expect(html).not.toContain('data:font');
  });

  it('renders clear empty note when there is no active pricing and no saved products', () => {
    const emptyInputs = createEmptyInputs(15);
    const emptyResult = calculatePricing(emptyInputs);

    const html = buildPrintReportDocument({
      edition: 'full',
      settings: DEFAULT_STORE_SETTINGS,
      inputs: emptyInputs,
      result: emptyResult,
      orderQuantity: 50,
      discountPercent: 15,
      savedProducts: [],
      printedAt: new Date('2026-12-15T10:00:00.000Z'),
    });

    expect(html).toContain('لا توجد بيانات تسعير مدخلة أو منتجات محفوظة للطباعة حالياً');
    expect(html).toContain('تقرير التسعير والأرباح التجاري');
  });

  it('includes non-blocking print toolbar and auto-print hook when requested without embedding fonts', () => {
    const result = calculatePricing(DEMO_EXAMPLE_INPUTS);

    const html = buildPrintReportDocument(
      {
        edition: 'full',
        settings: DEFAULT_STORE_SETTINGS,
        inputs: DEMO_EXAMPLE_INPUTS,
        result,
        orderQuantity: 25,
        discountPercent: 10,
        savedProducts: [],
        printedAt: new Date('2026-12-15T10:00:00.000Z'),
      },
      { includeToolbar: true, autoPrint: true },
    );

    expect(html).toContain('class="print-toolbar"');
    expect(html).toContain('طباعة الآن');
    expect(html).toContain('window.print()');
    expect(html).toMatch(/@media print\s*\{\s*\.print-toolbar\s*\{\s*display:\s*none\s*!important;/);
    expect(html).not.toContain('@font-face');
    expect(html).not.toContain('data:font');
    expect(html).not.toContain('spp-print-frame');
  });
});
