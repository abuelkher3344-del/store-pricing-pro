import { CURRENCIES, DEMO_BANNER_TEXT } from '../constants/currencies';
import type { AccentPreset, AppEdition, DiscountScenario } from '../types/pricing';
import { formatCurrency, formatMultiplier, formatPercent } from './formatters';
import { calculateDiscountScenario, calculatePricing, calculateVolumeSummary } from './pricingEngine';
import type { PrintReportPayload } from './printReport';

export interface PdfPageImage {
  jpegBytes: Uint8Array;
  widthPx: number;
  heightPx: number;
}

export interface PdfExportResult {
  filename: string;
  pageCount: number;
  byteLength: number;
}

const PAGE_W = 794;
const PAGE_H = 1123;
const SCALE = 2;
const MARGIN = 40;
const CONTENT_W = PAGE_W - MARGIN * 2; // 714
const FOOTER_Y = 1086;
const CONTENT_BOTTOM = 1054;
const PDF_PAGE_W_PT = '595.28';
const PDF_PAGE_H_PT = '841.89';

const FONT_STACK =
  "'IBM Plex Sans Arabic', 'Segoe UI', 'Segoe UI Emoji', 'Apple Color Emoji', 'Noto Color Emoji', Tahoma, Arial, sans-serif";

const ACCENT_COLOR_MAP: Record<AccentPreset, string> = {
  emerald: '#059669',
  indigo: '#4f46e5',
  teal: '#0d9488',
  amber: '#d97706',
  rose: '#e11d48',
};

export function buildPdfFilename(edition: AppEdition, date: Date = new Date()): string {
  const stamp = date.toISOString().slice(0, 10);
  return edition === 'demo'
    ? `StorePricingPro-Demo-${stamp}.pdf`
    : `StorePricingPro-Report-${stamp}.pdf`;
}

export function buildPdfFromJpegPages(pages: PdfPageImage[]): Uint8Array {
  if (pages.length === 0) {
    throw new Error('Cannot build PDF document without pages');
  }

  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    totalBytes += bytes.length;
  };

  const pushAscii = (text: string) => {
    pushBytes(encoder.encode(text));
  };

  const totalObjects = 2 + pages.length * 3;
  const objectOffsets = new Array<number>(totalObjects + 1).fill(0);

  // PDF 1.4 header + binary comment bytes
  pushAscii('%PDF-1.4\n');
  pushBytes(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  const pageRefs = pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ');

  // Object 1: Catalog
  objectOffsets[1] = totalBytes;
  pushAscii('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // Object 2: Pages root
  objectOffsets[2] = totalBytes;
  pushAscii(`2 0 obj\n<< /Type /Pages /Kids [${pageRefs}] /Count ${pages.length} >>\nendobj\n`);

  // Page, content stream, and JPEG Image XObject per page
  for (let i = 0; i < pages.length; i += 1) {
    const page = pages[i];
    const pageObjId = 3 + i * 3;
    const contentObjId = 4 + i * 3;
    const imgObjId = 5 + i * 3;

    const streamBody = `q\n${PDF_PAGE_W_PT} 0 0 ${PDF_PAGE_H_PT} 0 0 cm\n/Im0 Do\nQ\n`;
    const streamBytes = encoder.encode(streamBody);

    objectOffsets[pageObjId] = totalBytes;
    pushAscii(
      `${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PDF_PAGE_W_PT} ${PDF_PAGE_H_PT}] /Resources << /XObject << /Im0 ${imgObjId} 0 R >> >> /Contents ${contentObjId} 0 R >>\nendobj\n`,
    );

    objectOffsets[contentObjId] = totalBytes;
    pushAscii(
      `${contentObjId} 0 obj\n<< /Length ${streamBytes.length} >>\nstream\n`,
    );
    pushBytes(streamBytes);
    pushAscii('\nendstream\nendobj\n');

    objectOffsets[imgObjId] = totalBytes;
    pushAscii(
      `${imgObjId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${page.widthPx} /Height ${page.heightPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpegBytes.length} >>\nstream\n`,
    );
    pushBytes(page.jpegBytes);
    pushAscii('\nendstream\nendobj\n');
  }

  // Cross-reference table
  const xrefOffset = totalBytes;
  pushAscii(`xref\n0 ${totalObjects + 1}\n`);
  pushAscii('0000000000 65535 f \n');
  for (let id = 1; id <= totalObjects; id += 1) {
    const padded = String(objectOffsets[id]).padStart(10, '0');
    pushAscii(`${padded} 00000 n \n`);
  }

  pushAscii(
    `trailer\n<< /Size ${totalObjects + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`,
  );

  const output = new Uint8Array(totalBytes);
  let cursor = 0;
  for (const chunk of chunks) {
    output.set(chunk, cursor);
    cursor += chunk.length;
  }
  return output;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (maxWidth <= 0) return '';
  if (ctx.measureText(text).width <= maxWidth) return text;
  const ellipsis = '…';
  let trimmed = text;
  while (trimmed.length > 0 && ctx.measureText(trimmed + ellipsis).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return trimmed ? `${trimmed}${ellipsis}` : '';
}

function drawRtlText(
  ctx: CanvasRenderingContext2D,
  text: string,
  xRight: number,
  y: number,
  maxWidth: number,
  align: CanvasTextAlign = 'right',
): void {
  ctx.direction = 'rtl';
  ctx.textAlign = align;
  ctx.fillText(fitText(ctx, text, maxWidth), xRight, y);
}

function drawLtrText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  align: CanvasTextAlign = 'right',
): void {
  ctx.direction = 'ltr';
  ctx.textAlign = align;
  ctx.fillText(fitText(ctx, text, maxWidth), x, y);
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const commaIndex = dataUrl.indexOf(',');
  const base64 = commaIndex >= 0 ? dataUrl.slice(commaIndex + 1) : dataUrl;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function getDiscountBadgeStyle(status: DiscountScenario['status']): {
  label: string;
  bg: string;
  text: string;
  border: string;
} {
  if (status === 'loss') {
    return { label: 'خسارة', bg: '#fef2f2', text: '#991b1b', border: '#fecaca' };
  }
  if (status === 'thin') {
    return { label: 'هامش ضعيف', bg: '#fffbeb', text: '#92400e', border: '#fde68a' };
  }
  return { label: 'مربح', bg: '#ecfdf5', text: '#065f46', border: '#a7f3d0' };
}

interface PageSurface {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
}

function createPageSurface(): PageSurface {
  const canvas = document.createElement('canvas');
  canvas.width = PAGE_W * SCALE;
  canvas.height = PAGE_H * SCALE;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable for PDF export');
  }
  ctx.scale(SCALE, SCALE);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  ctx.textBaseline = 'middle';
  return { canvas, ctx };
}

interface TableColumnSpec {
  label: string;
  width: number;
  isNumeric?: boolean;
}

function drawSectionHeading(
  ctx: CanvasRenderingContext2D,
  title: string,
  y: number,
  accentColor: string,
): number {
  ctx.fillStyle = accentColor;
  ctx.fillRect(PAGE_W - MARGIN - 4, y + 2, 4, 18);

  ctx.fillStyle = '#0f172a';
  ctx.font = `700 13.5px ${FONT_STACK}`;
  drawRtlText(ctx, title, PAGE_W - MARGIN - 12, y + 12, CONTENT_W - 14, 'right');
  return y + 28;
}

function drawTableRow(
  ctx: CanvasRenderingContext2D,
  columns: TableColumnSpec[],
  cells: Array<{
    text: string;
    isNumeric?: boolean;
    bold?: boolean;
    color?: string;
    badge?: { bg: string; text: string; border: string };
  }>,
  y: number,
  rowH: number,
  options?: { isHeader?: boolean; isFooter?: boolean; zebra?: boolean },
): number {
  const isHeader = Boolean(options?.isHeader);
  const isFooter = Boolean(options?.isFooter);
  const zebra = Boolean(options?.zebra);

  let rightCursor = PAGE_W - MARGIN;
  for (let i = 0; i < columns.length; i += 1) {
    const col = columns[i];
    const x = rightCursor - col.width;
    const cell = cells[i] ?? { text: '' };

    ctx.fillStyle = isHeader
      ? '#f1f5f9'
      : isFooter
        ? '#e2e8f0'
        : zebra
          ? '#f8fafc'
          : '#ffffff';
    ctx.fillRect(x, y, col.width, rowH);

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, col.width - 1, rowH - 1);

    if (cell.badge && !isHeader && !isFooter) {
      const badgeW = Math.min(col.width - 10, 74);
      const badgeH = 19;
      const bx = x + (col.width - badgeW) / 2;
      const by = y + (rowH - badgeH) / 2;
      drawRoundedRect(ctx, bx, by, badgeW, badgeH, 9);
      ctx.fillStyle = cell.badge.bg;
      ctx.fill();
      ctx.strokeStyle = cell.badge.border;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = cell.badge.text;
      ctx.font = `700 10px ${FONT_STACK}`;
      drawRtlText(ctx, cell.text, x + col.width / 2, y + rowH / 2 + 0.5, badgeW - 8, 'center');
    } else {
      ctx.fillStyle = cell.color ?? (isHeader || isFooter ? '#0f172a' : '#1e293b');
      ctx.font = `${isHeader || isFooter || cell.bold ? '700' : '400'} ${isHeader ? '10.5px' : '10.8px'} ${FONT_STACK}`;
      const pad = 8;
      const maxTextW = col.width - pad * 2;
      const useNumeric = !isHeader && (cell.isNumeric ?? col.isNumeric);
      if (useNumeric) {
        drawLtrText(ctx, cell.text, rightCursor - pad, y + rowH / 2 + 0.5, maxTextW, 'right');
      } else {
        drawRtlText(ctx, cell.text, rightCursor - pad, y + rowH / 2 + 0.5, maxTextW, 'right');
      }
    }

    rightCursor = x;
  }

  return y + rowH;
}

export async function renderReportPagesToJpeg(
  payload: PrintReportPayload,
): Promise<PdfPageImage[]> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await Promise.race([
      document.fonts.ready,
      new Promise<void>((resolve) => window.setTimeout(resolve, 350)),
    ]);
  }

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

  const accentColor = ACCENT_COLOR_MAP[settings.accent] ?? '#059669';
  const currency = settings.currency;
  const currencyMeta = CURRENCIES[currency];
  const hasActive = !result.isEmpty && result.error === 'NONE';
  const volume = calculateVolumeSummary(result, orderQuantity);
  const formattedDate = printedAt.toLocaleDateString('ar-SA');
  const reportTypeLabel =
    edition === 'demo'
      ? 'تقرير التسعير والأرباح (نسخة عرض تجريبية)'
      : 'تقرير التسعير والأرباح التجاري';

  const pages: PageSurface[] = [];

  const openPage = (isFirstPage: boolean): { surface: PageSurface; y: number } => {
    const surface = createPageSurface();
    const { ctx } = surface;
    pages.push(surface);

    if (isFirstPage) {
      // Full Header
      ctx.fillStyle = '#0f172a';
      ctx.font = `700 20px ${FONT_STACK}`;
      const logoAndName = `${settings.storeLogo} ${settings.storeName}`.trim();
      drawRtlText(ctx, logoAndName, PAGE_W - MARGIN, MARGIN + 16, 440, 'right');

      ctx.fillStyle = '#475569';
      ctx.font = `400 11.5px ${FONT_STACK}`;
      drawRtlText(
        ctx,
        settings.storeTagline || 'حاسبة أسعار وأرباح المتاجر',
        PAGE_W - MARGIN,
        MARGIN + 40,
        440,
        'right',
      );

      // Left metadata block
      ctx.fillStyle = '#334155';
      ctx.font = `700 11px ${FONT_STACK}`;
      drawRtlText(ctx, reportTypeLabel, MARGIN, MARGIN + 10, 260, 'left');

      ctx.fillStyle = '#475569';
      ctx.font = `400 10.5px ${FONT_STACK}`;
      drawRtlText(
        ctx,
        `العملة: ${currencyMeta.nameAr} (${currencyMeta.code})`,
        MARGIN,
        MARGIN + 28,
        260,
        'left',
      );
      drawRtlText(ctx, `التاريخ: ${formattedDate}`, MARGIN, MARGIN + 45, 260, 'left');

      const headerBottom = MARGIN + 62;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(MARGIN, headerBottom, CONTENT_W, 2);
      ctx.fillStyle = accentColor;
      ctx.fillRect(PAGE_W - MARGIN - 160, headerBottom, 160, 2);

      let y = headerBottom + 12;

      if (edition === 'demo') {
        drawRoundedRect(ctx, MARGIN, y, CONTENT_W, 26, 6);
        ctx.fillStyle = '#fffbeb';
        ctx.fill();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.fillStyle = '#92400e';
        ctx.font = `700 10.5px ${FONT_STACK}`;
        drawRtlText(ctx, DEMO_BANNER_TEXT, PAGE_W / 2, y + 13.5, CONTENT_W - 20, 'center');
        y += 36;
      }

      return { surface, y };
    }

    // Compact continuation header on pages 2+
    ctx.fillStyle = '#0f172a';
    ctx.font = `700 13px ${FONT_STACK}`;
    drawRtlText(ctx, `${settings.storeLogo} ${settings.storeName}`, PAGE_W - MARGIN, MARGIN + 10, 420, 'right');

    ctx.fillStyle = '#475569';
    ctx.font = `400 10.5px ${FONT_STACK}`;
    drawRtlText(ctx, `${reportTypeLabel} — ${formattedDate}`, MARGIN, MARGIN + 10, 280, 'left');

    const compactBottom = MARGIN + 26;
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(MARGIN, compactBottom, CONTENT_W, 1.5);
    return { surface, y: compactBottom + 14 };
  };

  let { surface, y } = openPage(true);

  const ensureSpace = async (neededHeight: number) => {
    if (y + neededHeight > CONTENT_BOTTOM) {
      await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
      const next = openPage(false);
      surface = next.surface;
      y = next.y;
    }
  };

  if (hasActive) {
    const activeTitle = inputs.productName.trim() || 'منتج بدون اسم';
    y = drawSectionHeading(surface.ctx, `تسعير المنتج الحالي: ${activeTitle}`, y, accentColor);

    // 4 KPI Cards RTL
    const gap = 8;
    const cardW = (CONTENT_W - gap * 3) / 4;
    const cardH = 68;
    const kpiCards = [
      {
        label: 'السعر النهائي المقترح',
        value: formatCurrency(result.finalPrice, currency),
        sub:
          inputs.vatPercent > 0
            ? `قبل الضريبة: ${formatCurrency(result.priceBeforeVat, currency)}`
            : 'شامل كافة التكاليف',
        color: '#0f172a',
      },
      {
        label: 'صافي الربح / قطعة',
        value: formatCurrency(result.netProfit, currency),
        sub: `العائد (ROI): ${formatPercent(result.roiPercent, 1)}`,
        color: result.netProfit < 0 ? '#991b1b' : '#065f46',
      },
      {
        label: 'الهامش والمضاعف',
        value: `${formatPercent(result.actualMarginPercent, 1)} (${formatMultiplier(result.effectiveMultiplier)})`,
        sub: `إجمالي الثابت: ${formatCurrency(result.fixedCostsTotal, currency)}`,
        color: '#0f172a',
      },
      {
        label: 'نقطة التعادل / أقصى خصم',
        value: `${formatCurrency(result.breakEvenPrice, currency)} / ${formatPercent(result.maxSafeDiscountPercent, 1)}`,
        sub: `الضريبة: ${formatPercent(inputs.vatPercent, 1)}`,
        color: '#0f172a',
      },
    ];

    for (let i = 0; i < kpiCards.length; i += 1) {
      const card = kpiCards[i];
      const cx = PAGE_W - MARGIN - (i + 1) * cardW - i * gap;
      const { ctx } = surface;
      drawRoundedRect(ctx, cx, y, cardW, cardH, 7);
      ctx.fillStyle = i === 0 ? '#f0fdf4' : '#ffffff';
      ctx.fill();
      ctx.strokeStyle = i === 0 ? accentColor : '#cbd5e1';
      ctx.lineWidth = i === 0 ? 1.4 : 1;
      ctx.stroke();

      ctx.fillStyle = '#475569';
      ctx.font = `600 9.8px ${FONT_STACK}`;
      drawRtlText(ctx, card.label, cx + cardW - 10, y + 15, cardW - 18, 'right');

      ctx.fillStyle = card.color;
      ctx.font = `700 12.5px ${FONT_STACK}`;
      drawLtrText(ctx, card.value, cx + cardW - 10, y + 36, cardW - 18, 'right');

      ctx.fillStyle = '#64748b';
      ctx.font = `400 9.3px ${FONT_STACK}`;
      drawRtlText(ctx, card.sub, cx + cardW - 10, y + 54, cardW - 18, 'right');
    }
    y += cardH + 10;

    // 2x3 Inputs Summary Grid
    const extraFixed = inputs.packagingCost + inputs.marketingCost + inputs.otherFixedCost;
    const inputGridRows = [
      [
        { label: 'تكلفة المنتج:', value: formatCurrency(inputs.productCost, currency) },
        { label: 'الشحن:', value: formatCurrency(inputs.shippingCost, currency) },
        { label: 'الضريبة (VAT):', value: formatPercent(inputs.vatPercent, 1) },
      ],
      [
        {
          label: 'عمولة الدفع:',
          value: `${formatPercent(inputs.paymentFeePercent, 2)} + ${formatCurrency(inputs.paymentFeeFixed, currency)}`,
        },
        { label: 'تكاليف إضافية ثابتة:', value: formatCurrency(extraFixed, currency) },
        { label: 'المرتجعات/الهالك:', value: formatPercent(inputs.returnLossPercent, 1) },
      ],
    ];
    const cellW = CONTENT_W / 3;
    const gridRowH = 26;
    for (const row of inputGridRows) {
      let rx = PAGE_W - MARGIN;
      for (const item of row) {
        const x = rx - cellW;
        surface.ctx.fillStyle = '#f8fafc';
        surface.ctx.fillRect(x, y, cellW, gridRowH);
        surface.ctx.strokeStyle = '#cbd5e1';
        surface.ctx.lineWidth = 1;
        surface.ctx.strokeRect(x + 0.5, y + 0.5, cellW - 1, gridRowH - 1);

        surface.ctx.fillStyle = '#475569';
        surface.ctx.font = `600 10px ${FONT_STACK}`;
        drawRtlText(surface.ctx, item.label, rx - 8, y + 13, 105, 'right');

        surface.ctx.fillStyle = '#0f172a';
        surface.ctx.font = `700 10.2px ${FONT_STACK}`;
        drawLtrText(surface.ctx, item.value, x + 8, y + 13, cellW - 115, 'left');

        rx = x;
      }
      y += gridRowH;
    }
    y += 10;

    // Breakdown table
    const breakdownCols: TableColumnSpec[] = [
      { label: 'البند', width: 394 },
      { label: `القيمة (${currencyMeta.symbol})`, width: 180, isNumeric: true },
      { label: 'النسبة من السعر', width: 140, isNumeric: true },
    ];
    const rowH = 24;
    await ensureSpace(rowH * (result.breakdown.length + 1) + 14);
    y = drawTableRow(
      surface.ctx,
      breakdownCols,
      breakdownCols.map((c) => ({ text: c.label })),
      y,
      rowH,
      { isHeader: true },
    );
    for (let idx = 0; idx < result.breakdown.length; idx += 1) {
      const item = result.breakdown[idx];
      y = drawTableRow(
        surface.ctx,
        breakdownCols,
        [
          { text: item.label },
          { text: formatCurrency(item.amount, currency), isNumeric: true, bold: true },
          { text: formatPercent(item.percentOfPrice, 1), isNumeric: true },
        ],
        y,
        rowH,
        { zebra: idx % 2 === 1 },
      );
    }
    y += 16;

    // Volume & Discount Scenarios Section
    const discountTiers = [10, 15, 20];
    if (!discountTiers.includes(discountPercent) && discountPercent > 0) {
      discountTiers.push(discountPercent);
    }
    discountTiers.sort((a, b) => a - b);

    const volumeSectionNeeded = 28 + 38 + (discountTiers.length + 1) * 25 + 16;
    await ensureSpace(volumeSectionNeeded);

    y = drawSectionHeading(
      surface.ctx,
      `توقع الكمية (${volume.quantity} طلب) وسيناريوهات الخصم`,
      y,
      accentColor,
    );

    const volCells = [
      { label: 'إجمالي المبيعات', value: formatCurrency(volume.totalRevenue, currency), color: '#0f172a' },
      {
        label: 'التكاليف والرسوم والضريبة',
        value: formatCurrency(volume.totalCostsAndFees, currency),
        color: '#0f172a',
      },
      { label: 'إجمالي الضريبة', value: formatCurrency(volume.totalVat, currency), color: '#0f172a' },
      {
        label: 'إجمالي صافي الربح',
        value: formatCurrency(volume.totalNetProfit, currency),
        color: volume.totalNetProfit < 0 ? '#991b1b' : '#065f46',
      },
    ];
    const volColW = CONTENT_W / 4;
    const volH = 38;
    let vx = PAGE_W - MARGIN;
    for (let i = 0; i < volCells.length; i += 1) {
      const vc = volCells[i];
      const x = vx - volColW;
      surface.ctx.fillStyle = i === 3 ? '#f0fdf4' : '#f8fafc';
      surface.ctx.fillRect(x, y, volColW, volH);
      surface.ctx.strokeStyle = '#cbd5e1';
      surface.ctx.lineWidth = 1;
      surface.ctx.strokeRect(x + 0.5, y + 0.5, volColW - 1, volH - 1);

      surface.ctx.fillStyle = '#475569';
      surface.ctx.font = `600 9.5px ${FONT_STACK}`;
      drawRtlText(surface.ctx, vc.label, vx - 8, y + 12, volColW - 16, 'right');

      surface.ctx.fillStyle = vc.color;
      surface.ctx.font = `700 11px ${FONT_STACK}`;
      drawLtrText(surface.ctx, vc.value, vx - 8, y + 27, volColW - 16, 'right');

      vx = x;
    }
    y += volH + 8;

    const discountCols: TableColumnSpec[] = [
      { label: 'نسبة الخصم', width: 92, isNumeric: true },
      { label: 'السعر بعد الخصم', width: 128, isNumeric: true },
      { label: 'صافي الربح / قطعة', width: 128, isNumeric: true },
      { label: 'الهامش المتبقي', width: 108, isNumeric: true },
      { label: `إجمالي ربح ${volume.quantity} طلب`, width: 162, isNumeric: true },
      { label: 'الحالة', width: 96 },
    ];
    y = drawTableRow(
      surface.ctx,
      discountCols,
      discountCols.map((c) => ({ text: c.label })),
      y,
      25,
      { isHeader: true },
    );
    for (let idx = 0; idx < discountTiers.length; idx += 1) {
      const pct = discountTiers[idx];
      const sc = calculateDiscountScenario(inputs, result, pct, orderQuantity);
      const badge = getDiscountBadgeStyle(sc.status);
      y = drawTableRow(
        surface.ctx,
        discountCols,
        [
          { text: formatPercent(pct, 1), isNumeric: true, bold: true },
          { text: formatCurrency(sc.discountedPrice, currency), isNumeric: true },
          {
            text: formatCurrency(sc.netProfit, currency),
            isNumeric: true,
            bold: true,
            color: sc.netProfit < 0 ? '#991b1b' : '#065f46',
          },
          { text: formatPercent(sc.netMarginPercent, 1), isNumeric: true },
          { text: formatCurrency(sc.totalProfitForOrder, currency), isNumeric: true, bold: true },
          { text: badge.label, badge },
        ],
        y,
        25,
        { zebra: idx % 2 === 1 },
      );
    }
    y += 16;
  }

  // Saved Products Section
  if (savedProducts.length > 0) {
    const savedRows = savedProducts.map((item) => {
      const res = calculatePricing(item.inputs);
      const vol = calculateVolumeSummary(res, item.orderQuantity);
      return { item, res, vol };
    });
    const totalSavedProfit = savedRows.reduce((acc, r) => acc + r.vol.totalNetProfit, 0);

    const savedCols: TableColumnSpec[] = [
      { label: 'المنتج', width: 164 },
      { label: 'التكلفة الثابتة', width: 95, isNumeric: true },
      { label: 'السعر النهائي', width: 95, isNumeric: true },
      { label: 'صافي الربح / قطعة', width: 100, isNumeric: true },
      { label: 'الهامش', width: 70, isNumeric: true },
      { label: 'الكمية', width: 62, isNumeric: true },
      { label: 'إجمالي الربح المتوقع', width: 128, isNumeric: true },
    ];
    const rowH = 25;

    await ensureSpace(28 + rowH * 2);
    y = drawSectionHeading(
      surface.ctx,
      `سجل المنتجات المحفوظة (${savedRows.length} منتج)`,
      y,
      accentColor,
    );
    y = drawTableRow(
      surface.ctx,
      savedCols,
      savedCols.map((c) => ({ text: c.label })),
      y,
      rowH,
      { isHeader: true },
    );

    for (let idx = 0; idx < savedRows.length; idx += 1) {
      if (y + rowH > CONTENT_BOTTOM) {
        await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
        const next = openPage(false);
        surface = next.surface;
        y = next.y;
        y = drawSectionHeading(
          surface.ctx,
          `سجل المنتجات المحفوظة (تابع)`,
          y,
          accentColor,
        );
        y = drawTableRow(
          surface.ctx,
          savedCols,
          savedCols.map((c) => ({ text: c.label })),
          y,
          rowH,
          { isHeader: true },
        );
      }

      const { item, res, vol } = savedRows[idx];
      y = drawTableRow(
        surface.ctx,
        savedCols,
        [
          { text: item.inputs.productName.trim() || 'منتج بدون اسم', bold: true },
          { text: formatCurrency(res.fixedCostsTotal, currency), isNumeric: true },
          { text: formatCurrency(res.finalPrice, currency), isNumeric: true },
          {
            text: formatCurrency(res.netProfit, currency),
            isNumeric: true,
            bold: true,
            color: res.netProfit < 0 ? '#991b1b' : '#065f46',
          },
          { text: formatPercent(res.actualMarginPercent, 1), isNumeric: true },
          { text: String(vol.quantity), isNumeric: true },
          { text: formatCurrency(vol.totalNetProfit, currency), isNumeric: true, bold: true },
        ],
        y,
        rowH,
        { zebra: idx % 2 === 1 },
      );
    }

    // Saved products footer totals row
    if (y + rowH > CONTENT_BOTTOM) {
      await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
      const next = openPage(false);
      surface = next.surface;
      y = next.y;
    }
    const labelSpanW = savedCols.slice(0, 6).reduce((sum, c) => sum + c.width, 0);
    const totalColW = savedCols[6].width;
    const totalRowCols: TableColumnSpec[] = [
      { label: 'إجمالي الأرباح المتوقعة لجميع المنتجات المحفوظة', width: labelSpanW },
      { label: 'الإجمالي', width: totalColW, isNumeric: true },
    ];
    y = drawTableRow(
      surface.ctx,
      totalRowCols,
      [
        { text: 'إجمالي الأرباح المتوقعة لجميع المنتجات المحفوظة', bold: true },
        {
          text: formatCurrency(totalSavedProfit, currency),
          isNumeric: true,
          bold: true,
          color: totalSavedProfit < 0 ? '#991b1b' : '#065f46',
        },
      ],
      y,
      rowH,
      { isFooter: true },
    );
  }

  // Empty Note Box
  if (!hasActive && savedProducts.length === 0) {
    const boxH = 72;
    drawRoundedRect(surface.ctx, MARGIN, y + 6, CONTENT_W, boxH, 8);
    surface.ctx.fillStyle = '#f8fafc';
    surface.ctx.fill();
    surface.ctx.save();
    surface.ctx.setLineDash([6, 4]);
    surface.ctx.strokeStyle = '#94a3b8';
    surface.ctx.lineWidth = 1.2;
    surface.ctx.stroke();
    surface.ctx.restore();

    surface.ctx.fillStyle = '#475569';
    surface.ctx.font = `600 12px ${FONT_STACK}`;
    drawRtlText(
      surface.ctx,
      'لا توجد بيانات تسعير مدخلة أو منتجات محفوظة للتصدير حالياً.',
      PAGE_W / 2,
      y + 30,
      CONTENT_W - 28,
      'center',
    );
    surface.ctx.font = `400 11px ${FONT_STACK}`;
    drawRtlText(
      surface.ctx,
      'أدخل تكلفة المنتج أو استخدم زر "تعبئة مثال تجريبي" ثم قم بتحميل ملف PDF.',
      PAGE_W / 2,
      y + 52,
      CONTENT_W - 28,
      'center',
    );
  }

  // Draw Footer on EVERY page once total page count is known, then export to JPEG
  const footerText =
    edition === 'demo'
      ? 'نسخة عرض تجريبية — للطلب باسم متجرك تواصل مع البائع | StorePricingPro'
      : `${settings.storeName} — تقرير التسعير والأرباح التجاري (StorePricingPro)`;

  const pageCount = pages.length;
  const jpegPages: PdfPageImage[] = [];

  for (let i = 0; i < pageCount; i += 1) {
    const pageSurface = pages[i];
    const { ctx, canvas } = pageSurface;

    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(MARGIN, FOOTER_Y - 12, CONTENT_W, 1);

    ctx.fillStyle = '#64748b';
    ctx.font = `400 9.8px ${FONT_STACK}`;
    drawRtlText(ctx, footerText, PAGE_W - MARGIN, FOOTER_Y + 4, CONTENT_W - 110, 'right');
    drawRtlText(
      ctx,
      `صفحة ${i + 1} من ${pageCount}`,
      MARGIN,
      FOOTER_Y + 4,
      100,
      'left',
    );

    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    const jpegBytes = dataUrlToUint8Array(dataUrl);
    jpegPages.push({
      jpegBytes,
      widthPx: canvas.width,
      heightPx: canvas.height,
    });

    canvas.width = 0;
    canvas.height = 0;
  }

  return jpegPages;
}

export function downloadPdfBytes(pdfBytes: Uint8Array, filename: string): void {
  const safeCopy = new Uint8Array(pdfBytes.byteLength);
  safeCopy.set(pdfBytes);
  const blob = new Blob([safeCopy.buffer], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export async function exportReportToPdf(
  payload: PrintReportPayload,
): Promise<PdfExportResult> {
  const pages = await renderReportPagesToJpeg(payload);
  const pdfBytes = buildPdfFromJpegPages(pages);
  const filename = buildPdfFilename(payload.edition, payload.printedAt ?? new Date());
  downloadPdfBytes(pdfBytes, filename);
  return {
    filename,
    pageCount: pages.length,
    byteLength: pdfBytes.byteLength,
  };
}
