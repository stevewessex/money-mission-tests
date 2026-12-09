// "Erase everything": must be hard to do by accident, and must really remove the vault when done on purpose.
const { test, expect } = require('@playwright/test');
const { createTracker, unlockTracker, openTab, addEntry, readVaultRecord } = require('./helpers');

async function eraseDeliberately(page) {
  await page.locator('#eraseUnderstand').check();
  await page.locator('#eraseWord').fill('ERASE');
  await expect(page.locator('#eraseConfirm')).toBeEnabled();
  await page.locator('#eraseConfirm').click();
}

test('erasing from inside the app needs a tick AND the exact word, can be cancelled, and really deletes the vault', async ({ page }) => {
  await createTracker(page);
  await addEntry(page, 'income', { name: 'Entry that must be erased', amount: 123 });
  await openTab(page, 'backup');
  await page.locator('#eraseOpen').click();
  await expect(page.locator('#eraseDialog')).toBeVisible();
  await expect(page.locator('#eraseConfirm')).toBeDisabled();

  await page.locator('#eraseUnderstand').check();                  // tick alone is not enough
  await expect(page.locator('#eraseConfirm')).toBeDisabled();
  await page.locator('#eraseWord').fill('erase');                  // wrong case is not enough
  await expect(page.locator('#eraseConfirm')).toBeDisabled();
  await page.locator('#eraseWord').fill('ERASE ');                 // extra space is not enough
  await expect(page.locator('#eraseConfirm')).toBeDisabled();
  await page.locator('#eraseUnderstand').uncheck();                // word alone is not enough
  await page.locator('#eraseWord').fill('ERASE');
  await expect(page.locator('#eraseConfirm')).toBeDisabled();

  await page.locator('#eraseCancel').click();                      // cancel keeps everything
  await expect(page.locator('#eraseDialog')).toBeHidden();
  expect(await readVaultRecord(page)).not.toBeNull();

  await page.locator('#eraseOpen').click();                        // reopening starts from scratch: nothing pre-filled
  await expect(page.locator('#eraseUnderstand')).not.toBeChecked();
  await expect(page.locator('#eraseWord')).toHaveValue('');
  await expect(page.locator('#eraseConfirm')).toBeDisabled();
  await page.keyboard.press('Escape');                             // Escape also keeps everything
  await expect(page.locator('#eraseDialog')).toBeHidden();
  expect(await readVaultRecord(page)).not.toBeNull();

  await page.locator('#eraseOpen').click();
  await eraseDeliberately(page);
  await expect(page.locator('#createFields')).toBeVisible();
  await expect(page.locator('#gateError')).toContainText(/erased/i);
  await expect(page.locator('#workspace')).toBeHidden();
  expect(await readVaultRecord(page), 'the stored vault must be gone').toBeFalsy();

  await page.reload();                                             // still gone after a reload: a fresh device asks Sign in or Set up
  await expect(page.locator('#chooseFields')).toBeVisible();
  await createTracker(page, 'Second Member');
  await openTab(page, 'income');
  await expect(page.locator('#view')).not.toContainText('Entry that must be erased');
});

test('a forgotten passphrase: wrong guesses never erase anything, the unlock screen offers erase-and-start-again', async ({ page }) => {
  await createTracker(page);
  await page.evaluate(() => document.getElementById('lockButton').click());
  await expect(page.locator('#unlockFields')).toBeVisible();

  await page.locator('#unlockPass').fill('a wrong passphrase');
  await page.locator('#unlockButton').click();
  await expect(page.locator('#gateError')).toContainText('did not unlock');
  expect(await readVaultRecord(page), 'a wrong guess must never delete the vault').not.toBeNull();

  await page.locator('#forgotButton').click();
  await expect(page.locator('#forgotDialog')).toBeVisible();
  await expect(page.locator('#noRecoverPanel')).toBeVisible();       // no recovery key was set up
  await expect(page.locator('#noRecoverPanel')).toContainText(/cannot be recovered/i);
  await page.locator('#forgotErase').click();
  await expect(page.locator('#eraseDialog')).toBeVisible();
  await expect(page.locator('#eraseIntro')).toContainText(/last resort/i);
  await expect(page.locator('#eraseConfirm')).toBeDisabled();
  await page.locator('#eraseCancel').click();
  expect(await readVaultRecord(page)).not.toBeNull();
  await unlockTracker(page);                                        // the real passphrase still works afterwards

  await page.evaluate(() => document.getElementById('lockButton').click());
  await page.locator('#forgotButton').click();
  await page.locator('#forgotErase').click();
  await eraseDeliberately(page);
  await expect(page.locator('#createFields')).toBeVisible();
  await expect(page.locator('#unlockFields')).toBeHidden();
  expect(await readVaultRecord(page)).toBeFalsy();
  await createTracker(page, 'Fresh Start', 'a brand new passphrase');
});
