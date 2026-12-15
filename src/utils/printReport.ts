import { CURRENCIES } from '../constants/currencies';
import type {
  AppEdition,
  DiscountScenario,
  PricingInputs,
  PricingResult,
  SavedProduct,
  StoreSettings,
} from '../types/pricing';
import { formatCurrency, formatMultiplier, formatPercent } from './formatters';
import { calculateDiscountScenario, calculatePricing, calculateVolumeSummary } from './pricingEngine';

export interface PrintReportPayload {
  edition: AppEdition;
  settings: StoreSettings;
  inputs: PricingInputs;
  result: PricingResult;
  orderQuantity: number;
  discountPercent: number;
  savedProducts: SavedProduct[];
  printedAt?: Date;
}

export interface PrintDocumentOptions {
  includeToolbar?: boolean;
  autoPrint?: boolean;
}

export interface SafePrintOutcome {
  ok: boolean;
  reason?: 'popup-blocked' | 'error';
}

const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch] ?? ch);
}

function bidiNum(formatted: string): string {
  return `<bdi dir="ltr" class="num">${escapeHtml(formatted)}</bdi>`;
}

function getDiscountStatusBadge(status: DiscountScenario['status']): {
  label: string;
  className: string;
} {
  if (status === 'loss') {
    return { label: 'خسارة', className: 'badge-loss' };
  }
  if (status === 'thin') {
    return { label: 'هامش ضعيف', className: 'badge-thin' };
  }
  return { label: 'مربح', className: 'badge-good' };
}

export function buildPrintReportDocument(
  payload: PrintReportPayload,
  options?: PrintDocumentOptions,
): string {
  const includeToolbar = Boolean(options?.includeToolbar);
  const autoPrint = Boolean(options?.autoPrint);
  const {
    edition,
    settings,
    inputs,
    result,
    orderQuantity,
    discountPercent,
    savedProducts,
    printedAt = new Date(),
  } = payload;

  const currency = settings.currency;
  const currencyMeta = CURRENCIES[currency];
  const hasActive = !result.isEmpty && result.error === 'NONE';
  const volume = calculateVolumeSummary(result, orderQuantity);

  const discountTiers = [10, 15, 20];
  if (!discountTiers.includes(discountPercent) && discountPercent > 0) {
    discountTiers.push(discountPercent);
  }
  discountTiers.sort((a, b) => a - b);

  const savedRows = savedProducts.map((item) => {
    const res = calculatePricing(item.inputs);
    const vol = calculateVolumeSummary(res, item.orderQuantity);
    return { item, res, vol };
  });

  const totalSavedProfit = savedRows.reduce((acc, r) => acc + r.vol.totalNetProfit, 0);
  const extraFixed = inputs.packagingCost + inputs.marketingCost + inputs.otherFixedCost;
  const formattedDate = printedAt.toLocaleDateString('ar-SA');

  const reportTypeLabel =
    edition === 'demo'
      ? 'تقرير التسعير والأرباح (نسخة عرض تجريبية)'
      : 'تقرير التسعير والأرباح التجاري';

  const footerText =
    edition === 'demo'
      ? 'نسخة عرض تجريبية — للطلب باسم متجرك تواصل مع البائع | StorePricingPro'
      : `${escapeHtml(settings.storeName)} — تقرير التسعير والأرباح التجاري (StorePricingPro)`;

  const activeProductTitle = escapeHtml(inputs.productName.trim() || 'منتج بدون اسم');

  const activeSectionHtml = hasActive
    ? `
    <section class="section">
      <h2>تسعير المنتج الحالي: ${activeProductTitle}</h2>

      <table class="kpi-table">
        <tbody>
          <tr>
            <td>
              <span class="kpi-label">السعر النهائي المقترح</span>
              <strong class="kpi-val">${bidiNum(formatCurrency(result.finalPrice, currency))}</strong>
              ${
                inputs.vatPercent > 0
                  ? `<span class="kpi-sub">قبل الضريبة: ${bidiNum(formatCurrency(result.priceBeforeVat, currency))}</span>`
                  : ''
              }
            </td>
            <td>
              <span class="kpi-label">صافي الربح / قطعة</span>
              <strong class="kpi-val ${result.netProfit < 0 ? 'text-danger' : 'text-success'}">${bidiNum(formatCurrency(result.netProfit, currency))}</strong>
              <span class="kpi-sub">العائد (ROI): ${bidiNum(formatPercent(result.roiPercent, 1))}</span>
            </td>
            <td>
              <span class="kpi-label">الهامش والمضاعف</span>
              <strong class="kpi-val">${bidiNum(formatPercent(result.actualMarginPercent, 1))} (${bidiNum(formatMultiplier(result.effectiveMultiplier))})</strong>
              <span class="kpi-sub">إجمالي الثابت: ${bidiNum(formatCurrency(result.fixedCostsTotal, currency))}</span>
            </td>
            <td>
              <span class="kpi-label">نقطة التعادل / أقصى خصم</span>
              <strong class="kpi-val">${bidiNum(formatCurrency(result.breakEvenPrice, currency))} / ${bidiNum(formatPercent(result.maxSafeDiscountPercent, 1))}</strong>
              <span class="kpi-sub">الضريبة: ${bidiNum(formatPercent(inputs.vatPercent, 1))}</span>
            </td>
          </tr>
        </tbody>
      </table>

      <table class="inputs-table">
        <tbody>
          <tr>
            <td>تكلفة المنتج: <strong>${bidiNum(formatCurrency(inputs.productCost, currency))}</strong></td>
            <td>الشحن: <strong>${bidiNum(formatCurrency(inputs.shippingCost, currency))}</strong></td>
            <td>الضريبة (VAT): <strong>${bidiNum(formatPercent(inputs.vatPercent, 1))}</strong></td>
          </tr>
          <tr>
            <td>عمولة الدفع: <strong>${bidiNum(formatPercent(inputs.paymentFeePercent, 2))} + ${bidiNum(formatCurrency(inputs.paymentFeeFixed, currency))}</strong></td>
            <td>تكاليف إضافية ثابتة: <strong>${bidiNum(formatCurrency(extraFixed, currency))}</strong></td>
            <td>نسبة المرتجعات/الهالك: <strong>${bidiNum(formatPercent(inputs.returnLossPercent, 1))}</strong></td>
          </tr>
        </tbody>
      </table>

      <table class="data-table">
        <thead>
          <tr>
            <th>البند</th>
            <th>القيمة (${escapeHtml(currencyMeta.symbol)})</th>
            <th>النسبة من السعر</th>
          </tr>
        </thead>
        <tbody>
          ${result.breakdown
            .map(
              (item) => `
          <tr>
            <td>${escapeHtml(item.label)}</td>
            <td>${bidiNum(formatCurrency(item.amount, currency))}</td>
            <td>${bidiNum(formatPercent(item.percentOfPrice, 1))}</td>
          </tr>`,
            )
            .join('')}
        </tbody>
      </table>
    </section>

    <section class="section">
      <h2>توقع الكمية (${bidiNum(String(volume.quantity))} طلب) وسيناريوهات الخصم</h2>

      <table class="volume-table">
        <tbody>
          <tr>
            <td>إجمالي المبيعات: <strong>${bidiNum(formatCurrency(volume.totalRevenue, currency))}</strong></td>
            <td>التكاليف والرسوم والضريبة: <strong>${bidiNum(formatCurrency(volume.totalCostsAndFees, currency))}</strong></td>
            <td>إجمالي الضريبة: <strong>${bidiNum(formatCurrency(volume.totalVat, currency))}</strong></td>
            <td>إجمالي صافي الربح: <strong class="${volume.totalNetProfit < 0 ? 'text-danger' : 'text-success'}">${bidiNum(formatCurrency(volume.totalNetProfit, currency))}</strong></td>
          </tr>
        </tbody>
      </table>

      <table class="data-table">
        <thead>
          <tr>
            <th>نسبة الخصم</th>
            <th>السعر بعد الخصم</th>
            <th>صافي الربح / قطعة</th>
            <th>الهامش المتبقي</th>
            <th>إجمالي ربح ${bidiNum(String(volume.quantity))} طلب</th>
            <th>الحالة</th>
          </tr>
        </thead>
        <tbody>
          ${discountTiers
            .map((pct) => {
              const sc = calculateDiscountScenario(inputs, result, pct, orderQuantity);
              const badge = getDiscountStatusBadge(sc.status);
              return `
          <tr>
            <td>${bidiNum(formatPercent(pct, 1))}</td>
            <td>${bidiNum(formatCurrency(sc.discountedPrice, currency))}</td>
            <td class="${sc.netProfit < 0 ? 'text-danger' : ''}">${bidiNum(formatCurrency(sc.netProfit, currency))}</td>
            <td>${bidiNum(formatPercent(sc.netMarginPercent, 1))}</td>
            <td>${bidiNum(formatCurrency(sc.totalProfitForOrder, currency))}</td>
            <td><span class="badge ${badge.className}">${badge.label}</span></td>
          </tr>`;
            })
            .join('')}
        </tbody>
      </table>
    </section>`
    : '';

  const savedSectionHtml =
    savedRows.length > 0
      ? `
    <section class="section">
      <h2>سجل المنتجات المحفوظة (${bidiNum(String(savedRows.length))} منتج)</h2>
      <table class="data-table">
        <thead>
          <tr>
            <th>المنتج</th>
            <th>التكلفة الثابتة</th>
            <th>السعر النهائي</th>
            <th>صافي الربح / قطعة</th>
            <th>الهامش</th>
            <th>الكمية</th>
            <th>إجمالي الربح المتوقع</th>
          </tr>
        </thead>
        <tbody>
          ${savedRows
            .map(
              ({ item, res, vol }) => `
          <tr>
            <td><strong>${escapeHtml(item.inputs.productName.trim() || 'منتج بدون اسم')}</strong></td>
            <td>${bidiNum(formatCurrency(res.fixedCostsTotal, currency))}</td>
            <td>${bidiNum(formatCurrency(res.finalPrice, currency))}</td>
            <td class="${res.netProfit < 0 ? 'text-danger' : 'text-success'}">${bidiNum(formatCurrency(res.netProfit, currency))}</td>
            <td>${bidiNum(formatPercent(res.actualMarginPercent, 1))}</td>
            <td>${bidiNum(String(vol.quantity))}</td>
            <td><strong>${bidiNum(formatCurrency(vol.totalNetProfit, currency))}</strong></td>
          </tr>`,
            )
            .join('')}
        </tbody>
        <tfoot>
          <tr>
            <th colspan="6">إجمالي الأرباح المتوقعة لجميع المنتجات المحفوظة</th>
            <th>${bidiNum(formatCurrency(totalSavedProfit, currency))}</th>
          </tr>
        </tfoot>
      </table>
    </section>`
      : '';

  const emptyNoteHtml =
    !hasActive && savedRows.length === 0
      ? `
    <div class="empty-note">
      لا توجد بيانات تسعير مدخلة أو منتجات محفوظة للطباعة حالياً. أدخل تكلفة المنتج أو استخدم زر
      &quot;تعبئة مثال تجريبي&quot; ثم اطبع التقرير.
    </div>`
      : '';

  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(settings.storeName)} — ${reportTypeLabel}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 12mm;
    }
    * {
      box-sizing: border-box;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #0f172a;
      color-scheme: light;
      font-family: 'Segoe UI', 'Geeza Pro', 'Noto Sans Arabic', Tahoma, Arial, sans-serif;
      font-size: 10pt;
      line-height: 1.45;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .num {
      font-variant-numeric: tabular-nums;
      unicode-bidi: isolate;
      display: inline-block;
    }
    .header-table {
      width: 100%;
      border-collapse: collapse;
      border-bottom: 2px solid #0f172a;
      margin-bottom: 12px;
    }
    .header-table td {
      padding: 0 0 8px 0;
      vertical-align: middle;
    }
    .brand-cell {
      text-align: right;
    }
    .meta-cell {
      text-align: left;
      font-size: 8.5pt;
      color: #475569;
      line-height: 1.5;
      white-space: nowrap;
    }
    .store-logo {
      font-size: 16pt;
      margin-left: 6px;
      vertical-align: middle;
    }
    .store-title {
      display: inline;
      margin: 0;
      font-size: 14.5pt;
      font-weight: 700;
      color: #0f172a;
      vertical-align: middle;
    }
    .store-subtitle {
      margin: 3px 0 0;
      font-size: 8.8pt;
      color: #475569;
    }
    .section {
      margin-bottom: 13px;
    }
    h2 {
      margin: 0 0 7px;
      font-size: 11pt;
      font-weight: 700;
      color: #0f172a;
      border-right: 3px solid #059669;
      padding-right: 8px;
      break-after: avoid;
      page-break-after: avoid;
    }
    .kpi-table {
      width: 100%;
      table-layout: fixed;
      border-collapse: separate;
      border-spacing: 6px 0;
      margin: 0 -6px 8px;
    }
    .kpi-table td {
      width: 25%;
      border: 1px solid #cbd5e1;
      border-radius: 5px;
      padding: 7px 8px;
      background: #ffffff;
      vertical-align: top;
    }
    .kpi-label {
      display: block;
      font-size: 7.8pt;
      color: #475569;
      margin-bottom: 2px;
    }
    .kpi-val {
      display: block;
      font-size: 10.2pt;
      font-weight: 700;
      color: #0f172a;
    }
    .kpi-sub {
      display: block;
      margin-top: 2px;
      font-size: 7.5pt;
      color: #64748b;
    }
    .inputs-table,
    .volume-table {
      width: 100%;
      table-layout: fixed;
      border-collapse: collapse;
      margin-bottom: 8px;
      font-size: 8.6pt;
      color: #334155;
    }
    .inputs-table td,
    .volume-table td {
      border: 1px solid #cbd5e1;
      padding: 5px 8px;
      background: #f8fafc;
      text-align: right;
    }
    .data-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 8.9pt;
    }
    .data-table thead {
      display: table-header-group;
    }
    .data-table tfoot {
      display: table-row-group;
    }
    .data-table tr {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .data-table th,
    .data-table td {
      border: 1px solid #cbd5e1;
      padding: 5px 7px;
      text-align: right;
      color: #111827;
      background: #ffffff;
    }
    .data-table th {
      background: #f8fafc;
      font-weight: 700;
      color: #0f172a;
    }
    .data-table tfoot th {
      background: #f1f5f9;
    }
    .text-success {
      color: #065f46;
    }
    .text-danger {
      color: #991b1b;
    }
    .badge {
      display: inline-block;
      padding: 1px 7px;
      border-radius: 999px;
      font-size: 7.8pt;
      font-weight: 700;
    }
    .badge-good {
      background: #ecfdf5;
      color: #065f46;
      border: 1px solid #a7f3d0;
    }
    .badge-thin {
      background: #fffbeb;
      color: #92400e;
      border: 1px solid #fde68a;
    }
    .badge-loss {
      background: #fef2f2;
      color: #991b1b;
      border: 1px solid #fecaca;
    }
    .empty-note {
      border: 1px dashed #94a3b8;
      border-radius: 5px;
      padding: 14px;
      text-align: center;
      font-size: 9.5pt;
      color: #475569;
    }
    .footer {
      margin-top: 14px;
      padding-top: 7px;
      border-top: 1px solid #cbd5e1;
      font-size: 8.3pt;
      color: #64748b;
      text-align: center;
    }
    .print-toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      padding: 10px 14px;
      margin-bottom: 14px;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      background: #f8fafc;
    }
    .print-toolbar-title {
      font-size: 10pt;
      font-weight: 700;
      color: #0f172a;
    }
    .print-toolbar-actions {
      display: inline-flex;
      align-items: center;
      gap: 8px;
    }
    .print-toolbar-btn {
      font-family: inherit;
      font-size: 9.2pt;
      font-weight: 700;
      padding: 6px 14px;
      border-radius: 6px;
      border: 1px solid #cbd5e1;
      background: #ffffff;
      color: #0f172a;
      cursor: pointer;
    }
    .print-toolbar-btn.primary {
      background: #059669;
      border-color: #059669;
      color: #ffffff;
    }
    @media print {
      .print-toolbar {
        display: none !important;
      }
    }
  </style>
</head>
<body>
  ${
    includeToolbar
      ? `<div class="print-toolbar" role="region" aria-label="أدوات معاينة الطباعة">
    <span class="print-toolbar-title">معاينة الطباعة السريعة</span>
    <div class="print-toolbar-actions">
      <button type="button" class="print-toolbar-btn primary" onclick="window.print()">طباعة الآن</button>
      <button type="button" class="print-toolbar-btn" onclick="window.close()">إغلاق النافذة</button>
    </div>
  </div>`
      : ''
  }
  <table class="header-table">
    <tbody>
      <tr>
        <td class="brand-cell">
          <span class="store-logo">${escapeHtml(settings.storeLogo)}</span>
          <h1 class="store-title">${escapeHtml(settings.storeName)}</h1>
          <p class="store-subtitle">${escapeHtml(settings.storeTagline)}</p>
        </td>
        <td class="meta-cell">
          <div>${reportTypeLabel}</div>
          <div>العملة: ${escapeHtml(currencyMeta.nameAr)} (${escapeHtml(currencyMeta.code)})</div>
          <div>التاريخ: ${bidiNum(formattedDate)}</div>
        </td>
      </tr>
    </tbody>
  </table>

  ${activeSectionHtml}
  ${savedSectionHtml}
  ${emptyNoteHtml}

  <div class="footer">${footerText}</div>
  ${
    autoPrint
      ? `<script>
    window.addEventListener('load', function () {
      setTimeout(function () {
        try { window.print(); } catch (e) {}
      }, 250);
    });
  </script>`
      : ''
  }
</body>
</html>`;
}

export function triggerSafePrint(payload: PrintReportPayload): SafePrintOutcome {
  try {
    const html = buildPrintReportDocument(payload, {
      includeToolbar: true,
      autoPrint: true,
    });
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const printWin = window.open(url, '_blank');

    if (!printWin) {
      URL.revokeObjectURL(url);
      return { ok: false, reason: 'popup-blocked' };
    }

    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    try {
      printWin.focus();
    } catch {
      // Ignore cross-window focus restrictions
    }
    return { ok: true };
  } catch {
    return { ok: false, reason: 'error' };
  }
}
