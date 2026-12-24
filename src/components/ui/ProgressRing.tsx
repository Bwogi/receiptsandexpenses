interface ProgressRingProps {
  percent: number;
  label: string;
  size?: number;
  strokeWidth?: number;
  trackClassName?: string;
  indicatorClassName?: string;
  labelClassName?: string;
}

export function ProgressRing({
  percent,
  label,
  size = 50,
  strokeWidth = 5,
  trackClassName = 'stroke-[#1E6F78]/15 dark:stroke-white/15',
  indicatorClassName = 'stroke-[#1B7A7E] dark:stroke-[#6CD9C8]',
  labelClassName = 'text-[11px] font-bold text-[#161B2E] dark:text-[#F2F5FA]',
}: ProgressRingProps) {
  const clamped = Math.min(100, Math.max(0, percent));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className={trackClassName}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className={`transition-all duration-500 ${indicatorClassName}`}
        />
      </svg>
      <span className={`absolute tabular-nums ${labelClassName}`}>{label}</span>
    </div>
  );
}
