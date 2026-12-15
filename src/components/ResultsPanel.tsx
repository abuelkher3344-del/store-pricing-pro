import { BookmarkPlus, Copy, Save, TrendingUp } from 'lucide-react';
import type { CurrencyCode, PricingInputs, PricingResult } from '../types/pricing';
import { formatCurrency, formatMultiplier, formatPercent } from '../utils/formatters';

interface ResultsPanelProps {
  inputs: PricingInputs;
  result: PricingResult;
  currency: CurrencyCode;
  isEditingSaved: boolean;
  onSaveProduct: () => void;
  onCopyWhatsApp: () => void;
}

const STATUS_LABELS: Record<PricingResult['profitStatus'], string> = {
  empty: 'بانتظار الإدخال',
  loss: 'خسارة صافية',
  thin: 'هامش ضعيف',
  good: 'ربح جيد',
  excellent: 'ربح ممتاز',
};

export function ResultsPanel({
  inputs,
  result,
  currency,
  isEditingSaved,
  onSaveProduct,
  onCopyWhatsApp,
}: ResultsPanelProps) {
  const hasValidResult = !result.isEmpty && result.error === 'NONE';

  return (
    <section className="card sticky-column no-print" aria-label="نتائج التسعير الفورية">
      <div className="card-header">
        <div className="card-title-group">
          <div className="card-icon">
            <TrendingUp size={19} />
          </div>
          <div>
            <h2 className="card-title">النتائج الفورية للتسعير</h2>
            <p className="card-subtitle">
              {inputs.productName.trim() || 'ملخص السعر والربح للقطعة الواحدة'}
            </p>
          </div>
        </div>

        <span className={`status-pill ${result.profitStatus}`}>
          {STATUS_LABELS[result.profitStatus]}
        </span>
      </div>

      {/* Hero KPIs */}
      <div className="kpi-grid">
        <div className="kpi-card hero-price">
          <div className="kpi-label">
            <span>السعر النهائي المقترح للبيع</span>
          </div>
          <div className="kpi-value tabular">
            {formatCurrency(result.finalPrice, currency)}
          </div>
          <div className="kpi-sub">
            {hasValidResult && inputs.vatPercent > 0 ? (
              <>
                قبل الضريبة:{' '}
                <span className="tabular">{formatCurrency(result.priceBeforeVat, currency)}</span>
              </>
            ) : (
              'شامل كافة التكاليف والهوامش'
            )}
          </div>
        </div>

        <div className={`kpi-card hero-profit status-${result.profitStatus}`}>
          <div className="kpi-label">
            <span>صافي الربح للقطعة الواحدة</span>
          </div>
          <div className="kpi-value tabular">
            {formatCurrency(result.netProfit, currency)}
          </div>
          <div className="kpi-sub">
            {hasValidResult ? (
              <>
                المضاعف الفعلي:{' '}
                <strong className="tabular">{formatMultiplier(result.effectiveMultiplier)}</strong>
              </>
            ) : (
              'أدخل التكلفة لحساب صافي الربح'
            )}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-label">
            <span>هامش الربح الفعلي</span>
          </div>
          <div className="kpi-value kpi-value-sm tabular">
            {formatPercent(result.actualMarginPercent, 1)}
          </div>
          <div className="kpi-sub">
            العائد على التكلفة (ROI):{' '}
            <span className="tabular">{formatPercent(result.roiPercent, 1)}</span>
          </div>
        </div>

        <div className="kpi-card hero-breakeven">
          <div className="kpi-label">
            <span>نقطة التعادل (Break-even)</span>
          </div>
          <div className="kpi-value kpi-value-sm tabular">
            {formatCurrency(result.breakEvenPrice, currency)}
          </div>
          <div className="kpi-sub">
            أقصى خصم آمن:{' '}
            <strong className="tabular">{formatPercent(result.maxSafeDiscountPercent, 1)}</strong>
          </div>
        </div>
      </div>

      {/* Breakdown Section */}
      <div className="breakdown-section">
        <div className="section-label" style={{ marginBottom: 6 }}>
          <span>التفصيل الشفاف لبنود السعر</span>
          {hasValidResult ? (
            <span className="field-hint tabular">
              {formatCurrency(result.finalPrice, currency)}
            </span>
          ) : null}
        </div>

        {hasValidResult ? (
          <>
            <div className="stacked-bar" aria-label="توزيع مكونات السعر">
              {result.breakdown
                .filter((item) => item.amount > 0)
                .map((item) => (
                  <div
                    key={item.key}
                    className="stacked-segment"
                    style={{
                      width: `${Math.max(2, Math.min(100, item.percentOfPrice))}%`,
                      backgroundColor: item.color,
                    }}
                    title={`${item.label}: ${formatCurrency(item.amount, currency)} (${formatPercent(item.percentOfPrice, 1)})`}
                  />
                ))}
            </div>

            <div className="breakdown-list">
              {result.breakdown.map((item) => (
                <div key={item.key} className="breakdown-row">
                  <div className="breakdown-name">
                    <span className="color-dot" style={{ backgroundColor: item.color }} />
                    <span>{item.label}</span>
                  </div>
                  <div className="breakdown-values">
                    <strong className="tabular">{formatCurrency(item.amount, currency)}</strong>
                    <span className="breakdown-percent tabular">
                      {formatPercent(item.percentOfPrice, 1)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="empty-state">
            أدخل تكلفة المنتج الأساسية (أو اضغط &quot;تعبئة مثال تجريبي&quot;) لعرض السعر
            المقترح وتفصيل كل بند بشفافية تامة.
          </div>
        )}
      </div>

      {/* Primary Actions */}
      <div className="results-actions">
        <button
          type="button"
          className="btn btn-primary"
          disabled={!hasValidResult}
          onClick={onSaveProduct}
        >
          {isEditingSaved ? <Save size={17} /> : <BookmarkPlus size={17} />}
          <span>{isEditingSaved ? 'تحديث المنتج المحفوظ' : 'حفظ المنتج في السجل'}</span>
        </button>

        <button
          type="button"
          className="btn btn-secondary"
          disabled={!hasValidResult}
          onClick={onCopyWhatsApp}
        >
          <Copy size={17} />
          <span>نسخ ملخص التسعير (واتساب)</span>
        </button>
      </div>
    </section>
  );
}
