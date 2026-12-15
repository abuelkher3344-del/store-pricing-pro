import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Calculator,
  ChevronDown,
  ChevronUp,
  Eraser,
  Sparkles,
  X,
} from 'lucide-react';
import {
  CURRENCIES,
  MARGIN_PRESETS,
  MULTIPLIER_PRESETS,
  PAYMENT_GATEWAY_PRESETS,
  VAT_PRESETS,
} from '../constants/currencies';
import type { CurrencyCode, PricingInputs, PricingResult } from '../types/pricing';
import { formatCurrency, formatPercent } from '../utils/formatters';
import { marginToMultiplier, multiplierToMargin } from '../utils/pricingEngine';
import { NumericInput } from './NumericInput';

interface CalculatorFormProps {
  inputs: PricingInputs;
  result: PricingResult;
  currency: CurrencyCode;
  isEditingSaved: boolean;
  editingProductName: string;
  onChange: (next: PricingInputs) => void;
  onReset: () => void;
  onFillDemo: () => void;
  onCancelEdit: () => void;
}

export function CalculatorForm({
  inputs,
  result,
  currency,
  isEditingSaved,
  editingProductName,
  onChange,
  onReset,
  onFillDemo,
  onCancelEdit,
}: CalculatorFormProps) {
  const [extrasOpen, setExtrasOpen] = useState<boolean>(
    () =>
      inputs.packagingCost > 0 ||
      inputs.marketingCost > 0 ||
      inputs.otherFixedCost > 0 ||
      inputs.returnLossPercent > 0,
  );

  const currencySymbol = CURRENCIES[currency].symbol;

  const extraFixedSum = inputs.packagingCost + inputs.marketingCost + inputs.otherFixedCost;

  const updateWithSync = (partial: Partial<PricingInputs>) => {
    const merged: PricingInputs = { ...inputs, ...partial };
    if (merged.pricingMode === 'margin') {
      const syncedMult = marginToMultiplier(
        merged.targetMarginPercent,
        merged.vatPercent,
        merged.paymentFeePercent,
        merged.returnLossPercent,
      );
      if (syncedMult !== null) {
        merged.priceMultiplier = syncedMult;
      }
    } else {
      const syncedMargin = multiplierToMargin(
        merged.priceMultiplier,
        merged.vatPercent,
        merged.paymentFeePercent,
        merged.returnLossPercent,
      );
      if (syncedMargin !== null) {
        merged.targetMarginPercent = syncedMargin;
      }
    }
    onChange(merged);
  };

  const handleMarginChange = (marginPercent: number) => {
    const syncedMult = marginToMultiplier(
      marginPercent,
      inputs.vatPercent,
      inputs.paymentFeePercent,
      inputs.returnLossPercent,
    );
    onChange({
      ...inputs,
      pricingMode: 'margin',
      targetMarginPercent: marginPercent,
      priceMultiplier: syncedMult ?? inputs.priceMultiplier,
    });
  };

  const handleMultiplierChange = (multiplier: number) => {
    const syncedMargin = multiplierToMargin(
      multiplier,
      inputs.vatPercent,
      inputs.paymentFeePercent,
      inputs.returnLossPercent,
    );
    onChange({
      ...inputs,
      pricingMode: 'multiplier',
      priceMultiplier: multiplier,
      targetMarginPercent: syncedMargin ?? inputs.targetMarginPercent,
    });
  };

  return (
    <section className="card no-print" aria-label="مدخلات التسعير والتكاليف">
      <div className="card-header">
        <div className="card-title-group">
          <div className="card-icon">
            <Calculator size={19} />
          </div>
          <div>
            <h2 className="card-title">بيانات المنتج والتكاليف</h2>
            <p className="card-subtitle">أدخل التكاليف لتظهر النتيجة الفورية بدقة تجارية</p>
          </div>
        </div>

        <div className="card-actions">
          <button type="button" className="btn btn-secondary btn-sm" onClick={onFillDemo}>
            <Sparkles size={15} />
            <span>تعبئة مثال تجريبي</span>
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onReset}>
            <Eraser size={15} />
            <span>تصفير الحقول</span>
          </button>
        </div>
      </div>

      {isEditingSaved ? (
        <div className="edit-banner">
          <span>تعديل منتج محفوظ: {editingProductName || 'منتج بدون اسم'}</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onCancelEdit}>
            <X size={14} />
            <span>إلغاء التعديل</span>
          </button>
        </div>
      ) : null}

      {/* Section A: Basic Product & Shipping */}
      <div className="form-section form-section-first">
        <div className="section-label">
          <span>1. التكلفة الأساسية والشحن</span>
        </div>

        <div className="fields-grid-2">
          <div className="field-group full-span">
            <label className="field-label" htmlFor="product-name">
              اسم المنتج
              <span className="field-hint">اختياري — يظهر في السجل والتقارير</span>
            </label>
            <input
              id="product-name"
              type="text"
              className="input-control"
              value={inputs.productName}
              onChange={(e) => onChange({ ...inputs, productName: e.target.value })}
              placeholder="مثال: عطر عود فاخر 100 مل"
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="product-cost">
              تكلفة المنتج الأساسية
            </label>
            <NumericInput
              id="product-cost"
              value={inputs.productCost}
              suffix={currencySymbol}
              onChange={(val) => onChange({ ...inputs, productCost: val })}
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="shipping-cost">
              تكلفة الشحن
              <span className="field-hint">للعميل أو المورد</span>
            </label>
            <NumericInput
              id="shipping-cost"
              value={inputs.shippingCost}
              suffix={currencySymbol}
              onChange={(val) => onChange({ ...inputs, shippingCost: val })}
            />
          </div>
        </div>
      </div>

      {/* Section B: VAT & Payment Gateway */}
      <div className="form-section">
        <div className="section-label">
          <span>2. الضريبة وبوابة الدفع الإلكتروني</span>
        </div>

        <div className="fields-grid-2">
          <div className="field-group full-span">
            <label className="field-label" htmlFor="vat-percent">
              ضريبة القيمة المضافة (VAT %)
              <span className="field-hint">تُحتسب ضمن السعر النهائي</span>
            </label>
            <NumericInput
              id="vat-percent"
              value={inputs.vatPercent}
              suffix="%"
              max={95}
              decimals={2}
              onChange={(val) => updateWithSync({ vatPercent: val })}
            />
            <div className="chips-row">
              {VAT_PRESETS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  className={`chip ${inputs.vatPercent === preset.value ? 'active' : ''}`}
                  onClick={() => updateWithSync({ vatPercent: preset.value })}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="payment-fee-percent">
              عمولة بوابة الدفع (%)
            </label>
            <NumericInput
              id="payment-fee-percent"
              value={inputs.paymentFeePercent}
              suffix="%"
              max={95}
              decimals={2}
              onChange={(val) => updateWithSync({ paymentFeePercent: val })}
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="payment-fee-fixed">
              رسوم دفع ثابتة للطلب
            </label>
            <NumericInput
              id="payment-fee-fixed"
              value={inputs.paymentFeeFixed}
              suffix={currencySymbol}
              onChange={(val) => onChange({ ...inputs, paymentFeeFixed: val })}
            />
          </div>

          <div className="field-group full-span">
            <span className="field-hint">اختيار سريع لبوابات الدفع الشائعة:</span>
            <div className="chips-row" style={{ marginTop: 4 }}>
              {PAYMENT_GATEWAY_PRESETS.map((gw) => {
                const isActive =
                  inputs.paymentFeePercent === gw.percent && inputs.paymentFeeFixed === gw.fixed;
                return (
                  <button
                    key={gw.id}
                    type="button"
                    className={`chip ${isActive ? 'active' : ''}`}
                    onClick={() =>
                      updateWithSync({
                        paymentFeePercent: gw.percent,
                        paymentFeeFixed: gw.fixed,
                      })
                    }
                  >
                    {gw.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Section C: Target Margin & Multiplier (Auto-synced) */}
      <div className="form-section">
        <div className="section-label">
          <span>3. هامش الربح المطلوب والمضاعف السعري</span>
          <span className="field-hint">مزامنة تلقائية ثنائية الاتجاه</span>
        </div>

        <div className="sync-box">
          <div className="sync-pair">
            <div className="field-group">
              <label className="field-label" htmlFor="target-margin">
                <span>هامش الربح المطلوب (%)</span>
                {inputs.pricingMode === 'margin' ? (
                  <span className="driver-badge">الوضع النشط</span>
                ) : null}
              </label>
              <NumericInput
                id="target-margin"
                value={inputs.targetMarginPercent}
                suffix="%"
                allowNegative
                decimals={2}
                className={inputs.pricingMode === 'margin' ? 'is-active-driver' : ''}
                onChange={handleMarginChange}
              />
            </div>

            <div className="sync-indicator" title="تتزامن القيمتان تلقائياً">
              <ArrowLeftRight size={18} />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="price-multiplier">
                <span>المضاعف السعري (x)</span>
                {inputs.pricingMode === 'multiplier' ? (
                  <span className="driver-badge">الوضع النشط</span>
                ) : null}
              </label>
              <NumericInput
                id="price-multiplier"
                value={inputs.priceMultiplier}
                suffix="x"
                min={0.1}
                max={100}
                decimals={3}
                className={inputs.pricingMode === 'multiplier' ? 'is-active-driver' : ''}
                onChange={handleMultiplierChange}
              />
            </div>
          </div>

          <div className="fields-grid-2" style={{ marginTop: 10 }}>
            <div>
              <span className="field-hint">هوامش سريعة:</span>
              <div className="chips-row">
                {MARGIN_PRESETS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    className={`chip ${
                      inputs.pricingMode === 'margin' &&
                      Math.abs(inputs.targetMarginPercent - m) < 0.05
                        ? 'active'
                        : ''
                    }`}
                    onClick={() => handleMarginChange(m)}
                  >
                    {m}%
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="field-hint">مضاعفات سريعة:</span>
              <div className="chips-row">
                {MULTIPLIER_PRESETS.map((x) => (
                  <button
                    key={x}
                    type="button"
                    className={`chip ${
                      inputs.pricingMode === 'multiplier' &&
                      Math.abs(inputs.priceMultiplier - x) < 0.01
                        ? 'active'
                        : ''
                    }`}
                    onClick={() => handleMultiplierChange(x)}
                  >
                    {x}x
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {result.error === 'VARIABLE_RATE_EXCEEDED' ? (
          <div className="alert alert-danger" role="alert">
            <AlertTriangle size={18} style={{ flexShrink: 0 }} />
            <span>
              مجموع النسب المتغيرة (الضريبة + عمولة الدفع + المرتجعات) وصل إلى 100% أو أكثر؛
              يرجى تقليل النسب لتتمكن الأداة من التسعير.
            </span>
          </div>
        ) : null}

        {result.error === 'MARGIN_EXCEEDS_LIMIT' ? (
          <div className="alert alert-danger" role="alert">
            <AlertTriangle size={18} style={{ flexShrink: 0 }} />
            <span>
              هامش الربح المطلوب يتجاوز الحد الأقصى الممكن بعد خصم الضريبة وعمولة الدفع. الحد
              الأقصى المتاح حالياً أقل من{' '}
              <strong className="tabular">{formatPercent(result.maxAllowedMarginPercent, 1)}</strong>.
            </span>
          </div>
        ) : null}
      </div>

      {/* Section D: Optional Extra Costs */}
      <div className="form-section">
        <button
          type="button"
          className="accordion-trigger"
          onClick={() => setExtrasOpen((prev) => !prev)}
          aria-expanded={extrasOpen}
        >
          <span>4. تكاليف إضافية اختيارية (تغليف، إعلانات، مرتجعات)</span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            {extraFixedSum > 0 || inputs.returnLossPercent > 0 ? (
              <span className="accordion-badge">
                {extraFixedSum > 0 ? formatCurrency(extraFixedSum, currency) : ''}
                {extraFixedSum > 0 && inputs.returnLossPercent > 0 ? ' + ' : ''}
                {inputs.returnLossPercent > 0 ? `${inputs.returnLossPercent}% هالك` : ''}
              </span>
            ) : (
              <span className="field-hint">اختياري</span>
            )}
            {extrasOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </span>
        </button>

        {extrasOpen ? (
          <div className="fields-grid-2" style={{ marginTop: 12 }}>
            <div className="field-group">
              <label className="field-label" htmlFor="packaging-cost">
                تكلفة التغليف للقطعة
              </label>
              <NumericInput
                id="packaging-cost"
                value={inputs.packagingCost}
                suffix={currencySymbol}
                onChange={(val) => onChange({ ...inputs, packagingCost: val })}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="marketing-cost">
                تكلفة التسويق / الإعلانات للقطعة
              </label>
              <NumericInput
                id="marketing-cost"
                value={inputs.marketingCost}
                suffix={currencySymbol}
                onChange={(val) => onChange({ ...inputs, marketingCost: val })}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="other-fixed-cost">
                مصاريف ثابتة أخرى
              </label>
              <NumericInput
                id="other-fixed-cost"
                value={inputs.otherFixedCost}
                suffix={currencySymbol}
                onChange={(val) => onChange({ ...inputs, otherFixedCost: val })}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="return-loss-percent">
                نسبة المرتجعات / الهالك (%)
              </label>
              <NumericInput
                id="return-loss-percent"
                value={inputs.returnLossPercent}
                suffix="%"
                max={80}
                decimals={2}
                onChange={(val) => updateWithSync({ returnLossPercent: val })}
              />
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
