import { useEffect, useState } from 'react';

/**
 * Which coupon sheet is open: null | { kind: 'detail', id } | { kind: 'form', id?, prefill?, n? }.
 * `prefill` ("add and duplicate"): a new form already filled in; `n` makes each one a fresh form.
 * It closes by itself if its coupon disappears (deleted elsewhere). The back button is handled by the Sheet.
 */
export function useCouponSheet(coupons) {
  const [sheet, setSheet] = useState(null);

  const current = sheet?.id ? coupons?.find((c) => c.id === sheet.id) : null;
  useEffect(() => {
    if (sheet?.id && coupons && !current) setSheet(null);
  }, [sheet, coupons, current]);

  return {
    sheet,
    current,
    openDetail: (c) => setSheet({ kind: 'detail', id: c.id }),
    openNew: (prefill) => setSheet({ kind: 'form', prefill: prefill?.title !== undefined ? prefill : undefined, n: Date.now() }),
    openEdit: (c) => setSheet({ kind: 'form', id: c.id }),
    close: () => setSheet(null),
  };
}
