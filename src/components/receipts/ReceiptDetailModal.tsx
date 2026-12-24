import { useEffect, useState } from 'react';
import {
  Briefcase,
  CalendarDays,
  Check,
  Copy,
  CreditCard,
  Edit3,
  Image as ImageIcon,
  MapPin,
  Receipt,
  Sparkles,
  Trash2,
  X,
  ZoomIn,
} from 'lucide-react';
import type { ReceiptRecord } from '../../types';
import { formatCurrency, formatLongDate } from '../../lib/dates';
import { loadReceiptImage } from '../../lib/receiptImages';
import { getReceiptTypeMeta } from '../../lib/receipts';
import { ReceiptHighlightChip } from './ReceiptHighlightChip';

interface ReceiptDetailModalProps {
  receipt: ReceiptRecord | null;
  currency: string;
  todayKey: string;
  onClose: () => void;
  onEdit: (receipt: ReceiptRecord) => void;
  onDelete: (receiptId: string) => void;
  onNotify: (message: string) => void;
}

export function ReceiptDetailModal({
  receipt,
  currency,
  todayKey,
  onClose,
  onEdit,
  onDelete,
  onNotify,
}: ReceiptDetailModalProps) {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!receipt) return;
    setZoomed(false);
    setConfirmDelete(false);
    setImageUrl(null);
    let cancelled = false;
    if (receipt.hasImage) {
      void loadReceiptImage(receipt.id).then((url) => {
        if (!cancelled) setImageUrl(url);
      });
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (zoomed) setZoomed(false);
        else onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      cancelled = true;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [receipt, onClose, zoomed]);

  if (!receipt) return null;

  const typeMeta = getReceiptTypeMeta(receipt.receiptType);

  function handleCopyAllDetails() {
    if (!receipt) return;
    const lines = [
      `${receipt.merchant} — ${formatCurrency(receipt.total, currency)} (${formatLongDate(receipt.date)}${receipt.time ? ` ${receipt.time}` : ''})`,
      receipt.summary,
      '',
      ...receipt.highlights.map((h) => `• ${h.label}: ${h.value}`),
    ];
    if (receipt.paymentMethod) {
      lines.push(`• Payment: ${receipt.paymentMethod}`);
    }
    if (receipt.notes) {
      lines.push(`• Note: ${receipt.notes}`);
    }
    navigator.clipboard
      ?.writeText(lines.join('\n'))
      .then(() => {
        setCopiedSummary(true);
        onNotify('Receipt details copied');
        window.setTimeout(() => setCopiedSummary(false), 1800);
      })
      .catch(() => onNotify('Copy not supported in this browser'));
  }

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#0D111C]/65 px-3 py-6 backdrop-blur-xs sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-detail-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="surface-card my-auto w-full max-w-3xl overflow-hidden rounded-[28px] border border-slate-200/80 bg-white shadow-2xl dark:border-[#262E43] dark:bg-[#171C2B]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6 dark:border-[#242B40]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#E9F8F8] px-2.5 py-0.5 text-[11px] font-bold text-[#155E63] dark:bg-[#193338] dark:text-[#8CE3CB]">
                <Receipt className="h-3 w-3" />
                {typeMeta.label}
              </span>
              <span className="rounded-full bg-[#F3F5F8] px-2.5 py-0.5 text-[11px] font-semibold text-[#4C5870] dark:bg-[#1F2537] dark:text-[#A0ADC6]">
                {receipt.category}
              </span>
              {receipt.isTaxDeductible && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#DFEEC7] px-2.5 py-0.5 text-[11px] font-bold text-[#2D5B1E] dark:bg-[#243222] dark:text-[#B6E394]">
                  <Briefcase className="h-3 w-3" />
                  Tax-Deductible
                </span>
              )}
              {receipt.isBusiness && !receipt.isTaxDeductible && (
                <span className="rounded-full bg-[#D7E3FA] px-2.5 py-0.5 text-[11px] font-bold text-[#2B4380] dark:bg-[#20293E] dark:text-[#93B4FF]">
                  Business
                </span>
              )}
            </div>

            <h2
              id="receipt-detail-title"
              className="mt-2 text-xl font-extrabold tracking-tight text-[#161B2E] sm:text-2xl dark:text-[#F2F5FA]"
            >
              {receipt.merchant}
            </h2>

            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#64708A] dark:text-[#8E9AB2]">
              <span className="inline-flex items-center gap-1">
                <CalendarDays className="h-3.5 w-3.5 shrink-0" />
                {formatLongDate(receipt.date)}
                {receipt.time ? ` · ${receipt.time}` : ''}
              </span>
              {receipt.merchantLocation && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  {receipt.merchantLocation}
                </span>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <div className="text-right">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#7B879E] dark:text-[#7E8BA3]">
                Total
              </span>
              <span className="text-2xl font-extrabold text-[#161B2E] tabular-nums dark:text-[#F2F5FA]">
                {formatCurrency(receipt.total, currency)}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close receipt details"
              className="ml-1 flex h-9 w-9 items-center justify-center rounded-full bg-[#F3F5F8] text-[#4C5870] transition hover:bg-[#E7EBF2] hover:text-[#161B2E] dark:bg-[#1F2537] dark:text-[#A0ADC6] dark:hover:bg-[#2A334B] dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="max-h-[75vh] space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
          {/* At-a-Glance Summary */}
          <div className="flex items-start gap-3 rounded-2xl border border-[#B4E4E5]/70 bg-[#E9F8F8]/60 p-4 dark:border-[#274B52] dark:bg-[#193338]/60">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#155E63] dark:text-[#8CE3CB]" />
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#155E63] dark:text-[#8CE3CB]">
                At a Glance
              </p>
              <p className="mt-0.5 text-sm font-semibold text-[#161B2E] dark:text-[#F2F5FA]">
                {receipt.summary}
              </p>
            </div>
          </div>

          {/* Payment & Tax/Tip Strip */}
          {(receipt.paymentMethod ||
            receipt.subtotal !== undefined ||
            receipt.tax !== undefined ||
            receipt.tip !== undefined) && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {receipt.paymentMethod && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F5F7FA] px-3 py-1.5 font-medium text-[#39455E] dark:bg-[#1F2537] dark:text-[#CBD5E1]">
                  <CreditCard className="h-3.5 w-3.5 text-[#64708A] dark:text-[#8E9AB2]" />
                  {receipt.paymentMethod}
                </span>
              )}
              {receipt.subtotal !== undefined && (
                <span className="rounded-full bg-[#F5F7FA] px-3 py-1.5 font-medium text-[#4C5870] tabular-nums dark:bg-[#1F2537] dark:text-[#A0ADC6]">
                  Subtotal {formatCurrency(receipt.subtotal, currency)}
                </span>
              )}
              {receipt.tax !== undefined && (
                <span className="rounded-full bg-[#F5F7FA] px-3 py-1.5 font-medium text-[#4C5870] tabular-nums dark:bg-[#1F2537] dark:text-[#A0ADC6]">
                  Tax {formatCurrency(receipt.tax, currency)}
                </span>
              )}
              {receipt.tip !== undefined && receipt.tip > 0 && (
                <span className="rounded-full bg-[#F5F7FA] px-3 py-1.5 font-medium text-[#4C5870] tabular-nums dark:bg-[#1F2537] dark:text-[#A0ADC6]">
                  Tip {formatCurrency(receipt.tip, currency)}
                </span>
              )}
            </div>
          )}

          {/* Adaptive Important Details Grid */}
          {receipt.highlights.length > 0 && (
            <div>
              <div className="mb-2.5 flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#64708A] dark:text-[#8E9AB2]">
                  Important Details Captured ({receipt.highlights.length})
                </h3>
                <span className="text-[11px] text-[#7B879E] dark:text-[#7E8BA3]">
                  Tailored to this {typeMeta.shortLabel.toLowerCase()} receipt
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {receipt.highlights.map((hl) => (
                  <ReceiptHighlightChip
                    key={hl.id}
                    highlight={hl}
                    todayKey={todayKey}
                    variant="full"
                    onCopied={(label) => onNotify(`Copied ${label}`)}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Line Items */}
          {receipt.items.length > 0 && (
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 dark:border-[#262E43]">
              <div className="border-b border-slate-100 bg-[#F8F9FC] px-4 py-2.5 dark:border-[#242B40] dark:bg-[#1D2335]">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#64708A] dark:text-[#8E9AB2]">
                  Items & Services ({receipt.items.length})
                </h3>
              </div>
              <ul className="divide-y divide-slate-100 dark:divide-[#242B40]">
                {receipt.items.map((item) => (
                  <li key={item.id} className="flex items-start justify-between gap-3 px-4 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#161B2E] dark:text-[#F2F5FA]">
                        {item.name}
                        {item.quantity && item.quantity !== 1 ? (
                          <span className="ml-1.5 text-xs font-medium text-[#64708A] dark:text-[#8E9AB2]">
                            × {item.quantity}
                          </span>
                        ) : null}
                      </p>
                      {item.details && (
                        <p className="mt-0.5 text-xs text-[#64708A] dark:text-[#8E9AB2]">
                          {item.details}
                        </p>
                      )}
                    </div>
                    {typeof item.total === 'number' && (
                      <span className="shrink-0 font-bold text-[#161B2E] tabular-nums dark:text-[#F2F5FA]">
                        {formatCurrency(item.total, currency)}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Personal Notes */}
          {receipt.notes && (
            <div className="rounded-2xl bg-[#F5F7FA] p-4 dark:bg-[#131826]">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#64708A] dark:text-[#8E9AB2]">
                Your Note
              </h3>
              <p className="mt-1 whitespace-pre-wrap text-sm text-[#161B2E] dark:text-[#E2E8F0]">
                {receipt.notes}
              </p>
            </div>
          )}

          {/* Original Receipt Photo */}
          {imageUrl && (
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-[#F8F9FC] dark:border-[#262E43] dark:bg-[#131826]">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5 dark:border-[#242B40]">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#64708A] dark:text-[#8E9AB2]">
                  <ImageIcon className="h-3.5 w-3.5" />
                  Original Receipt Photo
                </span>
                <button
                  type="button"
                  onClick={() => setZoomed(true)}
                  className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-[#161B2E] shadow-2xs transition hover:bg-slate-50 dark:bg-[#1F2537] dark:text-[#F2F5FA]"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                  Full size
                </button>
              </div>
              <button
                type="button"
                onClick={() => setZoomed(true)}
                className="block w-full bg-black/5 p-3 text-center dark:bg-black/30"
              >
                <img
                  src={imageUrl}
                  alt={`Receipt from ${receipt.merchant}`}
                  className="mx-auto max-h-72 rounded-xl object-contain shadow-sm"
                />
              </button>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-[#F8F9FC] px-5 py-3.5 sm:px-6 dark:border-[#242B40] dark:bg-[#131826]">
          <div className="flex items-center gap-2">
            {confirmDelete ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onDelete(receipt.id);
                    onClose();
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-rose-600 px-3.5 text-xs font-semibold text-white transition hover:bg-rose-700"
                >
                  Confirm delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="inline-flex h-9 items-center rounded-full px-3 text-xs font-semibold text-[#64708A] hover:text-[#161B2E] dark:text-[#8E9AB2] dark:hover:text-white"
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-500/15"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyAllDetails}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200/90 bg-white px-3.5 text-xs font-semibold text-[#161B2E] transition hover:bg-slate-50 dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#F2F5FA] dark:hover:bg-[#29324A]"
            >
              {copiedSummary ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-[#8CE3CB]" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy summary
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => onEdit(receipt)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#1E2438] px-4 text-xs font-semibold text-white transition hover:bg-[#2B334E] dark:bg-[#8CE3CB] dark:text-[#141926] dark:hover:bg-[#76D8BD]"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Edit details
            </button>
          </div>
        </div>
      </div>

      {/* Fullscreen Image Lightbox */}
      {zoomed && imageUrl && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 p-4"
          onClick={() => setZoomed(false)}
        >
          <button
            type="button"
            onClick={() => setZoomed(false)}
            aria-label="Close zoom view"
            className="absolute top-4 right-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={imageUrl}
            alt={`Full-size receipt from ${receipt.merchant}`}
            className="max-h-[92vh] max-w-[95vw] rounded-xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
