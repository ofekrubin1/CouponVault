import { useState } from 'react';
import { ChevronLeft, Sparkles } from 'lucide-react';
import { Card } from '@/ui';
import { BRAND_LIST } from '@/domain/brands';
import { BrandMark, BrandsBoardSheet } from '@/features/coupons';

// a taste of the board: familiar chains, on the same white tiles as on the coupons
const SAMPLE = ['shufersal.co.il', 'buyme.co.il', 'kfc.co.il', 'rami-levy.co.il', 'zara.com'];

/** The chains whose logo the app shows by itself: a strip of logos; the whole card opens the board. */
export function BrandsSection() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Card gold onClick={() => setOpen(true)} data-testid="settings-brands" className="overflow-hidden">
        <span className="pointer-events-none absolute -top-16 left-1/2 h-36 w-56 -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(201,164,91,0.22),transparent_70%)]" />
        <span className="relative flex items-center gap-2">
          <Sparkles className="h-4 w-4 shrink-0 text-gold" strokeWidth={1.75} />
          <span className="flex-1 text-[14px] font-semibold text-ink">רשתות עם לוגו</span>
          <span className="flex items-center gap-0.5 text-[12px] font-medium text-gold-deep">
            לרשימה
            <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
          </span>
        </span>
        <span className="relative mt-3 grid grid-cols-5 gap-2" aria-hidden="true">
          {SAMPLE.map((d) => (
            <BrandMark key={d} domain={d} size={34} shape="wide" testId="settings-brand-sample" />
          ))}
        </span>
        <span className="relative mt-2.5 block text-[12px] text-mute/70">
          <span className="font-semibold text-navy">{BRAND_LIST.length}</span> רשתות שהלוגו שלהן מופיע לבד על הקופון
        </span>
      </Card>
      {open && <BrandsBoardSheet onClose={() => setOpen(false)} />}
    </>
  );
}
