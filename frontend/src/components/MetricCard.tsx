import type { ReactNode } from 'react';

type MetricCardProps = {
  title: string;
  value: string;
  subtitle: string;
  accent: string;
  icon: ReactNode;
};

export function MetricCard({ title, value, subtitle, accent, icon }: MetricCardProps) {
  return (
    <div className="arena-card arena-card-lift relative overflow-hidden p-4 sm:p-5">
      {/* Left accent bar */}
      <div className={`absolute left-0 top-3 bottom-3 w-1 rounded-r-full ${accent}`} />

      <div className="relative min-w-0 pl-3 pr-12">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-arena-textMuted">
            {title}
          </p>
          <p className="mt-2 break-words font-display text-xl font-bold leading-tight text-arena-text sm:text-2xl">
            {value}
          </p>
          <p className="mt-1.5 text-xs leading-snug text-arena-textSecondary sm:text-sm">
            {subtitle}
          </p>
        </div>
        <div className="absolute right-0 top-0 grid h-10 w-10 place-items-center rounded-xl bg-arena-primaryLight text-arena-primary sm:h-11 sm:w-11">
          {icon}
        </div>
      </div>
    </div>
  );
}
