// Savings page: savings you already have AND goals you are saving towards, grouped, with totals that count each pound once.
const { test, expect } = require('@playwright/test');
const { createTracker, unlockTracker, openTab, seedVault, golden } = require('./helpers');

const submit = page => page.locator('#itemForm button[type=submit]').click();

test('existing savings and goals can both be added, are grouped, and the Overview counts each pound once', async ({ page }) => {
  await createTracker(page);
  await openTab(page, 'savings');
  await expect(page.locator('[data-add="savings"]')).toContainText(/savings or a goal/i);

  await page.locator('[data-add="savings"]').click();                    // savings I already have (the default)
  await expect(page.locator('#f_kind')).toHaveValue('have');
  await expect(page.locator('#f_rate')).toBeVisible();
  await expect(page.locator('#f_target')).toBeHidden();
  await expect(page.locator('#f_date')).toBeHidden();
  await expect(page.locator('#f_funded')).toBeHidden();
  await page.locator('#f_name').fill('Emergency fund');
  await page.locator('#f_balance').fill('2500');
  await page.locator('#f_rate').fill('4.1');
  await submit(page);
  await expect(page.locator('#modal')).toBeHidden();
  await expect(page.locator('#view h3', { hasText: 'Savings I have' })).toBeVisible();
  await expect(page.locator('#view')).toContainText('Emergency fund');
  await expect(page.locator('#view')).toContainText('4.1% a year');
  await expect(page.locator('#view')).not.toContainText('My goals');

  await page.locator('[data-add="savings"]').click();                    // a goal
  await page.locator('#f_kind').selectOption('goal');
  await expect(page.locator('#f_target')).toBeVisible();
  await expect(page.locator('#f_date')).toBeVisible();
  await expect(page.locator('#f_funded')).toBeVisible();
  await expect(page.locator('#f_rate')).toBeHidden();
  await page.locator('#f_name').fill('Holiday');
  await page.locator('#f_balance').fill('300');
  await page.locator('#f_target').fill('1200');
  await page.locator('#f_payment').fill('100');
  await submit(page);
  await expect(page.locator('#view h3', { hasText: 'My goals' })).toBeVisible();
  await expect(page.locator('#view')).toContainText('£300.00 of £1,200.00');
  await expect(page.locator('#view')).toContainText('about 9 months');
  await expect(page.locator('progress.goal-progress')).toHaveAttribute('value', '25');

  await openTab(page, 'dashboard');
  await expect(page.locator('.metric', { hasText: 'Savings' })).toContainText('£2,800.00');

  await openTab(page, 'savings');                                         // the goal is funded from savings already listed: not counted twice
  await page.locator('.list-item', { hasText: 'Holiday' }).locator('[data-edit]').click();
  await expect(page.locator('#f_kind')).toHaveValue('goal');
  await page.locator('#f_funded').selectOption('listed');
  await submit(page);
  await expect(page.locator('#view')).toContainText('part of savings listed above');
  await openTab(page, 'dashboard');
  await expect(page.locator('.metric', { hasText: 'Savings' })).toContainText('£2,500.00');
});

test('changing the kind while editing swaps the fields and drops the ones that no longer apply', async ({ page }) => {
  await createTracker(page);
  await openTab(page, 'savings');
  await page.locator('[data-add="savings"]').click();
  await page.locator('#f_kind').selectOption('goal');
  await page.locator('#f_name').fill('New car');
  await page.locator('#f_balance').fill('1000');
  await page.locator('#f_target').fill('8000');
  await submit(page);
  await expect(page.locator('#view h3', { hasText: 'My goals' })).toBeVisible();
  await page.locator('.list-item', { hasText: 'New car' }).locator('[data-edit]').click();
  await page.locator('#f_kind').selectOption('have');
  await expect(page.locator('#f_target')).toBeHidden();
  await submit(page);
  await expect(page.locator('#view h3', { hasText: 'Savings I have' })).toBeVisible();
  await expect(page.locator('#view')).not.toContainText('My goals');
  await expect(page.locator('#view')).not.toContainText('8,000');
});

test('savings saved before this change still appear, sorted into goals by their target', async ({ page }) => {
  const f = golden()[0];                                                   // an older vault: a savings entry with a target and no "kind"
  await seedVault(page, f.record);
  await unlockTracker(page, f.passphrase);
  await openTab(page, 'savings');
  await expect(page.locator('#view h3', { hasText: 'My goals' })).toBeVisible();
  await expect(page.locator('#view')).toContainText('Synthetic holiday');
  await expect(page.locator('#view')).toContainText('£600.00 of £2,000.00');
  await expect(page.locator('progress.goal-progress')).toHaveAttribute('value', '30');
  await expect(page.locator('#view')).not.toContainText('Savings I have');
});
