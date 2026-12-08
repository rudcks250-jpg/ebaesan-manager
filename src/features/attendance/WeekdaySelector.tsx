import { WEEKDAY_LABELS_KO } from '@/utils/date';

export function WeekdaySelector({
  selected,
  fixed = [],
  disabled = false,
  onChange,
}: {
  selected: number[];
  fixed?: number[];
  disabled?: boolean;
  onChange?: (weekdays: number[]) => void;
}) {
  const toggle = (weekday: number) => {
    if (disabled || !onChange) return;
    onChange(
      selected.includes(weekday)
        ? selected.filter((value) => value !== weekday)
        : [...selected, weekday].sort((a, b) => a - b),
    );
  };

  return (
    <div className="grid grid-cols-7 gap-1.5">
      {WEEKDAY_LABELS_KO.map((label, index) => {
        const weekday = index + 1;
        const active = selected.includes(weekday);
        const isFixed = fixed.includes(weekday);
        return (
          <button
            type="button"
            key={weekday}
            disabled={disabled}
            onClick={() => toggle(weekday)}
            className={`relative min-h-14 rounded-2xl border text-sm font-bold transition-all ${
              active
                ? 'border-brand-red bg-brand-red text-white shadow-[0_7px_18px_-10px_rgba(0,122,255,.8)]'
                : 'border-border bg-white text-ink-soft'
            } ${disabled ? 'cursor-default' : 'press-scale'}`}
          >
            {label}
            {isFixed && (
              <span className={`absolute inset-x-0 bottom-1 text-[8px] font-extrabold ${active ? 'text-white/75' : 'text-brand-red'}`}>
                고정
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
