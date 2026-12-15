import { useMemo, useState } from 'react';
import {
  Copy,
  Download,
  Edit3,
  FileDown,
  Lock,
  PackageCheck,
  Printer,
  Search,
  Trash2,
} from 'lucide-react';
import type { CurrencyCode, SavedProduct } from '../types/pricing';
import { formatCurrency, formatPercent, formatShortDate } from '../utils/formatters';
import { calculatePricing, calculateVolumeSummary } from '../utils/pricingEngine';

type SortOption = 'newest' | 'highestProfit' | 'highestMargin' | 'highestPrice';

interface SavedProductsProps {
  products: SavedProduct[];
  currency: CurrencyCode;
  editingId: string | null;
  isDemo?: boolean;
  isPromoMode?: boolean;
  isExportingPdf?: boolean;
  maxSavedProducts?: number;
  onEdit: (product: SavedProduct) => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
  onCopySummary: (product: SavedProduct) => void;
  onExportCsv: () => void;
  onDownloadPdf: () => void;
  onPrintReport: () => void;
}

export function SavedProducts({
  products,
  currency,
  editingId,
  isDemo = false,
  isPromoMode = false,
  isExportingPdf = false,
  maxSavedProducts,
  onEdit,
  onDelete,
  onClearAll,
  onCopySummary,
  onExportCsv,
  onDownloadPdf,
  onPrintReport,
}: SavedProductsProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [confirmClear, setConfirmClear] = useState(false);

  const enriched = useMemo(() => {
    return products.map((product) => {
      const result = calculatePricing(product.inputs);
      const volume = calculateVolumeSummary(result, product.orderQuantity);
      return { product, result, volume };
    });
  }, [products]);

  const portfolioTotals = useMemo(() => {
    if (enriched.length === 0) {
      return {
        count: 0,
        sumUnitProfit: 0,
        sumExpectedProfit: 0,
        avgMargin: 0,
      };
    }
    const sumUnitProfit = enriched.reduce((acc, item) => acc + item.result.netProfit, 0);
    const sumExpectedProfit = enriched.reduce(
      (acc, item) => acc + item.volume.totalNetProfit,
      0,
    );
    const avgMargin =
      enriched.reduce((acc, item) => acc + item.result.actualMarginPercent, 0) / enriched.length;

    return {
      count: enriched.length,
      sumUnitProfit,
      sumExpectedProfit,
      avgMargin,
    };
  }, [enriched]);

  const visibleItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? enriched.filter((item) =>
          (item.product.inputs.productName || 'منتج بدون اسم').toLowerCase().includes(q),
        )
      : enriched;

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      if (sortBy === 'highestProfit') return b.result.netProfit - a.result.netProfit;
      if (sortBy === 'highestMargin')
        return b.result.actualMarginPercent - a.result.actualMarginPercent;
      if (sortBy === 'highestPrice') return b.result.finalPrice - a.result.finalPrice;
      return b.product.updatedAt.localeCompare(a.product.updatedAt);
    });

    return sorted;
  }, [enriched, searchQuery, sortBy]);

  return (
    <section className="card no-print" aria-label="سجل المنتجات المحفوظة">
      <div className="card-header">
        <div className="card-title-group">
          <div className="card-icon">
            <PackageCheck size={19} />
          </div>
          <div>
            <h2 className="card-title">سجل المنتجات المحفوظة والمحفظة الربحية</h2>
            <p className="card-subtitle">
              ابحث، عدّل، احسب إجمالي أرباح منتجاتك، أو صدّر تقارير جاهزة للعملاء
            </p>
          </div>
        </div>

        <div className="card-actions">
          {isDemo && typeof maxSavedProducts === 'number' ? (
            <span className="demo-limit-pill tabular">
              معاينة: {products.length} / {maxSavedProducts} منتجات
            </span>
          ) : null}

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={!isDemo && products.length === 0}
            onClick={onExportCsv}
          >
            {isDemo ? <Lock size={14} /> : <Download size={15} />}
            <span>تصدير CSV</span>
          </button>

          <button
            type="button"
            className={`btn btn-primary btn-sm ${isPromoMode ? 'btn-pdf-highlight' : ''}`}
            disabled={isExportingPdf}
            onClick={onDownloadPdf}
            title="تحميل تقرير التسعير وسجل المنتجات كملف PDF مباشرة"
          >
            <FileDown size={15} />
            <span>{isExportingPdf ? 'جاري التجهيز...' : 'تحميل PDF'}</span>
          </button>

          <button type="button" className="btn btn-secondary btn-sm" onClick={onPrintReport}>
            <Printer size={15} />
            <span>طباعة تقرير</span>
          </button>

          {products.length > 0 ? (
            confirmClear ? (
              <div style={{ display: 'inline-flex', gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-danger-ghost btn-sm"
                  onClick={() => {
                    onClearAll();
                    setConfirmClear(false);
                  }}
                >
                  تأكيد المسح
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setConfirmClear(false)}
                >
                  تراجع
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="btn btn-danger-ghost btn-sm"
                onClick={() => setConfirmClear(true)}
              >
                <Trash2 size={15} />
                <span>مسح السجل</span>
              </button>
            )
          ) : null}
        </div>
      </div>

      {/* Portfolio Totals */}
      <div className="portfolio-stats">
        <div className="mini-stat">
          <div className="mini-stat-label">عدد المنتجات المحفوظة</div>
          <div className="mini-stat-value tabular">{portfolioTotals.count}</div>
        </div>

        <div className="mini-stat">
          <div className="mini-stat-label">مجموع صافي ربح القطعة</div>
          <div className="mini-stat-value tabular">
            {formatCurrency(portfolioTotals.sumUnitProfit, currency)}
          </div>
        </div>

        <div className="mini-stat highlight">
          <div className="mini-stat-label">إجمالي الأرباح المتوقعة (بالكميات)</div>
          <div className="mini-stat-value tabular">
            {formatCurrency(portfolioTotals.sumExpectedProfit, currency)}
          </div>
        </div>

        <div className="mini-stat">
          <div className="mini-stat-label">متوسط هامش الربح</div>
          <div className="mini-stat-value tabular">
            {formatPercent(portfolioTotals.avgMargin, 1)}
          </div>
        </div>
      </div>

      {/* Search & Sort Toolbar */}
      <div className="toolbar-row">
        <div className="search-box">
          <Search size={16} className="search-icon" />
          <input
            type="search"
            className="input-control"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث باسم المنتج داخل السجل..."
            aria-label="بحث في المنتجات المحفوظة"
          />
        </div>

        <select
          className="select-control sort-select"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as SortOption)}
          aria-label="ترتيب المنتجات"
        >
          <option value="newest">الأحدث حفظاً</option>
          <option value="highestProfit">الأعلى ربحاً للقطعة</option>
          <option value="highestMargin">الأعلى هامش ربح (%)</option>
          <option value="highestPrice">الأعلى سعراً</option>
        </select>
      </div>

      {products.length === 0 ? (
        <div className="empty-state" style={{ marginTop: 14 }}>
          لا توجد منتجات محفوظة بعد. احسب تسعير أي منتج ثم اضغط{' '}
          <strong>&quot;حفظ المنتج في السجل&quot;</strong> لتكوين قائمة منتجات متجرك.
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="empty-state" style={{ marginTop: 14 }}>
          لا توجد منتجات مطابقة لبحثك &quot;{searchQuery}&quot;.
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>المنتج</th>
                <th>التكلفة الثابتة</th>
                <th>السعر المقترح</th>
                <th>صافي الربح / قطعة</th>
                <th>الهامش</th>
                <th>الكمية وإجمالي الربح</th>
                <th>التاريخ</th>
                <th>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {visibleItems.map(({ product, result, volume }) => {
                const isBeingEdited = editingId === product.id;
                return (
                  <tr
                    key={product.id}
                    style={isBeingEdited ? { backgroundColor: 'var(--info-soft)' } : undefined}
                  >
                    <td>
                      <strong>{product.inputs.productName.trim() || 'منتج بدون اسم'}</strong>
                    </td>
                    <td className="tabular">{formatCurrency(result.fixedCostsTotal, currency)}</td>
                    <td className="tabular">
                      <strong>{formatCurrency(result.finalPrice, currency)}</strong>
                    </td>
                    <td
                      className="tabular"
                      style={{
                        fontWeight: 700,
                        color: result.netProfit < 0 ? 'var(--danger)' : 'var(--success)',
                      }}
                    >
                      {formatCurrency(result.netProfit, currency)}
                    </td>
                    <td className="tabular">{formatPercent(result.actualMarginPercent, 1)}</td>
                    <td>
                      <span className="tabular">{volume.quantity}</span> ×{' '}
                      <strong className="tabular">
                        {formatCurrency(volume.totalNetProfit, currency)}
                      </strong>
                    </td>
                    <td>{formatShortDate(product.updatedAt)}</td>
                    <td>
                      <div style={{ display: 'inline-flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => onEdit(product)}
                          title="تحميل المنتج للتعديل"
                        >
                          <Edit3 size={14} />
                          <span>تعديل</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => onCopySummary(product)}
                          title="نسخ ملخص واتساب"
                        >
                          <Copy size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger-ghost btn-sm"
                          onClick={() => onDelete(product.id)}
                          title="حذف المنتج"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
