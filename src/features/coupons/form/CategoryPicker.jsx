import { Plus, Check } from 'lucide-react';
import { Input, cx } from '@/ui';
import { CategoryIcon } from '../CategoryTile';

/** Multi-select category chips; "new" (`NewCategoryButton`, on the label's row) reveals a name field. */
export function CategoryPicker({ categories, selected, onToggle, adding, newName, onNewName, error }) {
  return (
    <>
      {/* an even grid of 4: the usual categories take one row, and a family's own one (e.g. "דרים קארד") gets the
          same cell as the rest */}
      <div className="grid grid-cols-4 gap-1">
        {categories.map((c) => {
          const on = selected.includes(c);
          return (
            <button
              key={c}
              type="button"
              aria-pressed={on}
              onClick={() => onToggle(c)}
              className={cx('flex min-w-0 items-center justify-center gap-0.5 whitespace-nowrap rounded-[11px] border px-1 py-1.5 text-[12px] font-medium tracking-tight transition-colors', on ? 'chip-on' : 'border-surface/80 bg-surface/60 text-mute')}
            >
              {on ? <Check className="h-3 w-3 shrink-0 text-accent" strokeWidth={2.4} /> : <CategoryIcon category={c} className="h-3 w-3 shrink-0" />}
              <span className="truncate">{c}</span>
            </button>
          );
        })}
      </div>
      {adding && <Input value={newName} onChange={(e) => onNewName(e.target.value)} placeholder="שם הקטגוריה החדשה" autoFocus error={error} className="mt-2" />}
    </>
  );
}

/** "+ new category", small, on the categories label's row. */
export function NewCategoryButton({ adding, onAdding }) {
  return (
    <button
      type="button"
      aria-pressed={adding}
      onClick={() => onAdding(!adding)}
      className={cx(
        'flex items-center gap-1 whitespace-nowrap rounded-full border border-dashed px-2.5 py-0.5 text-[11.5px] font-medium',
        adding ? 'border-gold bg-gold/10 text-gold-deep' : 'border-gold/50 text-gold-dark',
      )}
    >
      <Plus className="h-3 w-3" strokeWidth={2.2} /> חדשה
    </button>
  );
}
