// Optional recovery key. The v1 vault record must stay exactly as it was; recovery data is a separate record.
const { test, expect } = require('@playwright/test');
const { PASS, createTracker, unlockTracker, openTab, addEntry, readVaultRecord, seedVault, golden } = require('./helpers');

const KEY_SHAPE = /^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){7}$/;
const lock = page => page.evaluate(() => document.getElementById('lockButton').click());
const readRecovery = page => page.evaluate(() => new Promise((res, rej) => {
  const r = indexedDB.open('money-mission-vault');
  r.onsuccess = () => { const g = r.result.transaction('vault').objectStore('vault').get('member-vault-recovery'); g.onsuccess = () => { r.result.close(); res(g.result || null); }; g.onerror = () => rej(g.error); };
  r.onerror = () => rej(r.error);
}));

async function setUpRecoveryKey(page, pass = PASS) {
  await openTab(page, 'backup');
  await page.locator('#recSetupOpen').click();
  await page.locator('#recPass').fill(pass);
  await page.locator('#recContinue').click();
  await expect(page.locator('#recStep2')).toBeVisible();
  const key = (await page.locator('#recKeyShown').innerText()).trim();
  await page.locator('#recSaved').check();
  await page.locator('#recFinish').click();
  await expect(page.locator('#recSetupDialog')).toBeHidden();
  return key;
}
async function tryRecover(page, key, pass, pass2 = pass) {
  await page.locator('#recKey').fill(key);
  await page.locator('#recNew').fill(pass);
  await page.locator('#recNew2').fill(pass2);
  await page.locator('#recoverButton').click();
}

test('a recovery key can be created, then used to get back in after forgetting the passphrase, and keeps working', async ({ page }) => {
  await createTracker(page);
  await addEntry(page, 'income', { name: 'Kept through recovery', amount: 321 });
  await openTab(page, 'backup');
  await expect(page.locator('#recStatus')).toContainText(/No recovery key set up/i);
  await expect(page.locator('.recExplain')).toContainText(/spare key/i);                      // the plain-English explanation is on the page

  await page.locator('#recSetupOpen').click();                                                 // wrong passphrase: no key is shown
  await page.locator('#recPass').fill('not the passphrase');
  await page.locator('#recContinue').click();
  await expect(page.locator('#recSetupError')).toContainText(/not correct/i);
  await expect(page.locator('#recStep2')).toBeHidden();
  await page.keyboard.press('Escape');
  expect(await readRecovery(page)).toBeNull();

  await page.locator('#recSetupOpen').click();                                                 // cancelling after seeing the key stores nothing
  await page.locator('#recPass').fill(PASS);
  await page.locator('#recContinue').click();
  await expect(page.locator('#recKeyShown')).toHaveText(KEY_SHAPE);
  await expect(page.locator('#recFinish')).toBeDisabled();                                     // must confirm it was written down
  await page.locator('#recDiscard').click();
  expect(await readRecovery(page)).toBeNull();
  await expect(page.locator('#recKeyShown')).toHaveText('');

  const vaultBefore = await readVaultRecord(page);
  const key = await setUpRecoveryKey(page);
  expect(key).toMatch(KEY_SHAPE);
  await expect(page.locator('#recStatus')).toContainText(/recovery key was set up/i);
  const rec = await readRecovery(page);
  expect(Object.keys(rec).sort()).toEqual(['created', 'forSalt', 'iv', 'salt', 'version', 'wrapped']);
  expect(JSON.stringify(rec), 'the key itself must not be stored').not.toContain(key.replace(/-/g, ''));
  const vaultNow = await readVaultRecord(page);
  expect(Object.keys(vaultNow).sort(), 'the v1 vault record keeps its exact shape').toEqual(['cipher', 'iv', 'salt', 'version']);
  expect(vaultNow.version).toBe(1);
  expect(vaultNow.salt, 'creating a recovery key does not touch the vault key').toEqual(vaultBefore.salt);

  await lock(page);
  await page.locator('#forgotButton').click();
  await expect(page.locator('#recoverPanel')).toBeVisible();
  await expect(page.locator('#forgotDialog summary')).toContainText('How a recovery key works');

  const stored = await readVaultRecord(page);
  await tryRecover(page, '0000-0000-0000-0000-0000-0000-0000-0000', 'a new passphrase one');     // well-formed but wrong
  await expect(page.locator('#recoverError')).toContainText(/did not work/i);
  await tryRecover(page, 'ABC', 'a new passphrase one');                                         // wrong shape
  await expect(page.locator('#recoverError')).toContainText(/does not look like a recovery key/i);
  await tryRecover(page, key, 'short');                                                          // weak new passphrase
  await expect(page.locator('#recoverError')).toContainText(/at least 10/i);
  await tryRecover(page, key, 'a new passphrase one', 'something different');                    // mismatch
  await expect(page.locator('#recoverError')).toContainText(/do not match/i);
  expect(await readVaultRecord(page), 'failed attempts change nothing').toEqual(stored);

  const NEW1 = 'a new passphrase one';
  await tryRecover(page, key.toLowerCase().replace(/-/g, ' '), NEW1);                            // typed in lower case with spaces: still accepted
  await expect(page.locator('#workspace')).toBeVisible({ timeout: 30000 });
  await openTab(page, 'income');
  await expect(page.locator('#view')).toContainText('Kept through recovery');
  const after = await readVaultRecord(page);
  expect(Object.keys(after).sort()).toEqual(['cipher', 'iv', 'salt', 'version']);
  expect(after.salt, 'recovery re-keys the vault under the new passphrase').not.toEqual(stored.salt);
  expect((await readRecovery(page)).forSalt).toEqual(after.salt);

  await lock(page);
  await page.locator('#unlockPass').fill(PASS);                                                  // the old passphrase no longer works
  await page.locator('#unlockButton').click();
  await expect(page.locator('#gateError')).toContainText('did not unlock');
  await unlockTracker(page, NEW1);                                                               // the new one does

  await lock(page);                                                                              // the same recovery key still works afterwards
  await page.locator('#forgotButton').click();
  await tryRecover(page, key, 'a third passphrase here');
  await expect(page.locator('#workspace')).toBeVisible({ timeout: 30000 });
  await openTab(page, 'income');
  await expect(page.locator('#view')).toContainText('Kept through recovery');
});

test('a recovery key stops matching if the vault is replaced, and the unlock screen says it cannot be used', async ({ page }) => {
  await createTracker(page);
  await setUpRecoveryKey(page);
  const f = golden()[0];
  await seedVault(page, f.record);                                                               // a different vault replaces it (as a restore would)
  await unlockTracker(page, f.passphrase);
  await openTab(page, 'backup');
  await expect(page.locator('#recStatus')).toContainText(/no longer matches/i);
  await lock(page);
  await page.locator('#forgotButton').click();
  await expect(page.locator('#noRecoverPanel')).toBeVisible();
  await expect(page.locator('#recoverPanel')).toBeHidden();
});

test('erasing everything also removes the recovery key, and removing the key works', async ({ page }) => {
  await createTracker(page);
  await setUpRecoveryKey(page);
  page.once('dialog', d => d.accept());
  await page.locator('#recRemove').click();
  await expect(page.locator('#recStatus')).toContainText(/No recovery key set up/i);
  expect(await readRecovery(page)).toBeNull();

  await setUpRecoveryKey(page);
  expect(await readRecovery(page)).not.toBeNull();
  await page.locator('#eraseOpen').click();
  await page.locator('#eraseUnderstand').check();
  await page.locator('#eraseWord').fill('ERASE');
  await page.locator('#eraseConfirm').click();
  await expect(page.locator('#createFields')).toBeVisible();
  expect(await readVaultRecord(page)).toBeFalsy();
  expect(await readRecovery(page), 'the recovery record must go too').toBeFalsy();
});

test('locking while a recovery key is on screen wipes it, and nothing was stored', async ({ page }) => {
  await createTracker(page);
  await openTab(page, 'backup');
  await page.locator('#recSetupOpen').click();
  await page.locator('#recPass').fill(PASS);
  await page.locator('#recContinue').click();
  await expect(page.locator('#recKeyShown')).toHaveText(KEY_SHAPE);
  await lock(page);
  await expect(page.locator('#recSetupDialog')).toBeHidden();
  await expect(page.locator('#recKeyShown')).toHaveText('');
  expect(await readRecovery(page)).toBeNull();
});
