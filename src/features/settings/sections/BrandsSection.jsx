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
const SPEED = 0.03; // px per ms (30px a second), by the clock: the same pace at any frame rate
const GLIDE_MS = 450; // after a flick, how fast the glide settles back to the steady pace
const MAX_FLICK = 3; // px per ms

/**
 * The logos slide sideways by themselves, endlessly: the row is drawn twice and moved with a GPU transform (smooth,
 * sub-pixel — moving the scroll position instead jumps whole pixels and stutters), wrapping around after one row.
 * A finger drags it sideways (vertical swipes still scroll the page). Let go and it glides on at the finger's speed,
 * easing back to the steady pace, in the direction it was flicked. Under "reduce motion" it only moves by hand
 * (a flick still glides to a stop).
 */
function LogoStrip() {
  const box = useRef(null);
  const track = useRef(null);
  useEffect(() => {
    const el = box.current;
    const row = track.current;
    if (!el || !row) return undefined;
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let x = 0;
    let dir = -1; // the steady slide: leftwards, until a flick says otherwise
    let v = still ? 0 : dir * SPEED; // px per ms
    let drag = null; // { id, lastX, lastT, v }
    let last = performance.now();
    let frame;
    const tick = (now) => {
      const dt = Math.min(now - last, 100); // a hidden tab / long frame: don't leap
      last = now;
      const half = row.scrollWidth / 2;
      if (!drag) {
        const steady = still ? 0 : dir * SPEED;
        v = steady + (v - steady) * Math.exp(-dt / GLIDE_MS); // glide, easing back to the steady pace
        x += v * dt;
      }
      if (half > 0) x = ((x % half) - half) % half; // keep it within one row: (-half, 0]
      row.style.transform = `translate3d(${x}px,0,0)`;
      row.dataset.x = String(Math.round(x));
      frame = requestAnimationFrame(tick);
    };
    const down = (e) => {
      drag = { id: e.pointerId, lastX: e.clientX, lastT: e.timeStamp, v: 0 };
    };
    const move = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.lastX;
      const dt = Math.max(e.timeStamp - drag.lastT, 1);
      x += dx;
      drag.v = 0.7 * (dx / dt) + 0.3 * drag.v; // the finger's speed, smoothed
      drag.lastX = e.clientX;
      drag.lastT = e.timeStamp;
    };
    const up = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      // a finger that stopped before lifting doesn't fling it
      const fresh = e.timeStamp - drag.lastT < 80;
      v = fresh ? Math.max(-MAX_FLICK, Math.min(MAX_FLICK, drag.v)) : 0;
      if (Math.abs(v) > SPEED) dir = Math.sign(v); // carry on the way it was flicked
      drag = null;
    };
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, []);

  return (
    <div
      ref={box}
      dir="ltr"
      className="relative -mx-5 mt-3 touch-pan-y select-none overflow-hidden px-5 [mask-image:linear-gradient(to_right,transparent,black_20px,black_calc(100%-20px),transparent)]"
      data-testid="brands-strip"
    >
      <div ref={track} className="flex w-max gap-2 py-1 will-change-transform" data-testid="brands-strip-track">
        {[...FAMOUS, ...FAMOUS].map((d, i) => (
          <span key={i} className="pointer-events-none w-[64px] shrink-0" aria-hidden={i >= FAMOUS.length}>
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
