import { format, parseISO } from 'date-fns';

export const round2 = (n) => Math.round(n * 100) / 100;



/** dd/MM/yyyy from a date or an ISO timestamp. */
export function formatDate(iso) {
  if (!iso) return '';
  return format(parseISO(iso.slice(0, 10)), 'dd/MM/yyyy');
}

/** MM/yyyy: a voucher valid "until 12/27" (the whole month). */
export function formatMonth(iso) {
  if (!iso) return '';
  return format(parseISO(iso.slice(0, 10)), 'MM/yyyy');
}

/** 'YYYY-MM' (or any date in it) → its last day, 'YYYY-MM-DD': a month-only expiry lasts the whole month. */
export function endOfMonthIso(ym) {
  if (!ym) return '';
  const [y, m] = ym.slice(0, 7).split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${ym.slice(0, 7)}-${String(last).padStart(2, '0')}`;
}

export const money = (n) => `₪${Number(n || 0).toLocaleString('he-IL', { maximumFractionDigits: 2 })}`;

export const firstName = (name = '') => name.trim().split(/\s+/)[0] || '';
