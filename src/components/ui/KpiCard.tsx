import type { ReactNode } from 'react';

export type KpiTone = 'sand' | 'periwinkle' | 'aqua' | 'sage' | 'surface';
type ValueTone = 'default' | 'positive' | 'negative';

interface KpiCardProps {
  label: string;
  value: string;
  valueSuffix?: string;
  valueTone?: ValueTone;
  tone?: KpiTone;
  icon?: ReactNode;
  rightVisual?: ReactNode;
  badge?: ReactNode;
  footer?: ReactNode;
  progressPct?: number;
}

const CARD_STYLE: Record<KpiTone, string> = {
  sand: 'bg-[#F9E6BE] border-[#F1D89F]/70 dark:bg-[#3A3122] dark:border-[#52452E]',
  periwinkle: 'bg-[#D7E3FA] border-[#C3D4F6]/70 dark:bg-[#20293E] dark:border-[#303E5E]',
  aqua: 'bg-[#CCEFEF] border-[#B4E4E5]/70 dark:bg-[#193338] dark:border-[#274B52]',
  sage: 'bg-[#DFEEC7] border-[#CCE2AA]/70 dark:bg-[#243222] dark:border-[#364B33]',
  surface:
    'bg-white border-slate-200/80 surface-card dark:bg-[#171C2B] dark:border-[#262E43]',
};

const VALUE_COLOR: Record<ValueTone, string> = {
  default: 'text-[#161B2E] dark:text-[#F2F5FA]',
  positive: 'text-[#11684E] dark:text-[#7CE5C5]',
  negative: 'text-[#B91C1C] dark:text-[#FCA5A5]',
};

export function KpiCard({
  label,
  value,
  valueSuffix,
  valueTone = 'default',
  tone = 'surface',
  icon,
  rightVisual,
  badge,
  footer,
  progressPct,
}: KpiCardProps) {
  return (
    <div
      className={`flex flex-col justify-between rounded-[22px] border p-4 transition-colors sm:p-5 ${CARD_STYLE[tone]}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#47526A] dark:text-[#A3B0C9]">
            {icon && <span className="shrink-0 opacity-80">{icon}</span>}
            <span className="truncate">{label}</span>
          </div>

          <div className="mt-2 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
            <span
              className={`text-2xl font-bold tracking-tight tabular-nums sm:text-[26px] ${VALUE_COLOR[valueTone]}`}
            >
              {value}
            </span>
            {valueSuffix && (
              <span className="text-xs font-medium text-[#5C6880] tabular-nums dark:text-[#9AA6BE]">
                {valueSuffix}
              </span>
            )}
          </div>
        </div>

        {rightVisual && <div className="shrink-0 self-center">{rightVisual}</div>}
      </div>

      {typeof progressPct === 'number' && (
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
          <div
            className="h-full rounded-full bg-[#1E2438] transition-all duration-300 dark:bg-[#8CE3CB]"
            style={{ width: `${Math.min(100, Math.max(0, progressPct))}%` }}
          />
        </div>
      )}

      {(badge || footer) && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[#4C5870] dark:text-[#A0ADC6]">
          {badge}
          {footer && <div className="min-w-0 flex-1 leading-snug">{footer}</div>}
        </div>
      )}
    </div>
  );
}
