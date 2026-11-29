// The home screen's list: search, and coupons grouped by category like a notepad. Pure functions.
import { GENERAL_CATEGORY, NO_CATEGORY } from './constants';
import { balanceOf, couponCategories, isMoney } from './coupon';
import { brandDomain } from './brands';
import { displayStore } from './links';

const SEARCH_FIELDS = ['title', 'store', 'source', 'notes', 'code'];

export function matchesSearch(c, query) {
  const s = query.trim().toLowerCase();
  if (!s) return true;
  return SEARCH_FIELDS.some((k) => c[k] && String(c[k]).toLowerCase().includes(s)) || couponCategories(c).some((x) => x.toLowerCase().includes(s));
}

export const searchCoupons = (coupons, query = '') => coupons.filter((c) => matchesSearch(c, query));

/** Which chain a coupon belongs to: the known brand, else its store as written (null when it has neither). */
function chainKey(c) {
  const brand = brandDomain(c);
  if (brand) return `brand:${brand}`;
  const store = displayStore(c.store || '').trim().toLowerCase().replace(/\s+/g, ' ');
  return store ? `store:${store}` : null;
}

/**
 * Coupons of the same chain next to each other (McDonald's with McDonald's, Wolt with Wolt), so you see how many
 * of each there are. Expects them sorted by expiry: chains come in the order of their soonest coupon, and the
 * dates stay in order inside each chain. A coupon with no chain keeps its place.
 */
export function clusterByBrand(coupons) {
  const clusters = new Map();
  coupons.forEach((c, i) => {
    const key = chainKey(c) ?? `single:${i}`;
    if (!clusters.has(key)) clusters.set(key, []);
    clusters.get(key).push(c);
  });
  return [...clusters.values()].flat();
}

/** How the coupons are ordered inside each category (the first is the default). */
export const SORTS = [
  { key: 'chain', label: 'רשת' },
  { key: 'expiry', label: 'תפוגה' },
  { key: 'value', label: 'סכום' },
  { key: 'recent', label: 'חדשים' },
];
export const DEFAULT_SORT = SORTS[0].key;

const millis = (t) => (t == null ? Infinity : typeof t.toMillis === 'function' ? t.toMillis() : Date.parse(t) || 0);

/** Most money left first, then percent discounts (biggest first), then the rest. */
const worthRank = (c) => (isMoney(c) ? [0, -balanceOf(c)] : c.type === 'percent' ? [1, -(Number(c.value) || 0)] : [2, 0]);

/**
 * Coupons of one category in the chosen order. Expects them sorted by expiry (ties keep that order):
 * 'chain' the same chain together · 'expiry' as they come · 'value' by amount · 'recent' newest first
 * (one just added, whose server time is still on its way, counts as newest).
 */
export function sortItems(items, sort = DEFAULT_SORT) {
  if (sort === 'expiry') return items;
  if (sort === 'value') {
    return [...items].sort((a, b) => {
      const [ra, va] = worthRank(a);
      const [rb, vb] = worthRank(b);
      return ra - rb || va - vb;
    });
  }
  if (sort === 'recent') return [...items].sort((a, b) => millis(b.createdAt) - millis(a.createdAt) || 0); // (two just-added: NaN → keep order)
  return clusterByBrand(items);
}

/**
 * [{ category, items }]: each coupon once, under its first category (NO_CATEGORY when it has none).
 * Groups follow `order` (the family's categories), then categories it doesn't list (A→Z), then כללי, then
 * no category. Inside a group the coupons follow `sort` (see sortItems; by default the same chain together).
 */
export function groupByCategory(coupons, order = [], sort = DEFAULT_SORT) {
  const groups = new Map();
  for (const c of coupons) {
    const k = couponCategories(c)[0] || NO_CATEGORY;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(c);
  }
  const rank = (k) => (k === NO_CATEGORY ? 3 : k === GENERAL_CATEGORY ? 2 : order.includes(k) ? 0 : 1);
  return [...groups.entries()]
    .sort(([a], [b]) => rank(a) - rank(b) || (rank(a) === 0 ? order.indexOf(a) - order.indexOf(b) : a.localeCompare(b, 'he')))
    .map(([category, items]) => ({ category, items: sortItems(items, sort) }));
}

/** [[category, count], ...] exactly like the list's groups (first category, same order), for the filter. */
export const categoryCounts = (coupons, order = []) => groupByCategory(coupons, order).map((g) => [g.category, g.items.length]);

/** Coupons whose group (first category, or NO_CATEGORY) is one of the chosen; with none chosen, all of them. */
export const filterByCategories = (coupons, cats) =>
  cats.size ? coupons.filter((c) => cats.has(couponCategories(c)[0] || NO_CATEGORY)) : coupons;
