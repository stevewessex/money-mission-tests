// The hosted app is served with the security headers in _headers (the test server applies the same file).
// This checks the headers are present AND that the app works under them with zero Content-Security-Policy violations.
const { test, expect } = require('@playwright/test');
const { createTracker, unlockTracker, openTab, addEntry } = require('./helpers');

test('security headers are served and the app runs under them with no CSP violations', async ({ page }) => {
  const consoleCsp = [];
  page.on('console', m => { if (/content security policy/i.test(m.text())) consoleCsp.push(m.text()); });
  await page.addInitScript(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' <- ' + e.blockedURI)); });

  const response = await page.goto('/');
  const h = response.headers();
  expect(h['content-security-policy']).toContain("script-src 'self'");
  expect(h['content-security-policy']).toContain("default-src 'none'");
  expect(h['x-content-type-options']).toBe('nosniff');
  expect(h['referrer-policy']).toBe('no-referrer');
  expect(h['strict-transport-security']).toBe('max-age=31536000');
  expect((await page.request.get('/_headers')).status(), 'the headers file itself must not be served').toBe(404);
  expect((await page.request.get('/sw.js')).headers()['cache-control']).toBe('no-cache');

  await createTracker(page);
  await addEntry(page, 'income', { name: 'Header test employer', amount: 1000 });
  await addEntry(page, 'bills', { name: 'Header test rent', amount: 500 });
  await openTab(page, 'backup');
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#exportBackup').click()]);
  expect(download.suggestedFilename()).toMatch(/\.json$/);
  await page.evaluate(() => document.getElementById('lockButton').click());
  await unlockTracker(page);
  await openTab(page, 'income');
  await expect(page.locator('#view')).toContainText('Header test employer');

  expect(await page.evaluate(() => window.__csp), 'securitypolicyviolation events').toEqual([]);
  expect(consoleCsp, 'CSP console errors').toEqual([]);
});
