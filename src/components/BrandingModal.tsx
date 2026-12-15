import { useEffect, useState } from 'react';
import { Lock, RotateCcw, Save, X } from 'lucide-react';
import {
  ACCENT_PRESETS,
  CURRENCY_LIST,
  DEFAULT_STORE_SETTINGS,
  STORE_LOGO_SYMBOLS,
  VAT_PRESETS,
} from '../constants/currencies';
import type { CurrencyCode, StoreSettings } from '../types/pricing';
import { NumericInput } from './NumericInput';

interface BrandingModalProps {
  isOpen: boolean;
  settings: StoreSettings;
  isDemo?: boolean;
  onClose: () => void;
  onSave: (next: StoreSettings) => void;
}

export function BrandingModal({
  isOpen,
  settings,
  isDemo = false,
  onClose,
  onSave,
}: BrandingModalProps) {
  const [draft, setDraft] = useState<StoreSettings>(settings);

  useEffect(() => {
    if (isOpen) {
      setDraft(settings);
    }
  }, [isOpen, settings]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...draft,
      storeName: draft.storeName.trim() || DEFAULT_STORE_SETTINGS.storeName,
      storeTagline: draft.storeTagline.trim() || DEFAULT_STORE_SETTINGS.storeTagline,
      storeLogo: draft.storeLogo.trim() || DEFAULT_STORE_SETTINGS.storeLogo,
    });
    onClose();
  };

  return (
    <div className="modal-backdrop no-print" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="card-header">
          <div>
            <h2 className="card-title">إعدادات هوية المتجر (White-Label)</h2>
            <p className="card-subtitle">
              خصّص اسم المتجر والشعار والعملة لتظهر الأداة كنظام خاص لمتجرك أو لعميلك
            </p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="إغلاق"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {isDemo ? (
            <div className="demo-lock-notice">
              <Lock size={17} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                في نسخة العرض التجريبية يمكنك تجربة تغيير <strong>العملة</strong> و<strong>الضريبة الافتراضية</strong> و<strong>لون الهوية</strong>. تخصيص اسم المتجر والشعار (White-Label) متاح عند طلب النسخة الكاملة باسم متجرك.
              </span>
            </div>
          ) : null}

          <div className="fields-grid-2">
            <div className="field-group full-span">
              <label className="field-label" htmlFor="store-name-input">
                <span>اسم المتجر</span>
                {isDemo ? <span className="field-hint">متاح بالنسخة الكاملة</span> : null}
              </label>
              <input
                id="store-name-input"
                type="text"
                className="input-control"
                disabled={isDemo}
                value={draft.storeName}
                onChange={(e) => setDraft({ ...draft, storeName: e.target.value })}
                placeholder="مثال: متجر النخبة للإلكترونيات"
              />
            </div>

            <div className="field-group full-span">
              <label className="field-label" htmlFor="store-tagline-input">
                <span>وصف قصير تحت الاسم</span>
                {isDemo ? <span className="field-hint">متاح بالنسخة الكاملة</span> : null}
              </label>
              <input
                id="store-tagline-input"
                type="text"
                className="input-control"
                disabled={isDemo}
                value={draft.storeTagline}
                onChange={(e) => setDraft({ ...draft, storeTagline: e.target.value })}
                placeholder="لوحة تسعير ذكية وحساب صافي الأرباح"
              />
            </div>

            <div className="field-group full-span">
              <label className="field-label" htmlFor="store-logo-input">
                <span>شعار المتجر (رمز أو حرفين نصيين)</span>
                {isDemo ? <span className="field-hint">متاح بالنسخة الكاملة</span> : null}
              </label>
              <input
                id="store-logo-input"
                type="text"
                className="input-control"
                maxLength={6}
                disabled={isDemo}
                value={draft.storeLogo}
                onChange={(e) => setDraft({ ...draft, storeLogo: e.target.value })}
                placeholder="🛍️ أو اسم مختصر"
              />
              <div className="logo-picker-grid" style={{ marginTop: 6 }}>
                {STORE_LOGO_SYMBOLS.map((symbol) => (
                  <button
                    key={symbol}
                    type="button"
                    disabled={isDemo}
                    className={`logo-option ${draft.storeLogo === symbol ? 'active' : ''}`}
                    onClick={() => setDraft({ ...draft, storeLogo: symbol })}
                  >
                    {symbol}
                  </button>
                ))}
              </div>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="store-currency-select">
                العملة الافتراضية
              </label>
              <select
                id="store-currency-select"
                className="select-control"
                value={draft.currency}
                onChange={(e) =>
                  setDraft({ ...draft, currency: e.target.value as CurrencyCode })
                }
              >
                {CURRENCY_LIST.map((cur) => (
                  <option key={cur.code} value={cur.code}>
                    {cur.code} — {cur.nameAr} ({cur.symbol})
                  </option>
                ))}
              </select>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="store-vat-input">
                ضريبة القيمة المضافة الافتراضية
              </label>
              <NumericInput
                id="store-vat-input"
                value={draft.defaultVatPercent}
                suffix="%"
                max={95}
                decimals={2}
                onChange={(val) => setDraft({ ...draft, defaultVatPercent: val })}
              />
              <div className="chips-row">
                {VAT_PRESETS.map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    className={`chip ${draft.defaultVatPercent === preset.value ? 'active' : ''}`}
                    onClick={() => setDraft({ ...draft, defaultVatPercent: preset.value })}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="field-group full-span">
              <span className="field-label">لون الهوية التجارية</span>
              <div className="accent-picker-grid">
                {ACCENT_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className={`accent-option ${draft.accent === preset.id ? 'active' : ''}`}
                    onClick={() => setDraft({ ...draft, accent: preset.id })}
                  >
                    <span
                      className="accent-swatch"
                      style={{ backgroundColor: preset.swatch }}
                    />
                    <span>{preset.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 10,
              marginTop: 22,
              flexWrap: 'wrap',
            }}
          >
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setDraft(DEFAULT_STORE_SETTINGS)}
            >
              <RotateCcw size={15} />
              <span>استعادة الافتراضي</span>
            </button>

            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                إلغاء
              </button>
              <button type="submit" className="btn btn-primary">
                <Save size={16} />
                <span>{isDemo ? 'تطبيق إعدادات المعاينة' : 'حفظ الهوية'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
