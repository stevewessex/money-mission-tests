// Brand and wording: tagline, the "not personalised financial advice" notice, the logo, and readable colour contrast (WCAG AA).
const { test, expect } = require('@playwright/test');
const { createTracker } = require('./helpers');

const ratio = (page, fgSel, bgSel) => page.evaluate(({ fgSel, bgSel }) => {
  const parse = c => c.match(/[\d.]+/g).slice(0, 3).map(Number);
  const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const colour = (el, prop) => parse(getComputedStyle(el)[prop]);
  const solidBg = el => { for (let e = el; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; if (!/rgba\(.*,\s*0\)|transparent/.test(c)) return parse(c); } return [255, 255, 255]; };
  const fg = colour(document.querySelector(fgSel), 'color');
  const bg = bgSel === 'self' ? solidBg(document.querySelector(fgSel)) : solidBg(document.querySelector(bgSel));
  const [a, b] = [lum(fg), lum(bg)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}, { fgSel, bgSel });

test('the welcome screen carries the brand line, the advice notice and the logo', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#gate .eyebrow').first()).toHaveText(/your money\. your mission\./i);
  await expect(page.locator('#adviceGate')).toContainText(/not personalised financial advice/i);
  await expect(page.locator('#adviceGate')).toContainText(/learning together/i);
  const logo = page.locator('img.brand-mark');
  await expect(logo).toBeVisible();
  expect(await logo.evaluate(img => img.complete && img.naturalWidth > 0), 'the logo image loads').toBe(true);
});

test('the advice notice stays visible inside the app', async ({ page }) => {
  await createTracker(page);
  await expect(page.locator('footer.app-footer')).toContainText(/not personalised financial advice/i);
});

test('key brand colours keep AA contrast (4.5:1 for text)', async ({ page }) => {
  await page.goto('/');
  expect(await ratio(page, '#createButton', 'self'), 'white text on the primary button').toBeGreaterThanOrEqual(4.5);
  expect(await ratio(page, '.eyebrow', 'body'), 'brand line on the page background').toBeGreaterThanOrEqual(4.5);
  expect(await ratio(page, 'h1', 'body'), 'main heading on the page background').toBeGreaterThanOrEqual(4.5);
  expect(await ratio(page, '#adviceGate', 'self'), 'advice notice on its card').toBeGreaterThanOrEqual(4.5);
  expect(await ratio(page, '.topbar', 'self'), 'header text on navy').toBeGreaterThanOrEqual(4.5);
});
