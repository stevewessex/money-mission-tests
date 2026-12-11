// Overview: monthly breakdown, current mission and progress so far, built from the member's own numbers.
const { test, expect } = require('@playwright/test');
const { createTracker, openTab, addEntry } = require('./helpers');

test('a new tracker shows gentle empty states, a first-mission invitation and 0 of 3 progress', async ({ page }) => {
  await createTracker(page);
  await expect(page.locator('#breakdownCard')).toContainText(/Add your income and bills/i);
  await expect(page.locator('#missionCard')).toContainText(/Choose your first mission/i);
  await expect(page.locator('#progressCard progress')).toHaveAttribute('value', '0');
  await expect(page.locator('#progressCard')).toContainText('0 of 3 starting steps done');
  await page.locator('#missionCard [data-go]').click();                   // "Set a goal" goes to Savings and opens the goal form
  await expect(page.locator('#f_kind')).toHaveValue('goal');
  await expect(page.locator('#f_step')).toBeVisible();
});

test('the breakdown, mission card and progress use the real numbers', async ({ page }) => {
  await createTracker(page);
  await addEntry(page, 'income', { name: 'Job', amount: 2000 });
  await addEntry(page, 'bills', { name: 'Rent', amount: 800 });
  await addEntry(page, 'debts', { name: 'Card', balance: 1000, payment: 200, apr: 20 });
  await openTab(page, 'savings');
  await page.locator('[data-add="savings"]').click();
  await page.locator('#f_kind').selectOption('goal');
  await page.locator('#f_name').fill('Emergency fund');
  await page.locator('#f_balance').fill('650');
  await page.locator('#f_target').fill('1000');
  await page.locator('#f_payment').fill('50');
  await page.locator('#f_why').fill('So surprises do not worry me');
  await page.locator('#f_step').fill('Move 50 pounds on payday');
  await page.locator('#itemForm button[type=submit]').click();
  await openTab(page, 'dashboard');

  const b = page.locator('#breakdownCard');
  await expect(b).toContainText('Bills £800.00');
  await expect(b).toContainText('Debt payments £200.00');
  await expect(b).toContainText('Left over £1,000.00');
  await expect(b).toContainText('Planned monthly savings: £50.00');
  await expect(b.locator('[role=img]')).toHaveAttribute('aria-label', /Bills £800\.00, debt payments £200\.00, left over £1,000\.00/);

  const m = page.locator('#missionCard');
  await expect(m).toContainText('Emergency fund');
  await expect(m).toContainText('£650.00 of £1,000.00');
  await expect(m.locator('progress')).toHaveAttribute('value', '65');
  await expect(m).toContainText('Next small step: Move 50 pounds on payday');
  await expect(m).toContainText('Why it matters to me: So surprises do not worry me');
  await expect(page.locator('#progressCard progress')).toHaveAttribute('value', '3');
  await expect(page.locator('#progressCard')).toContainText('All set');

  await m.getByRole('button', { name: 'View my goals' }).click();
  await expect(page.locator('#view h3', { hasText: 'My goals' })).toBeVisible();
});

test('when listed bills are higher than income the card says so plainly, without negative numbers', async ({ page }) => {
  await createTracker(page);
  await addEntry(page, 'income', { name: 'Job', amount: 500 });
  await addEntry(page, 'bills', { name: 'Rent', amount: 800 });
  await openTab(page, 'dashboard');
  const b = page.locator('#breakdownCard');
  await expect(b).toContainText('more than your listed income');
  await expect(b).toContainText('£300.00');
  await expect(b).toContainText('Left over £0.00');
  await expect(b).not.toContainText('-£');
});

test('a goal with a hostile name cannot inject markup into the Overview', async ({ page }) => {
  await createTracker(page);
  await openTab(page, 'savings');
  await page.locator('[data-add="savings"]').click();
  await page.locator('#f_kind').selectOption('goal');
  await page.locator('#f_name').fill('<img src=x onerror=window.__pwned=1>');
  await page.locator('#f_balance').fill('1');
  await page.locator('#f_target').fill('10');
  await page.locator('#f_step').fill('<b>bold</b>');
  await page.locator('#itemForm button[type=submit]').click();
  await openTab(page, 'dashboard');
  await expect(page.locator('#missionCard')).toContainText('<img src=x onerror=window.__pwned=1>');
  expect(await page.evaluate(() => window.__pwned)).toBeUndefined();
  await expect(page.locator('#missionCard b')).toHaveCount(0);
});
