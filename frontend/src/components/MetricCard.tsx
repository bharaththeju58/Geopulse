import type { LucideIcon } from 'lucide-react';
import { ArrowRight } from 'lucide-react';

export type MetricTone = 'blue' | 'green' | 'orange' | 'red' | 'slate';

const TONE_STYLES: Record<MetricTone, { iconBox: string; statusText: string }> = {
  blue: {
    iconBox: 'bg-blue-50 text-blue-600',
    statusText: 'text-blue-700',
  },
  green: {
    iconBox: 'bg-emerald-50 text-emerald-700',
    statusText: 'text-emerald-700',
  },
  orange: {
    iconBox: 'bg-amber-50 text-amber-700',
    statusText: 'text-amber-700',
  },
  red: {
    iconBox: 'bg-red-50 text-red-700',
    statusText: 'text-red-700',
  },
  slate: {
    iconBox: 'bg-slate-100 text-slate-700',
    statusText: 'text-slate-600',
  },
};

interface MetricCardProps {
  title: string;
  value: string;
  unit?: string;
  statusLabel?: string;
  description: string;
  icon: LucideIcon;
  tone?: MetricTone;
  actionLabel?: string;
  onAction?: () => void;
}

export function MetricCard({
  title,
  value,
  unit,
  statusLabel,
  description,
  icon: Icon,
  tone = 'blue',
  actionLabel,
  onAction,
}: MetricCardProps) {
  const styles = TONE_STYLES[tone];

  return (
    <article className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col justify-between gap-4">
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
            {statusLabel && (
              <p className={`text-xs font-medium mt-0.5 ${styles.statusText}`}>
                {statusLabel}
              </p>
            )}
          </div>
          <div
            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${styles.iconBox}`}
          >
            <Icon className="w-4 h-4" />
          </div>
        </div>

        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-bold tracking-tight text-slate-900 font-mono-tabular">
            {value}
          </span>
          {unit && <span className="text-xs font-medium text-slate-500">{unit}</span>}
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">{description}</p>
      </div>

      {actionLabel && onAction && (
        <div className="pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onAction}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700 focus-visible:outline-none focus-visible:underline whitespace-nowrap"
          >
            <span>{actionLabel}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </article>
  );
}
