import { useEffect, useRef, useState } from 'react';
import { Check, Download, Eye, EyeOff, Flame, Share2, Sparkles, X } from 'lucide-react';
import type { AppSettings, WeekSummary } from '../../types';
import { formatCurrency, formatWeekRange, WEEKDAY_NAMES_SHORT } from '../../lib/dates';

interface ShareWinModalProps {
  isOpen: boolean;
  weekSummary: WeekSummary;
  workdayStreak: number;
  settings: AppSettings;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function renderWinCardToCanvas(
  canvas: HTMLCanvasElement,
  weekSummary: WeekSummary,
  workdayStreak: number,
  settings: AppSettings,
  hideAmounts: boolean
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const W = 1080;
  const H = 1280;
  canvas.width = W;
  canvas.height = H;

  const cur = settings.currencySymbol || '$';
  const weeklyPct =
    weekSummary.weeklyTarget > 0
      ? Math.min(100, Math.round((weekSummary.totalEarned / weekSummary.weeklyTarget) * 100))
      : 0;
  const weekWon = weekSummary.remainingForWeeklyGoal === 0 && weekSummary.weeklyTarget > 0;

  // Deep Navy Background with subtle ambient mint/blue glow
  ctx.fillStyle = '#0D111C';
  ctx.fillRect(0, 0, W, H);

  const glow1 = ctx.createRadialGradient(220, 180, 20, 220, 180, 520);
  glow1.addColorStop(0, 'rgba(140, 227, 203, 0.22)');
  glow1.addColorStop(1, 'rgba(140, 227, 203, 0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, W, H);

  const glow2 = ctx.createRadialGradient(880, 960, 20, 880, 960, 520);
  glow2.addColorStop(0, 'rgba(147, 180, 255, 0.16)');
  glow2.addColorStop(1, 'rgba(147, 180, 255, 0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, W, H);

  // Inner Card Surface
  drawRoundedRect(ctx, 56, 56, W - 112, H - 112, 48);
  ctx.fillStyle = '#171C2B';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#262E43';
  ctx.stroke();

  // Brand Row (Official more2day Rising Bars + Mint $ Coin Logo)
  const logoX = 110;
  const logoY = 112;
  const logoSize = 68;
  drawRoundedRect(ctx, logoX, logoY, logoSize, logoSize, 18);
  ctx.fillStyle = '#1D2437';
  ctx.fill();
  ctx.strokeStyle = '#2A3450';
  ctx.lineWidth = 2;
  ctx.stroke();

  const ls = logoSize / 512;
  const drawLogoBar = (bx: number, by: number, bw: number, bh: number, color: string) => {
    drawRoundedRect(ctx, logoX + bx * ls, logoY + by * ls, bw * ls, bh * ls, (bw / 2) * ls);
    ctx.fillStyle = color;
    ctx.fill();
  };
  drawLogoBar(97, 303, 57, 112, '#3F9298');
  drawLogoBar(176, 250, 57, 165, '#66B7B0');
  drawLogoBar(256, 196, 57, 219, '#8CE0C9');

  ctx.beginPath();
  ctx.arc(logoX + 363 * ls, logoY + 149 * ls, 52 * ls, 0, Math.PI * 2);
  ctx.fillStyle = '#8CE0C9';
  ctx.fill();

  ctx.fillStyle = '#1D2437';
  ctx.font = '900 10px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('$', logoX + 363 * ls, logoY + 150 * ls);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#F2F5FA';
  ctx.font = '800 34px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('more2day', 194, 146);

  // Slogan Pill (top right)
  drawRoundedRect(ctx, 680, 118, 290, 56, 28);
  ctx.fillStyle = '#193338';
  ctx.fill();
  ctx.strokeStyle = '#274B52';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#8CE3CB';
  ctx.font = '700 22px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Win every day', 825, 146);

  // Date Range & Headline
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8E9AB2';
  ctx.font = '600 26px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(formatWeekRange(weekSummary.weekStartKey).toUpperCase(), 110, 245);

  ctx.fillStyle = weekWon ? '#8CE3CB' : '#F2F5FA';
  ctx.font = '800 66px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  const headline = weekWon
    ? 'Weekly Goal Crushed!'
    : weekSummary.daysHit > 0
      ? `${weekSummary.daysHit} of ${weekSummary.workdaysTotal} Days Won`
      : 'Weekly Progress';
  ctx.fillText(headline, 110, 326);

  // Streak Badge
  if (workdayStreak > 0) {
    drawRoundedRect(ctx, 110, 378, 290, 56, 28);
    ctx.fillStyle = '#3A3122';
    ctx.fill();
    ctx.strokeStyle = '#5D4C2D';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#F7CE76';
    ctx.font = '700 24px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${workdayStreak}-Day Winning Streak`, 255, 407);
  }

  // 3 KPI Tiles
  const tileY = workdayStreak > 0 ? 470 : 410;
  const tileW = 272;
  const tileH = 190;
  const tileGap = 24;
  const startX = 110;

  const tiles = [
    {
      bg: '#193338',
      border: '#274B52',
      label: 'WEEKLY GOAL',
      labelColor: '#9FD3D7',
      value: hideAmounts ? `${weeklyPct}%` : formatCurrency(weekSummary.totalEarned, cur),
      valueColor: '#F2F5FA',
      sub: hideAmounts
        ? `${weekSummary.daysHit}/${weekSummary.workdaysTotal} days won`
        : `of ${formatCurrency(weekSummary.weeklyTarget, cur)} (${weeklyPct}%)`,
    },
    {
      bg: '#20293E',
      border: '#303E5E',
      label: 'DAYS WON',
      labelColor: '#A3B9E6',
      value: `${weekSummary.daysHit}/${weekSummary.workdaysTotal}`,
      valueColor: '#F2F5FA',
      sub: `${Math.round((weekSummary.daysHit / Math.max(1, weekSummary.workdaysTotal)) * 100)}% hit rate`,
    },
    {
      bg: '#243222',
      border: '#364B33',
      label: 'NET BALANCE',
      labelColor: '#A8CFA0',
      value: hideAmounts
        ? weekSummary.netBalanceToDate >= 0
          ? 'On Track'
          : 'Recovering'
        : formatCurrency(weekSummary.netBalanceToDate, cur, true),
      valueColor: weekSummary.netBalanceToDate >= 0 ? '#8CE3CB' : '#FDA4AF',
      sub:
        weekSummary.netBalanceToDate >= 0 ? 'Ahead of floor' : 'Building back up',
    },
  ];

  tiles.forEach((t, idx) => {
    const x = startX + idx * (tileW + tileGap);
    drawRoundedRect(ctx, x, tileY, tileW, tileH, 28);
    ctx.fillStyle = t.bg;
    ctx.fill();
    ctx.strokeStyle = t.border;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = t.labelColor;
    ctx.font = '700 20px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(t.label, x + 26, tileY + 42);

    ctx.fillStyle = t.valueColor;
    ctx.font = '800 44px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(t.value, x + 26, tileY + 106);

    ctx.fillStyle = t.labelColor;
    ctx.font = '600 20px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(t.sub, x + 26, tileY + 154);
  });

  // 7-Day Visual Bar Chart Card
  const chartY = tileY + tileH + 34;
  const chartH = 340;
  drawRoundedRect(ctx, startX, chartY, W - 220, chartH, 32);
  ctx.fillStyle = '#121725';
  ctx.fill();
  ctx.strokeStyle = '#242B40';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#F2F5FA';
  ctx.font = '700 24px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(
    hideAmounts
      ? 'Daily consistency vs. floor'
      : `Daily progress vs. ${formatCurrency(settings.dailyMinimum, cur)} floor`,
    startX + 32,
    chartY + 46
  );

  // Dashed target floor line
  const plotBottom = chartY + chartH - 64;
  const plotTop = chartY + 95;
  const plotH = plotBottom - plotTop;
  const maxVal = Math.max(
    settings.dailyMinimum * 1.25,
    ...weekSummary.days.map((d) => Math.max(d.earned, d.target))
  );
  const floorY = plotBottom - (settings.dailyMinimum / maxVal) * plotH;

  ctx.save();
  ctx.setLineDash([10, 8]);
  ctx.strokeStyle = 'rgba(140, 227, 203, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(startX + 32, floorY);
  ctx.lineTo(W - 142, floorY);
  ctx.stroke();
  ctx.restore();

  const barAreaW = W - 284;
  const colW = barAreaW / 7;
  const barW = 58;

  weekSummary.days.forEach((day, idx) => {
    const cx = startX + 32 + idx * colW + colW / 2;
    const bx = cx - barW / 2;
    const h = day.earned > 0 ? Math.max(14, (day.earned / maxVal) * plotH) : 10;
    const by = plotBottom - h;

    drawRoundedRect(ctx, bx, by, barW, h, 14);
    if (day.isRestDay || day.isExcusedDay) {
      ctx.fillStyle = day.earned > 0 ? '#8CE3CB' : '#232B40';
    } else if (day.status === 'hit') {
      ctx.fillStyle = '#52BAC0';
    } else if (day.status === 'shortfall') {
      ctx.fillStyle = '#FB7185';
    } else if (day.status === 'in_progress') {
      ctx.fillStyle = '#FBBF24';
    } else {
      ctx.fillStyle = '#232B40';
    }
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#8E9AB2';
    ctx.font = '700 22px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(
      day.isRestDay ? 'Off' : WEEKDAY_NAMES_SHORT[day.weekday],
      cx,
      plotBottom + 34
    );
  });

  // Clean Footer Watermark (built-in referral hook!)
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8CE3CB';
  ctx.font = '800 28px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('more2day.com', 110, H - 118);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#6E7A94';
  ctx.font = '600 22px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('Track your daily floor · Win every day', W - 110, H - 118);
}

export function ShareWinModal({
  isOpen,
  weekSummary,
  workdayStreak,
  settings,
  onClose,
  onNotify,
}: ShareWinModalProps) {
  const [hideAmounts, setHideAmounts] = useState(false);
  const [copied, setCopied] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    setCopied(false);

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onCloseRef.current();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !canvasRef.current) return;
    renderWinCardToCanvas(canvasRef.current, weekSummary, workdayStreak, settings, hideAmounts);
  }, [isOpen, weekSummary, workdayStreak, settings, hideAmounts]);

  if (!isOpen) return null;

  function handleDownload() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `more2day-win-${weekSummary.weekStartKey}.png`;
    a.click();
    setCopied(true);
    onNotify('Win card saved as PNG');
    window.setTimeout(() => setCopied(false), 2000);
  }

  async function handleNativeShare() {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const shareText = hideAmounts
      ? `Winning my week on more2day: ${weekSummary.daysHit}/${weekSummary.workdaysTotal} days won${
          workdayStreak > 0 ? ` · ${workdayStreak}-day streak` : ''
        }! Track your daily floor at https://more2day.com`
      : `Weekly progress on more2day: ${formatCurrency(weekSummary.totalEarned, settings.currencySymbol)} / ${formatCurrency(
          weekSummary.weeklyTarget,
          settings.currencySymbol
        )} (${weekSummary.daysHit}/${weekSummary.workdaysTotal} days won)! https://more2day.com`;

    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png')
      );
      if (blob && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        const file = new File([blob], `more2day-${weekSummary.weekStartKey}.png`, {
          type: 'image/png',
        });
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({
            title: 'My more2day Win Card',
            text: shareText,
            files: [file],
          });
          onNotify('Shared win card');
          return;
        }
        await navigator.share({
          title: 'My more2day Win Card',
          text: shareText,
          url: 'https://more2day.com',
        });
        onNotify('Shared progress');
        return;
      }
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return;
    }

    handleDownload();
  }

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#0D111C]/70 px-3.5 pt-8 pb-6 backdrop-blur-xs sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-win-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="surface-card w-full max-w-md rounded-[28px] border border-slate-200/80 bg-white p-5 shadow-2xl sm:p-6 dark:border-[#262E43] dark:bg-[#171C2B]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E6F7F4] text-[#11684E] dark:bg-[#193338] dark:text-[#8CE3CB]">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="share-win-title"
                className="text-lg font-extrabold tracking-tight text-[#161B2E] dark:text-[#F2F5FA]"
              >
                Share Your Win Card
              </h2>
              <p className="text-xs text-[#64708A] dark:text-[#8E9AB2]">
                Post your streak &amp; weekly progress anywhere
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F3F5F8] text-[#4C5870] transition hover:bg-[#E7EBF2] dark:bg-[#1F2537] dark:text-[#A0ADC6]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Privacy Toggle */}
        <div className="mt-4 flex items-center justify-between rounded-2xl bg-[#F5F7FA] px-3.5 py-2.5 dark:border dark:border-[#242B40] dark:bg-[#131826]">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#161B2E] dark:text-[#F2F5FA]">
            {hideAmounts ? (
              <EyeOff className="h-3.5 w-3.5 text-[#1B7A7E] dark:text-[#8CE3CB]" />
            ) : (
              <Eye className="h-3.5 w-3.5 text-[#64708A] dark:text-[#8E9AB2]" />
            )}
            <span>Hide exact dollar amounts</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={hideAmounts}
            onClick={() => setHideAmounts((prev) => !prev)}
            className={`relative h-6 w-11 rounded-full transition ${
              hideAmounts
                ? 'bg-[#1B7A7E] dark:bg-[#8CE3CB]'
                : 'bg-slate-300 dark:bg-[#2C354D]'
            }`}
          >
            <span
              className={`block h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                hideAmounts ? 'translate-x-5.5 dark:bg-[#141926]' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>

        {/* Live Canvas Preview */}
        <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200/80 bg-[#0D111C] dark:border-[#262E43]">
          <canvas
            ref={canvasRef}
            className="block h-auto w-full"
            aria-label="Preview of shareable weekly win card"
          />
        </div>

        {/* Actions */}
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => void handleNativeShare()}
            className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full bg-[#1E2438] px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-[#2B334E] dark:bg-[#8CE3CB] dark:text-[#141926] dark:hover:bg-[#76D8BD]"
          >
            <Share2 className="h-4 w-4" />
            <span>Share Image</span>
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full border border-slate-200/90 bg-[#F5F7FA] px-4 text-xs font-semibold text-[#161B2E] transition hover:bg-[#ECEFF5] dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#F2F5FA] dark:hover:bg-[#283047]"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-600 dark:text-[#8CE3CB]" /> : <Download className="h-4 w-4" />}
            <span>{copied ? 'Saved!' : 'Download PNG'}</span>
          </button>
        </div>

        {workdayStreak > 0 && (
          <p className="mt-3 flex items-center justify-center gap-1 text-[11px] font-medium text-[#7B879E] dark:text-[#7E8BA3]">
            <Flame className="h-3.5 w-3.5 text-amber-500" />
            Featuring your {workdayStreak}-day winning streak
          </p>
        )}
      </div>
    </div>
  );
}
