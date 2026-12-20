import { useState } from 'react';
import { ChevronLeft, Sparkles } from 'lucide-react';
import { Card } from '@/ui';
import { BRAND_LIST } from '@/domain/brands';
import { BrandsBoardSheet } from '@/features/coupons';
import { SectionTitle } from '../SectionTitle';

/** The chains whose logo the app shows by itself, to browse. */
export function BrandsSection() {
  const [open, setOpen] = useState(false);
  return (
    <Card>
      <SectionTitle icon={Sparkles}>רשתות עם לוגו</SectionTitle>
      <button
        type="button"
        onClick={() => setOpen(true)}
        data-testid="settings-brands"
        className="flex w-full items-center gap-2 text-right text-[13.5px] text-ink active:opacity-60"
      >
        <span className="flex-1">{BRAND_LIST.length} רשתות שהלוגו שלהן מופיע לבד</span>
        <ChevronLeft className="h-4 w-4 text-mute/50" strokeWidth={1.75} />
      </button>
      {open && <BrandsBoardSheet onClose={() => setOpen(false)} />}
    </Card>
  );
}
