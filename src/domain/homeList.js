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
  { key: 'value-desc', label: '₪ מהגבוה' },
  { key: 'value-asc', label: '₪ מהנמוך' },
];
export const DEFAULT_SORT = SORTS[0].key;

/** [group, amount]: money first (what's left), then percent discounts, then coupons without an amount. */
const worth = (c) => (isMoney(c) ? [0, balanceOf(c)] : c.type === 'percent' ? [1, Number(c.value) || 0] : [2, 0]);

/**
 * Coupons of one category in the chosen order. Expects them sorted by expiry (ties keep that order):
 * 'chain' the same chain together · 'expiry' as they come · 'value-desc' / 'value-asc' by amount, highest or
 * lowest first (coupons without an amount come last either way).
 */
export function sortItems(items, sort = DEFAULT_SORT) {
  if (sort === 'expiry') return items;
  if (sort === 'value-desc' || sort === 'value-asc') {
    const dir = sort === 'value-desc' ? -1 : 1;
    return [...items].sort((a, b) => {
      const [ga, va] = worth(a);
      const [gb, vb] = worth(b);
      return ga - gb || dir * (va - vb);
    });
  }
  return clusterByBrand(items);
}

/** The groups a coupon belongs to: every category it has, or NO_CATEGORY. */
const groupKeys = (c) => {
  const cats = couponCategories(c);
  return cats.length ? [...new Set(cats)] : [NO_CATEGORY];
};

/** The other categories a coupon is also under, for its row in the `here` group. */
export const otherCategories = (c, here) => groupKeys(c).filter((k) => k !== here);

/**
 * [{ category, items }]: each coupon under every one of its categories (NO_CATEGORY when it has none).
 * `only`: just these groups (a Set; empty = all), so filtering by one tag doesn't repeat a coupon under its others.
 * Groups follow `order` (the family's categories), then categories it doesn't list (A→Z), then כללי, then
 * no category. Inside a group the coupons follow `sort` (see sortItems; by default the same chain together).
 */
export function groupByCategory(coupons, order = [], sort = DEFAULT_SORT, only = new Set()) {
  const groups = new Map();
  for (const c of coupons) {
    for (const k of groupKeys(c)) {
      if (only.size && !only.has(k)) continue;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(c);
    }
  }
  const rank = (k) => (k === NO_CATEGORY ? 3 : k === GENERAL_CATEGORY ? 2 : order.includes(k) ? 0 : 1);
  return [...groups.entries()]
    .sort(([a], [b]) => rank(a) - rank(b) || (rank(a) === 0 ? order.indexOf(a) - order.indexOf(b) : a.localeCompare(b, 'he')))
    .map(([category, items]) => ({ category, items: sortItems(items, sort) }));
}

/** [[category, count], ...] exactly like the list's groups (same order), for the filter. */
export const categoryCounts = (coupons, order = []) => groupByCategory(coupons, order).map((g) => [g.category, g.items.length]);

/** Coupons with any of the chosen categories (or NO_CATEGORY), each once; with none chosen, all of them. */
export const filterByCategories = (coupons, cats) =>
  cats.size ? coupons.filter((c) => groupKeys(c).some((k) => cats.has(k))) : coupons;
