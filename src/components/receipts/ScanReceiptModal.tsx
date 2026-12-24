import { useEffect, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  ClipboardPaste,
  FileText,
  Loader2,
  Plus,
  Receipt,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  ReceiptCategory,
  ReceiptHighlight,
  ReceiptHighlightKind,
  ReceiptLineItem,
  ReceiptRecord,
  ReceiptType,
} from '../../types';
import { ApiError, scanReceiptImage } from '../../lib/api';
import { compressReceiptImage, loadReceiptImage } from '../../lib/receiptImages';
import {
  buildCarrierTrackingUrl,
  createSampleUspsReceipt,
  getReceiptTypeMeta,
  getSafeActionUrl,
  HIGHLIGHT_KIND_LABELS,
  parseReceiptTextLocally,
  QUICK_HIGHLIGHT_TEMPLATES,
  RECEIPT_CATEGORIES,
  RECEIPT_TYPES,
} from '../../lib/receipts';
import { generateId } from '../../lib/storage';

interface ScanReceiptModalProps {
  isOpen: boolean;
  todayKey: string;
  currency: string;
  initialDate?: string;
  editingReceipt?: ReceiptRecord | null;
  initialMode?: 'capture' | 'sample' | 'manual';
  onClose: () => void;
  onSaveNew: (
    receipt: Omit<ReceiptRecord, 'id' | 'createdAt' | 'updatedAt'>,
    imageDataUrl?: string | null
  ) => void;
  onSaveEdit: (
    receiptId: string,
    updates: Partial<ReceiptRecord>,
    imageDataUrl?: string | null
  ) => void;
}

type ModalStep = 'capture' | 'scanning' | 'review';

interface ReceiptDraft {
  merchant: string;
  merchantLocation: string;
  date: string;
  time: string;
  total: string;
  subtotal: string;
  tax: string;
  tip: string;
  paymentMethod: string;
  receiptType: ReceiptType;
  category: ReceiptCategory;
  summary: string;
  highlights: ReceiptHighlight[];
  items: ReceiptLineItem[];
  isBusiness: boolean;
  isTaxDeductible: boolean;
  notes: string;
  rawText: string;
  scanSource: 'ai' | 'local_parser' | 'manual';
}

function emptyDraft(dateKey: string): ReceiptDraft {
  return {
    merchant: '',
    merchantLocation: '',
    date: dateKey,
    time: '',
    total: '',
    subtotal: '',
    tax: '',
    tip: '',
    paymentMethod: '',
    receiptType: 'general',
    category: 'Other',
    summary: '',
    highlights: [],
    items: [],
    isBusiness: false,
    isTaxDeductible: false,
    notes: '',
    rawText: '',
    scanSource: 'manual',
  };
}

function fromRecord(r: Omit<ReceiptRecord, 'id' | 'createdAt' | 'updatedAt'>): ReceiptDraft {
  return {
    merchant: r.merchant || '',
    merchantLocation: r.merchantLocation || '',
    date: r.date || '',
    time: r.time || '',
    total: r.total > 0 ? r.total.toFixed(2) : '',
    subtotal: r.subtotal !== undefined ? r.subtotal.toFixed(2) : '',
    tax: r.tax !== undefined ? r.tax.toFixed(2) : '',
    tip: r.tip !== undefined ? r.tip.toFixed(2) : '',
    paymentMethod: r.paymentMethod || '',
    receiptType: r.receiptType || 'general',
    category: r.category || 'Other',
    summary: r.summary || '',
    highlights: Array.isArray(r.highlights) ? r.highlights : [],
    items: Array.isArray(r.items) ? r.items : [],
    isBusiness: Boolean(r.isBusiness),
    isTaxDeductible: Boolean(r.isTaxDeductible),
    notes: r.notes || '',
    rawText: r.rawText || '',
    scanSource: r.scanSource ?? 'manual',
  };
}

export function ScanReceiptModal({
  isOpen,
  todayKey,
  currency,
  initialDate,
  editingReceipt,
  initialMode = 'capture',
  onClose,
  onSaveNew,
  onSaveEdit,
}: ScanReceiptModalProps) {
  const [step, setStep] = useState<ModalStep>('capture');
  const [draft, setDraft] = useState<ReceiptDraft>(() => emptyDraft(initialDate || todayKey));
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [imageChanged, setImageChanged] = useState(false);
  const [scanNotice, setScanNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pastedText, setPastedText] = useState('');
  const [showAddDetail, setShowAddDetail] = useState(false);
  const [newDetailLabel, setNewDetailLabel] = useState('');
  const [newDetailValue, setNewDetailValue] = useState('');
  const [newDetailKind, setNewDetailKind] = useState<ReceiptHighlightKind>('detail');
  const [newDetailDate, setNewDetailDate] = useState('');
  const [newDetailUrl, setNewDetailUrl] = useState('');
  const [newDetailCopyable, setNewDetailCopyable] = useState(true);
  const [showItemsSection, setShowItemsSection] = useState(false);

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setScanNotice(null);
    setShowPasteBox(false);
    setPastedText('');
    setShowAddDetail(false);
    setImageChanged(false);

    if (editingReceipt) {
      setDraft(fromRecord(editingReceipt));
      setShowItemsSection(editingReceipt.items.length > 0);
      setStep('review');
      setImageDataUrl(null);
      if (editingReceipt.hasImage) {
        void loadReceiptImage(editingReceipt.id).then((url) => setImageDataUrl(url));
      }
    } else if (initialMode === 'sample') {
      const sample = createSampleUspsReceipt();
      setDraft(fromRecord(sample));
      setShowItemsSection(true);
      setImageDataUrl(null);
      setScanNotice(
        'Sample USPS Priority Mail receipt loaded — notice how tracking #, expected delivery countdown, insurance claim link, and handwritten marks are captured automatically.'
      );
      setStep('review');
    } else if (initialMode === 'manual') {
      setDraft(emptyDraft(initialDate || todayKey));
      setShowItemsSection(false);
      setImageDataUrl(null);
      setStep('review');
    } else {
      setDraft(emptyDraft(initialDate || todayKey));
      setShowItemsSection(false);
      setImageDataUrl(null);
      setStep('capture');
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onCloseRef.current();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, editingReceipt, initialDate, todayKey, initialMode]);

  // Allow Ctrl/Cmd+V pasting a screenshot or receipt photo directly into the modal
  useEffect(() => {
    if (!isOpen || step !== 'capture') return;
    function handlePaste(e: ClipboardEvent) {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            void processImageBlob(blob);
            return;
          }
        }
      }
    }
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, step, todayKey]);

  if (!isOpen) return null;

  async function processImageBlob(blob: Blob) {
    setErrorMsg(null);
    setScanNotice(null);
    setStep('scanning');

    let compressed: Awaited<ReturnType<typeof compressReceiptImage>>;
    try {
      compressed = await compressReceiptImage(blob, 1600, 0.82);
      setImageDataUrl(compressed.dataUrl);
      setImageChanged(true);
    } catch (err) {
      setStep('capture');
      setErrorMsg(err instanceof Error ? err.message : 'Could not load that image.');
      return;
    }

    try {
      const res = await scanReceiptImage({
        imageBase64: compressed.base64,
        mimeType: compressed.mimeType,
        todayKey,
      });
      setDraft(fromRecord(res.receipt));
      setShowItemsSection(res.receipt.items.length > 0);
      setScanNotice(
        `AI captured ${res.receipt.highlights.length} key detail${res.receipt.highlights.length === 1 ? '' : 's'} tailored to this ${getReceiptTypeMeta(res.receipt.receiptType).shortLabel.toLowerCase()} receipt. Review or edit anything below.`
      );
      setStep('review');
    } catch (err) {
      // Keep the photo attached and fall back cleanly to review/manual mode!
      if (err instanceof ApiError && err.code === 'AI_NOT_CONFIGURED') {
        setScanNotice(
          'Photo attached! To auto-read photos with Claude Vision, add ANTHROPIC_API_KEY in your environment variables (GEMINI_API_KEY is also supported as a fallback). Meanwhile, enter the key details below or paste receipt text.'
        );
      } else if (
        err instanceof ApiError &&
        (err.code === 'AI_AUTH_ERROR' || err.code === 'AI_BILLING_ERROR')
      ) {
        setScanNotice(`Photo attached, but Claude Vision failed: ${err.message}`);
      } else {
        setScanNotice(
          'Photo attached! Auto-reading wasn’t available right now (offline or local dev). Enter the total & key details below — your photo will still be saved with this receipt.'
        );
      }
      setDraft((prev) => ({
        ...prev,
        date: prev.date || initialDate || todayKey,
        scanSource: 'manual',
      }));
      setStep('review');
    }
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) void processImageBlob(file);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      void processImageBlob(file);
    } else {
      setErrorMsg('Please drop an image file (JPG, PNG, or WebP).');
    }
  }

  function handleParsePastedText() {
    if (!pastedText.trim()) {
      setErrorMsg('Paste some receipt text first.');
      return;
    }
    setErrorMsg(null);
    const parsed = parseReceiptTextLocally(pastedText, initialDate || todayKey);
    setDraft(fromRecord(parsed));
    setShowItemsSection(parsed.items.length > 0);
    setScanNotice(
      `Extracted ${parsed.highlights.length} important detail${parsed.highlights.length === 1 ? '' : 's'} from your receipt text. Review and save below.`
    );
    setStep('review');
  }

  function handleAddQuickTemplate(template: {
    label: string;
    kind: ReceiptHighlightKind;
    placeholder: string;
    copyable?: boolean;
  }) {
    setNewDetailLabel(template.label);
    setNewDetailKind(template.kind);
    setNewDetailCopyable(Boolean(template.copyable));
    setNewDetailValue('');
    setNewDetailDate('');
    setNewDetailUrl('');
    setShowAddDetail(true);
  }

  function handleCommitNewDetail() {
    const label = newDetailLabel.trim();
    const value = newDetailValue.trim();
    if (!label || !value) return;

    let actionUrl = getSafeActionUrl(newDetailUrl);
    let actionLabel: string | undefined;
    if (newDetailKind === 'tracking' && !actionUrl) {
      const carrier = buildCarrierTrackingUrl(value, draft.merchant);
      if (carrier) {
        actionUrl = carrier.url;
        actionLabel = carrier.label;
      }
    } else if (newDetailKind === 'phone' && !actionUrl) {
      const digits = value.replace(/\D/g, '');
      if (digits.length >= 7) {
        actionUrl = `tel:${digits}`;
        actionLabel = 'Call';
      }
    }

    const highlight: ReceiptHighlight = {
      id: generateId(),
      label,
      value,
      kind: newDetailKind,
      importance: 'high',
      dateIso: /^\d{4}-\d{2}-\d{2}$/.test(newDetailDate) ? newDetailDate : undefined,
      actionUrl,
      actionLabel,
      copyable: newDetailCopyable,
    };

    setDraft((prev) => ({
      ...prev,
      highlights: [...prev.highlights, highlight],
    }));
    setNewDetailLabel('');
    setNewDetailValue('');
    setNewDetailDate('');
    setNewDetailUrl('');
    setShowAddDetail(false);
  }

  function handleRemoveHighlight(id: string) {
    setDraft((prev) => ({
      ...prev,
      highlights: prev.highlights.filter((h) => h.id !== id),
    }));
  }

  function handleUpdateHighlightValue(id: string, value: string) {
    setDraft((prev) => ({
      ...prev,
      highlights: prev.highlights.map((h) => (h.id === id ? { ...h, value } : h)),
    }));
  }

  function handleAddLineItem() {
    setShowItemsSection(true);
    setDraft((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        { id: generateId(), name: '', quantity: 1, total: undefined, details: '' },
      ],
    }));
  }

  function handleUpdateLineItem(id: string, patch: Partial<ReceiptLineItem>) {
    setDraft((prev) => ({
      ...prev,
      items: prev.items.map((it) => (it.id === id ? { ...it, ...patch } : it)),
    }));
  }

  function handleRemoveLineItem(id: string) {
    setDraft((prev) => ({
      ...prev,
      items: prev.items.filter((it) => it.id !== id),
    }));
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const merchant = draft.merchant.trim();
    const parsedTotal = Number.parseFloat(draft.total);
    if (!merchant) {
      setErrorMsg('Enter the merchant or store name.');
      return;
    }
    if (!Number.isFinite(parsedTotal) || parsedTotal < 0) {
      setErrorMsg('Enter a valid total amount (0 or more).');
      return;
    }
    const cleanDate = /^\d{4}-\d{2}-\d{2}$/.test(draft.date) ? draft.date : todayKey;

    const parseOptMoney = (s: string) => {
      if (!s.trim()) return undefined;
      const n = Number.parseFloat(s);
      return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : undefined;
    };

    const cleanItems = draft.items
      .filter((it) => it.name.trim().length > 0)
      .map((it) => ({
        ...it,
        name: it.name.trim(),
        details: it.details?.trim() || undefined,
      }));

    const cleanHighlights = draft.highlights.filter(
      (h) => h.label.trim().length > 0 && h.value.trim().length > 0
    );

    const autoSummary =
      draft.summary.trim() ||
      (cleanHighlights.length > 0
        ? `${merchant} · ${cleanHighlights
            .slice(0, 2)
            .map((h) => `${h.label}: ${h.value}`)
            .join(' · ')}`
        : `${merchant} (${draft.category})`);

    const payload: Omit<ReceiptRecord, 'id' | 'createdAt' | 'updatedAt'> = {
      merchant,
      merchantLocation: draft.merchantLocation.trim() || undefined,
      date: cleanDate,
      time: draft.time.trim() || undefined,
      total: Math.round(parsedTotal * 100) / 100,
      subtotal: parseOptMoney(draft.subtotal),
      tax: parseOptMoney(draft.tax),
      tip: parseOptMoney(draft.tip),
      currency,
      paymentMethod: draft.paymentMethod.trim() || undefined,
      receiptType: draft.receiptType,
      category: draft.category,
      summary: autoSummary,
      highlights: cleanHighlights,
      items: cleanItems,
      isBusiness: draft.isBusiness,
      isTaxDeductible: draft.isTaxDeductible,
      hasImage: Boolean(imageDataUrl || editingReceipt?.hasImage),
      notes: draft.notes.trim() || undefined,
      rawText: draft.rawText.trim() || undefined,
      scanSource: draft.scanSource,
    };

    if (editingReceipt) {
      onSaveEdit(editingReceipt.id, payload, imageChanged ? imageDataUrl : undefined);
    } else {
      onSaveNew(payload, imageDataUrl);
    }
    onClose();
  }

  const templates = QUICK_HIGHLIGHT_TEMPLATES[draft.receiptType] ?? QUICK_HIGHLIGHT_TEMPLATES.general;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#0D111C]/65 px-3 py-5 backdrop-blur-xs sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="scan-receipt-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && step !== 'scanning') onClose();
      }}
    >
      <div className="surface-card my-auto w-full max-w-2xl overflow-hidden rounded-[28px] border border-slate-200/80 bg-white shadow-2xl dark:border-[#262E43] dark:bg-[#171C2B]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6 dark:border-[#242B40]">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#1B7A7E]/12 text-[#155E63] dark:bg-[#8CE3CB]/15 dark:text-[#8CE3CB]">
                <Receipt className="h-4 w-4" />
              </span>
              <h2
                id="scan-receipt-title"
                className="text-lg font-extrabold tracking-tight text-[#161B2E] dark:text-[#F2F5FA]"
              >
                {editingReceipt
                  ? 'Edit receipt'
                  : step === 'capture'
                    ? 'Capture a receipt'
                    : step === 'scanning'
                      ? 'Reading your receipt…'
                      : 'Review smart details'}
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-[#64708A] dark:text-[#8E9AB2]">
              {step === 'capture'
                ? 'Snap or upload any receipt — we extract totals plus what actually matters on it.'
                : step === 'scanning'
                  ? 'Detecting merchant, tracking numbers, delivery or return dates, policies & marks…'
                  : 'Every detail is editable. Tap Save when it looks right.'}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={step === 'scanning'}
            aria-label="Close modal"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F3F5F8] text-[#4C5870] transition hover:bg-[#E7EBF2] hover:text-[#161B2E] disabled:opacity-40 dark:bg-[#1F2537] dark:text-[#A0ADC6] dark:hover:bg-[#2A334B] dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Hidden file inputs */}
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={handleFileChange}
          className="hidden"
        />
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />

        {/* STEP 1: CAPTURE */}
        {step === 'capture' && (
          <div className="space-y-4 p-5 sm:p-6">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`rounded-3xl border-2 border-dashed p-6 text-center transition sm:p-8 ${
                isDragging
                  ? 'border-[#1B7A7E] bg-[#E9F8F8]/70 dark:border-[#8CE3CB] dark:bg-[#193338]/60'
                  : 'border-slate-200 bg-[#F8F9FC] dark:border-[#2C354D] dark:bg-[#131826]'
              }`}
            >
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#1E2438] text-white shadow-md dark:bg-[#8CE3CB] dark:text-[#141926]">
                <Camera className="h-6 w-6" />
              </div>

              <h3 className="mt-4 text-base font-bold text-[#161B2E] dark:text-[#F2F5FA]">
                Snap a photo or drop a receipt image
              </h3>
              <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#64708A] dark:text-[#8E9AB2]">
                Works on USPS/UPS shipping slips, store & electronics receipts, restaurant bills,
                gas, pharmacy, travel — even handwritten checkmarks and notes.
              </p>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="inline-flex h-11 items-center gap-2 rounded-full bg-[#1E2438] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#2B334E] dark:bg-[#8CE3CB] dark:text-[#141926] dark:hover:bg-[#76D8BD]"
                >
                  <Camera className="h-4 w-4" />
                  Take photo
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-11 items-center gap-2 rounded-full border border-slate-300/90 bg-white px-5 text-sm font-semibold text-[#161B2E] transition hover:bg-slate-50 dark:border-[#343E57] dark:bg-[#1F2537] dark:text-[#F2F5FA] dark:hover:bg-[#29324A]"
                >
                  <Upload className="h-4 w-4" />
                  Upload image
                </button>
              </div>
              <p className="mt-3 text-[11px] text-[#7B879E] dark:text-[#7E8BA3]">
                Tip: You can also press <kbd className="rounded bg-black/8 px-1.5 py-0.5 font-mono text-[10px] dark:bg-white/10">⌘V</kbd> /{' '}
                <kbd className="rounded bg-black/8 px-1.5 py-0.5 font-mono text-[10px] dark:bg-white/10">Ctrl+V</kbd> to paste a screenshot.
              </p>
            </div>

            {errorMsg && (
              <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/12 dark:text-rose-300">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {errorMsg}
              </div>
            )}

            {/* Quick alternatives */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowPasteBox((v) => !v)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200/90 bg-white px-3.5 text-xs font-semibold text-[#39455E] transition hover:bg-slate-50 dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#CBD5E1]"
                >
                  <ClipboardPaste className="h-3.5 w-3.5" />
                  Paste receipt text
                </button>
                <button
                  type="button"
                  onClick={() => setStep('review')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200/90 bg-white px-3.5 text-xs font-semibold text-[#39455E] transition hover:bg-slate-50 dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#CBD5E1]"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Enter manually
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  const sample = createSampleUspsReceipt();
                  setDraft(fromRecord(sample));
                  setShowItemsSection(true);
                  setScanNotice(
                    'Loaded a sample USPS Priority Mail receipt so you can see how adaptive details work.'
                  );
                  setStep('review');
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#155E63] hover:underline dark:text-[#8CE3CB]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Try USPS example
              </button>
            </div>

            {showPasteBox && (
              <div className="space-y-2.5 rounded-2xl border border-slate-200/80 bg-[#F8F9FC] p-4 dark:border-[#262E43] dark:bg-[#131826]">
                <label
                  htmlFor="paste-receipt-text"
                  className="block text-xs font-semibold text-[#39455E] dark:text-[#CBD5E1]"
                >
                  Paste email or digital receipt text (works 100% offline)
                </label>
                <textarea
                  id="paste-receipt-text"
                  rows={5}
                  value={pastedText}
                  onChange={(e) => setPastedText(e.target.value)}
                  placeholder="Paste receipt text here — e.g., USPS tracking number, expected delivery date, store order confirmation, totals..."
                  className="w-full rounded-xl border border-slate-200/90 bg-white p-3 text-xs text-[#161B2E] outline-none focus:border-[#1E2438] dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#F2F5FA] dark:focus:border-[#8CE3CB]"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleParsePastedText}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#1B7A7E] px-4 text-xs font-semibold text-white transition hover:opacity-90 dark:bg-[#8CE3CB] dark:text-[#141926]"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Extract smart details
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 2: SCANNING */}
        {step === 'scanning' && (
          <div className="flex flex-col items-center justify-center gap-4 px-6 py-12 text-center">
            {imageDataUrl && (
              <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-[#F5F7FA] p-2 shadow-sm dark:border-[#262E43] dark:bg-[#131826]">
                <img
                  src={imageDataUrl}
                  alt="Scanning receipt"
                  className="max-h-56 rounded-xl object-contain opacity-90"
                />
                <div className="absolute inset-x-2 bottom-2 flex items-center justify-center gap-2 rounded-xl bg-[#1E2438]/90 px-3 py-2 text-xs font-semibold text-white backdrop-blur-xs">
                  <Loader2 className="h-4 w-4 animate-spin text-[#8CE3CB]" />
                  <span>AI reading receipt details…</span>
                </div>
              </div>
            )}
            <p className="max-w-sm text-xs text-[#64708A] dark:text-[#8E9AB2]">
              Extracting merchant, total, line items, tracking or confirmation numbers, key dates,
              warranties, policies &amp; marked notes.
            </p>
          </div>
        )}

        {/* STEP 3: REVIEW & EDIT */}
        {step === 'review' && (
          <form onSubmit={handleSubmit} className="flex max-h-[80vh] flex-col">
            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
              {scanNotice && (
                <div className="flex items-start gap-2.5 rounded-2xl border border-[#B4E4E5]/80 bg-[#E9F8F8]/70 px-4 py-3 text-xs font-medium text-[#155E63] dark:border-[#274B52] dark:bg-[#193338]/70 dark:text-[#9FD3D7]">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{scanNotice}</span>
                </div>
              )}

              {errorMsg && (
                <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/12 dark:text-rose-300">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  {errorMsg}
                </div>
              )}

              {/* Photo preview bar + core fields */}
              <div className="flex flex-col gap-4 sm:flex-row">
                <div className="flex shrink-0 flex-col items-center gap-2 sm:w-32">
                  {imageDataUrl ? (
                    <div className="relative w-full overflow-hidden rounded-2xl border border-slate-200/80 bg-[#F5F7FA] p-1.5 dark:border-[#262E43] dark:bg-[#131826]">
                      <img
                        src={imageDataUrl}
                        alt="Receipt preview"
                        className="mx-auto max-h-40 w-full rounded-xl object-contain"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="mt-1.5 w-full rounded-xl bg-white py-1 text-[11px] font-semibold text-[#39455E] shadow-2xs hover:bg-slate-50 dark:bg-[#1F2537] dark:text-[#CBD5E1]"
                      >
                        Replace photo
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex h-28 w-full flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-slate-300 bg-[#F8F9FC] text-xs font-semibold text-[#64708A] transition hover:border-[#1B7A7E] hover:text-[#155E63] dark:border-[#2C354D] dark:bg-[#131826] dark:text-[#8E9AB2] dark:hover:border-[#8CE3CB] dark:hover:text-[#8CE3CB]"
                    >
                      <Camera className="h-5 w-5" />
                      <span>Add photo</span>
                    </button>
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                    <div className="sm:col-span-8">
                      <label className="block text-[11px] font-semibold text-[#4C5870] dark:text-[#A0ADC6]">
                        Merchant / Store *
                      </label>
                      <input
                        type="text"
                        required
                        value={draft.merchant}
                        onChange={(e) => setDraft({ ...draft, merchant: e.target.value })}
                        placeholder="e.g., USPS, Trader Joe's, Apple Store"
                        className="mt-1 h-10 w-full rounded-xl border border-slate-200/90 bg-[#F5F7FA] px-3 text-sm font-semibold text-[#161B2E] outline-none focus:border-[#1E2438] focus:bg-white dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#F2F5FA] dark:focus:border-[#8CE3CB]"
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <label className="block text-[11px] font-semibold text-[#4C5870] dark:text-[#A0ADC6]">
                        Total ({currency}) *
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        required
                        inputMode="decimal"
                        value={draft.total}
                        onChange={(e) => setDraft({ ...draft, total: e.target.value })}
                        placeholder="0.00"
                        className="mt-1 h-10 w-full rounded-xl border border-slate-200/90 bg-[#F5F7FA] px-3 text-sm font-bold text-[#161B2E] tabular-nums outline-none focus:border-[#1E2438] focus:bg-white dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#F2F5FA] dark:focus:border-[#8CE3CB]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#4C5870] dark:text-[#A0ADC6]">
                        Date
                      </label>
                      <input
                        type="date"
                        value={draft.date}
                        onChange={(e) => setDraft({ ...draft, date: e.target.value })}
                        className="mt-1 h-10 w-full rounded-xl border border-slate-200/90 bg-[#F5F7FA] px-2.5 text-xs font-medium text-[#161B2E] outline-none focus:border-[#1E2438] focus:bg-white dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#F2F5FA] dark:focus:border-[#8CE3CB]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-[#4C5870] dark:text-[#A0ADC6]">
                        Receipt Type
                      </label>
                      <select
                        value={draft.receiptType}
                        onChange={(e) => {
                          const nextType = e.target.value as ReceiptType;
                          const meta = getReceiptTypeMeta(nextType);
                          setDraft((prev) => ({
                            ...prev,
                            receiptType: nextType,
                            category:
                              prev.category === 'Other' ? meta.defaultCategory : prev.category,
                          }));
                        }}
                        className="mt-1 h-10 w-full rounded-xl border border-slate-200/90 bg-[#F5F7FA] px-2.5 text-xs font-semibold text-[#161B2E] outline-none focus:border-[#1E2438] focus:bg-white dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#F2F5FA] dark:focus:border-[#8CE3CB]"
                      >
                        {RECEIPT_TYPES.map((t) => (
                          <option key={t.value} value={t.value}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-span-2 sm:col-span-1">
                      <label className="block text-[11px] font-semibold text-[#4C5870] dark:text-[#A0ADC6]">
                        Category
                      </label>
                      <select
                        value={draft.category}
                        onChange={(e) =>
                          setDraft({ ...draft, category: e.target.value as ReceiptCategory })
                        }
                        className="mt-1 h-10 w-full rounded-xl border border-slate-200/90 bg-[#F5F7FA] px-2.5 text-xs font-semibold text-[#161B2E] outline-none focus:border-[#1E2438] focus:bg-white dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#F2F5FA] dark:focus:border-[#8CE3CB]"
                      >
                        {RECEIPT_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              {/* At-a-glance Summary */}
              <div>
                <label className="block text-[11px] font-semibold text-[#4C5870] dark:text-[#A0ADC6]">
                  At-a-Glance Summary (what makes this receipt easy to recognize later)
                </label>
                <input
                  type="text"
                  value={draft.summary}
                  onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
                  placeholder="e.g., Priority Mail package to Sacramento · Est. delivery Dec 28 · $100 insurance"
                  className="mt-1 h-10 w-full rounded-xl border border-slate-200/90 bg-[#F5F7FA] px-3 text-sm text-[#161B2E] outline-none focus:border-[#1E2438] focus:bg-white dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#F2F5FA] dark:focus:border-[#8CE3CB]"
                />
              </div>

              {/* Adaptive Important Details Section */}
              <div className="rounded-2xl border border-slate-200/80 bg-[#F8F9FC] p-4 dark:border-[#262E43] dark:bg-[#131826]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#155E63] dark:text-[#8CE3CB]">
                      <Sparkles className="h-3.5 w-3.5" />
                      Important Details on This Receipt ({draft.highlights.length})
                    </h3>
                    <p className="mt-0.5 text-[11px] text-[#64708A] dark:text-[#8E9AB2]">
                      Different for every receipt — tracking #, return deadlines, warranties,
                      confirmations, policies &amp; notes.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setNewDetailLabel('');
                      setNewDetailValue('');
                      setNewDetailKind('detail');
                      setNewDetailDate('');
                      setNewDetailUrl('');
                      setNewDetailCopyable(true);
                      setShowAddDetail((v) => !v);
                    }}
                    className="inline-flex h-8 items-center gap-1 rounded-full bg-[#1E2438] px-3 text-[11px] font-semibold text-white transition hover:bg-[#2B334E] dark:bg-[#8CE3CB] dark:text-[#141926]"
                  >
                    <Plus className="h-3 w-3" />
                    Add detail
                  </button>
                </div>

                {/* Quick-add adaptive pills for the chosen receipt type */}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {templates.map((tpl) => (
                    <button
                      key={tpl.label}
                      type="button"
                      onClick={() => handleAddQuickTemplate(tpl)}
                      className="inline-flex items-center gap-1 rounded-full border border-slate-200/90 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#39455E] transition hover:border-[#1B7A7E] hover:text-[#155E63] dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#CBD5E1] dark:hover:border-[#8CE3CB] dark:hover:text-[#8CE3CB]"
                    >
                      <Plus className="h-3 w-3" />
                      {tpl.label}
                    </button>
                  ))}
                </div>

                {/* Existing Highlights */}
                {draft.highlights.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {draft.highlights.map((hl) => (
                      <div
                        key={hl.id}
                        className="flex flex-col gap-1.5 rounded-xl border border-slate-200/80 bg-white p-2.5 sm:flex-row sm:items-center dark:border-[#2A3248] dark:bg-[#171C2B]"
                      >
                        <div className="min-w-[130px] shrink-0">
                          <span className="block text-[11px] font-bold text-[#155E63] dark:text-[#8CE3CB]">
                            {hl.label}
                          </span>
                          <span className="text-[10px] text-[#7B879E] dark:text-[#7E8BA3]">
                            {HIGHLIGHT_KIND_LABELS[hl.kind]}
                            {hl.dateIso ? ` · ${hl.dateIso}` : ''}
                          </span>
                        </div>
                        <input
                          type="text"
                          value={hl.value}
                          onChange={(e) => handleUpdateHighlightValue(hl.id, e.target.value)}
                          className="h-8 min-w-0 flex-1 rounded-lg border border-slate-200/80 bg-[#F8F9FC] px-2.5 text-xs font-semibold text-[#161B2E] outline-none focus:border-[#1E2438] dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#F2F5FA] dark:focus:border-[#8CE3CB]"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveHighlight(hl.id)}
                          aria-label={`Remove ${hl.label}`}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center self-end rounded-lg text-[#7B879E] transition hover:bg-rose-50 hover:text-rose-600 sm:self-center dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Add Detail Mini Form */}
                {showAddDetail && (
                  <div className="mt-3 space-y-2.5 rounded-xl border border-[#B4E4E5] bg-white p-3 dark:border-[#274B52] dark:bg-[#171C2B]">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        placeholder="Label (e.g., Tracking Number, Return Deadline)"
                        value={newDetailLabel}
                        onChange={(e) => setNewDetailLabel(e.target.value)}
                        className="h-9 rounded-lg border border-slate-200 bg-[#F8F9FC] px-2.5 text-xs font-semibold text-[#161B2E] outline-none dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#F2F5FA]"
                      />
                      <select
                        value={newDetailKind}
                        onChange={(e) => setNewDetailKind(e.target.value as ReceiptHighlightKind)}
                        className="h-9 rounded-lg border border-slate-200 bg-[#F8F9FC] px-2.5 text-xs font-medium text-[#161B2E] outline-none dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#F2F5FA]"
                      >
                        {(Object.keys(HIGHLIGHT_KIND_LABELS) as ReceiptHighlightKind[]).map(
                          (kind) => (
                            <option key={kind} value={kind}>
                              {HIGHLIGHT_KIND_LABELS[kind]}
                            </option>
                          )
                        )}
                      </select>
                    </div>
                    <input
                      type="text"
                      placeholder="Value (e.g., 9505 5146 9719 6357 2480 20)"
                      value={newDetailValue}
                      onChange={(e) => setNewDetailValue(e.target.value)}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-[#F8F9FC] px-2.5 text-xs font-semibold text-[#161B2E] outline-none dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#F2F5FA]"
                    />
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div>
                        <label className="block text-[10px] font-medium text-[#64708A] dark:text-[#8E9AB2]">
                          Countdown date (optional)
                        </label>
                        <input
                          type="date"
                          value={newDetailDate}
                          onChange={(e) => setNewDetailDate(e.target.value)}
                          className="mt-0.5 h-8 w-full rounded-lg border border-slate-200 bg-[#F8F9FC] px-2 text-xs text-[#161B2E] dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#F2F5FA]"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-medium text-[#64708A] dark:text-[#8E9AB2]">
                          Action link (optional URL)
                        </label>
                        <input
                          type="text"
                          placeholder="https://..."
                          value={newDetailUrl}
                          onChange={(e) => setNewDetailUrl(e.target.value)}
                          className="mt-0.5 h-8 w-full rounded-lg border border-slate-200 bg-[#F8F9FC] px-2 text-xs text-[#161B2E] dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#F2F5FA]"
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <label className="inline-flex items-center gap-1.5 text-xs text-[#4C5870] dark:text-[#A0ADC6]">
                        <input
                          type="checkbox"
                          checked={newDetailCopyable}
                          onChange={(e) => setNewDetailCopyable(e.target.checked)}
                          className="rounded"
                        />
                        1-tap Copy button
                      </label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setShowAddDetail(false)}
                          className="rounded-full px-3 py-1 text-xs font-semibold text-[#64708A]"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={handleCommitNewDetail}
                          className="rounded-full bg-[#1B7A7E] px-3.5 py-1 text-xs font-semibold text-white dark:bg-[#8CE3CB] dark:text-[#141926]"
                        >
                          Add
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Payment, Tax & Business Toggles */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-semibold text-[#4C5870] dark:text-[#A0ADC6]">
                    Payment Method (optional)
                  </label>
                  <input
                    type="text"
                    value={draft.paymentMethod}
                    onChange={(e) => setDraft({ ...draft, paymentMethod: e.target.value })}
                    placeholder="e.g., Cash ($20 paid), Visa •••• 4242"
                    className="mt-1 h-10 w-full rounded-xl border border-slate-200/90 bg-[#F5F7FA] px-3 text-xs font-medium text-[#161B2E] outline-none focus:border-[#1E2438] focus:bg-white dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#F2F5FA] dark:focus:border-[#8CE3CB]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#4C5870] dark:text-[#A0ADC6]">
                    Store Location / Branch (optional)
                  </label>
                  <input
                    type="text"
                    value={draft.merchantLocation}
                    onChange={(e) => setDraft({ ...draft, merchantLocation: e.target.value })}
                    placeholder="e.g., 4255 Campus Dr, Irvine, CA"
                    className="mt-1 h-10 w-full rounded-xl border border-slate-200/90 bg-[#F5F7FA] px-3 text-xs font-medium text-[#161B2E] outline-none focus:border-[#1E2438] focus:bg-white dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#F2F5FA] dark:focus:border-[#8CE3CB]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-slate-200/90 bg-[#F5F7FA] px-3.5 py-2 text-xs font-semibold text-[#39455E] dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#CBD5E1]">
                  <input
                    type="checkbox"
                    checked={draft.isBusiness}
                    onChange={(e) => setDraft({ ...draft, isBusiness: e.target.checked })}
                    className="rounded"
                  />
                  Business / Work Expense
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-slate-200/90 bg-[#F5F7FA] px-3.5 py-2 text-xs font-semibold text-[#39455E] dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#CBD5E1]">
                  <input
                    type="checkbox"
                    checked={draft.isTaxDeductible}
                    onChange={(e) => setDraft({ ...draft, isTaxDeductible: e.target.checked })}
                    className="rounded"
                  />
                  Tax-Deductible / FSA-HSA
                </label>
              </div>

              {/* Line Items (optional/collapsible) */}
              <div>
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setShowItemsSection((v) => !v)}
                    className="text-xs font-bold text-[#4C5870] hover:text-[#161B2E] dark:text-[#A0ADC6] dark:hover:text-white"
                  >
                    {showItemsSection ? '▾' : '▸'} Line Items ({draft.items.length})
                  </button>
                  <button
                    type="button"
                    onClick={handleAddLineItem}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#155E63] hover:underline dark:text-[#8CE3CB]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add item
                  </button>
                </div>

                {showItemsSection && draft.items.length > 0 && (
                  <div className="mt-2 space-y-2">
                    {draft.items.map((item) => (
                      <div
                        key={item.id}
                        className="grid grid-cols-12 items-center gap-2 rounded-xl border border-slate-200/80 bg-[#F8F9FC] p-2 dark:border-[#2A3248] dark:bg-[#131826]"
                      >
                        <input
                          type="text"
                          placeholder="Item name"
                          value={item.name}
                          onChange={(e) => handleUpdateLineItem(item.id, { name: e.target.value })}
                          className="col-span-7 h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-[#161B2E] dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#F2F5FA]"
                        />
                        <input
                          type="number"
                          step="0.01"
                          placeholder="Price"
                          value={item.total ?? ''}
                          onChange={(e) => {
                            const v = Number.parseFloat(e.target.value);
                            handleUpdateLineItem(item.id, {
                              total: Number.isFinite(v) ? v : undefined,
                            });
                          }}
                          className="col-span-4 h-8 rounded-lg border border-slate-200 bg-white px-2 text-right text-xs font-semibold text-[#161B2E] tabular-nums dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#F2F5FA]"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveLineItem(item.id)}
                          aria-label="Remove item"
                          className="col-span-1 flex h-8 items-center justify-center rounded-lg text-[#7B879E] hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Personal Note */}
              <div>
                <label className="block text-[11px] font-semibold text-[#4C5870] dark:text-[#A0ADC6]">
                  Personal Note (optional)
                </label>
                <textarea
                  rows={2}
                  value={draft.notes}
                  onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                  placeholder="Anything extra you want to remember about this purchase..."
                  className="mt-1 w-full rounded-xl border border-slate-200/90 bg-[#F5F7FA] p-3 text-xs text-[#161B2E] outline-none focus:border-[#1E2438] focus:bg-white dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#F2F5FA] dark:focus:border-[#8CE3CB]"
                />
              </div>
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-[#F8F9FC] px-5 py-3.5 sm:px-6 dark:border-[#242B40] dark:bg-[#131826]">
              {!editingReceipt ? (
                <button
                  type="button"
                  onClick={() => setStep('capture')}
                  className="inline-flex h-10 items-center rounded-full px-3.5 text-xs font-semibold text-[#64708A] hover:text-[#161B2E] dark:text-[#8E9AB2] dark:hover:text-white"
                >
                  ← Back
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex h-10 items-center rounded-full px-3.5 text-xs font-semibold text-[#64708A] hover:text-[#161B2E] dark:text-[#8E9AB2] dark:hover:text-white"
                >
                  Cancel
                </button>
              )}

              <button
                type="submit"
                className="inline-flex h-11 items-center gap-2 rounded-full bg-[#1E2438] px-6 text-sm font-semibold text-white shadow-md transition hover:bg-[#2B334E] active:scale-[0.99] dark:bg-[#8CE3CB] dark:text-[#141926] dark:hover:bg-[#76D8BD]"
              >
                <CheckCircle2 className="h-4 w-4" />
                {editingReceipt ? 'Save changes' : 'Save receipt'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
