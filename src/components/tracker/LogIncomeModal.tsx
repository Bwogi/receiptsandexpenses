import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CalendarDays, Plus, X } from 'lucide-react';
import type { AppSettings, DaySummary } from '../../types';
import { formatCurrency, formatLongDate } from '../../lib/dates';

interface LogIncomeModalProps {
  isOpen: boolean;
  dateKey: string;
  daySummary: DaySummary;
  settings: AppSettings;
  onClose: () => void;
  onAddEntry: (dateKey: string, amount: number, note: string) => void;
}

const SOURCE_CHIPS = [
  'Day Job',
  'Uber / Lyft',
  'Delivery',
  'Client',
  'Tips',
  'Side Gig',
] as const;

export function LogIncomeModal({
  isOpen,
  dateKey,
  daySummary,
  settings,
  onClose,
  onAddEntry,
}: LogIncomeModalProps) {
  const [amountInput, setAmountInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [selectedSource, setSelectedSource] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const amountRef = useRef<HTMLInputElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const { currencySymbol: cur, dailyMinimum } = settings;
  const amountStillNeeded =
    daySummary.isRestDay || daySummary.isExcusedDay
      ? 0
      : Math.max(0, Math.round((daySummary.target - daySummary.earned) * 100) / 100);
  const halfShiftPreset = Math.round((dailyMinimum * 0.5) / 5) * 5;

  // Reset form ONLY when the modal opens or target date changes (never on parent re-renders)
  useEffect(() => {
    if (!isOpen) return;
    setAmountInput('');
    setNoteInput('');
    setSelectedSource('');
    setErrorMsg('');

    const focusTimer = window.setTimeout(() => {
      amountRef.current?.focus();
    }, 40);

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onCloseRef.current();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, dateKey]);

  if (!isOpen) return null;

  function resolveNote(fallback: string): string {
    const trimmed = noteInput.trim();
    if (trimmed && selectedSource && !trimmed.toLowerCase().includes(selectedSource.toLowerCase())) {
      return `${selectedSource} — ${trimmed}`;
    }
    return trimmed || selectedSource || fallback;
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const parsed = Number.parseFloat(amountInput);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setErrorMsg('Enter an amount greater than 0.');
      amountRef.current?.focus();
      return;
    }
    onAddEntry(dateKey, parsed, resolveNote('Income entry'));
    onClose();
  }

  function handleQuickAdd(amount: number, label: string) {
    if (amount <= 0) return;
    onAddEntry(dateKey, amount, selectedSource ? `${selectedSource} — ${label}` : label);
    onClose();
  }

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#0D111C]/60 px-3.5 pt-10 pb-6 backdrop-blur-xs sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="log-income-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="surface-card w-full max-w-md rounded-[28px] border border-slate-200/80 bg-white p-5 shadow-2xl sm:p-6 dark:border-[#262E43] dark:bg-[#171C2B]">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="log-income-modal-title"
              className="text-lg font-extrabold tracking-tight text-[#161B2E] dark:text-[#F2F5FA]"
            >
              Log income
            </h2>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[#64708A] dark:text-[#8E9AB2]">
              <CalendarDays className="h-3.5 w-3.5 shrink-0" />
              <span>
                {daySummary.isToday ? 'Today · ' : ''}
                {formatLongDate(dateKey)}
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F3F5F8] text-[#4C5870] transition hover:bg-[#E7EBF2] hover:text-[#161B2E] dark:bg-[#1F2537] dark:text-[#A0ADC6] dark:hover:bg-[#2A334B] dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Live Remaining Status Pill */}
        <div className="mt-4 flex items-center justify-between rounded-2xl bg-[#F5F7FA] px-3.5 py-2.5 text-xs dark:border dark:border-[#242B40] dark:bg-[#131826]">
          <span className="text-[#64708A] dark:text-[#8E9AB2]">
            {daySummary.isRestDay
              ? 'Rest day bonus'
              : daySummary.isExcusedDay
                ? 'Excused day off'
                : amountStillNeeded > 0
                  ? 'Still needed to win day'
                  : 'Daily minimum hit'}
          </span>
          <span className="font-bold text-[#161B2E] tabular-nums dark:text-[#8CE3CB]">
            {daySummary.isRestDay || daySummary.isExcusedDay
              ? `${formatCurrency(daySummary.earned, cur)} logged`
              : amountStillNeeded > 0
                ? formatCurrency(amountStillNeeded, cur)
                : `${formatCurrency(daySummary.earned, cur)} / ${formatCurrency(daySummary.target, cur)}`}
          </span>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Amount Input */}
          <div>
            <label
              htmlFor="modal-income-amount"
              className="block text-xs font-semibold text-[#4C5870] dark:text-[#A0ADC6]"
            >
              Amount ({cur})
            </label>
            <div className="relative mt-1.5">
              <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-xl font-bold text-[#7B879E]">
                {cur}
              </span>
              <input
                ref={amountRef}
                id="modal-income-amount"
                type="number"
                step="0.01"
                min="0"
                inputMode="decimal"
                placeholder="0.00"
                value={amountInput}
                onChange={(e) => {
                  setAmountInput(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                className="h-13 w-full rounded-2xl border border-slate-200/90 bg-[#F5F7FA] pl-9 pr-4 text-2xl font-bold text-[#161B2E] tabular-nums outline-none transition placeholder:text-[#8B97AE] focus:border-[#1E2438] focus:bg-white dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#F2F5FA] dark:placeholder:text-[#6E7A94] dark:focus:border-[#8CE3CB] dark:focus:bg-[#242C42]"
              />
            </div>
            {errorMsg && (
              <p className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-300">
                {errorMsg}
              </p>
            )}
          </div>

          {/* 1-Tap Source Chips */}
          <div>
            <span className="block text-xs font-semibold text-[#4C5870] dark:text-[#A0ADC6]">
              Source (optional)
            </span>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {SOURCE_CHIPS.map((tag) => {
                const active = selectedSource === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setSelectedSource((prev) => (prev === tag ? '' : tag))}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'bg-[#1B7A7E] text-white dark:bg-[#8CE3CB] dark:text-[#141926]'
                        : 'bg-[#F3F5F8] text-[#4C5870] hover:bg-[#E7EBF2] dark:bg-[#1F2537] dark:text-[#A0ADC6] dark:hover:bg-[#29324A]'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional Note */}
          <div>
            <label
              htmlFor="modal-income-note"
              className="block text-xs font-semibold text-[#4C5870] dark:text-[#A0ADC6]"
            >
              Note (optional)
            </label>
            <input
              id="modal-income-note"
              type="text"
              placeholder="e.g., Morning shift, evening rush..."
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-2xl border border-slate-200/90 bg-[#F5F7FA] px-4 text-base text-[#161B2E] outline-none transition placeholder:text-[#8B97AE] focus:border-[#1E2438] focus:bg-white sm:text-sm dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#F2F5FA] dark:placeholder:text-[#6E7A94] dark:focus:border-[#8CE3CB] dark:focus:bg-[#242C42]"
            />
          </div>

          <button
            type="submit"
            className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#1E2438] px-5 text-sm font-semibold text-white shadow-md transition hover:bg-[#2B334E] active:scale-[0.99] dark:bg-[#8CE3CB] dark:text-[#141926] dark:hover:bg-[#76D8BD]"
          >
            <Plus className="h-4 w-4" />
            Add Income
          </button>
        </form>

        {/* Quick Tap Amounts */}
        <div className="mt-4 border-t border-slate-100 pt-4 dark:border-[#242B40]">
          <p className="text-[11px] font-semibold text-[#7B879E] dark:text-[#7E8BA3]">
            Or quick-add in one tap
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {amountStillNeeded > 0 && amountStillNeeded !== dailyMinimum && (
              <button
                type="button"
                onClick={() => handleQuickAdd(amountStillNeeded, 'Completed daily minimum')}
                className="rounded-full bg-[#1B7A7E] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:opacity-90 tabular-nums dark:bg-[#8CE3CB] dark:text-[#141926]"
              >
                +{formatCurrency(amountStillNeeded, cur)} (Win Day)
              </button>
            )}
            <button
              type="button"
              onClick={() => handleQuickAdd(halfShiftPreset, 'Day Job — Shift')}
              className="rounded-full border border-slate-200/80 bg-[#F5F7FA] px-3 py-1.5 text-xs font-semibold text-[#39455E] transition hover:bg-[#ECEFF5] tabular-nums dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#CBD5E1] dark:hover:bg-[#29324A]"
            >
              +{formatCurrency(halfShiftPreset, cur)} Day Job
            </button>
            <button
              type="button"
              onClick={() => handleQuickAdd(100, 'Delivery — Shift')}
              className="rounded-full border border-slate-200/80 bg-[#F5F7FA] px-3 py-1.5 text-xs font-semibold text-[#39455E] transition hover:bg-[#ECEFF5] tabular-nums dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#CBD5E1] dark:hover:bg-[#29324A]"
            >
              +{formatCurrency(100, cur)}
            </button>
            <button
              type="button"
              onClick={() => handleQuickAdd(50, 'Tips — Quick add')}
              className="rounded-full border border-slate-200/80 bg-[#F5F7FA] px-3 py-1.5 text-xs font-semibold text-[#39455E] transition hover:bg-[#ECEFF5] tabular-nums dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#CBD5E1] dark:hover:bg-[#29324A]"
            >
              +{formatCurrency(50, cur)}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
