import { test, expect } from '@playwright/test';
import { addCoupon, chooseType, isoIn, openTicket, seed, serverCoupons, setup, sheet, stubClipboard, tab, ticket } from './helpers';

test('T12 add a money voucher with every field', async ({ page }) => {
  const { familyId } = await setup(page);
  await addCoupon(page, { title: 'Buyme 200', store: 'Buyme', category: 'כללי', value: 200, expiry: isoIn(90), code: 'BM-7781' });
  await expect(page.getByRole('status')).toHaveText('הקופון נוסף');
  const t = ticket(page, 'Buyme 200');
  await expect(t).toBeVisible();
  await expect(t).toContainText('₪200');
  await expect(t).toContainText('Buyme');
  await expect(page.locator('[data-testid="coupon-group"][data-category="כללי"]')).toContainText('Buyme 200'); // listed under its category
  await expect.poll(async () => (await serverCoupons(page, familyId)).length).toBe(1);
  const [saved] = await serverCoupons(page, familyId);
  expect(saved).toMatchObject({ title: 'Buyme 200', store: 'Buyme', type: 'money', value: 200, balance: 200, code: 'BM-7781', status: 'active', expiry: isoIn(90) });
});

test('T13 (reported bug) a new coupon saves, closes the sheet and shows up right away', async ({ page }) => {
  const { familyId } = await setup(page);
  await addCoupon(page, { title: 'Buyme', store: 'Buyme all', value: 200, expiry: '2030-11-15', code: '144536801' });
  await expect(ticket(page, 'Buyme')).toBeVisible();
  await expect(sheet(page, 'קופון חדש')).toBeHidden();
  await expect.poll(async () => (await serverCoupons(page, familyId))[0]?.code).toBe('144536801');
});

test('T13b the coupon code is required (when there is no photo)', async ({ page }) => {
  await setup(page);
  await page.getByTestId('fab-add').click();
  const s = sheet(page, 'קופון חדש');
  await s.getByLabel('שם הקופון').fill('בלי קוד');
  await s.getByLabel('איפה אפשר לממש').fill('זארה');
  await chooseType(s, 'אחר');
  await s.getByTestId('coupon-save').click();
  await expect(s).toBeVisible();
  await expect(s.getByText('חסר קוד / מספר שובר. או שצרפו תמונה של השובר')).toBeVisible();
  await expect(s.getByLabel('קוד / מספר שובר')).toBeFocused();
  await s.getByLabel('קוד / מספר שובר').fill('Z-77');
  await s.getByTestId('coupon-save').click();
  await expect(s).toBeHidden();
  await expect(ticket(page, 'בלי קוד')).toBeVisible();
});

test('T14 empty form: inline errors on name and code (where to use it is optional), sheet stays open', async ({ page }) => {
  await setup(page);
  await page.getByTestId('fab-add').click();
  const s = sheet(page, 'קופון חדש');
  await s.getByTestId('coupon-save').click();
  await expect(s).toBeVisible();
  await expect(s.getByText('חסר שם לקופון')).toBeVisible();
  await expect(s.getByText('חסר איפה אפשר לממש')).toHaveCount(0);
  await expect(s.getByText('חסר קוד / מספר שובר. או שצרפו תמונה של השובר')).toBeVisible();
  await expect(s.getByLabel('שם הקופון')).toBeFocused();
  // fixing a field clears its error
  await s.getByLabel('שם הקופון').fill('משהו');
  await expect(s.getByText('חסר שם לקופון')).toBeHidden();
});

test('T15 money voucher without an amount: error next to the amount, scrolled into view', async ({ page }) => {
  await setup(page);
  await page.getByTestId('fab-add').click();
  const s = sheet(page, 'קופון חדש');
  await s.getByLabel('שם הקופון').fill('שובר');
  await s.getByLabel('איפה אפשר לממש').fill('חנות');
  await s.getByTestId('coupon-save').click();
  const err = s.getByText('בשובר כספי צריך סכום', { exact: false });
  await expect(err).toBeVisible();
  await expect(err).toBeInViewport();
  // switching to "product" removes the need for an amount
  await chooseType(s, 'מוצר');
  await s.getByLabel('קוד / מספר שובר').fill('C-100');
  await s.getByTestId('coupon-save').click();
  await expect(s).toBeHidden();
  await expect(ticket(page, 'שובר')).toBeVisible();
});

test('T16 percent and "other" coupons show the right value on the ticket', async ({ page }) => {
  await setup(page);
  await addCoupon(page, { title: '20 אחוז', store: 'קסטרו', type: 'percent', value: 20 });
  await addCoupon(page, { title: 'קינוח חינם', store: 'מסעדה', type: 'other' });
  await expect(ticket(page, '20 אחוז')).toContainText('20%');
  await expect(ticket(page, 'קינוח חינם')).not.toContainText('₪'); // no amount on a plain coupon
});

test('T17 edit: new title and amount, balance recalculated after a partial use', async ({ page }) => {
  const { familyId } = await setup(page);
  await seed(page, familyId, [{ title: 'שובר ישן', store: 'סופר', code: 'OLD-1', type: 'money', value: 200, balance: 150, usages: [{ at: new Date().toISOString(), by: 'x', byName: 'x', amount: 50 }] }]);
  const s = await openTicket(page, 'שובר ישן');
  await s.getByRole('button', { name: 'עריכה' }).click();
  const f = sheet(page, 'עריכת קופון');
  await expect(f.getByText('כבר נוצלו ₪50')).toBeVisible();
  await f.getByLabel('שם הקופון').fill('שובר מעודכן');
  await f.locator('#value').fill('300');
  await f.getByTestId('coupon-save').click();
  await expect(f).toBeHidden();
  await expect(ticket(page, 'שובר מעודכן')).toContainText('₪250');
  await expect.poll(async () => (await serverCoupons(page, familyId))[0]).toMatchObject({ title: 'שובר מעודכן', value: 300, balance: 250 });
});

test('T18 delete asks first; cancel keeps it, confirm removes it', async ({ page }) => {
  const { familyId } = await setup(page);
  await seed(page, familyId, [{ title: 'למחיקה', store: 'x', type: 'other' }]);
  let s = await openTicket(page, 'למחיקה');
  await s.getByRole('button', { name: 'מחיקה' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'ביטול' }).click();
  await expect(s).toBeVisible();
  await s.getByRole('button', { name: 'מחיקה' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'מחק' }).click();
  await expect(s).toBeHidden();
  await expect(ticket(page, 'למחיקה')).toHaveCount(0);
  await expect.poll(async () => (await serverCoupons(page, familyId)).length).toBe(0);
});

test('T19 copy code button copies the code', async ({ page }) => {
  await stubClipboard(page);
  const { familyId } = await setup(page);
  await seed(page, familyId, [{ title: 'עם קוד', store: 'x', type: 'other', code: 'SAVE-2026' }]);
  const s = await openTicket(page, 'עם קוד');
  await s.getByTestId('copy-code').click();
  await expect(page.getByRole('status')).toHaveText('הקוד הועתק');
  expect(await page.evaluate(() => window.__copied)).toEqual(['SAVE-2026']);
});

test('T20 a new category added in the form is saved for the family', async ({ page }) => {
  await setup(page);
  await page.getByTestId('fab-add').click();
  const s = sheet(page, 'קופון חדש');
  await s.getByLabel('שם הקופון').fill('תדלוק');
  await s.getByLabel('איפה אפשר לממש').fill('פז');
  await s.getByRole('button', { name: 'חדשה' }).click();
  await s.getByPlaceholder('שם הקטגוריה החדשה').fill('דלק');
  await chooseType(s, 'אחר');
  await s.getByLabel('קוד / מספר שובר').fill('C-100');
  await s.getByTestId('coupon-save').click();
  await expect(page.locator('[data-testid="coupon-group"][data-category="דלק"]')).toContainText('תדלוק');
  await tab(page, 'הגדרות');
  await expect(page.getByRole('button', { name: 'הסר דלק' })).toBeVisible();
  // and it's offered next time
  await tab(page, 'קופונים');
  await page.getByTestId('fab-add').click();
  await expect(sheet(page, 'קופון חדש').getByRole('button', { name: 'דלק', exact: true })).toBeVisible();
});

test('T21 expiry date can be set and cleared (no month shortcuts)', async ({ page }) => {
  await setup(page);
  await page.getByTestId('fab-add').click();
  const s = sheet(page, 'קופון חדש');
  await expect(s.getByRole('button', { name: 'שנה', exact: true })).toHaveCount(0);
  await expect(s.getByRole('button', { name: 'חודש', exact: true })).toHaveCount(0);
  await s.locator('#expiry').fill('2031-04-01');
  await expect(s.getByText('01/04/2031')).toBeVisible();
  await s.getByRole('button', { name: 'נקה תאריך' }).click();
  await expect(s.getByText('ללא תוקף')).toBeVisible();
});

test('T22 store suggestions reuse stores already entered', async ({ page }) => {
  const { familyId } = await setup(page);
  await seed(page, familyId, [{ title: 'א', store: 'שופרסל דיל', type: 'other' }]);
  await page.getByTestId('fab-add').click();
  const s = sheet(page, 'קופון חדש');
  await s.getByLabel('איפה אפשר לממש').fill('שופ');
  await s.getByTestId('store-suggestions').getByRole('button', { name: 'שופרסל דיל' }).click();
  await expect(s.getByLabel('איפה אפשר לממש')).toHaveValue('שופרסל דיל');
});

test('T57 (reported bug) editing: a tap inside a field moves the cursor and text can be selected', async ({ page }) => {
  const { familyId } = await setup(page);
  await seed(page, familyId, [{ title: 'שובר לעריכה', store: 'זארה', type: 'money', value: 100, code: 'ABCDEFGHIJKL' }]);
  const s = await openTicket(page, 'שובר לעריכה');
  await s.getByRole('button', { name: 'עריכה' }).click();
  const f = sheet(page, 'עריכת קופון');
  await expect(f).toBeVisible();
  // the sheet must not stay a transformed / will-change layer (breaks the iOS cursor in fields)
  await page.waitForTimeout(400);
  expect(await f.evaluate((el) => [getComputedStyle(el).willChange, el.style.transform])).toEqual(['auto', '']);

  const code = f.locator('#code');
  const body = f.locator('.overflow-y-auto');
  // focusing a field that is already visible must not move the form (it would drag the text from under the finger)
  await body.evaluate((el) => (el.scrollTop = 0));
  const title = f.getByLabel('שם הקופון');
  await title.tap();
  await page.waitForTimeout(700);
  expect(await body.evaluate((el) => el.scrollTop)).toBe(0);
  await code.tap();
  await page.waitForTimeout(700);
  // tap near the start of the (left-to-right) code: the cursor goes there, not to the end.
  // (Desktop WebKit's iPhone emulation never moves the cursor on a second tap, so this part runs on Android.)
  if (test.info().project.name === 'android') {
    const box = await code.boundingBox();
    await code.tap({ position: { x: 44, y: box.height / 2 } });
    await expect.poll(() => code.evaluate((el) => el.selectionStart)).toBeLessThan(4);
  }
  // selecting part of the text works and typing replaces just that part
  await code.evaluate((el) => el.setSelectionRange(0, 4));
  await page.keyboard.type('WXYZ');
  await expect(code).toHaveValue('WXYZEFGHIJKL');
});

test('T58 a product voucher (e.g. a McRoyal meal) is saved without an amount', async ({ page }) => {
  const { familyId } = await setup(page);
  await addCoupon(page, { title: 'ארוחת מקרויאל', store: 'מקדונלדס', type: 'product' });
  const t = ticket(page, 'ארוחת מקרויאל');
  await expect(t).toBeVisible();
  await expect(t).toContainText('מוצר');
  const [c] = await serverCoupons(page, familyId);
  expect(c.type).toBe('product');
  expect(c.value).toBeNull();
  // a money voucher without an amount points to the product type
  await page.getByTestId('fab-add').click();
  const s = sheet(page, 'קופון חדש');
  await s.getByLabel('שם הקופון').fill('בלי סכום');
  await s.getByLabel('איפה אפשר לממש').fill('זארה');
  await s.locator('#code').fill('X1');
  await page.getByTestId('coupon-save').click();
  await expect(s.getByRole('alert').first()).toContainText('שובר למוצר? בחרו "מוצר"');
});

test('T59 the coupon type is a drop-down beside the name: pick, outside tap and Escape close only the menu', async ({ page }) => {
  await setup(page);
  await page.getByTestId('fab-add').click();
  const s = sheet(page, 'קופון חדש');
  const type = s.getByRole('button', { name: 'סוג הקופון' });
  await expect(type).toHaveText('כספי');
  await page.waitForTimeout(450); // sheet slide-in
  // same row as the name, on its left
  const [t, n] = [await type.boundingBox(), await s.getByLabel('שם הקופון').boundingBox()];
  expect(Math.abs(t.y + t.height / 2 - (n.y + n.height / 2))).toBeLessThan(3);
  expect(t.x).toBeLessThan(n.x);
  // the code has the whole row; digital / physical is small, on the left of the verification-code switch
  const c = await s.locator('#code').boundingBox();
  expect(c.width).toBeGreaterThan(n.width);
  const [fm, sw] = [await s.getByRole('radiogroup', { name: 'דיגיטלי או פיזי' }).boundingBox(), await s.getByRole('switch', { name: 'קוד אימות' }).boundingBox()];
  expect(Math.abs(fm.y + fm.height / 2 - (sw.y + sw.height / 2))).toBeLessThan(4);
  expect(fm.x + fm.width).toBeLessThan(sw.x);
  expect(fm.width).toBeLessThan(140);

  await type.click();
  const menu = s.getByRole('listbox', { name: 'סוג הקופון' });
  await expect(menu.getByRole('option')).toHaveText(['שובר כספי', 'הנחה באחוזים', 'שובר למוצר', 'אחר']);
  await menu.getByRole('option', { name: 'הנחה באחוזים' }).click();
  await expect(menu).toBeHidden();
  await expect(type).toHaveText('אחוזים');
  await expect(s.getByText('אחוז הנחה')).toBeVisible();

  await type.click();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(s).toBeVisible();
  await type.click();
  await s.getByText('קטגוריות').click();
  await expect(menu).toBeHidden();
  await expect(type).toHaveText('אחוזים');
});

test('T63 the phone back button asks before closing a coupon form with typed data', async ({ page }) => {
  await setup(page);
  await page.getByTestId('fab-add').click();
  const s = sheet(page, 'קופון חדש');
  await s.getByLabel('שם הקופון').fill('חצי מוכן');
  await page.goBack();
  const ask = page.getByRole('alertdialog', { name: 'לסגור בלי לשמור?' });
  await expect(ask).toBeVisible();
  await ask.getByRole('button', { name: 'המשך עריכה' }).click();
  await expect(s).toBeVisible();
  await expect(s.getByLabel('שם הקופון')).toHaveValue('חצי מוכן');
  // back again, and this time close
  await page.goBack();
  await ask.getByRole('button', { name: 'סגירה' }).click();
  await expect(s).toBeHidden();
  // an untouched form closes straight away
  await page.getByTestId('fab-add').click();
  await expect(s).toBeVisible();
  await page.goBack();
  await expect(s).toBeHidden();
  await expect(ask).toHaveCount(0);
});

// Regression: on a computer, clicking the expiry field did nothing (the calendar only opens from the
// browser's own icon, which is hidden). A click must open the date picker.
test('T69 clicking the expiry field opens the date picker', async ({ page }) => {
  await page.addInitScript(() => {
    window.__pickers = 0;
    HTMLInputElement.prototype.showPicker = function showPicker() {
      if (this.id === 'expiry') window.__pickers += 1; // (the Windows test WebKit has no date inputs: it's a text field there)
    };
  });
  await setup(page);
  await page.getByTestId('fab-add').click();
  const s = sheet(page, 'קופון חדש');
  await page.waitForTimeout(450); // sheet slide-in
  await s.locator('#expiry').click();
  await expect.poll(() => page.evaluate(() => window.__pickers)).toBe(1);
  // and a date chosen there shows in the field
  await s.locator('#expiry').fill('2031-04-01');
  await expect(s.getByText('01/04/2031')).toBeVisible();
});

test('T88 where to use it is optional: saving without it asks first, and the coupon shows cleanly', async ({ page }) => {
  const { familyId } = await setup(page);
  await page.getByTestId('fab-add').click();
  const s = sheet(page, 'קופון חדש');
  await expect(s.getByText('לא חובה').first()).toBeVisible();
  await s.getByLabel('שם הקופון').fill('בלי חנות');
  await chooseType(s, 'אחר');
  await s.getByLabel('קוד / מספר שובר').fill('NS-1');
  await s.getByTestId('coupon-save').click();
  const ask = page.getByRole('alertdialog', { name: 'לא צוין איפה אפשר לממש' });
  await expect(ask).toContainText('ריק');
  // back to the form, on the empty field
  await ask.getByRole('button', { name: 'חזרה למילוי' }).click();
  await expect(s).toBeVisible();
  await expect(s.getByLabel('איפה אפשר לממש')).toBeFocused();
  // save anyway
  await s.getByTestId('coupon-save').click();
  await ask.getByRole('button', { name: 'שמירה בכל זאת' }).click();
  await expect(s).toBeHidden();
  await expect.poll(async () => (await serverCoupons(page, familyId))[0]?.store).toBe('');
  // the row shows just the code (no stray "·"); the coupon has no "where" row
  const row = ticket(page, 'בלי חנות');
  await expect(row).toContainText('NS-1');
  expect((await row.innerText()).includes('·')).toBe(false);
  const d = await openTicket(page, 'בלי חנות');
  await expect(d.getByText('איפה מממשים')).toHaveCount(0);
});

test('T95 "add and duplicate" saves the coupon and opens the next one filled in, ready for its code', async ({ page }) => {
  const { familyId } = await setup(page);
  await page.getByTestId('fab-add').click();
  let s = sheet(page, 'קופון חדש');
  await s.getByLabel('שם הקופון').fill('שובר 50 לארומה');
  await s.getByLabel('איפה אפשר לממש').fill('ארומה');
  await s.getByRole('button', { name: 'אוכל', exact: true }).click();
  await s.locator('#value').fill('50');
  await s.locator('#expiry').fill('2031-04-01');
  await s.getByLabel('קוד / מספר שובר').fill('AR-001');
  await s.getByTestId('coupon-save-duplicate').click();
  const hint = page.getByRole('status');
  await expect(hint).toHaveText('נשמר. הזינו את הקוד של הקופון הבא');
  // it stays longer than a usual message (about 2.4s), then fades out
  await page.waitForTimeout(3500);
  await expect(hint).toBeVisible();
  await expect(hint).toHaveCount(0, { timeout: 4000 });
  // the next one: everything but the code, the cursor already in the code field
  s = sheet(page, 'קופון חדש');
  await expect(s.getByLabel('שם הקופון')).toHaveValue('שובר 50 לארומה');
  await expect(s.getByLabel('איפה אפשר לממש')).toHaveValue('ארומה');
  await expect(s.locator('#value')).toHaveValue('50');
  await expect(s.getByRole('button', { name: 'אוכל', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(s.getByLabel('קוד / מספר שובר')).toHaveValue('');
  await expect(s.getByLabel('קוד / מספר שובר')).toBeFocused();
  await s.getByLabel('קוד / מספר שובר').fill('AR-002');
  await s.getByTestId('coupon-save-duplicate').click();
  // a third one opened and closed untouched: nothing to lose, so no "close without saving?"
  s = sheet(page, 'קופון חדש');
  await expect(s.getByLabel('קוד / מספר שובר')).toBeFocused();
  await s.getByRole('button', { name: 'סגור' }).click();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await expect(s).toBeHidden();
  await expect
    .poll(async () => (await serverCoupons(page, familyId)).map((c) => `${c.title}|${c.code}|${c.value}|${c.expiry}`).sort())
    .toEqual(['שובר 50 לארומה|AR-001|50|2031-04-01', 'שובר 50 לארומה|AR-002|50|2031-04-01']);
  // editing offers "duplicate" instead (two coupons share the name now: open the first)
  await ticket(page, 'שובר 50 לארומה').first().click();
  const d = sheet(page, 'שובר 50 לארומה');
  await d.getByRole('button', { name: 'עריכה' }).click();
  await expect(sheet(page, 'עריכת קופון').getByTestId('coupon-save-duplicate')).toHaveCount(0);
  await expect(sheet(page, 'עריכת קופון').getByTestId('coupon-duplicate')).toBeVisible();
});

test('T102 duplicating from the edit form: a new coupon with the same details; edits made first are saved', async ({ page }) => {
  const { familyId } = await setup(page);
  await seed(page, familyId, [{ title: 'תו הזהב', store: 'שופרסל', type: 'money', value: 300, code: '1234-5678-9012-3456', expiry: '2031-05-01' }]);
  // a 16-digit code with dashes fits inside its box
  const d = await openTicket(page, 'תו הזהב');
  const box = d.getByTestId('copy-code');
  await expect(box).toContainText('1234-5678-9012-3456');
  const fits = await box.evaluate((b) => {
    const code = b.querySelector('[dir="ltr"]');
    const r = code.getBoundingClientRect();
    const o = b.getBoundingClientRect();
    return code.scrollWidth <= code.clientWidth + 1 && r.left >= o.left && r.right <= o.right;
  });
  expect(fits).toBe(true);
  // untouched edit form → duplicate opens a new form right away, nothing written
  await d.getByRole('button', { name: 'עריכה' }).click();
  let e = sheet(page, 'עריכת קופון');
  await e.getByTestId('coupon-duplicate').click();
  let s = sheet(page, 'קופון חדש');
  await expect(s.getByLabel('שם הקופון')).toHaveValue('תו הזהב');
  await expect(s.locator('#value')).toHaveValue('300');
  await expect(s.getByLabel('קוד / מספר שובר')).toHaveValue('');
  await expect(s.getByLabel('קוד / מספר שובר')).toBeFocused();
  await s.getByLabel('קוד / מספר שובר').fill('1111-2222-3333-4444');
  await s.getByTestId('coupon-save').click();
  await expect(s).toBeHidden();
  await expect.poll(async () => (await serverCoupons(page, familyId)).map((c) => `${c.title}|${c.code}|${c.value}`).sort()).toEqual([
    'תו הזהב|1111-2222-3333-4444|300',
    'תו הזהב|1234-5678-9012-3456|300',
  ]);
  // an edited form → its changes are saved, then the copy carries them
  await ticket(page, 'תו הזהב').first().click();
  await sheet(page, 'תו הזהב').getByRole('button', { name: 'עריכה' }).click();
  e = sheet(page, 'עריכת קופון');
  await e.locator('#value').fill('250');
  await e.getByTestId('coupon-duplicate').click();
  s = sheet(page, 'קופון חדש');
  await expect(s.locator('#value')).toHaveValue('250');
  await expect.poll(async () => (await serverCoupons(page, familyId)).filter((c) => c.value === 250).length).toBe(1);
});

test('T98 adding a voucher whose code the family already has asks first (any store, the archive too)', async ({ page }) => {
  const { familyId } = await setup(page);
  const at = new Date().toISOString();
  await seed(page, familyId, [
    { title: 'שובר Buyme', store: 'Buyme', type: 'money', value: 100, code: 'BM-48213' },
    { title: 'תו שנוצל', store: 'שופרסל', type: 'money', value: 200, balance: 0, code: '8801-5523', status: 'used', usedAt: at, usedByName: 'דנה' },
  ]);
  const ask = page.getByRole('alertdialog', { name: 'קוד השובר כבר קיים' });
  const fill = async (s, title, store, code) => {
    await s.getByLabel('שם הקופון').fill(title);
    await s.getByLabel('איפה אפשר לממש').fill(store);
    await s.locator('#value').fill('50');
    await s.getByLabel('קוד / מספר שובר').fill(code);
  };
  await page.getByTestId('fab-add').click();
  let s = sheet(page, 'קופון חדש');
  // another store, the same code typed differently
  await fill(s, 'שובר אחר', 'ארומה', 'bm 48213');
  await s.getByTestId('coupon-save').click();
  await expect(ask).toContainText('שובר Buyme');
  await expect(ask).toContainText('Buyme');
  // back to the form, on the code
  await ask.getByRole('button', { name: 'חזרה לעריכה' }).click();
  await expect(s).toBeVisible();
  await expect(s.getByLabel('קוד / מספר שובר')).toBeFocused();
  // add anyway
  await s.getByTestId('coupon-save').click();
  await ask.getByRole('button', { name: 'הוספה בכל זאת' }).click();
  await expect(s).toBeHidden();
  await expect.poll(async () => (await serverCoupons(page, familyId)).length).toBe(3);

  // a code from the archive: says it was already used
  await page.getByTestId('fab-add').click();
  s = sheet(page, 'קופון חדש');
  await fill(s, 'תו חדש', 'שופרסל', '88015523');
  await s.getByTestId('coupon-save').click();
  await expect(ask).toContainText('תו שנוצל');
  await expect(ask).toContainText('מומש');
  await ask.getByRole('button', { name: 'חזרה לעריכה' }).click();
  // a new code: saves without asking
  await s.getByLabel('קוד / מספר שובר').fill('NEW-1');
  await s.getByTestId('coupon-save').click();
  await expect(s).toBeHidden();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);

  // "add and duplicate", then the same code again: asks
  await page.getByTestId('fab-add').click();
  s = sheet(page, 'קופון חדש');
  await fill(s, 'זוג', 'KSP', 'K-1');
  await s.getByTestId('coupon-save-duplicate').click();
  s = sheet(page, 'קופון חדש');
  await expect(s.getByLabel('קוד / מספר שובר')).toBeFocused();
  await s.getByLabel('קוד / מספר שובר').fill('K-1');
  await s.getByTestId('coupon-save').click();
  await expect(ask).toContainText('זוג');
  await ask.getByRole('button', { name: 'חזרה לעריכה' }).click();
  await s.getByRole('button', { name: 'סגור' }).click();
  await page.getByRole('alertdialog', { name: 'לסגור בלי לשמור?' }).getByRole('button', { name: 'סגירה' }).click();

  // editing: unchanged code saves quietly; changing it to another coupon's code asks
  const d = await openTicket(page, 'שובר אחר');
  await d.getByRole('button', { name: 'עריכה' }).click();
  const f = sheet(page, 'עריכת קופון');
  await f.getByLabel('שם הקופון').fill('שובר אחר מעודכן');
  await f.getByTestId('coupon-save').click();
  await expect(f).toBeHidden();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  const d2 = await openTicket(page, 'שובר אחר מעודכן');
  await d2.getByRole('button', { name: 'עריכה' }).click();
  await f.getByLabel('קוד / מספר שובר').fill('NEW-1');
  await f.getByTestId('coupon-save').click();
  await expect(ask).toContainText('תו חדש');
  await expect(ask.getByRole('button', { name: 'שמירה בכל זאת' })).toBeVisible();
});

test('T99 a BuyMe voucher keeps its link; the coupon opens it in BuyMe to see where it can be used', async ({ page }, info) => {
  const android = info.project.name === 'android';
  const { familyId } = await setup(page);
  await seed(page, familyId, [{ title: 'שובר בלי קישור', store: 'BuyMe', type: 'money', value: 100, code: 'BM-1' }]);
  await page.getByTestId('fab-add').click();
  const s = sheet(page, 'קופון חדש');
  const link = s.getByLabel('קישור לשובר ב-BuyMe');
  await s.getByLabel('שם הקופון').fill('מתנה');
  await s.getByLabel('איפה אפשר לממש').fill('ארומה');
  await expect(link).toHaveCount(0); // only for BuyMe
  await s.getByLabel('איפה אפשר לממש').fill('Buyme');
  await expect(link).toBeVisible();
  await s.locator('#value').fill('250');
  await s.getByLabel('קוד / מספר שובר').fill('BM-2');
  await link.fill('לא קישור');
  await s.getByTestId('coupon-save').click();
  await expect(s.getByText('זה לא נראה כמו קישור')).toBeVisible();
  await link.fill('https://buyme.co.il/giftcard/demo-123');
  await s.getByTestId('coupon-save').click();
  await expect(s).toBeHidden();
  await expect.poll(async () => (await serverCoupons(page, familyId)).find((c) => c.title === 'מתנה')?.link).toBe('https://buyme.co.il/giftcard/demo-123');

  let d = await openTicket(page, 'מתנה');
  const open = d.getByTestId('buyme-link');
  // in the BuyMe app when the phone has it: Android by an intent, iPhone by the voucher link itself
  if (android) {
    await expect(open).toHaveAttribute('href', /^intent:\/\/buyme\.co\.il\/giftcard\/demo-123#Intent;scheme=https;package=il\.co\.mintapp\.buyme;/);
    await expect(open).not.toHaveAttribute('target', /.*/);
  } else {
    await expect(open).toHaveAttribute('href', 'https://buyme.co.il/giftcard/demo-123');
    await expect(open).toHaveAttribute('target', '_blank');
  }
  await expect(open).toContainText('פתיחת השובר ב-BuyMe');
  await d.getByRole('button', { name: 'סגור' }).click();
  // no link saved: opens BuyMe itself, and says the link can be added
  d = await openTicket(page, 'שובר בלי קישור');
  await expect(d.getByTestId('buyme-link')).toHaveAttribute('href', android ? /^intent:\/\/buyme\.co\.il\/#Intent;/ : 'https://buyme.onelink.me/Y7yx/open');
  await expect(d.getByTestId('buyme-link')).toContainText('אפשר להוסיף את הקישור לשובר בעריכה');
});

test('T103 the new-coupon form fits one screen with no scrolling (verification code on, BuyMe too), until "more details"', async ({ page }) => {
  await setup(page);
  await page.getByTestId('fab-add').click();
  const s = sheet(page, 'קופון חדש');
  await page.waitForTimeout(450); // sheet slide-in
  const body = s.locator('#title').locator('xpath=ancestor::div[contains(@class,"overflow-y-auto")][1]');
  const scrolls = () => body.evaluate((b) => b.scrollHeight - b.clientHeight);
  const more = s.getByRole('button', { name: 'פרטים נוספים' });
  await s.getByRole('switch', { name: 'קוד אימות' }).click();
  await expect(s.getByLabel('קוד אימות (3 ספרות)')).toBeVisible();
  expect(await scrolls()).toBeLessThanOrEqual(1);
  await expect(more).toBeInViewport({ ratio: 1 });
  await s.getByLabel('איפה אפשר לממש').fill('BuyMe');
  await s.getByLabel('שם הקופון').click(); // close the store suggestions
  await expect(s.getByLabel('קישור לשובר ב-BuyMe')).toBeVisible();
  expect(await scrolls()).toBeLessThanOrEqual(1);
  await expect(more).toBeInViewport({ ratio: 1 });
  // "more details" opens below, and only then the form scrolls
  await more.click();
  await expect(s.getByLabel('הערות')).toBeAttached();
  expect(await scrolls()).toBeGreaterThan(1);
});

test('T104 a month-only expiry ("valid until 12/27"): picked as a month, stored as its last day, shown as 12/2027', async ({ page }) => {
  const { familyId } = await setup(page);
  await page.getByTestId('fab-add').click();
  const s = sheet(page, 'קופון חדש');
  await s.getByLabel('שם הקופון').fill('תו קנייה');
  await s.getByLabel('איפה אפשר לממש').fill('שופרסל');
  await s.locator('#value').fill('100');
  await s.getByLabel('קוד / מספר שובר').fill('TM-1');
  // a day first, then switching to a month: that day becomes its month's end
  await s.locator('#expiry').fill('2027-12-10');
  await s.getByRole('radio', { name: 'חודש' }).click();
  await expect(s.locator('#expiry')).toHaveAttribute('type', 'month');
  await expect(s.locator('[data-field="expiry"]')).toContainText('12/2027');
  // picking another month
  await s.locator('#expiry').fill('2028-02');
  await expect(s.locator('[data-field="expiry"]')).toContainText('02/2028');
  await s.getByTestId('coupon-save').click();
  await expect(s).toBeHidden();
  await expect.poll(async () => (await serverCoupons(page, familyId))[0]).toMatchObject({ expiry: '2028-02-29', expiryMonth: true });
  await expect(ticket(page, 'תו קנייה').getByTestId('row-expiry')).toHaveText('02/2028');
  const d = await openTicket(page, 'תו קנייה');
  await expect(d).toContainText('02/2028');
  await expect(d).not.toContainText('29/02/2028');
  // editing keeps the month mode; back to a day keeps the date
  await d.getByRole('button', { name: 'עריכה' }).click();
  const e = sheet(page, 'עריכת קופון');
  await expect(e.getByRole('radio', { name: 'חודש' })).toHaveAttribute('aria-checked', 'true');
  await e.getByRole('radio', { name: 'יום' }).click();
  await expect(e.locator('[data-field="expiry"]')).toContainText('29/02/2028');
  await e.getByTestId('coupon-save').click();
  await expect.poll(async () => (await serverCoupons(page, familyId))[0]).toMatchObject({ expiry: '2028-02-29', expiryMonth: false });
});
