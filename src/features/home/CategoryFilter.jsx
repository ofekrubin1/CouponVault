import { useState } from 'react';
import { Check, SlidersHorizontal, X } from 'lucide-react';
import { Button, Segmented, Sheet, cx } from '@/ui';
import { DEFAULT_SORT, SORTS } from '@/domain/homeList';
import { CategoryIcon, categoryLabel, categoryStyle } from '@/features/coupons';

/**
 * Filter button beside the search. Opens a short sheet (it covers only the bottom of the screen) with the
 * categories that have coupons as small tiles (icon and name), 4 to a row; any number can be chosen and the list behind updates
 * at once. While a filter is on it's highlighted with the number chosen, and a small ✕ in its corner resets all
 * the filters (`onReset`) without opening the sheet.
 */
export function CategoryFilter({ counts, chosen, onChange, shownCount, onReset, sort = DEFAULT_SORT, onSort }) {
  const [open, setOpen] = useState(false);
  const on = chosen.size > 0 || sort !== DEFAULT_SORT; // a category chosen, or a different order
  const toggle = (key) => {
    const next = new Set(chosen);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    onChange(next);
  };

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="סינון לפי קטגוריה"
        data-testid="category-filter"
        data-active={on || undefined}
        className={cx(
          'flex h-[46px] min-w-[46px] items-center justify-center gap-1 rounded-[12px] border px-2.5 transition-colors active:scale-[0.97]',
          on ? 'border-accent bg-accent text-white' : 'border-surface/80 bg-surface/70 text-navy/55 shadow-btn2',
        )}
      >
        <SlidersHorizontal className="h-[18px] w-[18px]" strokeWidth={1.75} />
        {chosen.size > 0 && <span className="text-[13px] font-bold">{chosen.size}</span>}
      </button>
      {on && (
        // a small ✕ in the corner (with a finger-sized tap area around it): reset every filter at once
        <button type="button" onClick={onReset} aria-label="איפוס הסינון" data-testid="filter-reset" className="absolute -left-2.5 -top-2.5 flex h-7 w-7 items-center justify-center">
          <span className="flex h-[18px] w-[18px] items-center justify-center rounded-full border-2 border-surface bg-navy-solid text-white shadow">
            <X className="h-2.5 w-2.5" strokeWidth={3.2} />
          </span>
        </button>
      )}
      {open && (
        <Sheet
          title="סינון לפי קטגוריה"
          onClose={() => setOpen(false)}
          footer={
            <div className="flex gap-2">
              <Button variant="primary" className="flex-1" onClick={() => setOpen(false)}>
                הצג {shownCount} קופונים
              </Button>
              {on && (
                <Button variant="soft" onClick={onReset}>
                  ניקוי
                </Button>
              )}
            </div>
          }
        >
          <p className="mb-1.5 text-[11.5px] font-medium text-mute/60">מיון בתוך כל קטגוריה</p>
          <Segmented size="sm" name="מיון" value={sort} onChange={onSort} options={SORTS} className="mb-3.5" />
          <p className="mb-1.5 text-[11.5px] font-medium text-mute/60">קטגוריות</p>
          <div className="grid grid-cols-4 gap-1.5 pb-1" role="listbox" aria-multiselectable="true" aria-label="קטגוריות" data-testid="category-menu">
            {counts.map(([key]) => {
              const sel = chosen.has(key);
              const { color } = categoryStyle(key);
              return (
                <button
                  key={key}
                  type="button"
                  role="option"
                  aria-selected={sel}
                  data-category={key}
                  onClick={() => toggle(key)}
                  className={cx(
                    'relative flex min-w-0 flex-col items-center gap-0.5 rounded-[11px] border px-1 py-1.5 text-center transition-colors',
                    sel ? 'border-accent bg-accent/[0.08]' : 'border-surface/80 bg-surface/70',
                  )}
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-[8px]" style={{ background: `${color}15` }}>
                    {sel ? <Check className="h-3.5 w-3.5 text-accent" strokeWidth={2.6} /> : <CategoryIcon category={key} className="h-3.5 w-3.5" />}
                  </span>
                  <span className={cx('w-full truncate text-[11.5px] font-semibold', sel ? 'text-navy' : 'text-ink')}>{categoryLabel(key)}</span>
                </button>
              );
            })}
          </div>
        </Sheet>
      )}
    </div>
  );
}
