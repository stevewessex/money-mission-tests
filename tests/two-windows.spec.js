// KB10: two windows open on the same tracker. A window holding stale data must never overwrite changes saved by another window.
const { test, expect } = require('@playwright/test');
const { createTracker, unlockTracker, openTab, openAddForm, addEntry } = require('./helpers');

test('KB10 a stale second window cannot overwrite changes saved by the first', async ({ page, context }) => {
  await createTracker(page);
  const other = await context.newPage();
  await other.goto('/');
  await unlockTracker(other);                                   // window B loads the tracker as it is now

  await addEntry(page, 'income', { name: 'Saved in window A', amount: 100 });   // window A changes it afterwards

  await openAddForm(other, 'income');                           // window B is now stale; its save must be refused
  await other.locator('#f_name').fill('Stale window B entry');
  await other.locator('#f_amount').fill('200');
  await other.locator('#itemForm button[type=submit]').click();
  await expect(other.locator('#formError')).toContainText(/another (tab|window)/i);
  await expect(other.locator('#lastSaved')).toContainText(/not saved/i);

  const fresh = await context.newPage();                        // what is really stored: A's entry survives, B's was not written
  await fresh.goto('/');
  await unlockTracker(fresh);
  await openTab(fresh, 'income');
  await expect(fresh.locator('#view')).toContainText('Saved in window A');
  await expect(fresh.locator('#view')).not.toContainText('Stale window B entry');

  await other.evaluate(() => document.getElementById('lockButton').click());     // after lock + unlock window B has the latest data and can save normally
  await unlockTracker(other);
  await addEntry(other, 'income', { name: 'Window B after refresh', amount: 200 });
  await openTab(other, 'income');
  await expect(other.locator('#view')).toContainText('Saved in window A');
  await expect(other.locator('#view')).toContainText('Window B after refresh');
});
