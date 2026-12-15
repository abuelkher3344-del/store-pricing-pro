import { CURRENCIES } from '../constants/currencies';
import type { AppEdition, PricingInputs, PricingResult, SavedProduct, StoreSettings } from '../types/pricing';
import { formatCurrency, formatMultiplier, formatPercent } from '../utils/formatters';
import { calculateDiscountScenario, calculatePricing, calculateVolumeSummary } from '../utils/pricingEngine';

interface PrintReportProps {
  edition: AppEdition;
  settings: StoreSettings;
  inputs: PricingInputs;
  result: PricingResult;
  orderQuantity: number;
  discountPercent: number;
  savedProducts: SavedProduct[];
}

export function PrintReport({
  edition,
  settings,
  inputs,
  result,
  orderQuantity,
  discountPercent,
  savedProducts,
}: PrintReportProps) {
  const currency = settings.currency;
  const currencyMeta = CURRENCIES[currency];
  const hasActive = !result.isEmpty && result.error === 'NONE';
  const volume = calculateVolumeSummary(result, orderQuantity);
  const discountTiers = [10, 15, 20];
  if (!discountTiers.includes(discountPercent) && discountPercent > 0) {
    discountTiers.push(discountPercent);
  }

  const savedRows = savedProducts.map((item) => {
    const res = calculatePricing(item.inputs);
    const vol = calculateVolumeSummary(res, item.orderQuantity);
    return { item, res, vol };
  });

  const totalSavedProfit = savedRows.reduce((acc, r) => acc + r.vol.totalNetProfit, 0);
  const extraFixed = inputs.packagingCost + inputs.marketingCost + inputs.otherFixedCost;

  return (
    <div className="print-only-report">
      <div className="print-header">
        <div className="print-brand">
          <span className="print-logo">{settings.storeLogo}</span>
          <div>
            <h1 className="print-title">{settings.storeName}</h1>
            <p className="print-subtitle">{settings.storeTagline}</p>
          </div>
        </div>
        <div className="print-meta">
          <div>
            {edition === 'demo'
              ? 'تقرير التسعير والأرباح (نسخة عرض تجريبية)'
              : 'تقرير التسعير والأرباح التجاري'}
          </div>
          <div>
            العملة: {currencyMeta.nameAr} ({currencyMeta.code})
          </div>
          <div>التاريخ: {new Date().toLocaleDateString('ar-SA')}</div>
        </div>
      </div>

      {hasActive ? (
        <>
          <div className="print-section">
            <h2>تسعير المنتج الحالي: {inputs.productName.trim() || 'منتج بدون اسم'}</h2>
            <div className="print-kpi-row">
              <div className="print-kpi-box">
                <span>السعر النهائي المقترح</span>
                <strong className="tabular">{formatCurrency(result.finalPrice, currency)}</strong>
              </div>
              <div className="print-kpi-box">
                <span>صافي الربح / قطعة</span>
                <strong className="tabular">{formatCurrency(result.netProfit, currency)}</strong>
              </div>
              <div className="print-kpi-box">
                <span>الهامش والمضاعف</span>
                <strong className="tabular">
                  {formatPercent(result.actualMarginPercent, 1)} (
                  {formatMultiplier(result.effectiveMultiplier)})
                </strong>
              </div>
              <div className="print-kpi-box">
                <span>نقطة التعادل / أقصى خصم</span>
                <strong className="tabular">
                  {formatCurrency(result.breakEvenPrice, currency)} /{' '}
                  {formatPercent(result.maxSafeDiscountPercent, 1)}
                </strong>
              </div>
            </div>

            <div className="print-inputs-grid">
              <div>
                تكلفة المنتج: <strong className="tabular">{formatCurrency(inputs.productCost, currency)}</strong>
              </div>
              <div>
                الشحن: <strong className="tabular">{formatCurrency(inputs.shippingCost, currency)}</strong>
              </div>
              <div>
                الضريبة (VAT): <strong className="tabular">{formatPercent(inputs.vatPercent, 1)}</strong>
              </div>
              <div>
                عمولة الدفع:{' '}
                <strong className="tabular">
                  {formatPercent(inputs.paymentFeePercent, 2)} + {formatCurrency(inputs.paymentFeeFixed, currency)}
                </strong>
              </div>
              <div>
                تكاليف إضافية ثابتة:{' '}
                <strong className="tabular">{formatCurrency(extraFixed, currency)}</strong>
              </div>
              <div>
                نسبة المرتجعات/الهالك:{' '}
                <strong className="tabular">{formatPercent(inputs.returnLossPercent, 1)}</strong>
              </div>
            </div>

            <table className="print-table">
              <thead>
                <tr>
                  <th>البند</th>
                  <th>القيمة ({currencyMeta.symbol})</th>
                  <th>النسبة من السعر</th>
                </tr>
              </thead>
              <tbody>
                {result.breakdown.map((item) => (
                  <tr key={item.key}>
                    <td>{item.label}</td>
                    <td className="tabular">{formatCurrency(item.amount, currency)}</td>
                    <td className="tabular">{formatPercent(item.percentOfPrice, 1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="print-section">
            <h2>توقع الكمية ({volume.quantity} طلب) وسيناريوهات الخصم</h2>
            <p className="print-summary-line">
              إجمالي المبيعات:{' '}
              <strong className="tabular">{formatCurrency(volume.totalRevenue, currency)}</strong> —
              إجمالي صافي الربح:{' '}
              <strong className="tabular">{formatCurrency(volume.totalNetProfit, currency)}</strong>
            </p>
            <table className="print-table">
              <thead>
                <tr>
                  <th>نسبة الخصم</th>
                  <th>السعر بعد الخصم</th>
                  <th>صافي الربح / قطعة</th>
                  <th>إجمالي ربح {volume.quantity} طلب</th>
                </tr>
              </thead>
              <tbody>
                {discountTiers.map((pct) => {
                  const sc = calculateDiscountScenario(inputs, result, pct, orderQuantity);
                  return (
                    <tr key={pct}>
                      <td className="tabular">{formatPercent(pct, 1)}</td>
                      <td className="tabular">{formatCurrency(sc.discountedPrice, currency)}</td>
                      <td className="tabular">{formatCurrency(sc.netProfit, currency)}</td>
                      <td className="tabular">{formatCurrency(sc.totalProfitForOrder, currency)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      ) : null}

      {savedRows.length > 0 ? (
        <div className="print-section">
          <h2>سجل المنتجات المحفوظة ({savedRows.length} منتج)</h2>
          <table className="print-table">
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
              {savedRows.map(({ item, res, vol }) => (
                <tr key={item.id}>
                  <td>{item.inputs.productName.trim() || 'منتج بدون اسم'}</td>
                  <td className="tabular">{formatCurrency(res.fixedCostsTotal, currency)}</td>
                  <td className="tabular">{formatCurrency(res.finalPrice, currency)}</td>
                  <td className="tabular">{formatCurrency(res.netProfit, currency)}</td>
                  <td className="tabular">{formatPercent(res.actualMarginPercent, 1)}</td>
                  <td className="tabular">{vol.quantity}</td>
                  <td className="tabular">{formatCurrency(vol.totalNetProfit, currency)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th colSpan={6}>إجمالي الأرباح المتوقعة لجميع المنتجات المحفوظة</th>
                <th className="tabular">{formatCurrency(totalSavedProfit, currency)}</th>
              </tr>
            </tfoot>
          </table>
        </div>
      ) : null}

      {!hasActive && savedRows.length === 0 ? (
        <div className="print-empty-note">
          لا توجد بيانات تسعير مدخلة أو منتجات محفوظة للطباعة حالياً. أدخل تكلفة المنتج أو استخدم زر
          &quot;تعبئة مثال تجريبي&quot; ثم اطبع التقرير.
        </div>
      ) : null}

      <div className="print-footer">
        {edition === 'demo'
          ? 'نسخة عرض تجريبية — للطلب باسم متجرك تواصل مع البائع | StorePricingPro'
          : `${settings.storeName} — تقرير التسعير والأرباح التجاري (StorePricingPro)`}
      </div>
    </div>
  );
}
