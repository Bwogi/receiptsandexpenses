import { useState } from 'react';
import { Banknote, Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { DaySummary, IncomeEntry, WeekSummary } from '../../types';
import { formatCurrency, formatLongDate } from '../../lib/dates';
import { ProgressRing } from '../ui/ProgressRing';

interface EntriesListCardProps {
  currency: string;
  selectedDate: string;
  selectedDay: DaySummary;
  weekSummary: WeekSummary;
  onOpenLogModal: () => void;
  onUpdateEntry: (dateKey: string, entryId: string, amount: number, note: string) => void;
  onDeleteEntry: (dateKey: string, entryId: string) => void;
}

export function EntriesListCard({
  currency,
  selectedDate,
  selectedDay,
  weekSummary,
  onOpenLogModal,
  onUpdateEntry,
  onDeleteEntry,
}: EntriesListCardProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editAmount, setEditAmount] = useState('');
  const [editNote, setEditNote] = useState('');

  const workdaysHitPct =
    weekSummary.workdaysTotal > 0
      ? Math.round((weekSummary.daysHit / weekSummary.workdaysTotal) * 100)
      : 0;

  function startEdit(entry: IncomeEntry) {
    setEditingId(entry.id);
    setEditAmount(String(entry.amount));
    setEditNote(entry.note);
  }

  function saveEdit(entryId: string) {
    const parsed = Number.parseFloat(editAmount);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    onUpdateEntry(selectedDate, entryId, parsed, editNote.trim());
    setEditingId(null);
  }

  return (
    <section className="surface-card flex flex-col justify-between rounded-[24px] border border-slate-200/70 bg-white p-5 sm:p-6 lg:col-span-5 dark:border-[#262E43] dark:bg-[#171C2B]">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#161B2E] dark:text-[#F2F5FA]">
              {selectedDay.isToday ? "Today's logged shifts" : 'Logged shifts'}
            </h2>
            <p className="mt-0.5 text-xs text-[#64708A] dark:text-[#8E9AB2]">
              {formatLongDate(selectedDate).split(',')[0]} ·{' '}
              {formatCurrency(selectedDay.earned, currency)} total
            </p>
          </div>
          <ProgressRing
            percent={workdaysHitPct}
            label={`${weekSummary.daysHit}/${weekSummary.workdaysTotal}`}
            size={48}
            strokeWidth={4.5}
          />
        </div>

        <div className="mt-4">
          {selectedDay.entries.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-7 text-center text-xs text-[#7B879E] dark:border-[#2A3248] dark:text-[#7E8BA3]">
              <p>
                Nothing logged yet for{' '}
                {selectedDay.isToday ? 'today' : formatLongDate(selectedDate).split(',')[0]}.
              </p>
              <button
                type="button"
                onClick={onOpenLogModal}
                className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-full bg-[#1E2438] px-4 text-xs font-semibold text-white transition hover:bg-[#2B334E] dark:bg-[#8CE3CB] dark:text-[#141926] dark:hover:bg-[#76D8BD]"
              >
                <Plus className="h-3.5 w-3.5" />
                {selectedDay.isToday
                  ? 'Log Today’s Income'
                  : `Log ${formatLongDate(selectedDate).split(',')[0]}’s Income`}
              </button>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {selectedDay.entries.map((entry) => {
                const isEditing = editingId === entry.id;

                if (isEditing) {
                  return (
                    <li
                      key={entry.id}
                      className="space-y-2 rounded-2xl border border-[#1E2438]/30 bg-[#F5F7FA] p-3 dark:border-[#8CE3CB]/40 dark:bg-[#1F2537]"
                    >
                      <div className="flex items-center gap-2">
                        <div className="relative w-28 shrink-0">
                          <span className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-xs font-bold text-[#7B879E]">
                            {currency}
                          </span>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            inputMode="decimal"
                            value={editAmount}
                            onChange={(e) => setEditAmount(e.target.value)}
                            aria-label="Edit entry amount"
                            className="h-9 w-full rounded-xl border border-slate-200 bg-white pl-6 pr-2 text-base font-bold text-[#161B2E] tabular-nums outline-none focus:border-[#1E2438] sm:text-sm dark:border-[#343E57] dark:bg-[#171C2B] dark:text-[#F2F5FA] dark:focus:border-[#8CE3CB] dark:focus:bg-[#242C42]"
                          />
                        </div>
                        <input
                          type="text"
                          value={editNote}
                          onChange={(e) => setEditNote(e.target.value)}
                          placeholder="Note"
                          aria-label="Edit entry note"
                          className="h-9 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-base text-[#161B2E] outline-none placeholder:text-[#8B97AE] focus:border-[#1E2438] sm:text-sm dark:border-[#343E57] dark:bg-[#171C2B] dark:text-[#F2F5FA] dark:placeholder:text-[#6E7A94] dark:focus:border-[#8CE3CB] dark:focus:bg-[#242C42]"
                        />
                      </div>
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="inline-flex h-8 items-center gap-1 rounded-full bg-white px-3 text-xs font-semibold text-[#64708A] hover:text-[#161B2E] dark:bg-[#171C2B] dark:text-[#A0ADC6]"
                        >
                          <X className="h-3.5 w-3.5" />
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => saveEdit(entry.id)}
                          className="inline-flex h-8 items-center gap-1 rounded-full bg-[#1E2438] px-3 text-xs font-semibold text-white hover:opacity-90 dark:bg-[#8CE3CB] dark:text-[#141926]"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Save
                        </button>
                      </div>
                    </li>
                  );
                }

                return (
                  <li
                    key={entry.id}
                    className="flex items-center justify-between gap-2.5 rounded-2xl border border-transparent bg-[#F5F7FA] px-3.5 py-3 transition hover:border-slate-200/80 dark:border-[#2A3248] dark:bg-[#1F2537] dark:hover:border-[#37425E]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#D9F2EC] text-[#11684E] dark:bg-[#1D3E3C] dark:text-[#8CE3CB]">
                        <Banknote className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#161B2E] dark:text-[#F2F5FA]">
                          {entry.note || 'Income entry'}
                        </p>
                        <p className="text-[11px] text-[#64708A] dark:text-[#8E9AB2]">
                          {new Date(entry.createdAt).toLocaleTimeString([], {
                            hour: 'numeric',
                            minute: '2-digit',
                          })}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <span className="mr-1 text-sm font-bold text-[#161B2E] tabular-nums dark:text-[#F2F5FA]">
                        +{formatCurrency(entry.amount, currency)}
                      </span>
                      <button
                        type="button"
                        onClick={() => startEdit(entry)}
                        className="flex h-8 w-8 items-center justify-center rounded-xl text-[#7B879E] transition hover:bg-black/5 hover:text-[#161B2E] dark:text-[#8E9AB2] dark:hover:bg-white/10 dark:hover:text-white"
                        aria-label="Edit income entry"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteEntry(selectedDate, entry.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-xl text-[#7B879E] transition hover:bg-rose-500/12 hover:text-rose-600 dark:text-[#8E9AB2] dark:hover:text-rose-300"
                        aria-label="Delete income entry"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
