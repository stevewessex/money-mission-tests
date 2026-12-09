const { test, expect } = require('@playwright/test');
const { PASS, createTracker, unlockTracker, addEntry } = require('./helpers');
// first £ amount in a string such as '£77.11 est. interest' -> 77.11
const poundsIn = text => Number((text.match(/£\s*([\d,]+(?:\.\d+)?)/) || [])[1]?.replace(/,/g, ''));

test('member creates a local vault and saved income survives reload', async ({ page, browserName }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /welcome to your money mission/i })).toBeVisible();
  await page.getByRole('button', { name: /^Set up/ }).click();                // the first screen asks: Sign in or Set up
  await page.locator('#memberName').fill('Sample Member');
  await page.locator('#pass').fill(PASS);
  await page.locator('#pass2').fill(PASS);
  await page.getByRole('button', { name: 'Create my private tracker' }).click();
  await expect(page.getByRole('heading', { name: 'Hello, Sample Member!' })).toBeVisible({ timeout: 30000 });
  await page.getByRole('button', { name: 'Income', exact: true }).click();
  await page.getByRole('button', { name: 'Add income' }).click();
  await page.locator('#f_name').fill('Sample salary');
  await page.locator('#f_amount').fill('2500');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Sample salary')).toBeVisible();
  await page.reload();
  await unlockTracker(page);
  await page.getByRole('button', { name: 'Income', exact: true }).click();
  await expect(page.getByText('Sample salary')).toBeVisible();
  expect(errors, 'Browser errors in ' + browserName + ': ' + errors.join('; ')).toEqual([]);
});

test('mobile layout has no page-level horizontal overflow (gate and workspace)', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const overflow = () => page.evaluate(() => ({ viewport: document.documentElement.clientWidth, page: document.documentElement.scrollWidth }));
  const gate = await overflow();
  expect(gate.page, 'gate overflows horizontally').toBeLessThanOrEqual(gate.viewport + 1);
  await page.locator('#chooseSignIn').click();                        // the other first-screen states must not overflow either
  expect((await overflow()).page, 'bring-from-another-device screen overflows horizontally').toBeLessThanOrEqual(gate.viewport + 1);
  await page.locator('#backFromBring').click();
  await page.locator('#chooseSetUp').click();
  expect((await overflow()).page, 'create screen overflows horizontally').toBeLessThanOrEqual(gate.viewport + 1);
  await page.locator('#memberName').fill('Mobile Test');
  await page.locator('#pass').fill(PASS);
  await page.locator('#pass2').fill(PASS);
  await page.getByRole('button', { name: 'Create my private tracker' }).click();
  await expect(page.locator('#workspace')).toBeVisible({ timeout: 30000 });   // measure the workspace, not the gate
  const workspace = await overflow();
  expect(workspace.page, 'workspace overflows horizontally').toBeLessThanOrEqual(workspace.viewport + 1);
  await page.getByRole('button', { name: 'Debts & loans', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Debts & loans' })).toBeVisible();
});

test('short passwords are rejected', async ({ page }) => {
  await page.goto('/');
  await page.locator('#chooseSetUp').click();
  await page.locator('#memberName').fill('Password Test');
  await page.locator('#pass').fill('short');
  await page.getByRole('button', { name: 'Create my private tracker' }).click();
  await expect(page.locator('#gateError')).toContainText('at least 10 characters');
});

test('wrong passphrase is refused and the right one still works afterwards', async ({ page }) => {
  await createTracker(page, 'Wrong Pass Test');
  await addEntry(page, 'income', { name: 'Kept entry', amount: 10 });
  await page.reload();
  await expect(page.locator('#unlockFields')).toBeVisible({ timeout: 15000 });
  await page.locator('#unlockPass').fill('definitely-not-the-passphrase');
  await page.locator('#unlockButton').click();
  await expect(page.locator('#gateError')).toContainText('did not unlock');
  await expect(page.locator('#workspace')).toBeHidden();
  await unlockTracker(page);
  await page.locator('[data-tab="income"]').click();
  await expect(page.getByText('Kept entry')).toBeVisible();
});

test('debt payoff and pension projections calculate from saved entries (characterisation of current figures)', async ({ page }) => {
  await createTracker(page, 'Calculator Test');
  await addEntry(page, 'debts', { name: 'Test loan', balance: 1200, payment: 110, apr: 12 });
  const debtRow = page.locator('#view .list-item', { hasText: 'Test loan' }).last();
  await expect(debtRow).toContainText(/12 months/);
  const interest = poundsIn(await debtRow.locator('.amount').innerText());
  // The app currently uses APR/12 (about £77); an effective-rate conversion gives about £73. Either is plausible, so allow both.
  expect(interest, 'estimated interest').toBeGreaterThan(70);
  expect(interest, 'estimated interest').toBeLessThan(80);
  await addEntry(page, 'pensions', { name: 'Workplace pension', balance: 10000, monthly: 150, employer: 100, growth: 4 });
  const pensionRow = page.locator('#view .list-item', { hasText: '20 years' });
  await expect(pensionRow).toBeVisible();
  const future = poundsIn(await pensionRow.locator('.amount').innerText());
  // About £113,919 with growth/12 and £112,872 with an effective-annual rate; accept both.
  expect(future, 'projected pot').toBeGreaterThan(112000);
  expect(future, 'projected pot').toBeLessThan(114500);
});

test('dashboard converts weekly, fortnightly, four-weekly and annual income to the same monthly equivalent', async ({ page }) => {
  await createTracker(page, 'Dashboard Test');
  await addEntry(page, 'income', { name: 'Weekly job', amount: 100 }, { frequency: 'Weekly' });
  await addEntry(page, 'income', { name: 'Fortnightly job', amount: 200 }, { frequency: 'Fortnightly' });
  await addEntry(page, 'income', { name: 'Four-weekly job', amount: 400 }, { frequency: 'Four-weekly' });
  await addEntry(page, 'income', { name: 'Annual payment', amount: 5200 }, { frequency: 'Annually' });
  await addEntry(page, 'bills', { name: 'Quarterly bill', amount: 300 }, { frequency: 'Quarterly', category: 'Utilities' });
  await page.getByRole('button', { name: 'Overview', exact: true }).click();
  await expect(page.locator('.metric', { hasText: 'Monthly income' })).toContainText('£1,733.33');   // 4 x £433.33
  await expect(page.locator('.metric', { hasText: 'Monthly bills' })).toContainText('£100.00');       // £300 / 3
});
