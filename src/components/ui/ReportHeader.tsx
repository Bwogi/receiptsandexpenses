import { ChevronLeft, ChevronRight, Copy, Download, Printer } from 'lucide-react';

interface ReportHeaderProps {
  eyebrow: string;
  title: string;
  currentLabel: string;
  isCurrent: boolean;
  onPrev: () => void;
  onCurrent: () => void;
  onNext: () => void;
  onExportCsv: () => void;
  onCopySummary?: () => void;
  prevAriaLabel: string;
  nextAriaLabel: string;
}

export function ReportHeader({
  eyebrow,
  title,
  currentLabel,
  isCurrent,
  onPrev,
  onCurrent,
  onNext,
  onExportCsv,
  onCopySummary,
  prevAriaLabel,
  nextAriaLabel,
}: ReportHeaderProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <p className="text-xs font-medium text-[#64708A] dark:text-[#8E9AB2]">{eyebrow}</p>
        <h1 className="mt-0.5 truncate text-2xl font-bold tracking-tight text-[#161B2E] sm:text-3xl dark:text-[#F2F5FA]">
          {title}
        </h1>
      </div>

      <div className="no-print flex flex-wrap items-center gap-2">
        <div className="flex flex-1 items-center justify-between rounded-full border border-slate-200/80 bg-white p-1 shadow-xs sm:flex-none dark:border-[#262E43] dark:bg-[#171C2B]">
          <button
            type="button"
            onClick={onPrev}
            className="flex h-8 w-8 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-[#232A3E] dark:hover:text-white"
            aria-label={prevAriaLabel}
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onCurrent}
            disabled={isCurrent}
            className="px-3 py-1 text-xs font-semibold text-[#161B2E] transition hover:opacity-80 disabled:opacity-45 dark:text-[#F2F5FA]"
          >
            {currentLabel}
          </button>
          <button
            type="button"
            onClick={onNext}
            className="flex h-8 w-8 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-[#232A3E] dark:hover:text-white"
            aria-label={nextAriaLabel}
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          {onCopySummary && (
            <button
              type="button"
              onClick={onCopySummary}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-3.5 text-xs font-semibold text-[#161B2E] shadow-xs transition hover:bg-slate-50 dark:border-[#262E43] dark:bg-[#171C2B] dark:text-[#F2F5FA] dark:hover:bg-[#1F263A]"
            >
              <Copy className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Copy</span>
            </button>
          )}
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-slate-200/80 bg-white px-4 text-xs font-semibold text-[#161B2E] shadow-xs transition hover:bg-slate-50 dark:border-[#262E43] dark:bg-[#171C2B] dark:text-[#F2F5FA] dark:hover:bg-[#1F263A]"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#1E2438] px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-[#2B334E] dark:bg-[#8CE3CB] dark:text-[#141926] dark:hover:bg-[#76D8BD]"
          >
            <Printer className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Print / PDF</span>
            <span className="sm:hidden">PDF</span>
          </button>
        </div>
      </div>
    </div>
  );
}
