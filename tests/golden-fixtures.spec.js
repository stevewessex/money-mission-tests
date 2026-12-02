// Golden v1 vault fixtures: records written by the ORIGINAL, unmodified app (commit 1aaf063), with synthetic data only.
// Purpose: no future change may lock anyone out of, or corrupt, a vault created by the original code.
const fs = require('node:fs');
const { test, expect } = require('@playwright/test');
const { golden, legacyUnlock, SECTIONS, seedVault, unlockTracker, addEntry, readVaultRecord, downloadBackup, createTracker, acceptDialogs, openTab } = require('./helpers');

const fixtures = golden();
const money = n => '£' + Number(n).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const label = x => x.name || x.employer;

test.describe('golden v1 fixtures', () => {
  test('fixture files are intact: right shape, and the ORIGINAL unlock logic still opens them', async () => {
    expect(fixtures.length).toBeGreaterThanOrEqual(2);
    for (const f of fixtures) {
      expect(Object.keys(f.record).sort(), f.name).toEqual(['cipher', 'iv', 'salt', 'version']);
      expect(f.record.version).toBe(1);
      expect(f.record.salt).toHaveLength(16);
      expect(f.record.iv).toHaveLength(12);
      expect(Array.isArray(f.record.cipher)).toBe(true);
      expect(await legacyUnlock(f.record, f.passphrase), f.name).toEqual(f.expectedData);
    }
  });

  for (const f of fixtures) {
    test(`G1/G4 [${f.name}] unlocks with the passphrase as stored and shows every section and the right dashboard figures`, async ({ page }) => {
      await seedVault(page, f.record);
      await unlockTracker(page, f.passphrase);
      await expect(page.locator('#helloHeading')).toHaveText('Hello, ' + f.expectedData.profile.name + '!');
      const d = f.expectedData;
      const monthly = { Weekly: 52 / 12, Fortnightly: 26 / 12, 'Four-weekly': 13 / 12, Monthly: 1, Quarterly: 1 / 3, Annually: 1 / 12 };
      const inc = d.income.reduce((a, x) => a + x.amount * monthly[x.frequency], 0);
      const bills = d.bills.reduce((a, x) => a + x.amount * monthly[x.frequency], 0);
      const debtPay = d.debts.reduce((a, x) => a + x.payment, 0);
      await expect(page.locator('.metric', { hasText: 'Monthly income' })).toContainText(money(inc));
      await expect(page.locator('.metric', { hasText: 'Monthly bills' })).toContainText(money(bills));
      await expect(page.locator('.metric', { hasText: 'Debt outstanding' })).toContainText(money(d.debts.reduce((a, x) => a + x.balance, 0)));
      await expect(page.locator('.metric', { hasText: 'Savings' })).toContainText(money(d.savings.reduce((a, x) => a + x.balance, 0)));
      await expect(page.locator('.metric', { hasText: 'Pension pots' })).toContainText(money(d.pensions.reduce((a, x) => a + x.balance, 0)));
      await expect(page.locator('.metric', { hasText: 'Estimated monthly remainder' })).toContainText(money(inc - bills - debtPay));
      for (const section of SECTIONS) {
        await openTab(page, section);
        for (const item of d[section]) await expect(page.locator('#view'), `${section}: ${label(item)}`).toContainText(label(item));
      }
    });

    test(`G2 [${f.name}] unlocking without editing does not rewrite the stored record`, async ({ page }) => {
      await seedVault(page, f.record);
      await unlockTracker(page, f.passphrase);
      await openTab(page, 'income');
      await openTab(page, 'dashboard');
      expect(await readVaultRecord(page)).toEqual(f.record);
    });

    test(`G3 [${f.name}] after an edit the record keeps the exact v1 shape and the ORIGINAL unlock logic still opens it`, async ({ page }) => {
      await seedVault(page, f.record);
      await unlockTracker(page, f.passphrase);
      await addEntry(page, 'income', { name: 'Added after seeding', amount: 1 });
      const rec = await readVaultRecord(page);
      expect(Object.keys(rec).sort()).toEqual(['cipher', 'iv', 'salt', 'version']);
      expect(rec.version).toBe(1);
      for (const k of ['salt', 'iv', 'cipher']) expect(Array.isArray(rec[k]), k + ' must stay a plain number array').toBe(true);
      expect(rec.salt).toEqual(f.record.salt);
      expect(rec.iv).not.toEqual(f.record.iv);
      const data = await legacyUnlock(rec, f.passphrase);
      expect(data.income.map(x => x.name)).toEqual([...f.expectedData.income.map(x => x.name), 'Added after seeding']);
      for (const s of ['bills', 'debts', 'savings', 'pensions', 'payslips']) expect(data[s]).toEqual(f.expectedData[s]);
      expect(data.profile).toEqual(f.expectedData.profile);
    });

    test(`G5 [${f.name}] export equals {format, ...record}, and restoring it into a fresh tracker brings the data back`, async ({ page, browser }) => {
      await seedVault(page, f.record);
      await unlockTracker(page, f.passphrase);
      const { json, filename } = await downloadBackup(page);
      expect(filename).toMatch(/\.json$/);
      expect(json).toEqual({ format: 'money-mission-encrypted-backup', ...f.record });
      const ctx = await browser.newContext(); const fresh = await ctx.newPage();
      await createTracker(fresh, 'Temp Member');
      acceptDialogs(fresh, f.passphrase);
      await openTab(fresh, 'backup');
      await fresh.locator('#restoreFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(json)) });
      await fresh.locator('#restoreBackup').click();
      // Wait for the restore to actually commit: the app re-seals with the backup's own salt, so the stored salt changes to the fixture's.
      await expect.poll(async () => (await readVaultRecord(fresh)).salt, { timeout: 30000 }).toEqual(f.record.salt);
      await openTab(fresh, 'income');
      await expect(fresh.locator('#view')).toContainText(f.expectedData.income[0].name, { timeout: 15000 });
      await ctx.close();
    });
  }

  test('CHARACTERISATION: the NFD-typed form of a non-ASCII passphrase is rejected (existing behaviour; revisit deliberately)', async ({ page }) => {
    const f = fixtures.find(x => x.name === 'unicode-nfc');
    const nfd = f.passphrase.normalize('NFD');
    expect(nfd).not.toEqual(f.passphrase);
    await seedVault(page, f.record);
    await expect(page.locator('#unlockFields')).toBeVisible({ timeout: 15000 });
    await page.locator('#unlockPass').fill(nfd);
    await page.locator('#unlockButton').click();
    await expect(page.locator('#gateError')).toContainText('did not unlock');
  });
});
