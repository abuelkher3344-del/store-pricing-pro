import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FileDown, Moon, Presentation, Sun, X } from 'lucide-react';
import { BrandingModal } from './components/BrandingModal';
import { CalculatorForm } from './components/CalculatorForm';
import { Header } from './components/Header';
import { PrintReport } from './components/PrintReport';
import { ResultsPanel } from './components/ResultsPanel';
import { SavedProducts } from './components/SavedProducts';
import { Toast } from './components/Toast';
import { VolumeAndDiscount } from './components/VolumeAndDiscount';
import {
  DEFAULT_STORE_SETTINGS,
  DEMO_BANNER_TEXT,
  DEMO_EXAMPLE_INPUTS,
  DEMO_MAX_SAVED_PRODUCTS,
  PROMO_SHOWCASE_DISCOUNT_PERCENT,
  PROMO_SHOWCASE_ORDER_QUANTITY,
  createEmptyInputs,
} from './constants/currencies';
import type {
  AppEdition,
  PricingInputs,
  SavedProduct,
  StoreSettings,
  ThemeMode,
} from './types/pricing';
import {
  buildProductsCsv,
  buildWhatsAppSummary,
  copyTextToClipboard,
  downloadCsv,
} from './utils/exporters';
import { calculateDiscountScenario, calculatePricing } from './utils/pricingEngine';
import { exportReportToPdf } from './utils/pdfExporter';
import { triggerSafePrint } from './utils/printReport';
import {
  createPromoShowcaseInputs,
  hasUserEnteredPricingData,
  shouldStartInPromoMode,
} from './utils/promoShowcase';
import {
  loadDraftInputs,
  loadOrderQuantity,
  loadSavedProducts,
  loadStoreSettings,
  loadTheme,
  saveDraftInputs,
  saveOrderQuantity,
  saveSavedProducts,
  saveStoreSettings,
  saveTheme,
} from './utils/storage';

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `prod_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

interface AppProps {
  edition?: AppEdition;
}

interface PromoDraftSnapshot {
  inputs: PricingInputs;
  orderQuantity: number;
  discountPercent: number;
  editingId: string | null;
}

export function App({ edition = 'full' }: AppProps) {
  const isDemo = edition === 'demo';
  const [promoMode, setPromoMode] = useState<boolean>(() =>
    typeof window !== 'undefined' ? shouldStartInPromoMode(window.location.search) : false,
  );
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme(edition));
  const [settings, setSettings] = useState<StoreSettings>(() => loadStoreSettings(edition));
  const [inputs, setInputs] = useState<PricingInputs>(() => {
    const savedDraft = loadDraftInputs(loadStoreSettings(edition).defaultVatPercent, edition);
    return typeof window !== 'undefined' && shouldStartInPromoMode(window.location.search)
      ? createPromoShowcaseInputs()
      : savedDraft;
  });
  const [orderQuantity, setOrderQuantity] = useState<number>(() =>
    typeof window !== 'undefined' && shouldStartInPromoMode(window.location.search)
      ? PROMO_SHOWCASE_ORDER_QUANTITY
      : loadOrderQuantity(edition),
  );
  const [discountPercent, setDiscountPercent] = useState<number>(() =>
    typeof window !== 'undefined' && shouldStartInPromoMode(window.location.search)
      ? PROMO_SHOWCASE_DISCOUNT_PERCENT
      : 15,
  );
  const [savedProducts, setSavedProducts] = useState<SavedProduct[]>(() =>
    loadSavedProducts(loadStoreSettings(edition).defaultVatPercent, edition),
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [brandingOpen, setBrandingOpen] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const promoSnapshotRef = useRef<PromoDraftSnapshot | null>(
    typeof window !== 'undefined' && shouldStartInPromoMode(window.location.search)
      ? {
          inputs: loadDraftInputs(loadStoreSettings(edition).defaultVatPercent, edition),
          orderQuantity: loadOrderQuantity(edition),
          discountPercent: 15,
          editingId: null,
        }
      : null,
  );

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3000);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    saveTheme(theme, edition);
  }, [theme, edition]);

  useEffect(() => {
    if (promoMode) {
      document.documentElement.setAttribute('data-promo', 'true');
    } else {
      document.documentElement.removeAttribute('data-promo');
    }
  }, [promoMode]);

  useEffect(() => {
    document.documentElement.setAttribute('data-accent', settings.accent);
    saveStoreSettings(settings, edition);
  }, [settings, edition]);

  useEffect(() => {
    if (!promoMode) {
      saveDraftInputs(inputs, edition);
    }
  }, [inputs, edition, promoMode]);

  useEffect(() => {
    if (!promoMode) {
      saveOrderQuantity(orderQuantity, edition);
    }
  }, [orderQuantity, edition, promoMode]);

  useEffect(() => {
    saveSavedProducts(savedProducts, edition);
  }, [savedProducts, edition]);

  const result = useMemo(() => calculatePricing(inputs), [inputs]);
  const activeDiscountScenario = useMemo(
    () => calculateDiscountScenario(inputs, result, discountPercent, orderQuantity),
    [inputs, result, discountPercent, orderQuantity],
  );

  const editingProduct = useMemo(
    () => (editingId ? savedProducts.find((p) => p.id === editingId) ?? null : null),
    [editingId, savedProducts],
  );

  const handleResetInputs = () => {
    setInputs(createEmptyInputs(settings.defaultVatPercent));
    setEditingId(null);
    showToast('تم تصفير جميع الحقول');
  };

  const handleFillDemo = () => {
    setInputs({
      ...DEMO_EXAMPLE_INPUTS,
      vatPercent: settings.defaultVatPercent,
    });
    setEditingId(null);
    showToast('تمت تعبئة مثال تجريبي جاهز للتعديل');
  };

  const handleSaveSettings = (nextSettings: StoreSettings) => {
    const normalizedSettings: StoreSettings = isDemo
      ? {
          ...nextSettings,
          storeName: DEFAULT_STORE_SETTINGS.storeName,
          storeTagline: DEFAULT_STORE_SETTINGS.storeTagline,
          storeLogo: DEFAULT_STORE_SETTINGS.storeLogo,
        }
      : nextSettings;

    const vatChanged = normalizedSettings.defaultVatPercent !== settings.defaultVatPercent;
    setSettings(normalizedSettings);
    if (vatChanged) {
      setInputs((prev) => ({
        ...prev,
        vatPercent: normalizedSettings.defaultVatPercent,
      }));
    }
    showToast(
      isDemo
        ? 'تم تحديث إعدادات المعاينة (تخصيص اسم وشعار متجرك متاح في النسخة الكاملة)'
        : 'تم حفظ هوية المتجر بنجاح',
    );
  };

  const handleSaveProduct = () => {
    if (result.isEmpty || result.error !== 'NONE') return;

    const now = new Date().toISOString();
    const normalizedInputs: PricingInputs = {
      ...inputs,
      productName: inputs.productName.trim() || `منتج رقم ${savedProducts.length + 1}`,
    };

    if (editingId && editingProduct) {
      setSavedProducts((prev) =>
        prev.map((item) =>
          item.id === editingId
            ? {
                ...item,
                updatedAt: now,
                inputs: normalizedInputs,
                orderQuantity,
              }
            : item,
        ),
      );
      setInputs(normalizedInputs);
      setEditingId(null);
      showToast('تم تحديث بيانات المنتج في السجل');
      return;
    }

    if (isDemo && savedProducts.length >= DEMO_MAX_SAVED_PRODUCTS) {
      showToast(
        'النسخة التجريبية تسمح بحفظ منتجين كحد أقصى — اطلب النسخة الكاملة لحفظ غير محدود باسم متجرك',
      );
      return;
    }

    const newItem: SavedProduct = {
      id: generateId(),
      createdAt: now,
      updatedAt: now,
      inputs: normalizedInputs,
      orderQuantity,
    };

    setSavedProducts((prev) => [newItem, ...prev]);
    setInputs(normalizedInputs);
    showToast('تم حفظ المنتج في السجل');
  };

  const handleEditProduct = (product: SavedProduct) => {
    setInputs(product.inputs);
    setOrderQuantity(product.orderQuantity);
    setEditingId(product.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    showToast(`تم تحميل "${product.inputs.productName || 'المنتج'}" للتعديل`);
  };

  const handleDeleteProduct = (id: string) => {
    setSavedProducts((prev) => prev.filter((item) => item.id !== id));
    if (editingId === id) {
      setEditingId(null);
    }
    showToast('تم حذف المنتج من السجل');
  };

  const handleClearAll = () => {
    setSavedProducts([]);
    setEditingId(null);
    showToast('تم مسح سجل المنتجات بالكامل');
  };

  const handleCopyCurrentWhatsApp = async () => {
    if (result.isEmpty || result.error !== 'NONE') return;
    const summary = buildWhatsAppSummary(
      settings,
      inputs,
      result,
      orderQuantity,
      discountPercent > 0 ? activeDiscountScenario : undefined,
    );
    const copied = await copyTextToClipboard(summary);
    showToast(copied ? 'تم نسخ ملخص التسعير جاهزاً للواتساب' : 'تعذر النسخ التلقائي');
  };

  const handleCopySavedWhatsApp = async (product: SavedProduct) => {
    const res = calculatePricing(product.inputs);
    const summary = buildWhatsAppSummary(settings, product.inputs, res, product.orderQuantity);
    const copied = await copyTextToClipboard(summary);
    showToast(copied ? 'تم نسخ ملخص المنتج للواتساب' : 'تعذر النسخ التلقائي');
  };

  const handleExportCsv = () => {
    if (isDemo) {
      showToast('تصدير ملف CSV متاح في النسخة الكاملة — تواصل مع البائع للطلب');
      return;
    }
    if (savedProducts.length === 0) return;
    const csv = buildProductsCsv(savedProducts, settings);
    const stamp = new Date().toISOString().slice(0, 10);
    downloadCsv(csv, `StorePricingPro-${stamp}.csv`);
    showToast('تم تصدير ملف CSV بنجاح');
  };

  const handleTogglePromoMode = () => {
    if (!promoMode) {
      promoSnapshotRef.current = {
        inputs,
        orderQuantity,
        discountPercent,
        editingId,
      };
      setInputs(createPromoShowcaseInputs());
      setOrderQuantity(PROMO_SHOWCASE_ORDER_QUANTITY);
      setDiscountPercent(PROMO_SHOWCASE_DISCOUNT_PERCENT);
      setEditingId(null);
      setBrandingOpen(false);
      setPromoMode(true);
      showToast('تم تفعيل وضع العرض الترويجي وتعبئة بيانات المنتج تلقائياً');
      return;
    }

    setPromoMode(false);
    const snapshot = promoSnapshotRef.current;
    promoSnapshotRef.current = null;
    if (snapshot && hasUserEnteredPricingData(snapshot.inputs)) {
      setInputs(snapshot.inputs);
      setOrderQuantity(snapshot.orderQuantity);
      setDiscountPercent(snapshot.discountPercent);
      setEditingId(snapshot.editingId);
      showToast('تم إنهاء وضع العرض الترويجي واستعادة بياناتك السابقة');
    } else {
      showToast('تم إنهاء وضع العرض الترويجي');
    }
  };

  const handleDownloadPdf = async () => {
    if (isExportingPdf) return;
    setIsExportingPdf(true);
    setBrandingOpen(false);
    try {
      await exportReportToPdf({
        edition,
        settings,
        inputs,
        result,
        orderQuantity,
        discountPercent,
        savedProducts,
      });
      showToast('تم تحميل ملف PDF بنجاح');
    } catch {
      showToast('تعذر إنشاء ملف PDF — حاول مرة أخرى');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handlePrintReport = () => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setBrandingOpen(false);

    const outcome = triggerSafePrint({
      edition,
      settings,
      inputs,
      result,
      orderQuantity,
      discountPercent,
      savedProducts,
    });

    if (!outcome.ok && outcome.reason === 'popup-blocked') {
      showToast('المتصفح منع نافذة الطباعة — اسمح بالنوافذ المنبثقة أو استخدم زر "تحميل PDF" المباشر');
      return;
    }

    if (!outcome.ok) {
      showToast('تعذر فتح نافذة الطباعة — استخدم زر "تحميل PDF" المباشر');
      return;
    }

    showToast('تم فتح نافذة الطباعة السريعة في تبويب مستقل');
  };

  return (
    <div className="app-shell">
      {isDemo ? (
        <div className="demo-banner no-print" role="region" aria-label="تنبيه نسخة العرض التجريبية">
          <span className="demo-banner-dot" aria-hidden="true" />
          <span>{DEMO_BANNER_TEXT}</span>
        </div>
      ) : null}

      <Header
        settings={settings}
        theme={theme}
        isDemo={isDemo}
        isPromoMode={promoMode}
        isExportingPdf={isExportingPdf}
        onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
        onTogglePromoMode={handleTogglePromoMode}
        onOpenBranding={() => setBrandingOpen(true)}
        onDownloadPdf={handleDownloadPdf}
        onPrintReport={handlePrintReport}
      />

      {promoMode ? (
        <div
          className="promo-showcase-bar no-print"
          role="region"
          aria-label="شريط وضع العرض الترويجي"
        >
          <div className="promo-showcase-info">
            <span className="promo-showcase-pill">
              <Presentation size={14} />
              <span>وضع العرض الترويجي مفعّل</span>
            </span>
            <span className="promo-showcase-caption">
              بيانات افتراضية جاهزة لإبراز النتائج الفورية ونقطة التعادل وصافي الربح وتصدير PDF
            </span>
          </div>

          <div className="promo-showcase-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
              <span>{theme === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن'}</span>
            </button>

            <button
              type="button"
              className="btn btn-primary btn-sm btn-pdf-highlight"
              disabled={isExportingPdf}
              onClick={handleDownloadPdf}
            >
              <FileDown size={15} />
              <span>{isExportingPdf ? 'جاري التجهيز...' : 'تحميل PDF'}</span>
            </button>

            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={handleTogglePromoMode}
            >
              <X size={15} />
              <span>إنهاء العرض الترويجي</span>
            </button>
          </div>
        </div>
      ) : null}

      <main className="main-container no-print">
        <div className="workspace-grid">
          <CalculatorForm
            inputs={inputs}
            result={result}
            currency={settings.currency}
            isEditingSaved={Boolean(editingProduct)}
            editingProductName={editingProduct?.inputs.productName ?? ''}
            onChange={setInputs}
            onReset={handleResetInputs}
            onFillDemo={handleFillDemo}
            onCancelEdit={() => setEditingId(null)}
          />

          <ResultsPanel
            inputs={inputs}
            result={result}
            currency={settings.currency}
            isEditingSaved={Boolean(editingProduct)}
            onSaveProduct={handleSaveProduct}
            onCopyWhatsApp={handleCopyCurrentWhatsApp}
          />
        </div>

        <VolumeAndDiscount
          inputs={inputs}
          result={result}
          currency={settings.currency}
          orderQuantity={orderQuantity}
          discountPercent={discountPercent}
          onOrderQuantityChange={setOrderQuantity}
          onDiscountPercentChange={setDiscountPercent}
        />

        <SavedProducts
          products={savedProducts}
          currency={settings.currency}
          editingId={editingId}
          isDemo={isDemo}
          isPromoMode={promoMode}
          isExportingPdf={isExportingPdf}
          maxSavedProducts={isDemo ? DEMO_MAX_SAVED_PRODUCTS : undefined}
          onEdit={handleEditProduct}
          onDelete={handleDeleteProduct}
          onClearAll={handleClearAll}
          onCopySummary={handleCopySavedWhatsApp}
          onExportCsv={handleExportCsv}
          onDownloadPdf={handleDownloadPdf}
          onPrintReport={handlePrintReport}
        />
      </main>

      <footer className="app-footer no-print">
        <strong>{settings.storeName}</strong> — حاسبة أسعار وأرباح المتاجر (StorePricingPro) • تعمل
        بالكامل دون اتصال بالإنترنت مع حفظ تلقائي على جهازك
      </footer>

      <BrandingModal
        isOpen={brandingOpen}
        settings={settings}
        isDemo={isDemo}
        onClose={() => setBrandingOpen(false)}
        onSave={handleSaveSettings}
      />

      <PrintReport
        edition={edition}
        settings={settings}
        inputs={inputs}
        result={result}
        orderQuantity={orderQuantity}
        discountPercent={discountPercent}
        savedProducts={savedProducts}
      />

      <Toast message={toast} />
    </div>
  );
}

export default App;
