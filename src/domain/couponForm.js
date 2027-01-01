// The coupon form's model: initial values, validation and conversion to a stored coupon. Pure functions.
import { couponCategories, isPhysical, rebalance } from './coupon';
import { hasValue, NO_CATEGORY } from './constants';
import { isBuyme } from './brands';
import { isUrl } from './links';

/** Field order, so the form can jump to the first invalid one. */
export const FIELD_ORDER = ['title', 'store', 'category', 'value', 'code', 'cvv', 'link'];

/** A verification code (like a credit card's CVV): exactly 3 digits. */
export const isCvv = (s) => /^\d{3}$/.test(s);

export const formFromCoupon = (coupon) => ({
  title: coupon?.title || '',
  store: coupon?.store || '',
  categories: coupon ? [...couponCategories(coupon)] : [],
  addingCategory: false,
  newCategory: '',
  type: coupon?.type || 'money',
  format: coupon && isPhysical(coupon) ? 'physical' : 'digital',
  value: coupon?.value ?? '',
  expiry: coupon?.expiry || '',
  expiryMonth: !!coupon?.expiryMonth, // valid until a month (MM/yy), not a day
  code: coupon?.code || '',
  hasCvv: !!coupon?.cvv,
  cvv: coupon?.cvv || '',
  source: coupon?.source || '',
  notes: coupon?.notes || '',
  link: coupon?.link || '',
});

/**
 * { field: message } for every invalid field (empty = valid). Where to use it is optional (the form asks before
 * saving without it); the code is optional when a photo of the voucher is attached (`hasPhoto`).
 */
export function validateCouponForm(f, { hasPhoto = false } = {}) {
  const e = {};
  if (!f.title.trim()) e.title = 'חסר שם לקופון';
  if (f.addingCategory && !f.newCategory.trim()) e.category = 'חסר שם לקטגוריה החדשה';
  if (f.addingCategory && f.newCategory.trim() === NO_CATEGORY) e.category = 'השם הזה שמור. בחרו שם אחר';
  const v = f.value === '' ? null : Number(f.value);
  if (f.type === 'money' && !(v > 0)) e.value = 'בשובר כספי צריך סכום. שובר למוצר? בחרו "מוצר"';
  if (f.type === 'percent' && v != null && !(v > 0 && v <= 100)) e.value = 'אחוז בין 1 ל-100';
  if (!f.code.trim() && !hasPhoto) e.code = 'חסר קוד / מספר שובר. או שצרפו תמונה של השובר';
  if (f.hasCvv && f.cvv.trim() && !isCvv(f.cvv.trim())) e.cvv = 'קוד אימות הוא 3 ספרות';
  const link = (f.link || '').trim();
  if (isBuyme(f) && link && !isUrl(link)) e.link = 'זה לא נראה כמו קישור. הדביקו את הקישור מההודעה של BuyMe';
  return e;
}

export const firstInvalidField = (errors) => FIELD_ORDER.find((k) => errors[k]);

/**
 * "Add and duplicate": the next coupon's form, the same as this one but for the code and the verification code
 * (each voucher has its own). A category just added becomes a chosen one.
 */
export const duplicateForm = (f) => ({ ...f, categories: formCategories(f), addingCategory: false, newCategory: '', code: '', cvv: '', link: '' });

/** All categories the form resolves to (selected + the new one), without duplicates. */
export function formCategories(f) {
  const extra = f.addingCategory ? f.newCategory.trim() : '';
  return [...new Set([...f.categories, ...(extra ? [extra] : [])])];
}

/**
 * Stored coupon fields from a valid form. `category` keeps the first one for older app versions.
 * When editing a voucher that was partly used, the balance is recalculated from the new face value.
 */
export function couponFromForm(f, existing = null) {
  const value = !hasValue(f.type) || f.value === '' ? null : Number(f.value);
  const categories = formCategories(f);
  const data = {
    title: f.title.trim(),
    store: f.store.trim(),
    categories,
    category: categories[0] || '',
    type: f.type,
    format: f.format === 'physical' ? 'physical' : 'digital',
    value,
    expiry: f.expiry || null,
    expiryMonth: !!(f.expiry && f.expiryMonth),
    code: f.code.trim(),
    cvv: f.hasCvv && isCvv(f.cvv.trim()) ? f.cvv.trim() : '',
    source: f.source.trim(),
    notes: f.notes.trim(),
    link: isBuyme(f) ? (f.link || '').trim() : '', // the voucher's page in BuyMe
  };
  if (existing) data.balance = data.type === 'money' ? rebalance(value, existing) : null;
  return data;
}

/** A code as compared for duplicates: case, spaces and dashes / dots / slashes don't matter. */
const codeKey = (code) => (code || '').toUpperCase().replace(/[\s\-_./\\]/g, '');

/**
 * Another coupon of the family (any store, the archive too) with the same code, or null. `excludeId`: the coupon
 * being edited. An empty code (a photo instead) matches nothing.
 */
export function findSameCode(coupons, code, excludeId = null) {
  const key = codeKey(code);
  if (!key) return null;
  return (coupons || []).find((c) => c.id !== excludeId && codeKey(c.code) === key) || null;
}
