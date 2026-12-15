import { CURRENCIES } from '../constants/currencies';
import type {
  AppEdition,
  DiscountScenario,
  PricingInputs,
  PricingResult,
  SavedProduct,
  StoreSettings,
} from '../types/pricing';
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

function getDiscountStatusInfo(status: DiscountScenario['status']): {
  label: string;
  className: string;
} {
  if (status === 'loss') {
    return { label: 'خسارة', className: 'print-status-loss' };
  }
  if (status === 'thin') {
    return { label: 'هامش ضعيف', className: 'print-status-thin' };
  }
  return { label: 'مربح', className: 'print-status-good' };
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
  discountTiers.sort((a, b) => a - b);

  const savedRows = savedProducts.map((item) => {
    const res = calculatePricing(item.inputs);
    const vol = calculateVolumeSummary(res, item.orderQuantity);
    return { item, res, vol };
  });

  const totalSavedProfit = savedRows.reduce((acc, r) => acc + r.vol.totalNetProfit, 0);
  const extraFixed = inputs.packagingCost + inputs.marketingCost + inputs.otherFixedCost;

  return (
    <div className="print-only-report">
      <table className="print-header-table">
        <tbody>
          <tr>
            <td className="print-brand-cell">
              <span className="print-logo">{settings.storeLogo}</span>
              <h1 className="print-title">{settings.storeName}</h1>
              <p className="print-subtitle">{settings.storeTagline}</p>
            </td>
            <td className="print-meta">
              <div>
                {edition === 'demo'
                  ? 'تقرير التسعير والأرباح (نسخة عرض تجريبية)'
                  : 'تقرير التسعير والأرباح التجاري'}
              </div>
              <div>
                العملة: {currencyMeta.nameAr} ({currencyMeta.code})
              </div>
              <div>
                التاريخ:{' '}
                <bdi dir="ltr" className="print-num">
                  {new Date().toLocaleDateString('ar-SA')}
                </bdi>
              </div>
            </td>
          </tr>
        </tbody>
      </table>

      {hasActive ? (
        <>
          <div className="print-section">
            <h2>تسعير المنتج الحالي: {inputs.productName.trim() || 'منتج بدون اسم'}</h2>

            <table className="print-kpi-table">
              <tbody>
                <tr>
                  <td>
                    <span className="print-kpi-label">السعر النهائي المقترح</span>
                    <strong className="print-kpi-val">
                      <bdi dir="ltr" className="print-num">
                        {formatCurrency(result.finalPrice, currency)}
                      </bdi>
                    </strong>
                    {inputs.vatPercent > 0 ? (
                      <span className="print-kpi-sub">
                        قبل الضريبة:{' '}
                        <bdi dir="ltr" className="print-num">
                          {formatCurrency(result.priceBeforeVat, currency)}
                        </bdi>
                      </span>
                    ) : null}
                  </td>
                  <td>
                    <span className="print-kpi-label">صافي الربح / قطعة</span>
                    <strong
                      className={`print-kpi-val ${
                        result.netProfit < 0 ? 'print-text-danger' : 'print-text-success'
                      }`}
                    >
                      <bdi dir="ltr" className="print-num">
                        {formatCurrency(result.netProfit, currency)}
                      </bdi>
                    </strong>
                    <span className="print-kpi-sub">
                      العائد (ROI):{' '}
                      <bdi dir="ltr" className="print-num">
                        {formatPercent(result.roiPercent, 1)}
                      </bdi>
                    </span>
                  </td>
                  <td>
                    <span className="print-kpi-label">الهامش والمضاعف</span>
                    <strong className="print-kpi-val">
                      <bdi dir="ltr" className="print-num">
                        {formatPercent(result.actualMarginPercent, 1)}
                      </bdi>{' '}
                      (
                      <bdi dir="ltr" className="print-num">
                        {formatMultiplier(result.effectiveMultiplier)}
                      </bdi>
                      )
                    </strong>
                    <span className="print-kpi-sub">
                      إجمالي الثابت:{' '}
                      <bdi dir="ltr" className="print-num">
                        {formatCurrency(result.fixedCostsTotal, currency)}
                      </bdi>
                    </span>
                  </td>
                  <td>
                    <span className="print-kpi-label">نقطة التعادل / أقصى خصم</span>
                    <strong className="print-kpi-val">
                      <bdi dir="ltr" className="print-num">
                        {formatCurrency(result.breakEvenPrice, currency)}
                      </bdi>{' '}
                      /{' '}
                      <bdi dir="ltr" className="print-num">
                        {formatPercent(result.maxSafeDiscountPercent, 1)}
                      </bdi>
                    </strong>
                    <span className="print-kpi-sub">
                      الضريبة:{' '}
                      <bdi dir="ltr" className="print-num">
                        {formatPercent(inputs.vatPercent, 1)}
                      </bdi>
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>

            <table className="print-inputs-table">
              <tbody>
                <tr>
                  <td>
                    تكلفة المنتج:{' '}
                    <strong>
                      <bdi dir="ltr" className="print-num">
                        {formatCurrency(inputs.productCost, currency)}
                      </bdi>
                    </strong>
                  </td>
                  <td>
                    الشحن:{' '}
                    <strong>
                      <bdi dir="ltr" className="print-num">
                        {formatCurrency(inputs.shippingCost, currency)}
                      </bdi>
                    </strong>
                  </td>
                  <td>
                    الضريبة (VAT):{' '}
                    <strong>
                      <bdi dir="ltr" className="print-num">
                        {formatPercent(inputs.vatPercent, 1)}
                      </bdi>
                    </strong>
                  </td>
                </tr>
                <tr>
                  <td>
                    عمولة الدفع:{' '}
                    <strong>
                      <bdi dir="ltr" className="print-num">
                        {formatPercent(inputs.paymentFeePercent, 2)}
                      </bdi>{' '}
                      +{' '}
                      <bdi dir="ltr" className="print-num">
                        {formatCurrency(inputs.paymentFeeFixed, currency)}
                      </bdi>
                    </strong>
                  </td>
                  <td>
                    تكاليف إضافية ثابتة:{' '}
                    <strong>
                      <bdi dir="ltr" className="print-num">
                        {formatCurrency(extraFixed, currency)}
                      </bdi>
                    </strong>
                  </td>
                  <td>
                    نسبة المرتجعات/الهالك:{' '}
                    <strong>
                      <bdi dir="ltr" className="print-num">
                        {formatPercent(inputs.returnLossPercent, 1)}
                      </bdi>
                    </strong>
                  </td>
                </tr>
              </tbody>
            </table>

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
                    <td>
                      <bdi dir="ltr" className="print-num">
                        {formatCurrency(item.amount, currency)}
                      </bdi>
                    </td>
                    <td>
                      <bdi dir="ltr" className="print-num">
                        {formatPercent(item.percentOfPrice, 1)}
                      </bdi>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="print-section">
            <h2>
              توقع الكمية (
              <bdi dir="ltr" className="print-num">
                {volume.quantity}
              </bdi>{' '}
              طلب) وسيناريوهات الخصم
            </h2>

            <table className="print-volume-summary">
              <tbody>
                <tr>
                  <td>
                    إجمالي المبيعات:{' '}
                    <strong>
                      <bdi dir="ltr" className="print-num">
                        {formatCurrency(volume.totalRevenue, currency)}
                      </bdi>
                    </strong>
                  </td>
                  <td>
                    التكاليف والرسوم والضريبة:{' '}
                    <strong>
                      <bdi dir="ltr" className="print-num">
                        {formatCurrency(volume.totalCostsAndFees, currency)}
                      </bdi>
                    </strong>
                  </td>
                  <td>
                    إجمالي الضريبة:{' '}
                    <strong>
                      <bdi dir="ltr" className="print-num">
                        {formatCurrency(volume.totalVat, currency)}
                      </bdi>
                    </strong>
                  </td>
                  <td>
                    إجمالي صافي الربح:{' '}
                    <strong
                      className={
                        volume.totalNetProfit < 0 ? 'print-text-danger' : 'print-text-success'
                      }
                    >
                      <bdi dir="ltr" className="print-num">
                        {formatCurrency(volume.totalNetProfit, currency)}
                      </bdi>
                    </strong>
                  </td>
                </tr>
              </tbody>
            </table>

            <table className="print-table">
              <thead>
                <tr>
                  <th>نسبة الخصم</th>
                  <th>السعر بعد الخصم</th>
                  <th>صافي الربح / قطعة</th>
                  <th>الهامش المتبقي</th>
                  <th>
                    إجمالي ربح{' '}
                    <bdi dir="ltr" className="print-num">
                      {volume.quantity}
                    </bdi>{' '}
                    طلب
                  </th>
                  <th>الحالة</th>
                </tr>
              </thead>
              <tbody>
                {discountTiers.map((pct) => {
                  const sc = calculateDiscountScenario(inputs, result, pct, orderQuantity);
                  const badge = getDiscountStatusInfo(sc.status);
                  return (
                    <tr key={pct}>
                      <td>
                        <bdi dir="ltr" className="print-num">
                          {formatPercent(pct, 1)}
                        </bdi>
                      </td>
                      <td>
                        <bdi dir="ltr" className="print-num">
                          {formatCurrency(sc.discountedPrice, currency)}
                        </bdi>
                      </td>
                      <td className={sc.netProfit < 0 ? 'print-text-danger' : undefined}>
                        <bdi dir="ltr" className="print-num">
                          {formatCurrency(sc.netProfit, currency)}
                        </bdi>
                      </td>
                      <td>
                        <bdi dir="ltr" className="print-num">
                          {formatPercent(sc.netMarginPercent, 1)}
                        </bdi>
                      </td>
                      <td>
                        <bdi dir="ltr" className="print-num">
                          {formatCurrency(sc.totalProfitForOrder, currency)}
                        </bdi>
                      </td>
                      <td>
                        <span className={`print-status-badge ${badge.className}`}>
                          {badge.label}
                        </span>
                      </td>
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
          <h2>
            سجل المنتجات المحفوظة (
            <bdi dir="ltr" className="print-num">
              {savedRows.length}
            </bdi>{' '}
            منتج)
          </h2>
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
                  <td>
                    <strong>{item.inputs.productName.trim() || 'منتج بدون اسم'}</strong>
                  </td>
                  <td>
                    <bdi dir="ltr" className="print-num">
                      {formatCurrency(res.fixedCostsTotal, currency)}
                    </bdi>
                  </td>
                  <td>
                    <bdi dir="ltr" className="print-num">
                      {formatCurrency(res.finalPrice, currency)}
                    </bdi>
                  </td>
                  <td
                    className={
                      res.netProfit < 0 ? 'print-text-danger' : 'print-text-success'
                    }
                  >
                    <bdi dir="ltr" className="print-num">
                      {formatCurrency(res.netProfit, currency)}
                    </bdi>
                  </td>
                  <td>
                    <bdi dir="ltr" className="print-num">
                      {formatPercent(res.actualMarginPercent, 1)}
                    </bdi>
                  </td>
                  <td>
                    <bdi dir="ltr" className="print-num">
                      {vol.quantity}
                    </bdi>
                  </td>
                  <td>
                    <strong>
                      <bdi dir="ltr" className="print-num">
                        {formatCurrency(vol.totalNetProfit, currency)}
                      </bdi>
                    </strong>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th colSpan={6}>إجمالي الأرباح المتوقعة لجميع المنتجات المحفوظة</th>
                <th>
                  <bdi dir="ltr" className="print-num">
                    {formatCurrency(totalSavedProfit, currency)}
                  </bdi>
                </th>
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
