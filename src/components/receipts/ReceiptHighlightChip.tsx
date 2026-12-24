import { useState } from 'react';
import {
  CalendarClock,
  Car,
  Check,
  Copy,
  ExternalLink,
  FileText,
  Hash,
  HeartPulse,
  Link2,
  MapPin,
  Package,
  PenTool,
  Phone,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { ReceiptHighlight, ReceiptHighlightKind } from '../../types';
import { getDateCountdown, getSafeActionUrl } from '../../lib/receipts';

interface ReceiptHighlightChipProps {
  highlight: ReceiptHighlight;
  todayKey: string;
  variant?: 'compact' | 'full';
  onCopied?: (label: string) => void;
}

export function HighlightIcon({
  kind,
  className = 'h-3.5 w-3.5',
}: {
  kind: ReceiptHighlightKind;
  className?: string;
}) {
  switch (kind) {
    case 'tracking':
      return <Package className={className} />;
    case 'deadline':
    case 'date':
      return <CalendarClock className={className} />;
    case 'coverage':
      return <ShieldCheck className={className} />;
    case 'policy':
      return <FileText className={className} />;
    case 'phone':
      return <Phone className={className} />;
    case 'url':
      return <Link2 className={className} />;
    case 'location':
      return <MapPin className={className} />;
    case 'vehicle':
      return <Car className={className} />;
    case 'medical':
      return <HeartPulse className={className} />;
    case 'handwritten':
      return <PenTool className={className} />;
    case 'code':
      return <Hash className={className} />;
    default:
      return <Sparkles className={className} />;
  }
}

const KIND_ACCENT: Record<ReceiptHighlightKind, string> = {
  tracking: 'bg-[#E9F8F8] text-[#155E63] border-[#B4E4E5]/80 dark:bg-[#193338] dark:text-[#8CE3CB] dark:border-[#274B52]',
  deadline: 'bg-[#FEF3D9] text-[#8A5300] border-[#F1D89F]/80 dark:bg-[#3A3122] dark:text-[#F7CE76] dark:border-[#52452E]',
  date: 'bg-[#E9F0FD] text-[#2B4380] border-[#C3D4F6]/80 dark:bg-[#20293E] dark:text-[#93B4FF] dark:border-[#303E5E]',
  coverage: 'bg-[#EBF5DB] text-[#2D5B1E] border-[#CCE2AA]/80 dark:bg-[#243222] dark:text-[#B6E394] dark:border-[#364B33]',
  handwritten: 'bg-[#F3E8FF] text-[#6B21A8] border-[#E9D5FF] dark:bg-[#2E1E42] dark:text-[#D8B4FE] dark:border-[#493066]',
  medical: 'bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-500/12 dark:text-rose-300 dark:border-rose-500/25',
  location: 'bg-slate-100/90 text-[#39455E] border-slate-200/80 dark:bg-[#1F2537] dark:text-[#CBD5E1] dark:border-[#2A3248]',
  vehicle: 'bg-[#E9F0FD] text-[#2B4380] border-[#C3D4F6]/80 dark:bg-[#20293E] dark:text-[#93B4FF] dark:border-[#303E5E]',
  phone: 'bg-slate-100/90 text-[#39455E] border-slate-200/80 dark:bg-[#1F2537] dark:text-[#CBD5E1] dark:border-[#2A3248]',
  url: 'bg-[#E9F8F8] text-[#155E63] border-[#B4E4E5]/80 dark:bg-[#193338] dark:text-[#8CE3CB] dark:border-[#274B52]',
  code: 'bg-slate-100/90 text-[#39455E] border-slate-200/80 dark:bg-[#1F2537] dark:text-[#CBD5E1] dark:border-[#2A3248]',
  policy: 'bg-slate-100/90 text-[#47526A] border-slate-200/80 dark:bg-[#1F2537] dark:text-[#A3B0C9] dark:border-[#2A3248]',
  detail: 'bg-slate-100/90 text-[#39455E] border-slate-200/80 dark:bg-[#1F2537] dark:text-[#CBD5E1] dark:border-[#2A3248]',
};

export function ReceiptHighlightChip({
  highlight,
  todayKey,
  variant = 'full',
  onCopied,
}: ReceiptHighlightChipProps) {
  const [copied, setCopied] = useState(false);
  const safeHref = getSafeActionUrl(highlight.actionUrl);
  const countdown = highlight.dateIso ? getDateCountdown(highlight.dateIso, todayKey) : null;

  function handleCopy(e: React.MouseEvent) {
    e.stopPropagation();
    navigator.clipboard
      ?.writeText(highlight.value)
      .then(() => {
        setCopied(true);
        onCopied?.(highlight.label);
        window.setTimeout(() => setCopied(false), 1800);
      })
      .catch(() => {
        // Ignore clipboard unavailability
      });
  }

  if (variant === 'compact') {
    return (
      <div
        className={`inline-flex max-w-full items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs ${KIND_ACCENT[highlight.kind]}`}
      >
        <HighlightIcon kind={highlight.kind} className="h-3.5 w-3.5 shrink-0 opacity-85" />
        <span className="shrink-0 font-medium opacity-75">{highlight.label}:</span>
        <span className="truncate font-bold">{highlight.value}</span>
        {countdown && (
          <span
            className={`ml-0.5 shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
              countdown.tone === 'today' || countdown.tone === 'urgent'
                ? 'bg-amber-600 text-white dark:bg-amber-400 dark:text-[#141926]'
                : countdown.tone === 'upcoming'
                  ? 'bg-[#155E63] text-white dark:bg-[#8CE3CB] dark:text-[#141926]'
                  : 'bg-black/10 text-current dark:bg-white/10'
            }`}
          >
            {countdown.label}
          </span>
        )}
        {highlight.copyable && (
          <button
            type="button"
            onClick={handleCopy}
            title={`Copy ${highlight.label}`}
            aria-label={`Copy ${highlight.label}`}
            className="ml-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-white/70 text-current transition hover:bg-white dark:bg-black/20 dark:hover:bg-black/35"
          >
            {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
          </button>
        )}
      </div>
    );
  }

  const isExternalWeb = Boolean(safeHref && /^https?:\/\//i.test(safeHref));

  return (
    <div
      className={`flex flex-col justify-between gap-2.5 rounded-2xl border p-3.5 transition ${KIND_ACCENT[highlight.kind]}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider opacity-80">
          <HighlightIcon kind={highlight.kind} className="h-3.5 w-3.5 shrink-0" />
          <span>{highlight.label}</span>
        </div>
        {countdown && (
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
              countdown.tone === 'today' || countdown.tone === 'urgent'
                ? 'bg-amber-600 text-white dark:bg-amber-400 dark:text-[#141926]'
                : countdown.tone === 'upcoming'
                  ? 'bg-[#155E63] text-white dark:bg-[#8CE3CB] dark:text-[#141926]'
                  : 'bg-black/10 text-current dark:bg-white/10'
            }`}
          >
            {countdown.label}
          </span>
        )}
      </div>

      <p className="break-words text-sm font-bold leading-snug">{highlight.value}</p>

      {(highlight.copyable || safeHref) && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          {highlight.copyable && (
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex h-7 items-center gap-1 rounded-full bg-white/85 px-2.5 text-[11px] font-semibold text-[#161B2E] shadow-2xs transition hover:bg-white dark:bg-[#141926]/80 dark:text-[#F2F5FA] dark:hover:bg-[#141926]"
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3 text-emerald-600 dark:text-[#8CE3CB]" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  Copy
                </>
              )}
            </button>
          )}

          {safeHref && (
            <a
              href={safeHref}
              target={isExternalWeb ? '_blank' : undefined}
              rel={isExternalWeb ? 'noopener noreferrer' : undefined}
              onClick={(e) => e.stopPropagation()}
              className="inline-flex h-7 items-center gap-1 rounded-full bg-[#1E2438] px-3 text-[11px] font-semibold text-white transition hover:bg-[#2B334E] dark:bg-[#8CE3CB] dark:text-[#141926] dark:hover:bg-[#76D8BD]"
            >
              <span>{highlight.actionLabel || (isExternalWeb ? 'Open link' : 'Call')}</span>
              {isExternalWeb && <ExternalLink className="h-3 w-3" />}
            </a>
          )}
        </div>
      )}
    </div>
  );
}
