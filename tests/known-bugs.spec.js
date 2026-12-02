// KNOWN-BUG TESTS. Each one states the CORRECT behaviour and is marked test.fail(), because the app at the Stage 0 baseline
// (commit 1aaf063) does not do it yet. CI stays green while the bug exists. When a stage fixes the bug the test starts passing,
// Playwright reports "expected to fail but passed", and the fix commit must delete the test.fail() line, so a regression turns CI red.
// Every one of these was observed against the real, unmodified app in Chromium before being written.
const { test, expect } = require('@playwright/test');
const { PASS, createTracker, openTab, openAddForm, addEntry, craftBackup, backupFile, acceptDialogs, downloadBackup, settle, startTempServer } = require('./helpers');

const soft = { timeout: 4000 };

test('KB1 locking empties the page of financial data and closes any open edit form', async ({ page }) => {
  test.fail();   // today: #view keeps its HTML and an open modal stays visible over the lock screen
  await createTracker(page);
  await addEntry(page, 'income', { name: 'Secret Employer Ltd', amount: 4321 });
  await openAddForm(page, 'income');
  await page.locator('#f_name').fill('Draft entry 98765');
  await page.evaluate(() => document.getElementById('lockButton').click());
  await expect(page.locator('#gate')).toBeVisible();
  await expect.soft(page.locator('#view'), '#view must not keep the financial HTML after locking').not.toContainText('Secret Employer Ltd', soft);
  await expect.soft(page.locator('#modal'), 'an open edit form must close when locking').toBeHidden(soft);
  await expect.soft(page.locator('#f_name'), 'typed form values must be removed from the page').toHaveCount(0, soft);
});

test('KB2 submitting the item form twice creates exactly one entry', async ({ page }) => {
  test.fail();   // today: two entries
  await createTracker(page);
  await openAddForm(page, 'income');
  await page.locator('#f_name').fill('Twice');
  await page.evaluate(() => { const f = document.getElementById('itemForm'); f.requestSubmit(); f.requestSubmit(); });
  await expect(page.locator('#modal')).toBeHidden();
  await settle(page);
  await expect(page.locator('#view .list-item', { hasText: 'Twice' })).toHaveCount(1);
});

test('KB3 a failed save is reported as NOT saved, and retrying creates no duplicate', async ({ page }) => {
  test.fail();   // today: no message, footer still says Saved, and the retry duplicates the entry
  await page.addInitScript(() => {
    const original = IDBObjectStore.prototype.put;
    window.__failNextPut = false;
    IDBObjectStore.prototype.put = function (...args) {
      if (window.__failNextPut) { window.__failNextPut = false; throw new DOMException('injected failure', 'QuotaExceededError'); }
      return original.apply(this, args);
    };
  });
  await createTracker(page);
  await addEntry(page, 'income', { name: 'Baseline', amount: 1 });
  await openAddForm(page, 'income');
  await page.locator('#f_name').fill('Retry me');
  await page.evaluate(() => { window.__failNextPut = true; });
  await page.locator('#itemForm button[type=submit]').click();
  await settle(page);
  const message = (await page.locator('#formError').innerText()) + ' ' + (await page.locator('#lastSaved').innerText());
  expect.soft(message, 'the member must be told the save failed').toMatch(/not saved|could not save|failed/i);
  await page.locator('#itemForm button[type=submit]').click();
  await expect(page.locator('#modal')).toBeHidden();
  await expect.soft(page.locator('#view .list-item', { hasText: 'Retry me' }), 'a retry must not create a duplicate').toHaveCount(1, soft);
});

test('KB4 a second tab holding a stale "create" form cannot overwrite an existing vault', async ({ context }) => {
  test.fail();   // today: tab B overwrites the vault and tab A's passphrase no longer works
  const A = await context.newPage(); const B = await context.newPage();
  await A.goto('/'); await B.goto('/');
  await A.locator('#memberName').fill('Tab A'); await A.locator('#pass').fill('Passphrase-AAAA-1111'); await A.locator('#pass2').fill('Passphrase-AAAA-1111');
  await A.locator('#createButton').click();
  await expect(A.locator('#workspace')).toBeVisible({ timeout: 30000 });
  await addEntry(A, 'income', { name: 'Tab A data', amount: 5 });
  await B.locator('#memberName').fill('Tab B'); await B.locator('#pass').fill('Passphrase-BBBB-2222'); await B.locator('#pass2').fill('Passphrase-BBBB-2222');
  await B.locator('#createButton').click();
  await settle(B, 2500);
  const C = await context.newPage();
  await C.goto('/');
  await expect(C.locator('#unlockFields')).toBeVisible({ timeout: 15000 });
  await C.locator('#unlockPass').fill('Passphrase-AAAA-1111');
  await C.locator('#unlockButton').click();
  await expect(C.locator('#workspace'), "the original member's passphrase must still unlock their vault").toBeVisible({ timeout: 8000 });
});

test('KB5 a backup missing sections is rejected and the existing vault is left untouched', async ({ page }) => {
  test.fail();   // today: it "restores", replaces the vault, and breaks the dashboard on every later unlock
  await createTracker(page);
  await addEntry(page, 'income', { name: 'Original entry', amount: 7 });
  const partial = await craftBackup('Crafted-Partial-Pass-1', { profile: { name: 'Partial' }, income: [] });
  const seen = acceptDialogs(page, 'Crafted-Partial-Pass-1');
  await openTab(page, 'backup');
  await page.locator('#restoreFile').setInputFiles(backupFile(partial));
  await page.locator('#restoreBackup').click();
  await expect.poll(() => seen.prompt, { timeout: 10000 }).toBeGreaterThan(0);
  await settle(page, 2500);
  await page.reload();
  await expect(page.locator('#unlockFields')).toBeVisible({ timeout: 15000 });
  await page.locator('#unlockPass').fill(PASS);   // the ORIGINAL passphrase must still work
  await page.locator('#unlockButton').click();
  await expect(page.locator('#workspace'), 'the original vault must survive a rejected backup').toBeVisible({ timeout: 8000 });
  await openTab(page, 'income');
  await expect(page.locator('#view')).toContainText('Original entry', soft);
});

test('KB6 a hostile id inside a backup can never run script', async ({ page }) => {
  test.fail();   // today: the id breaks out of a data- attribute and the payload runs on every render
  await createTracker(page);
  const payload = 'x"><img src=x onerror="window.__pwned=\'fired\'">';
  const hostile = await craftBackup('Crafted-Xss-Pass-1', { profile: { name: 'Crafted' }, income: [{ id: payload, name: 'Job', amount: 1, frequency: 'Monthly' }], bills: [], debts: [], savings: [], pensions: [], payslips: [] });
  const seen = acceptDialogs(page, 'Crafted-Xss-Pass-1');
  await openTab(page, 'backup');
  await page.locator('#restoreFile').setInputFiles(backupFile(hostile));
  await page.locator('#restoreBackup').click();
  await expect.poll(() => seen.prompt, { timeout: 10000 }).toBeGreaterThan(0);
  await settle(page, 2500);
  await openTab(page, 'income');
  await settle(page, 700);
  expect(await page.evaluate(() => window.__pwned), 'script from the backup must never execute').toBeUndefined();
});

test('KB7 an updated app.js reaches a client that already has the service worker installed', async ({ page, browserName }) => {
  test.fail();   // today: cache-first with a constant cache name keeps serving the old code forever
  test.skip(browserName === 'webkit', 'service-worker timing in WebKit is unverified; revisit once CI output exists');
  const server = await startTempServer();
  try {
    await page.goto(server.url + '/');
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller), { timeout: 10000 }).toBe(true);
    require('node:fs').appendFileSync(server.dir + '/app.js', "\nwindow.__marker='NEW-CODE';\n");
    let marker;
    for (let i = 0; i < 3 && marker !== 'NEW-CODE'; i++) { await page.reload(); await settle(page, 600); marker = await page.evaluate(() => window.__marker); }
    expect(marker, 'newly deployed code must reach installed clients').toBe('NEW-CODE');
  } finally { await server.close(); }
});

test('KB8 restoring a backup shows a visible success message', async ({ page }) => {
  test.fail();   // today: the message is set and then wiped by render()
  await createTracker(page);
  await addEntry(page, 'income', { name: 'Round trip', amount: 7 });
  const { json } = await downloadBackup(page);
  acceptDialogs(page, PASS);
  await openTab(page, 'backup');
  await page.locator('#restoreFile').setInputFiles(backupFile(json));
  await page.locator('#restoreBackup').click();
  await expect(page.locator('#backupMessage')).toContainText(/restored/i, { timeout: 15000 });
});

test('KB9 pressing Escape closes the edit dialog', async ({ page }) => {
  test.fail();   // today: Escape does nothing
  await createTracker(page);
  await openAddForm(page, 'income');
  await page.keyboard.press('Escape');
  await expect(page.locator('#modal')).toBeHidden({ timeout: 3000 });
});
