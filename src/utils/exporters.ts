import { CURRENCIES } from '../constants/currencies';
import type { DiscountScenario, PricingInputs, PricingResult, SavedProduct, StoreSettings } from '../types/pricing';
import { formatCurrency, formatMultiplier, formatNumber, formatPercent } from './formatters';
import { calculatePricing, calculateVolumeSummary } from './pricingEngine';

export function buildWhatsAppSummary(
  settings: StoreSettings,
  inputs: PricingInputs,
  result: PricingResult,
  orderQuantity: number,
  discountScenario?: DiscountScenario,
): string {
  const title = inputs.productName.trim() || 'منتج بدون اسم';
  const currency = settings.currency;
  const volume = calculateVolumeSummary(result, orderQuantity);

  const lines: string[] = [
    `${settings.storeLogo} *${settings.storeName}* — ملخص التسعير والأرباح`,
    `📦 *المنتج:* ${title}`,
    `────────────────────`,
    `💰 *السعر النهائي المقترح:* ${formatCurrency(result.finalPrice, currency)}`,
  ];

  if (inputs.vatPercent > 0) {
    lines.push(
      `🧾 السعر قبل الضريبة: ${formatCurrency(result.priceBeforeVat, currency)} (ضريبة ${formatPercent(inputs.vatPercent, 1)})`,
    );
  }

  lines.push(
    `✅ *صافي الربح للقطعة:* ${formatCurrency(result.netProfit, currency)}`,
    `📈 *هامش الربح الفعلي:* ${formatPercent(result.actualMarginPercent, 1)} (${formatMultiplier(result.effectiveMultiplier)})`,
    `⚖️ *نقطة التعادل (Break-even):* ${formatCurrency(result.breakEvenPrice, currency)}`,
    `🛡️ *أقصى خصم آمن:* ${formatPercent(result.maxSafeDiscountPercent, 1)}`,
    `────────────────────`,
    `📊 *تفصيل التكاليف والرسوم:*`,
    `• تكلفة المنتج: ${formatCurrency(inputs.productCost, currency)}`,
    `• الشحن: ${formatCurrency(inputs.shippingCost, currency)}`,
    `• عمولة الدفع: ${formatCurrency(result.paymentFeeTotal, currency)}`,
    `• الضريبة: ${formatCurrency(result.vatAmount, currency)}`,
  );

  if (result.extraCostsTotal > 0.0001) {
    lines.push(`• تكاليف إضافية وهالك: ${formatCurrency(result.extraCostsTotal, currency)}`);
  }

  lines.push(
    `────────────────────`,
    `📦 *توقع ${volume.quantity} طلب:*`,
    `• إجمالي المبيعات: ${formatCurrency(volume.totalRevenue, currency)}`,
    `• إجمالي صافي الربح: ${formatCurrency(volume.totalNetProfit, currency)}`,
  );

  if (discountScenario && discountScenario.discountPercent > 0) {
    const statusLabel =
      discountScenario.status === 'loss'
        ? 'خسارة ⚠️'
        : discountScenario.status === 'thin'
          ? 'ربح ضعيف'
          : 'مربح ✅';
    lines.push(
      `🏷️ *محاكاة خصم ${formatPercent(discountScenario.discountPercent, 0)}:*`,
      `• السعر بعد الخصم: ${formatCurrency(discountScenario.discountedPrice, currency)}`,
      `• صافي الربح للقطعة: ${formatCurrency(discountScenario.netProfit, currency)} (${statusLabel})`,
    );
  }

  return lines.join('\n');
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below (important for file:// origins or restricted browsers)
    }
  }

  if (typeof document === 'undefined') {
    return false;
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function sanitizeCsvCell(value: string | number): string {
  const str = String(value);
  const formulaSafe = /^[=+\-@]/.test(str) ? `'${str}` : str;
  const escaped = formulaSafe.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildProductsCsv(products: SavedProduct[], settings: StoreSettings): string {
  const decimals = CURRENCIES[settings.currency]?.decimals ?? 2;
  const headers = [
    'اسم المنتج',
    `تكلفة المنتج (${settings.currency})`,
    `الشحن (${settings.currency})`,
    `التكاليف الإضافية الثابتة (${settings.currency})`,
    'نسبة الضريبة (%)',
    'عمولة الدفع (%)',
    `رسوم الدفع الثابتة (${settings.currency})`,
    'نسبة المرتجعات/الهالك (%)',
    `السعر النهائي المقترح (${settings.currency})`,
    `صافي الربح للقطعة (${settings.currency})`,
    'هامش الربح الفعلي (%)',
    'المضاعف السعري',
    `نقطة التعادل (${settings.currency})`,
    'الكمية المتوقعة',
    `إجمالي الربح المتوقع (${settings.currency})`,
    'تاريخ الحفظ',
  ];

  const rows = products.map((item) => {
    const res = calculatePricing(item.inputs);
    const vol = calculateVolumeSummary(res, item.orderQuantity);
    const extraFixed =
      item.inputs.packagingCost + item.inputs.marketingCost + item.inputs.otherFixedCost;

    return [
      item.inputs.productName.trim() || 'منتج بدون اسم',
      formatNumber(item.inputs.productCost, decimals),
      formatNumber(item.inputs.shippingCost, decimals),
      formatNumber(extraFixed, decimals),
      formatNumber(item.inputs.vatPercent, 1),
      formatNumber(item.inputs.paymentFeePercent, 2),
      formatNumber(item.inputs.paymentFeeFixed, decimals),
      formatNumber(item.inputs.returnLossPercent, 1),
      formatNumber(res.finalPrice, decimals),
      formatNumber(res.netProfit, decimals),
      formatNumber(res.actualMarginPercent, 1),
      formatNumber(res.effectiveMultiplier, 2),
      formatNumber(res.breakEvenPrice, decimals),
      String(vol.quantity),
      formatNumber(vol.totalNetProfit, decimals),
      item.updatedAt,
    ];
  });

  const csvLines = [headers, ...rows].map((row) => row.map(sanitizeCsvCell).join(','));
  return `\uFEFF${csvLines.join('\r\n')}`;
}

export function downloadCsv(csvContent: string, filename: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
