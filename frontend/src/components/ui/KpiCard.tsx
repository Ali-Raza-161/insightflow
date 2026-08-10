import { ArrowDownRight, ArrowUpRight, type LucideIcon } from 'lucide-react';
import { cn, formatPercent } from '@/utils';
import { Card } from './Card';

interface KpiCardProps {
  title: string;
  value: string;
  change?: number;
  icon: LucideIcon;
  subtitle?: string;
}

export function KpiCard({ title, value, change, icon: Icon, subtitle }: KpiCardProps) {
  const positive = (change ?? 0) >= 0;

  return (
    <Card className="p-5 transition-shadow hover:shadow-[var(--shadow-elevated)]">
      <div className="flex items-start justify-between">
        <p className="text-sm font-medium text-ink-muted">{title}</p>
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-soft text-accent">
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <p className="mt-3 font-display text-2xl font-semibold tracking-tight text-ink">
        {value}
      </p>
      <div className="mt-2 flex items-center gap-2">
        {typeof change === 'number' && (
          <span
            className={cn(
              'inline-flex items-center gap-0.5 text-xs font-medium',
              positive ? 'text-success' : 'text-danger'
            )}
          >
            {positive ? (
              <ArrowUpRight className="h-3.5 w-3.5" />
            ) : (
              <ArrowDownRight className="h-3.5 w-3.5" />
            )}
            {formatPercent(change)}
          </span>
        )}
        <span className="text-xs text-ink-subtle">{subtitle || 'vs prior period'}</span>
      </div>
    </Card>
  );
}
