import { Tag } from 'lucide-react';
import type { SourceBreakdownItem } from '../../types';
import { formatCurrency } from '../../lib/dates';

interface SourceBreakdownCardProps {
  items: SourceBreakdownItem[];
  currency: string;
  periodLabel: string;
}

const BAR_COLORS = [
  'bg-[#3F949C] dark:bg-[#8CE3CB]',
  'bg-[#4F74C9] dark:bg-[#93B4FF]',
  'bg-[#D99B26] dark:bg-[#F7CE76]',
  'bg-[#4E9F6E] dark:bg-[#7CE5C5]',
  'bg-[#8B68C8] dark:bg-[#C4B5FD]',
  'bg-[#64748B] dark:bg-[#94A3B8]',
];

export function SourceBreakdownCard({
  items,
  currency,
  periodLabel,
}: SourceBreakdownCardProps) {
  if (items.length === 0) return null;

  return (
    <section className="surface-card rounded-[24px] border border-slate-200/70 bg-white p-4 sm:p-6 dark:border-[#262E43] dark:bg-[#171C2B]">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Tag className="h-4 w-4 text-[#64708A] dark:text-[#8E9AB2]" />
          <div>
            <h2 className="text-base font-bold text-[#161B2E] dark:text-[#F2F5FA]">
              Income by Source
            </h2>
            <p className="text-xs text-[#64708A] dark:text-[#8E9AB2]">
              Earnings distribution across tags in {periodLabel}
            </p>
          </div>
        </div>
      </div>

      {/* Stacked proportion bar */}
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-[#ECEFF5] dark:bg-[#232A3E]">
        {items.map((item, idx) => (
          <div
            key={item.source}
            style={{ width: `${Math.max(item.percent, 2)}%` }}
            className={`h-full transition-all ${BAR_COLORS[idx % BAR_COLORS.length]}`}
            title={`${item.source}: ${formatCurrency(item.total, currency)} (${item.percent}%)`}
          />
        ))}
      </div>

      <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item, idx) => (
          <div
            key={item.source}
            className="flex items-center justify-between gap-3 rounded-2xl bg-[#F5F7FA] px-3.5 py-2.5 dark:border dark:border-[#2A3248] dark:bg-[#1F2537]"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className={`h-2.5 w-2.5 shrink-0 rounded-full ${BAR_COLORS[idx % BAR_COLORS.length]}`}
              />
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-[#161B2E] dark:text-[#F2F5FA]">
                  {item.source}
                </p>
                <p className="text-[11px] text-[#64708A] dark:text-[#8E9AB2]">
                  {item.count} {item.count === 1 ? 'entry' : 'entries'} · {item.percent}%
                </p>
              </div>
            </div>
            <span className="shrink-0 text-sm font-bold text-[#161B2E] tabular-nums dark:text-[#F2F5FA]">
              {formatCurrency(item.total, currency)}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
