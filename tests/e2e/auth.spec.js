import { test, expect } from '@playwright/test';
import { createFamily, login, noHorizontalOverflow, setup, tab } from './helpers';

test('T01 login screen: Google button, no sideways scroll', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'CouponVault' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'התחברות עם Google' })).toBeVisible();
  await noHorizontalOverflow(page);
});

test('T02 first sign-in lands on the welcome screen with the first name', async ({ page }) => {
  await login(page, { name: 'אופק רובין' });
  await expect(page.getByRole('heading', { name: /שלום אופק/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /משפחה חדשה/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /הצטרפות בקוד/ })).toBeVisible();
});

test('T03 sign out from settings returns to the login screen', async ({ page }) => {
  await setup(page);
  await tab(page, 'הגדרות');
  await page.getByRole('button', { name: 'התנתקות' }).click();
  await expect(page.getByRole('button', { name: 'התחברות עם Google' })).toBeVisible();
});

// Face ID was removed: a phone that had turned the lock on opens straight into the app, and forgets the setting.
test('T87 a phone that had the Face ID lock on opens straight into the app', async ({ page }) => {
  const { uid } = await login(page);
  await createFamily(page);
  await page.evaluate((u) => {
    localStorage.setItem(`cv-lock:${u}`, 'AAEC');
    localStorage.setItem(`cv-lock-asked:${u}`, '1');
  }, uid);
  await page.reload();
  await expect(page.locator('[data-family-id]')).toBeVisible();
  await expect(page.getByText('CouponVault נעול')).toHaveCount(0);
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('cv-lock')))).toEqual([]);
});

// Regression: when the Google profile picture didn't load (an expired link, Google refusing it for a while, no
// connection), the avatar that opens Settings showed nothing at all, so there was nothing to tap.
test('T92 the avatar falls back to the initial when the profile picture fails to load', async ({ page }) => {
  await page.route('**/broken-photo.png', (route) => route.fulfill({ status: 403, body: '' }));
  await login(page, { name: 'אופק', photo: 'https://lh3.googleusercontent.com/broken-photo.png' });
  await page.reload(); // the app picks up the photo from the profile
  await createFamily(page);
  const avatar = page.getByRole('button', { name: 'הגדרות חשבון' });
  await expect(avatar).toBeVisible();
  await expect(avatar).toHaveText('א');
  await avatar.click();
  await expect(page.getByRole('heading', { name: 'ניהול' })).toBeVisible();
});

test('T93 a profile picture that loads is shown as is', async ({ page }) => {
  // (served by the app itself: the Windows test WebKit won't draw a stubbed image from another site)
  await login(page, { name: 'אופק', photo: 'http://127.0.0.1:5180/icon-192.png' });
  await page.reload();
  await createFamily(page);
  const img = page.getByRole('button', { name: 'הגדרות חשבון' }).locator('img');
  await expect.poll(() => img.evaluate((el) => el.naturalWidth)).toBeGreaterThan(0);
});
