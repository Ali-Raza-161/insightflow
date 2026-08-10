import { useUIStore } from '@/store/uiStore';
import { Input } from './Input';

export function DateRangePicker() {
  const { dateRange, setDateRange } = useUIStore();

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Input
        type="date"
        aria-label="Start date"
        value={dateRange.startDate}
        onChange={(e) => setDateRange({ ...dateRange, startDate: e.target.value })}
        className="h-9 w-auto"
      />
      <span className="text-xs text-ink-subtle">to</span>
      <Input
        type="date"
        aria-label="End date"
        value={dateRange.endDate}
        onChange={(e) => setDateRange({ ...dateRange, endDate: e.target.value })}
        className="h-9 w-auto"
      />
    </div>
  );
}
