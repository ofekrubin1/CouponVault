import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, Sparkles } from 'lucide-react';
import { Card } from '@/ui';
import { BRAND_LIST } from '@/domain/brands';
import { BrandMark, BrandsBoardSheet } from '@/features/coupons';

// the best-known chains, for the sliding strip (the full list is on the board)
export const FAMOUS = [
  'shufersal.co.il', 'rami-levy.co.il', 'super-pharm.co.il', 'zara.com', 'hm.com',
  'castro.com', 'fox.co.il', 'ikea.co.il', 'mcdonalds.co.il', 'aroma.co.il',
  'buyme.co.il', 'terminalx.com', 'nike.com', 'kfc.co.il', 'cinema-city.co.il',
];
const SPEED = 0.35; // px per frame
const RESUME_MS = 2500; // after a finger lets go

/**
 * The logos slide sideways by themselves, endlessly (the row is drawn twice and wraps around); a finger can drag
 * them too, and the slide picks up again a moment later. Still for "reduce motion".
 */
function LogoStrip() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    let pos = el.scrollLeft;
    let held = false;
    let resume = 0;
    let frame;
    const tick = () => {
      const half = el.scrollWidth / 2;
      if (!held && Date.now() > resume && half > el.clientWidth) {
        pos += SPEED;
        if (pos >= half) pos -= half;
        el.scrollLeft = pos;
      } else {
        pos = el.scrollLeft % (half || 1); // the finger moved it: carry on from there
      }
      frame = requestAnimationFrame(tick);
    };
    const hold = () => {
      held = true;
    };
    const release = () => {
      held = false;
      resume = Date.now() + RESUME_MS;
    };
    el.addEventListener('pointerdown', hold);
    el.addEventListener('touchstart', hold, { passive: true });
    window.addEventListener('pointerup', release);
    window.addEventListener('touchend', release);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener('pointerdown', hold);
      el.removeEventListener('touchstart', hold);
      window.removeEventListener('pointerup', release);
      window.removeEventListener('touchend', release);
    };
  }, []);

  return (
    <div
      ref={ref}
      dir="ltr"
      className="no-scrollbar relative -mx-5 mt-3 overflow-x-auto px-5 [mask-image:linear-gradient(to_right,transparent,black_20px,black_calc(100%-20px),transparent)]"
      data-testid="brands-strip"
    >
      <div className="flex w-max gap-2 py-1">
        {[...FAMOUS, ...FAMOUS].map((d, i) => (
          <span key={i} className="w-[64px] shrink-0" aria-hidden={i >= FAMOUS.length}>
            <BrandMark domain={d} size={36} shape="wide" testId="settings-brand-sample" />
          </span>
        ))}
      </div>
    </div>
  );
}

/** The chains whose logo the app shows by itself: a sliding strip of the best-known; "לרשימה" opens them all. */
export function BrandsSection() {
  const [open, setOpen] = useState(false);
  return (
    <Card gold className="overflow-hidden">
      <span className="pointer-events-none absolute -top-16 left-1/2 h-36 w-56 -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(201,164,91,0.22),transparent_70%)]" />
      <div className="relative flex items-center gap-2">
        <Sparkles className="h-4 w-4 shrink-0 text-gold" strokeWidth={1.75} />
        <span className="flex-1 text-[14px] font-semibold text-ink">רשתות עם לוגו</span>
        <button
          type="button"
          onClick={() => setOpen(true)}
          data-testid="settings-brands"
          className="-my-1 flex items-center gap-0.5 rounded-full px-2 py-1 text-[12.5px] font-semibold text-gold-deep active:bg-gold/10"
        >
          לרשימה
          <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
        </button>
      </div>
      <LogoStrip />
      <p className="relative mt-2.5 text-[12px] text-mute/70">
        <span className="font-semibold text-navy">{BRAND_LIST.length}</span> רשתות שהלוגו שלהן מופיע לבד על הקופון
      </p>
      {open && <BrandsBoardSheet onClose={() => setOpen(false)} />}
    </Card>
  );
}
