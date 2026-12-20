import { test, expect } from '@playwright/test';
import { isoIn, openTicket, seed, setup, sheet, tab, ticket } from './helpers';

test('T28 coupons about to expire are flagged in their row (red within 3 days, amber inside the alert window)', async ({ page }) => {
  const { familyId } = await setup(page);
  await seed(page, familyId, [
    { title: 'עוד יומיים', store: 'a', type: 'other', expiry: isoIn(2) },
    { title: 'עוד עשרה', store: 'b', type: 'other', expiry: isoIn(10) },
    { title: 'עוד חודשיים', store: 'c', type: 'other', expiry: isoIn(60) },
    { title: 'בלי תוקף', store: 'd', type: 'other' },
  ]);
  const expiry = (title) => ticket(page, title).getByTestId('row-expiry');
  await expect(expiry('עוד יומיים')).toHaveAttribute('data-urgency', 'red');
  await expect(expiry('עוד יומיים')).toHaveText('עוד 2 ימים');
  await expect(expiry('עוד עשרה')).toHaveAttribute('data-urgency', 'gold');
  await expect(expiry('עוד חודשיים')).not.toHaveAttribute('data-urgency', /./);
  await expect(expiry('בלי תוקף')).toHaveText('ללא תוקף');
  await expect(page.getByTestId('summary-expiring')).toHaveText('2');
  // tapping a row opens the coupon
  await ticket(page, 'עוד יומיים').click();
  await expect(sheet(page, 'עוד יומיים')).toBeVisible();
});

test('T29 list is sorted by expiry, coupons without expiry last', async ({ page }) => {
  const { familyId } = await setup(page);
  await seed(page, familyId, [
    { title: 'ג-ללא', store: 'x', type: 'other' },
    { title: 'ב-שנה', store: 'x', type: 'other', expiry: isoIn(365) },
    { title: 'א-שבוע', store: 'x', type: 'other', expiry: isoIn(7) },
  ]);
  await expect(page.getByTestId('coupon-list').getByTestId('coupon-ticket')).toHaveCount(3);
  const titles = await page.getByTestId('coupon-list').getByTestId('coupon-ticket').evaluateAll((els) => els.map((e) => e.dataset.title));
  expect(titles).toEqual(['א-שבוע', 'ב-שנה', 'ג-ללא']);
});

test('T30 the home list is grouped by category like a notepad: two lines per coupon, the balance on top', async ({ page }) => {
  const { familyId } = await setup(page);
  await seed(page, familyId, [
    { title: 'פיצה', store: 'דומינוס', category: 'אוכל', type: 'money', value: 100, code: 'DOM-1' },
    { title: 'סושי', store: 'ג׳פניקה', category: 'אוכל', type: 'money', value: 150, balance: 90 },
    { title: 'סופר', store: 'רמי לוי', category: 'סופרמרקט', type: 'money', value: 300 },
    { title: 'חולצה', store: 'קסטרו', category: 'ביגוד', type: 'percent', value: 20 },
    { title: 'שובר מתנה', store: 'Buyme', category: 'כללי', type: 'product' },
    { title: 'בלי קטגוריה', store: 'x', type: 'other' },
  ]);
  await expect(page.getByTestId('summary-balance')).toHaveText('₪490');
  await expect(page.getByTestId('summary-card')).toContainText('ב-6 קופונים');
  const groups = page.getByTestId('coupon-group');
  await expect(groups).toHaveCount(5);
  expect(await groups.evaluateAll((els) => els.map((e) => e.dataset.category))).toEqual(['אוכל', 'סופרמרקט', 'ביגוד', 'כללי', 'ללא קטגוריה']);
  await expect(groups.first().locator('h2')).toHaveText('אוכל2');
  // the row: name and worth, then store · code
  const pizza = ticket(page, 'פיצה');
  await expect(pizza).toContainText('₪100');
  await expect(pizza).toContainText('דומינוס');
  await expect(pizza).toContainText('DOM-1');
  await expect(ticket(page, 'סושי')).toContainText('₪90');
  await expect(ticket(page, 'חולצה')).toContainText('20%');
  await expect(ticket(page, 'שובר מתנה')).toContainText('מוצר');
  // compact: a row is at most ~64px tall
  const box = await pizza.boundingBox();
  expect(box.height).toBeLessThan(64);
});

test('T31 search matches title, store and code', async ({ page }) => {
  const { familyId } = await setup(page);
  await seed(page, familyId, [
    { title: 'כרטיס מתנה', store: 'הום סנטר', type: 'other', code: 'HC-1' },
    { title: 'ארוחה', store: 'מקדונלדס', type: 'other' },
  ]);
  const search = page.getByRole('searchbox', { name: 'חיפוש' });
  const list = page.getByTestId('coupon-list').getByTestId('coupon-ticket');
  await search.fill('מקדו');
  await expect(list).toHaveCount(1);
  await expect(list.first()).toHaveAttribute('data-title', 'ארוחה');
  await search.fill('hc-1');
  await expect(list.first()).toHaveAttribute('data-title', 'כרטיס מתנה');
  await search.fill('אין כזה');
  await expect(page.getByText('לא נמצאו קופונים')).toBeVisible();
  await page.getByRole('button', { name: 'נקה חיפוש' }).click();
  await expect(list).toHaveCount(2);
});

test('T32 expired coupons leave the home screen and wait in the archive', async ({ page }) => {
  const { familyId } = await setup(page);
  await seed(page, familyId, [
    { title: 'פג אתמול', store: 'x', type: 'other', expiry: isoIn(-1) },
    { title: 'עדיין בתוקף', store: 'y', type: 'other', expiry: isoIn(30) },
  ]);
  await expect(ticket(page, 'עדיין בתוקף')).toBeVisible();
  await expect(ticket(page, 'פג אתמול')).toHaveCount(0);
  await tab(page, 'ארכיון');
  await page.getByRole('radio', { name: /פג תוקף/ }).click();
  const s = await openTicket(page, 'פג אתמול');
  await s.getByRole('button', { name: 'עדכון תאריך תפוגה' }).click();
  await expect(sheet(page, 'עריכת קופון')).toBeVisible();
});

test('T33 the alert-days setting widens the "about to expire" window', async ({ page }) => {
  const { familyId } = await setup(page);
  await seed(page, familyId, [{ title: 'בעוד 20 יום', store: 'x', type: 'other', expiry: isoIn(20) }]);
  await expect(page.getByTestId('expiring-filter')).toBeDisabled(); // none inside 14 days
  await tab(page, 'הגדרות');
  await page.getByRole('radio', { name: '30 ימים' }).click();
  await tab(page, 'קופונים');
  await expect(page.getByTestId('summary-expiring')).toHaveText('1');
  await expect(ticket(page, 'בעוד 20 יום').getByTestId('row-expiry')).toHaveAttribute('data-urgency', 'gold');
});

test('T56 the "brands with a logo" board: from the coupon form (under the store) and from Settings, searchable, back closes only it', async ({ page }) => {
  await page.route('**/s2/favicons**', (route) => route.fulfill({ path: 'public/icon-192.png', contentType: 'image/png' }));
  const { familyId } = await setup(page);
  await seed(page, familyId, [{ title: 'שובר', store: 'KFC', type: 'other' }]);
  await expect(ticket(page, 'שובר')).toBeVisible();
  await expect(page.getByTestId('brands-button')).toHaveCount(0); // not on the home screen any more

  // in the coupon form, right under "where can it be used"
  await page.getByTestId('fab-add').click();
  const form = page.getByRole('dialog', { name: 'קופון חדש' });
  await form.getByLabel('שם הקופון').fill('טיוטה');
  const button = form.getByTestId('brands-button');
  await expect(button).toContainText('רשתות עם לוגו');
  await button.click();
  const board = page.getByRole('dialog', { name: 'רשתות עם לוגו' });
  await expect(board.getByTestId('brands-board-header')).toContainText('CouponVault');
  const tiles = board.getByTestId('brand-tile');
  expect(await tiles.count()).toBeGreaterThanOrEqual(90);
  await expect(tiles.first().getByTestId('brand-mark')).toBeVisible();
  await board.getByLabel('חיפוש רשת').fill('תו הזהב');
  await expect(tiles).toHaveCount(1);
  await expect(tiles.first()).toContainText('תו הזהב');
  await board.getByLabel('חיפוש רשת').fill('אין כזאת רשת');
  await expect(tiles).toHaveCount(0);
  await expect(board).toContainText('הרשת לא ברשימה');
  // back (and Escape) close the board only: the form stays, with what was typed
  await page.goBack();
  await expect(board).toBeHidden();
  await expect(form.getByLabel('שם הקופון')).toHaveValue('טיוטה');
  await button.click();
  await expect(board).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(board).toBeHidden();
  await expect(form).toBeVisible();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);

  // and in Settings
  await form.getByLabel('סגור').click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'סגירה' }).click();
  await expect(form).toBeHidden();
  await tab(page, 'הגדרות');
  // the best-known 15 slide by themselves (drawn twice, to wrap around)
  const strip = page.getByTestId('brands-strip');
  await strip.scrollIntoViewIfNeeded();
  await expect(strip.getByTestId('settings-brand-sample')).toHaveCount(30);
  const at = async () => Number(await strip.getByTestId('brands-strip-track').getAttribute('data-x'));
  const start = await at();
  await expect.poll(at).toBeLessThan(start - 10); // sliding by itself
  // a finger drags it the other way, and it stays put while held
  const box = await strip.boundingBox();
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + 60, y);
  await page.mouse.down();
  const before = await at();
  await page.mouse.move(box.x + 160, y, { steps: 5 });
  const half = await strip.getByTestId('brands-strip-track').evaluate((el) => el.scrollWidth / 2);
  const moved = async () => ((((await at()) - before) % half) + half) % half; // it wraps around after one row
  await expect.poll(moved).toBeGreaterThan(90);
  expect(await moved()).toBeLessThan(110);
  const held = await at();
  await page.waitForTimeout(400);
  expect(await at()).toBe(held);
  // a flick to the right: it glides on after letting go, and keeps sliding that way
  await page.mouse.move(box.x + 240, y, { steps: 4 });
  await page.mouse.up();
  // moved right (wrap-aware: a move left would read as almost a whole row)
  const wentRight = (from) => async () => {
    const d = ((((await at()) - from) % half) + half) % half;
    return d > 20 && d < half / 2;
  };
  await expect.poll(wentRight(await at())).toBe(true); // glides on to the right
  await page.waitForTimeout(800);
  await expect.poll(wentRight(await at())).toBe(true); // and keeps sliding that way
  await expect(board).toBeHidden(); // the strip itself doesn't open the list
  await page.getByTestId('settings-brands').click(); // "לרשימה": all of them
  await expect(board.getByTestId('brand-tile')).not.toHaveCount(0);
  expect(await board.getByTestId('brand-tile').count()).toBeGreaterThanOrEqual(90);
  await expect(board).toBeVisible();
  await page.goBack();
  await expect(board).toBeHidden();
});

// Regression: with a 60-day alert window, a coupon 37 days away showed "עד <date>" instead of the days left.
test('T72 inside the alert window a row always shows the days left, even past 30 days', async ({ page }) => {
  const { familyId } = await setup(page);
  await seed(page, familyId, [
    { title: 'עוד 37', store: 'x', type: 'other', expiry: isoIn(37) },
    { title: 'עוד 19', store: 'y', type: 'other', expiry: isoIn(19) },
  ]);
  await tab(page, 'הגדרות');
  await page.getByRole('radio', { name: '60 ימים' }).click();
  await tab(page, 'קופונים');
  await expect(ticket(page, 'עוד 37').getByTestId('row-expiry')).toHaveText('עוד 37 ימים');
  await expect(ticket(page, 'עוד 19').getByTestId('row-expiry')).toHaveText('עוד 19 ימים');
  // the coupon's own card says the same
  const s = await openTicket(page, 'עוד 37');
  await expect(s.getByTestId('coupon-hero')).toContainText('עוד 37 ימים');
});

test('T73 the "פגים בקרוב" toggle beside the search shows only coupons about to expire; it steps aside while typing', async ({ page }) => {
  const { familyId } = await setup(page);
  await seed(page, familyId, [
    { title: 'דחוף', store: 'a', category: 'אוכל', type: 'other', expiry: isoIn(3) },
    { title: 'גם דחוף', store: 'b', category: 'ביגוד', type: 'other', expiry: isoIn(10) },
    { title: 'רחוק', store: 'c', category: 'אוכל', type: 'other', expiry: isoIn(200) },
    { title: 'בלי תוקף', store: 'd', type: 'other' },
  ]);
  const list = page.getByTestId('coupon-list').getByTestId('coupon-ticket');
  const toggle = page.getByTestId('expiring-filter');
  const search = page.getByRole('searchbox', { name: 'חיפוש' });
  await expect(list).toHaveCount(4);
  await expect(toggle).toHaveText(/פגים בקרוב\s*2/);
  // on the left of the search, on the same row, and small
  const [t, s] = [await toggle.boundingBox(), await search.boundingBox()];
  expect(t.x + t.width).toBeLessThanOrEqual(s.x + 1);
  expect(Math.abs(t.y + t.height / 2 - (s.y + s.height / 2))).toBeLessThan(3);
  expect(t.width).toBeLessThan(130); // narrower than the 136px version the user saw
  // on: only the two about to expire, still by category
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(list).toHaveCount(2);
  expect(await list.evaluateAll((els) => els.map((e) => e.dataset.title))).toEqual(['דחוף', 'גם דחוף']);
  // beside the toggle the placeholder is one word (no cut-off text)
  await expect(search).toHaveAttribute('placeholder', 'חיפוש');
  // typing: the toggle steps aside, the search takes the whole row and searches inside the filter
  await search.click();
  await expect(toggle).toHaveCount(0);
  const wide = await search.boundingBox();
  expect(wide.width).toBeGreaterThan(s.width + 60);
  await expect(search).toHaveAttribute('placeholder', 'חיפוש בפגים בקרוב…');
  await search.fill('גם');
  await expect(list).toHaveCount(1);
  await page.getByRole('button', { name: 'נקה חיפוש' }).click();
  await expect(search).toBeFocused(); // clearing keeps the keyboard
  await expect(list).toHaveCount(2);
  // keyboard closed: the toggle is back; off shows everything
  await search.blur();
  await expect(toggle).toBeVisible();
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await expect(list).toHaveCount(4);
});

test('T90 a filter button between the search and "פגים בקרוב" filters by category in a short sheet; the search hides both while typing', async ({ page }) => {
  const { familyId } = await setup(page);
  await seed(page, familyId, [
    { title: 'פיצה', store: 'a', category: 'אוכל', type: 'other' },
    { title: 'סושי דחוף', store: 'b', category: 'אוכל', type: 'other', expiry: isoIn(4) },
    { title: 'חולצה', store: 'c', category: 'ביגוד', type: 'other' },
    { title: 'סופר', store: 'd', category: 'סופרמרקט', type: 'other' },
    { title: 'בלי', store: 'e', type: 'other' },
  ]);
  const list = page.getByTestId('coupon-list').getByTestId('coupon-ticket');
  const filter = page.getByTestId('category-filter');
  const soon = page.getByTestId('expiring-filter');
  const search = page.getByRole('searchbox', { name: 'חיפוש' });
  await expect(list).toHaveCount(5);
  // order on the row (right to left): search · filter · about to expire
  const [s, f, x] = [await search.boundingBox(), await filter.boundingBox(), await soon.boundingBox()];
  expect(f.x + f.width).toBeLessThanOrEqual(s.x + 1);
  expect(x.x + x.width).toBeLessThanOrEqual(f.x + 1);

  // the sheet: short (the home screen stays visible above it), small tiles of the categories that have coupons
  await filter.click();
  const sheetEl = page.getByRole('dialog', { name: 'סינון לפי קטגוריה' });
  await page.waitForTimeout(450); // slide-in
  const vh = page.viewportSize().height;
  expect((await sheetEl.boundingBox()).height).toBeLessThan(vh * 0.5);
  const menu = page.getByTestId('category-menu');
  const tiles = menu.getByRole('option');
  await expect(tiles).toHaveCount(4);
  expect(await tiles.evaluateAll((els) => els.map((e) => e.dataset.category))).toEqual(['אוכל', 'סופרמרקט', 'ביגוד', 'ללא קטגוריה']);
  // small tiles: just the icon and the name (no count), and nothing is cut off
  const tile = await tiles.first().boundingBox();
  expect(tile.width).toBeLessThan(100);
  expect(tile.height).toBeLessThan(60);
  await expect(tiles.first()).toHaveText('אוכל');
  expect(await tiles.evaluateAll((els) => els.every((e) => { const t = e.querySelector('span.truncate'); return t.scrollWidth <= t.clientWidth; }))).toBe(true);
  // choosing updates the list behind at once; the button shows the count of coupons
  await menu.locator('[data-category="אוכל"]').click();
  await expect(list).toHaveCount(2);
  await menu.locator('[data-category="ללא קטגוריה"]').click();
  await expect(list).toHaveCount(3);
  await sheetEl.getByRole('button', { name: 'הצג 3 קופונים' }).click();
  await expect(sheetEl).toHaveCount(0);
  await expect(filter).toHaveAttribute('data-active', 'true');
  await expect(filter).toContainText('2');
  // together with "about to expire"
  await soon.click();
  await expect(list).toHaveCount(1);
  await expect(list.first()).toHaveAttribute('data-title', 'סושי דחוף');
  // the small ✕ on the filter button resets everything at once, without opening the sheet
  await page.getByTestId('filter-reset').click();
  await expect(list).toHaveCount(5);
  await expect(sheetEl).toHaveCount(0);
  await expect(filter).not.toHaveAttribute('data-active', 'true');
  await expect(soon).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByTestId('filter-reset')).toHaveCount(0);
  // choose again for the rest of the test
  await filter.click();
  await menu.locator('[data-category="אוכל"]').click();
  await menu.locator('[data-category="ללא קטגוריה"]').click();
  await sheetEl.getByRole('button', { name: 'הצג 3 קופונים' }).click();

  // typing: both buttons step aside, the search takes the whole row
  await search.click();
  await expect(filter).toHaveCount(0);
  await expect(soon).toHaveCount(0);
  expect((await search.boundingBox()).width).toBeGreaterThan(s.width + 100);
  await search.blur();

  // clearing shows everything again
  await filter.click();
  await sheetEl.getByRole('button', { name: 'ניקוי' }).click();
  await expect(list).toHaveCount(5);
  await page.goBack(); // the back button closes the sheet
  await expect(sheetEl).toHaveCount(0);
  await expect(filter).not.toHaveAttribute('data-active', 'true');
});

test('T91 inside a category, coupons of the same chain sit together (dates kept inside each chain)', async ({ page }) => {
  const { familyId } = await setup(page);
  await seed(page, familyId, [
    { title: 'מק 1', store: 'מקדונלדס', category: 'אוכל', type: 'product', expiry: isoIn(3) },
    { title: 'ארומה 1', store: 'ארומה', category: 'אוכל', type: 'product', expiry: isoIn(5) },
    { title: 'מק 2', store: 'McDonalds', category: 'אוכל', type: 'product', expiry: isoIn(10) },
    { title: 'ארומה 2', store: 'ארומה', category: 'אוכל', type: 'product', expiry: isoIn(20) },
    { title: 'מק 3', store: 'מקדונלדס', category: 'אוכל', type: 'product' },
  ]);
  const food = page.locator('[data-testid="coupon-group"][data-category="אוכל"]').getByTestId('coupon-ticket');
  await expect(food).toHaveCount(5);
  expect(await food.evaluateAll((els) => els.map((e) => e.dataset.title))).toEqual(['מק 1', 'מק 2', 'מק 3', 'ארומה 1', 'ארומה 2']);
});

test('T94 the order inside the categories can be chosen in the filter sheet, is remembered, and ✕ resets it', async ({ page }) => {
  const { familyId } = await setup(page);
  await seed(page, familyId, [
    { title: 'מק ישן', store: 'מקדונלדס', category: 'אוכל', type: 'product', expiry: isoIn(3), createdAt: '2026-10-01T10:00:00Z' },
    { title: 'שובר 100', store: 'Buyme', category: 'אוכל', type: 'money', value: 100, expiry: isoIn(5), createdAt: '2026-11-20T10:00:00Z' },
    { title: 'מק חדש', store: 'מקדונלדס', category: 'אוכל', type: 'product', expiry: isoIn(9), createdAt: '2026-11-25T10:00:00Z' },
    { title: 'שובר 300', store: 'Buyme', category: 'אוכל', type: 'money', value: 300, expiry: isoIn(20), createdAt: '2026-11-01T10:00:00Z' },
  ]);
  const titles = () => page.locator('[data-testid="coupon-group"][data-category="אוכל"]').getByTestId('coupon-ticket').evaluateAll((els) => els.map((e) => e.dataset.title));
  const filter = page.getByTestId('category-filter');
  const sheetEl = page.getByRole('dialog', { name: 'סינון לפי קטגוריה' });
  // by chain (the default)
  await expect.poll(titles).toEqual(['מק ישן', 'מק חדש', 'שובר 100', 'שובר 300']);
  await filter.click();
  await expect(sheetEl.getByRole('radio', { name: 'רשת' })).toHaveAttribute('aria-checked', 'true');
  await sheetEl.getByRole('radio', { name: '₪ מהגבוה' }).click();
  await expect.poll(titles).toEqual(['שובר 300', 'שובר 100', 'מק ישן', 'מק חדש']);
  await sheetEl.getByRole('radio', { name: '₪ מהנמוך' }).click();
  await expect.poll(titles).toEqual(['שובר 100', 'שובר 300', 'מק ישן', 'מק חדש']);
  await expect(sheetEl.getByRole('radio', { name: 'חדשים' })).toHaveCount(0);
  await sheetEl.getByRole('radio', { name: 'תפוגה' }).click();
  await expect.poll(titles).toEqual(['מק ישן', 'שובר 100', 'מק חדש', 'שובר 300']);
  await page.goBack();
  // a different order counts as a filter (the button lights up, without a number) and is kept after a reload
  await expect(filter).toHaveAttribute('data-active', 'true');
  await page.reload();
  await expect.poll(titles).toEqual(['מק ישן', 'שובר 100', 'מק חדש', 'שובר 300']);
  // ✕ puts the order back to by chain
  await page.getByTestId('filter-reset').click();
  await expect.poll(titles).toEqual(['מק ישן', 'מק חדש', 'שובר 100', 'שובר 300']);
  await expect(filter).not.toHaveAttribute('data-active', 'true');
});

// Regression: a coupon tagged "ביגוד" and "תום" never appeared under "תום", with or without the filter.
test('T96 a coupon appears under each of its categories, the filter finds it by any, and totals count it once', async ({ page }) => {
  const { familyId } = await setup(page);
  await seed(page, familyId, [
    { title: 'חולצה לתום', store: 'a', categories: ['ביגוד', 'תום'], category: 'ביגוד', type: 'money', value: 100 },
    { title: 'מכנסיים', store: 'b', categories: ['ביגוד'], category: 'ביגוד', type: 'money', value: 50 },
  ]);
  const group = (c) => page.locator(`[data-testid="coupon-group"][data-category="${c}"]`);
  await expect(group('ביגוד').getByTestId('coupon-ticket')).toHaveCount(2);
  await expect(group('תום').getByTestId('coupon-ticket')).toHaveCount(1);
  await expect(group('תום')).toContainText('חולצה לתום');
  // the totals count it once
  await expect(page.getByTestId('summary-balance')).toHaveText('₪150');
  await expect(page.getByTestId('summary-card')).toContainText('ב-2 קופונים');

  // swiping one of its two rows open closes the other
  const swipe = async (row) => {
    const b = await row.getByTestId('coupon-ticket').boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2 - 180, b.y + b.height / 2, { steps: 8 });
    await page.mouse.up();
  };
  const rowIn = (c) => group(c).locator('[data-testid="coupon-row"][data-title="חולצה לתום"]');
  await swipe(rowIn('ביגוד'));
  await expect(rowIn('ביגוד').getByTestId('swipe-actions')).toHaveAttribute('aria-hidden', 'false');
  await swipe(rowIn('תום'));
  await expect(rowIn('תום').getByTestId('swipe-actions')).toHaveAttribute('aria-hidden', 'false');
  await expect(rowIn('ביגוד').getByTestId('swipe-actions')).toHaveAttribute('aria-hidden', 'true');

  // filtering by תום shows only that group; with both chosen the coupon still counts once
  await page.getByTestId('category-filter').click();
  const s = page.getByRole('dialog', { name: 'סינון לפי קטגוריה' });
  await s.locator('[data-category="תום"]').click();
  await expect(page.getByTestId('coupon-group')).toHaveCount(1);
  await expect(group('תום')).toContainText('חולצה לתום');
  await expect(s.getByRole('button', { name: 'הצג 1 קופונים' })).toBeVisible();
  await s.locator('[data-category="ביגוד"]').click();
  await expect(page.getByTestId('coupon-group')).toHaveCount(2);
  await expect(s.getByRole('button', { name: 'הצג 2 קופונים' })).toBeVisible();
});

test('T97 a coupon with several categories is marked in each row with where else it is; the row stays compact', async ({ page }) => {
  const { familyId } = await setup(page);
  await seed(page, familyId, [
    { title: 'שתיים', store: 'a', categories: ['ביגוד', 'תום'], category: 'ביגוד', type: 'money', value: 100 },
    { title: 'שלוש', store: 'b', categories: ['אוכל', 'תום', 'מתנות'], category: 'אוכל', type: 'money', value: 50 },
    { title: 'אחת', store: 'c', categories: ['ביגוד'], category: 'ביגוד', type: 'money', value: 70 },
    { title: 'קופון עם שם ארוך מאוד שלא נכנס בשורה אחת', store: 'd', categories: ['סופרמרקט', 'קטגוריה עם שם ארוך במיוחד'], category: 'סופרמרקט', type: 'money', value: 1250 },
  ]);
  const row = (cat, title) => page.locator(`[data-testid="coupon-group"][data-category="${cat}"] [data-testid="coupon-ticket"][data-title="${title}"]`);
  const tag = (cat, title) => row(cat, title).getByTestId('also-in');
  // each row names the other category
  await expect(tag('ביגוד', 'שתיים')).toHaveText('תום');
  await expect(tag('תום', 'שתיים')).toHaveText('ביגוד');
  // three: one name and how many more
  await expect(tag('אוכל', 'שלוש')).toHaveText(/תום\s*\+1/);
  await expect(tag('תום', 'שלוש')).toHaveText(/אוכל\s*\+1/);
  // a single category: no mark
  await expect(row('ביגוד', 'אחת')).toBeVisible();
  await expect(tag('ביגוד', 'אחת')).toHaveCount(0);

  // the mark doesn't make the row taller, and long names never push the amount out or cover it
  const plain = await row('ביגוד', 'אחת').boundingBox();
  const marked = await row('ביגוד', 'שתיים').boundingBox();
  expect(Math.abs(marked.height - plain.height)).toBeLessThanOrEqual(1);
  const long = row('סופרמרקט', 'קופון עם שם ארוך מאוד שלא נכנס בשורה אחת');
  const [box, t, amount, name] = [
    await long.boundingBox(),
    await long.getByTestId('also-in').boundingBox(),
    await long.getByText('₪1,250').boundingBox(),
    await long.getByTestId('row-title').boundingBox(),
  ];
  expect(Math.abs(box.height - plain.height)).toBeLessThanOrEqual(1);
  expect(amount.x).toBeGreaterThanOrEqual(box.x);
  expect(amount.x + amount.width).toBeLessThanOrEqual(t.x + 1); // right to left: name · mark · amount
  expect(t.x + t.width).toBeLessThanOrEqual(name.x + 1);
  expect(name.width).toBeGreaterThan(70); // the coupon's name still gets real room
});
