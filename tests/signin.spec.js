// First screen: Sign in or Set up. A new device brings a tracker over from an encrypted backup file (no server, no email).
const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const { PASS, createTracker, unlockTracker, openTab, addEntry, readVaultRecord } = require('./helpers');

const exportBackupFile = async page => {
  await openTab(page, 'backup');
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#exportBackup').click()]);
  return download.path();
};
const newDevice = async (browser, baseURL) => { const ctx = await browser.newContext({ baseURL }); return { ctx, page: await ctx.newPage() }; };

test('a fresh device first asks Sign in or Set up, and shows no forms until a choice is made', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#chooseFields')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Sign in/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Set up/ })).toBeVisible();
  for (const id of ['#createFields', '#unlockFields', '#bringFields', '#alreadyFields']) await expect(page.locator(id)).toBeHidden();
  await page.locator('#chooseSetUp').click();                         // Set up shows the create form, and Back returns to the choice
  await expect(page.locator('#createFields')).toBeVisible();
  await expect(page.locator('#chooseFields')).toBeHidden();
  await page.locator('#backFromCreate').click();
  await expect(page.locator('#chooseFields')).toBeVisible();
  await page.locator('#chooseSignIn').click();                        // Sign in on a device with no tracker offers to bring one over
  await expect(page.locator('#bringFields')).toBeVisible();
  await expect(page.locator('#bringFields')).toContainText(/Download encrypted backup/);
  await page.getByText('I do not have a backup file').click();       // the help is tucked into a section that opens first
  await expect(page.locator('#bringFields')).toContainText(/cannot be recovered/i);
  await page.locator('#bringToSetup').click();
  await expect(page.locator('#createFields')).toBeVisible();
});

test('bringing a tracker over rejects missing, wrong and invalid input and creates nothing', async ({ page }, testInfo) => {
  await page.goto('/');
  await page.locator('#chooseSignIn').click();
  await page.locator('#bringButton').click();
  await expect(page.locator('#gateError')).toContainText(/choose your backup file/i);
  const junk = testInfo.outputPath('not-a-backup.json');
  fs.writeFileSync(junk, JSON.stringify({ hello: 'world' }));
  await page.locator('#bringFile').setInputFiles(junk);
  await page.locator('#bringPass').fill('whatever passphrase');
  await page.locator('#bringButton').click();
  await expect(page.locator('#gateError')).toContainText(/does not look like a Money Mission backup/i);
  expect(await readVaultRecord(page), 'nothing may be created').toBeFalsy();
});

test('new-device journey: a backup from device A opens on a brand-new device B with the same data, and a wrong passphrase does not', async ({ page, browser, baseURL }) => {
  await createTracker(page, 'Device A Member', 'passphrase-for-device-A-1');
  await addEntry(page, 'income', { name: 'Moves with me', amount: 777 });
  const file = await exportBackupFile(page);

  const B = await newDevice(browser, baseURL);                         // a fresh browser profile: no tracker, nothing stored
  try {
    await B.page.goto('/');
    await B.page.locator('#chooseSignIn').click();
    await expect(B.page.locator('#bringFields')).toBeVisible();          // wait for the screen to open: opening it clears the file box
    await B.page.locator('#bringFile').setInputFiles(file);
    await B.page.locator('#bringPass').fill('the wrong passphrase');
    await B.page.locator('#bringButton').click();
    await expect(B.page.locator('#gateError')).toContainText(/did not open this backup/i);
    expect(await readVaultRecord(B.page), 'a wrong passphrase must create nothing').toBeFalsy();

    await B.page.locator('#bringPass').fill('passphrase-for-device-A-1');
    await B.page.locator('#bringButton').click();
    await expect(B.page.locator('#workspace')).toBeVisible({ timeout: 30000 });
    await expect(B.page.locator('#helloHeading')).toContainText('Device A Member');
    await openTab(B.page, 'income');
    await expect(B.page.locator('#view')).toContainText('Moves with me');
    const rec = await readVaultRecord(B.page);
    expect(Object.keys(rec).sort()).toEqual(['cipher', 'iv', 'salt', 'version']);   // still the v1 shape

    await B.page.evaluate(() => document.getElementById('lockButton').click());     // and the tracker now signs in normally on device B
    await unlockTracker(B.page, 'passphrase-for-device-A-1');
    await B.page.reload();
    await expect(B.page.locator('#unlockFields')).toBeVisible({ timeout: 15000 });
  } finally { await B.ctx.close(); }
});

test('a device that already has a tracker opens on Sign in, explains Set up, and only replaces it after an explicit tick', async ({ page, browser, baseURL }) => {
  await createTracker(page, 'Device A Member', 'passphrase-for-device-A-2');
  await addEntry(page, 'income', { name: 'From device A', amount: 1 });
  const file = await exportBackupFile(page);

  const B = await newDevice(browser, baseURL);
  try {
    await createTracker(B.page, 'Device B Member', 'passphrase-for-device-B-2');
    await addEntry(B.page, 'income', { name: 'Only on device B', amount: 2 });
    await B.page.reload();
    await expect(B.page.locator('#unlockFields')).toBeVisible({ timeout: 15000 });   // opens straight on Sign in
    await expect(B.page.locator('#chooseFields')).toBeHidden();

    await B.page.locator('#setupInstead').click();                                   // Set up explains instead of overwriting
    await expect(B.page.locator('#alreadyFields')).toBeVisible();
    await expect(B.page.locator('#createFields')).toBeHidden();
    await B.page.locator('#alreadySignIn').click();
    await expect(B.page.locator('#unlockFields')).toBeVisible();

    await B.page.locator('#useBackupInstead').click();
    await expect(B.page.locator('#bringReplaceRow')).toBeVisible();
    await expect(B.page.locator('#bringButton')).toBeDisabled();                     // nothing happens until the tick
    await B.page.locator('#bringFile').setInputFiles(file);
    await B.page.locator('#bringPass').fill('passphrase-for-device-A-2');
    await B.page.locator('#bringReplace').check();
    await expect(B.page.locator('#bringButton')).toBeEnabled();
    await B.page.locator('#bringButton').click();
    await expect(B.page.locator('#workspace')).toBeVisible({ timeout: 30000 });
    await expect(B.page.locator('#helloHeading')).toContainText('Device A Member');
    await openTab(B.page, 'income');
    await expect(B.page.locator('#view')).toContainText('From device A');
    await expect(B.page.locator('#view')).not.toContainText('Only on device B');
  } finally { await B.ctx.close(); }
});

test('the Backup tab explains how to move to a new device', async ({ page }) => {
  await createTracker(page);
  await openTab(page, 'backup');
  await expect(page.locator('details.move-guide summary')).toContainText('Moving to a new device');
  await expect(page.locator('details.move-guide')).toContainText(/Bring my tracker here/);
});
