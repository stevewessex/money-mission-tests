// Contributions and payments can be weekly (and so on) and are converted to a monthly equivalent.
const { test, expect } = require('@playwright/test');
const { createTracker, unlockTracker, openTab, addEntry, seedVault, golden } = require('./helpers');

test('a savings contribution can be weekly and shows its monthly equivalent everywhere', async ({ page }) => {
  await createTracker(page);
  await addEntry(page, 'income', { name: 'Job', amount: 2000 });
  await openTab(page, 'savings');
  await page.locator('[data-add="savings"]').click();
  await page.locator('#f_kind').selectOption('goal');
  await page.locator('#f_name').fill('Holiday');
  await page.locator('#f_balance').fill('300');
  await page.locator('#f_target').fill('1200');
  await page.locator('#f_payment').fill('25');
  await page.locator('#f_payFreq').selectOption('Weekly');
  await page.locator('#itemForm button[type=submit]').click();
  await expect(page.locator('#view')).toContainText('£25.00 weekly (about £108.33/month)');
  await expect(page.locator('#view')).toContainText('about 9 months to go at £108.33/month');
  await openTab(page, 'dashboard');
  await expect(page.locator('#breakdownCard')).toContainText('Planned monthly savings: £108.33.');
});

test('a debt payment can be weekly and feeds the monthly remainder', async ({ page }) => {
  await createTracker(page);
  await addEntry(page, 'income', { name: 'Job', amount: 2000 });
  await addEntry(page, 'debts', { name: 'Card', balance: 1000, payment: 50, apr: 0 }, { payFreq: 'Weekly' });
  await expect(page.locator('#view')).toContainText('£50.00 weekly (about £216.67/month)');
  await openTab(page, 'dashboard');
  await expect(page.locator('.metric', { hasText: 'Estimated monthly remainder' })).toContainText('£1,783.33');
  await expect(page.locator('#breakdownCard')).toContainText('Debt payments £216.67');
});

test('entries saved before frequencies existed still count as monthly', async ({ page }) => {
  const f = golden()[0];                                       // an older vault: a goal with a contribution of 100 and no frequency
  await seedVault(page, f.record);
  await unlockTracker(page, f.passphrase);
  await openTab(page, 'savings');
  await expect(page.locator('#view')).toContainText('about 14 months to go at £100.00/month');   // a 100-a-month contribution, unchanged
  await expect(page.locator('#view')).not.toContainText('weekly');
});
