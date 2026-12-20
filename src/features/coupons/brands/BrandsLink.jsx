import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { BRAND_LIST } from '@/domain/brands';
import { BrandsBoardSheet } from './BrandsBoardSheet';

/** "N chains with a logo": opens the board of chains whose logo the app shows by itself. */
export function BrandsLink({ className = '' }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        data-testid="brands-button"
        className={`inline-flex items-center gap-1 text-[11.5px] font-medium text-gold-deep active:opacity-60 ${className}`}
      >
        <Sparkles className="h-3.5 w-3.5" strokeWidth={1.75} />
        {BRAND_LIST.length} רשתות עם לוגו
      </button>
      {open && <BrandsBoardSheet onClose={() => setOpen(false)} />}
    </>
  );
}
