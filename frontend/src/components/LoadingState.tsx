import type { LucideIcon } from 'lucide-react';
import { Clock, Database } from 'lucide-react';

interface LoadingStateProps {
  variant?: 'skeleton' | 'empty' | 'pending';
  title?: string;
  description?: string;
  icon?: LucideIcon;
  actionLabel?: string;
  onAction?: () => void;
  rows?: number;
}

export function LoadingState({
  variant = 'empty',
  title = 'Awaiting Data',
  description = 'No records are available yet.',
  icon: CustomIcon,
  actionLabel,
  onAction,
  rows = 3,
}: LoadingStateProps) {
  if (variant === 'skeleton') {
    return (
      <div
        className="space-y-3 animate-pulse"
        aria-busy="true"
        aria-label="Loading content"
      >
        {Array.from({ length: rows }).map((_, index) => (
          <div
            key={index}
            className="h-10 rounded-lg bg-slate-100 border border-slate-200/70"
          />
        ))}
      </div>
    );
  }

  const Icon = CustomIcon ?? (variant === 'pending' ? Clock : Database);
  const iconStyle =
    variant === 'pending'
      ? 'bg-amber-50 text-amber-700 border-amber-200'
      : 'bg-slate-100 text-slate-600 border-slate-200';

  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-6 text-center flex flex-col items-center justify-center gap-3">
      <div
        className={`w-10 h-10 rounded-lg border flex items-center justify-center ${iconStyle}`}
      >
        <Icon className="w-5 h-5" />
      </div>
      <div className="max-w-md space-y-1">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        <p className="text-xs text-slate-600 leading-relaxed">{description}</p>
      </div>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-1 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
