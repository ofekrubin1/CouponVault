// The home screen's list: search, and coupons grouped by category like a notepad. Pure functions.
import { GENERAL_CATEGORY, NO_CATEGORY } from './constants';
import { couponCategories } from './coupon';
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

/**
 * [{ category, items }]: each coupon once, under its first category (NO_CATEGORY when it has none).
 * Groups follow `order` (the family's categories), then categories it doesn't list (A→Z), then כללי, then
 * no category. Inside a group, coupons of the same chain sit together (clusterByBrand).
 */
export function groupByCategory(coupons, order = []) {
  const groups = new Map();
  for (const c of coupons) {
    const k = couponCategories(c)[0] || NO_CATEGORY;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(c);
  }
  const rank = (k) => (k === NO_CATEGORY ? 3 : k === GENERAL_CATEGORY ? 2 : order.includes(k) ? 0 : 1);
  return [...groups.entries()]
    .sort(([a], [b]) => rank(a) - rank(b) || (rank(a) === 0 ? order.indexOf(a) - order.indexOf(b) : a.localeCompare(b, 'he')))
    .map(([category, items]) => ({ category, items: clusterByBrand(items) }));
}

/** [[category, count], ...] exactly like the list's groups (first category, same order), for the filter. */
export const categoryCounts = (coupons, order = []) => groupByCategory(coupons, order).map((g) => [g.category, g.items.length]);

/** Coupons whose group (first category, or NO_CATEGORY) is one of the chosen; with none chosen, all of them. */
export const filterByCategories = (coupons, cats) =>
  cats.size ? coupons.filter((c) => cats.has(couponCategories(c)[0] || NO_CATEGORY)) : coupons;
