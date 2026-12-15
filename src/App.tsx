import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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

export function App({ edition = 'full' }: AppProps) {
  const isDemo = edition === 'demo';
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme(edition));
  const [settings, setSettings] = useState<StoreSettings>(() => loadStoreSettings(edition));
  const [inputs, setInputs] = useState<PricingInputs>(() =>
    loadDraftInputs(loadStoreSettings(edition).defaultVatPercent, edition),
  );
  const [orderQuantity, setOrderQuantity] = useState<number>(() => loadOrderQuantity(edition));
  const [discountPercent, setDiscountPercent] = useState<number>(15);
  const [savedProducts, setSavedProducts] = useState<SavedProduct[]>(() =>
    loadSavedProducts(loadStoreSettings(edition).defaultVatPercent, edition),
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [brandingOpen, setBrandingOpen] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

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
    document.documentElement.setAttribute('data-accent', settings.accent);
    saveStoreSettings(settings, edition);
  }, [settings, edition]);

  useEffect(() => {
    saveDraftInputs(inputs, edition);
  }, [inputs, edition]);

  useEffect(() => {
    saveOrderQuantity(orderQuantity, edition);
  }, [orderQuantity, edition]);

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
        isExportingPdf={isExportingPdf}
        onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
        onOpenBranding={() => setBrandingOpen(true)}
        onDownloadPdf={handleDownloadPdf}
        onPrintReport={handlePrintReport}
      />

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
