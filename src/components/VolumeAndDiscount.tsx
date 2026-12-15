import { AlertCircle, CheckCircle2, Layers, Percent, ShieldAlert } from 'lucide-react';
import { DISCOUNT_PRESETS, ORDER_QUANTITY_PRESETS } from '../constants/currencies';
import type { CurrencyCode, PricingInputs, PricingResult } from '../types/pricing';
import { formatCurrency, formatPercent } from '../utils/formatters';
import { calculateDiscountScenario, calculateVolumeSummary } from '../utils/pricingEngine';
import { NumericInput } from './NumericInput';

interface VolumeAndDiscountProps {
  inputs: PricingInputs;
  result: PricingResult;
  currency: CurrencyCode;
  orderQuantity: number;
  discountPercent: number;
  onOrderQuantityChange: (qty: number) => void;
  onDiscountPercentChange: (pct: number) => void;
}

const QUICK_VOLUME_TIERS = [10, 50, 100] as const;
const QUICK_DISCOUNT_TIERS = [10, 15, 20] as const;

export function VolumeAndDiscount({
  inputs,
  result,
  currency,
  orderQuantity,
  discountPercent,
  onOrderQuantityChange,
  onDiscountPercentChange,
}: VolumeAndDiscountProps) {
  const hasValidResult = !result.isEmpty && result.error === 'NONE';
  const volume = calculateVolumeSummary(result, orderQuantity);
  const activeDiscount = calculateDiscountScenario(inputs, result, discountPercent, orderQuantity);

  const discountComparisonValues = QUICK_DISCOUNT_TIERS.includes(
    discountPercent as (typeof QUICK_DISCOUNT_TIERS)[number],
  )
    ? [...QUICK_DISCOUNT_TIERS]
    : [...QUICK_DISCOUNT_TIERS, discountPercent];

  return (
    <section className="section-grid-2 no-print" aria-label="حاسبة الطلبات ومحاكاة الخصم">
      {/* Card 1: Volume & Orders Profit Calculator */}
      <div className="card">
        <div className="card-header">
          <div className="card-title-group">
            <div className="card-icon">
              <Layers size={19} />
            </div>
            <div>
              <h2 className="card-title">حاسبة الطلبات والكميات</h2>
              <p className="card-subtitle">توقّع إجمالي المبيعات والأرباح حسب عدد الطلبات</p>
            </div>
          </div>
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="order-quantity-input">
            عدد الطلبات / القطع المستهدف
          </label>
          <NumericInput
            id="order-quantity-input"
            value={orderQuantity}
            min={1}
            max={1000000}
            decimals={0}
            suffix="طلب"
            onChange={(val) => onOrderQuantityChange(Math.max(1, Math.floor(val || 1)))}
          />
          <div className="chips-row">
            {ORDER_QUANTITY_PRESETS.map((qty) => (
              <button
                key={qty}
                type="button"
                className={`chip ${orderQuantity === qty ? 'active' : ''}`}
                onClick={() => onOrderQuantityChange(qty)}
              >
                {qty} طلب
              </button>
            ))}
          </div>
        </div>

        <div className="summary-mini-grid">
          <div className="mini-stat highlight">
            <div className="mini-stat-label">إجمالي صافي الربح ({volume.quantity} طلب)</div>
            <div className="mini-stat-value tabular">
              {formatCurrency(volume.totalNetProfit, currency)}
            </div>
          </div>

          <div className="mini-stat">
            <div className="mini-stat-label">إجمالي المبيعات (الإيرادات)</div>
            <div className="mini-stat-value tabular">
              {formatCurrency(volume.totalRevenue, currency)}
            </div>
          </div>

          <div className="mini-stat">
            <div className="mini-stat-label">إجمالي التكاليف والرسوم والضريبة</div>
            <div className="mini-stat-value tabular">
              {formatCurrency(volume.totalCostsAndFees, currency)}
            </div>
          </div>

          <div className="mini-stat">
            <div className="mini-stat-label">إجمالي الضريبة المحصلة</div>
            <div className="mini-stat-value tabular">
              {formatCurrency(volume.totalVat, currency)}
            </div>
          </div>
        </div>

        <div style={{ marginTop: 14 }}>
          <span className="field-hint">مقارنة سريعة لصافي الربح حسب حجم الطلبات:</span>
          <div className="tier-strip">
            {QUICK_VOLUME_TIERS.map((tierQty) => {
              const tier = calculateVolumeSummary(result, tierQty);
              return (
                <div key={tierQty} className="tier-box">
                  <div className="tier-box-qty">{tierQty} طلب</div>
                  <div
                    className="tier-box-val tabular"
                    style={{
                      color: tier.totalNetProfit < 0 ? 'var(--danger)' : 'var(--success)',
                    }}
                  >
                    {formatCurrency(tier.totalNetProfit, currency)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Card 2: Discount & Offers Simulator */}
      <div className="card">
        <div className="card-header">
          <div className="card-title-group">
            <div className="card-icon">
              <Percent size={19} />
            </div>
            <div>
              <h2 className="card-title">محاكي سيناريوهات الخصم والعروض</h2>
              <p className="card-subtitle">اختبر أثر الخصومات وتأكد من بقاء الربح موجباً</p>
            </div>
          </div>
        </div>

        <div className="field-group">
          <div className="field-label">
            <label htmlFor="discount-percent-input">نسبة الخصم الترويجي (%)</label>
            <span className="field-hint">
              أقصى خصم آمن:{' '}
              <strong className="tabular">{formatPercent(result.maxSafeDiscountPercent, 1)}</strong>
            </span>
          </div>

          <div className="discount-slider-row">
            <input
              type="range"
              min={0}
              max={70}
              step={1}
              value={Math.min(70, discountPercent)}
              onChange={(e) => onDiscountPercentChange(Number(e.target.value))}
              className="range-slider"
              aria-label="شريط نسبة الخصم"
            />
            <NumericInput
              id="discount-percent-input"
              value={discountPercent}
              min={0}
              max={95}
              decimals={1}
              suffix="%"
              onChange={(val) => onDiscountPercentChange(Math.min(95, Math.max(0, val)))}
            />
          </div>

          <div className="chips-row">
            {DISCOUNT_PRESETS.map((pct) => (
              <button
                key={pct}
                type="button"
                className={`chip ${discountPercent === pct ? 'active' : ''}`}
                onClick={() => onDiscountPercentChange(pct)}
              >
                خصم {pct}%
              </button>
            ))}
          </div>
        </div>

        {hasValidResult ? (
          <>
            <div className={`discount-verdict-card status-${activeDiscount.status}`}>
              <div className="discount-verdict-header">
                <span className="discount-verdict-title">
                  {activeDiscount.status === 'loss' ? (
                    <ShieldAlert size={17} />
                  ) : activeDiscount.status === 'thin' ? (
                    <AlertCircle size={17} />
                  ) : (
                    <CheckCircle2 size={17} />
                  )}
                  <span>
                    {activeDiscount.status === 'loss'
                      ? `تحذير: خصم ${formatPercent(activeDiscount.discountPercent, 1)} يسبب خسارة!`
                      : activeDiscount.status === 'thin'
                        ? `خصم ${formatPercent(activeDiscount.discountPercent, 1)} يترك هامشاً ضعيفاً`
                        : `خصم ${formatPercent(activeDiscount.discountPercent, 1)} ما زال مربحاً`}
                  </span>
                </span>

                <span className={`status-pill ${activeDiscount.status}`}>
                  {activeDiscount.status === 'loss'
                    ? 'خسارة'
                    : activeDiscount.status === 'thin'
                      ? 'هامش ضعيف'
                      : 'مربح'}
                </span>
              </div>

              <div className="fields-grid-2" style={{ gap: 8 }}>
                <div>
                  <span className="field-hint">سعر البيع بعد الخصم: </span>
                  <strong className="tabular">
                    {formatCurrency(activeDiscount.discountedPrice, currency)}
                  </strong>
                </div>
                <div>
                  <span className="field-hint">صافي الربح للقطعة: </span>
                  <strong className="tabular">
                    {formatCurrency(activeDiscount.netProfit, currency)}
                  </strong>
                </div>
                <div>
                  <span className="field-hint">هامش الربح المتبقي: </span>
                  <strong className="tabular">
                    {formatPercent(activeDiscount.netMarginPercent, 1)}
                  </strong>
                </div>
                <div>
                  <span className="field-hint">ربح {volume.quantity} طلب بالعرض: </span>
                  <strong className="tabular">
                    {formatCurrency(activeDiscount.totalProfitForOrder, currency)}
                  </strong>
                </div>
              </div>
            </div>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>الخصم</th>
                    <th>السعر بعد الخصم</th>
                    <th>صافي الربح / قطعة</th>
                    <th>الهامش</th>
                    <th>الحالة</th>
                  </tr>
                </thead>
                <tbody>
                  {discountComparisonValues.map((pct) => {
                    const row = calculateDiscountScenario(inputs, result, pct, orderQuantity);
                    return (
                      <tr key={pct}>
                        <td className="tabular">{formatPercent(pct, 0)}</td>
                        <td className="tabular">{formatCurrency(row.discountedPrice, currency)}</td>
                        <td
                          className="tabular"
                          style={{
                            fontWeight: 700,
                            color: row.netProfit < 0 ? 'var(--danger)' : 'var(--success)',
                          }}
                        >
                          {formatCurrency(row.netProfit, currency)}
                        </td>
                        <td className="tabular">{formatPercent(row.netMarginPercent, 1)}</td>
                        <td>
                          <span className={`status-pill ${row.status}`}>
                            {row.status === 'loss'
                              ? 'خسارة'
                              : row.status === 'thin'
                                ? 'ضعيف'
                                : 'مربح'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <div className="empty-state" style={{ marginTop: 14 }}>
            أدخل تكاليف المنتج أولاً لمحاكاة أثر الخصومات ومعرفة أقصى نسبة خصم آمنة قبل الخسارة.
          </div>
        )}
      </div>
    </section>
  );
}
