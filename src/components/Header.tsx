import { FileDown, Moon, Palette, Presentation, Printer, Sun } from 'lucide-react';
import { CURRENCIES } from '../constants/currencies';
import type { StoreSettings, ThemeMode } from '../types/pricing';

interface HeaderProps {
  settings: StoreSettings;
  theme: ThemeMode;
  isDemo?: boolean;
  isPromoMode?: boolean;
  isExportingPdf?: boolean;
  onToggleTheme: () => void;
  onTogglePromoMode: () => void;
  onOpenBranding: () => void;
  onDownloadPdf: () => void;
  onPrintReport: () => void;
}

export function Header({
  settings,
  theme,
  isDemo = false,
  isPromoMode = false,
  isExportingPdf = false,
  onToggleTheme,
  onTogglePromoMode,
  onOpenBranding,
  onDownloadPdf,
  onPrintReport,
}: HeaderProps) {
  const currencyMeta = CURRENCIES[settings.currency];

  return (
    <header className="app-header no-print">
      <div className="header-inner">
        <div className="brand-group">
          <div className="brand-logo-badge" aria-hidden="true">
            {settings.storeLogo}
          </div>
          <div className="brand-text">
            <div className="brand-title-row">
              <h1 className="brand-title">{settings.storeName}</h1>
              <span className="brand-app-tag">
                {isDemo ? 'StorePricingPro • عرض تجريبي' : 'StorePricingPro'}
              </span>
            </div>
            <p className="brand-subtitle">
              {settings.storeTagline || 'حاسبة أسعار وأرباح المتاجر'}
            </p>
          </div>
        </div>

        <div className="header-actions">
          <span className="currency-pill" title="العملة الافتراضية للمتجر">
            <span>العملة:</span>
            <strong className="tabular">
              <bdi>{currencyMeta.code}</bdi> ({currencyMeta.symbol})
            </strong>
          </span>

          <button
            type="button"
            className={`btn btn-promo btn-sm ${isPromoMode ? 'active' : ''}`}
            onClick={onTogglePromoMode}
            aria-pressed={isPromoMode}
            title={
              isPromoMode
                ? 'إنهاء وضع العرض الترويجي'
                : 'تشغيل وضع العرض الترويجي ببيانات منتج جاهزة'
            }
          >
            <Presentation size={16} />
            <span>{isPromoMode ? 'إنهاء العرض' : 'عرض ترويجي'}</span>
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onOpenBranding}
          >
            <Palette size={16} />
            <span>هوية المتجر</span>
          </button>

          <button
            type="button"
            className={`btn btn-primary btn-sm ${isPromoMode ? 'btn-pdf-highlight' : ''}`}
            disabled={isExportingPdf}
            onClick={onDownloadPdf}
            title="توليد وتحميل تقرير التسعير كملف PDF مباشرة"
          >
            <FileDown size={16} />
            <span>{isExportingPdf ? 'جاري التجهيز...' : 'تحميل PDF'}</span>
          </button>

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onPrintReport}
            title="طباعة تقرير التسعير"
          >
            <Printer size={16} />
            <span>طباعة</span>
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن'}
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            <span>{theme === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
