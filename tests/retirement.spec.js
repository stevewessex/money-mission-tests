// Retirement: an illustration built from pensions and savings (not goals), in today's money, with lower/middle/higher cases.
const { test, expect } = require('@playwright/test');
const { createTracker, unlockTracker, openTab, addEntry } = require('./helpers');

const money0 = n => new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 }).format(n);
const fv = (bal, monthly, pct, years) => { const r = Math.max(0, pct) / 1200, n = Math.round(years * 12); return r ? bal * Math.pow(1 + r, n) + monthly * (Math.pow(1 + r, n) - 1) / r : bal + monthly * n; };
const lock = page => page.evaluate(() => document.getElementById('lockButton').click());

async function fillRetirement(page, v) {
  await openTab(page, 'retirement');
  for (const [k, val] of Object.entries(v)) { const el = page.locator('#ret_' + k); if (k === 'statePension') await el.selectOption(val); else await el.fill(String(val)); }
  await page.getByRole('button', { name: 'Show my illustration' }).click();
}

test('the Retirement page starts with a clear invitation and the "not advice" notice', async ({ page }) => {
  await createTracker(page);
  await openTab(page, 'retirement');
  await expect(page.locator('#retNotice')).toContainText(/not a forecast and not personal financial advice/i);
  await expect(page.locator('#retNotice a')).toHaveAttribute('href', 'https://www.gov.uk/check-state-pension');
  await expect(page.locator('#retSummary')).toHaveCount(0);
  await expect(page.locator('.card', { hasText: 'Add your age' })).toBeVisible();
});

test('with only the State Pension, the page shows the 2026/27 amount and how much of the wanted spending it covers', async ({ page }) => {
  await createTracker(page);
  await fillRetirement(page, { age: 40, retireAge: 67, want: 2000, statePension: 'full' });
  await expect(page.locator('#retIncome')).toContainText(money0(241.30 * 52 / 12));      // £1,046 a month
  await expect(page.locator('#retIncome')).toContainText('about 52% of the £2,000 a month');
  await expect(page.locator('#retIncome progress')).toHaveAttribute('value', '52');
  await page.locator('#ret_statePension').selectOption('none');
  await page.getByRole('button', { name: 'Show my illustration' }).click();
  await expect(page.locator('#retIncome')).toContainText('about 0% of the £2,000');
});

test('pension and savings figures match an independent calculation, goals are left out, and the cases are ordered', async ({ page }) => {
  await createTracker(page);
  await addEntry(page, 'pensions', { name: 'Workplace pension', balance: 10000, monthly: 100, employer: 50, growth: 5 }, { payFreq: 'Monthly' });
  await openTab(page, 'savings');
  const add = async (kind, f) => { await page.locator('[data-add="savings"]').click(); await page.locator('#f_kind').selectOption(kind); for (const [k, v] of Object.entries(f)) await page.locator('#f_' + k).fill(String(v)); await page.locator('#itemForm button[type=submit]').click(); await expect(page.locator('#modal')).toBeHidden(); };
  await add('have', { name: 'Cash ISA', balance: 5000 });                                   // no rate: uses the 3% default
  await add('goal', { name: 'Holiday', balance: 1000, target: 2000 });                      // goals must NOT count
  await fillRetirement(page, { age: 40, retireAge: 67, want: 1500, statePension: 'none' });
  const defl = Math.pow(1.025, 27);
  const pension = fv(10000, 150, 5, 27) / defl, savings = fv(5000, 0, 3, 27) / defl;
  await expect(page.locator('#retSummary')).toContainText(money0(pension + savings));
  await expect(page.locator('#retSummary')).toContainText('Pensions ' + money0(pension));
  await expect(page.locator('#retSummary')).toContainText('Savings you have ' + money0(savings));
  await expect(page.locator('#retIncome')).toContainText(money0((pension + savings) * 4 / 1200));
  const num = async sel => Number((await page.locator(sel).innerText()).replace(/[^0-9]/g, ''));
  const [lo, mid, hi] = [await num('[data-scn="lower"]'), await num('[data-scn="middle"]'), await num('[data-scn="higher"]')];
  expect(lo).toBeLessThan(mid); expect(mid).toBeLessThan(hi);
  const [li, mi, hi2] = [await num('[data-scn-income="lower"]'), await num('[data-scn-income="middle"]'), await num('[data-scn-income="higher"]')];
  expect(li).toBeLessThan(mi); expect(mi).toBeLessThan(hi2);
  await expect(page.locator('#retLevers')).toContainText(/Retiring one year later \(at 68\) would add about/);
});

test('bad ages are refused with a plain message and nothing is saved; good inputs survive lock and unlock', async ({ page }) => {
  await createTracker(page, 'Sam Test', 'passphrase-retire-1');
  await fillRetirement(page, { age: 50, retireAge: 45 });
  await expect(page.locator('#retireError')).toContainText(/later than your age now/i);
  await fillRetirement(page, { age: 50, retireAge: 66, want: 1800 });
  await expect(page.locator('#retSummary')).toBeVisible();
  await lock(page);
  await unlockTracker(page, 'passphrase-retire-1');
  await openTab(page, 'retirement');
  await expect(page.locator('#ret_age')).toHaveValue('50');
  await expect(page.locator('#ret_retireAge')).toHaveValue('66');
  await expect(page.locator('#ret_want')).toHaveValue('1800');
  await expect(page.locator('#retSummary')).toBeVisible();
});

test('retiring before State Pension age says the State Pension part would not yet be paid', async ({ page }) => {
  await createTracker(page);
  await fillRetirement(page, { age: 50, retireAge: 60, want: 1500, statePension: 'full' });
  await expect(page.locator('#retIncome')).toContainText(/retire before State Pension age \(67\)/);
});

test('the Retirement page fits a phone screen with no sideways scrolling', async ({ page }) => {
  await createTracker(page);
  await addEntry(page, 'pensions', { name: 'Workplace pension', balance: 10000, monthly: 100, employer: 50, growth: 5 }, { payFreq: 'Monthly' });
  await page.setViewportSize({ width: 390, height: 844 });
  await fillRetirement(page, { age: 40, retireAge: 67, want: 2000, statePension: 'full' });
  await expect(page.locator('#retChart')).toBeVisible();
  const o = await page.evaluate(() => ({ w: document.documentElement.scrollWidth, v: window.innerWidth }));
  expect(o.w, 'page-level horizontal overflow').toBeLessThanOrEqual(o.v + 1);
});

test('retirement answers travel with an encrypted backup to a new device', async ({ page, browser, baseURL }) => {
  await createTracker(page, 'Device A', 'passphrase-retire-2');
  await fillRetirement(page, { age: 33, retireAge: 65, want: 2100, statePension: 'part', spPct: 70 });
  await openTab(page, 'backup');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#exportBackup').click()]);
  const file = await dl.path();
  const ctx = await browser.newContext({ baseURL });
  try {
    const B = await ctx.newPage();
    await B.goto('/');
    await B.locator('#chooseSignIn').click();
    await expect(B.locator('#bringFields')).toBeVisible();
    await B.locator('#bringFile').setInputFiles(file);
    await B.locator('#bringPass').fill('passphrase-retire-2');
    await B.locator('#bringButton').click();
    await expect(B.locator('#workspace')).toBeVisible({ timeout: 30000 });
    await openTab(B, 'retirement');
    await expect(B.locator('#ret_age')).toHaveValue('33');
    await expect(B.locator('#ret_retireAge')).toHaveValue('65');
    await expect(B.locator('#ret_statePension')).toHaveValue('part');
    await expect(B.locator('#ret_spPct')).toHaveValue('70');
  } finally { await ctx.close(); }
});
