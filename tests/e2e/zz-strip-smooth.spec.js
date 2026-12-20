// Smoothness probe for the settings logo strip: SCREENS=1 npx playwright test zz-strip-smooth
import { test } from '@playwright/test';
import { setup, tab } from './helpers';

test.skip(!process.env.SCREENS, 'on demand');

test('strip moves every frame, evenly', async ({ page }) => {
  await setup(page);
  await tab(page, 'הגדרות');
  await page.getByTestId('brands-strip').scrollIntoViewIfNeeded();
  await page.waitForTimeout(800);
  const stats = await page.getByTestId('brands-strip-track').evaluate(
    (row) =>
      new Promise((done) => {
        const xs = [];
        const read = () => new DOMMatrix(getComputedStyle(row).transform).m41;
        const start = performance.now();
        const step = () => {
          xs.push(read());
          if (performance.now() - start < 1500) requestAnimationFrame(step);
          else {
            const d = xs.slice(1).map((x, i) => x - xs[i]).filter((v) => Math.abs(v) < 100); // drop wrap jumps
            const still = d.filter((v) => Math.abs(v) < 0.01).length;
            done({ frames: d.length, still, min: Math.min(...d).toFixed(2), max: Math.max(...d).toFixed(2) });
          }
        };
        requestAnimationFrame(step);
      }),
  );
  console.log('STRIP', JSON.stringify(stats));
});
