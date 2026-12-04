# Real-phone test checklist (do this once the app is live)

Use **made-up details only**. Do not type real money figures or your real passphrase. Take a screenshot of anything odd and note which phone and browser it was.
You need the live address (ending `.pages.dev`) from `DEPLOY.md`.

## A. iPhone (Safari)
- [ ] Open the address in Safari. You see "Create your private vault".
- [ ] Create a vault: any name, test passphrase of 10+ characters (write it down).
- [ ] Add one income (e.g. 1000 monthly) and one bill (e.g. 400 monthly). The dashboard should show 1000 and 400.
- [ ] Press the Lock button, then unlock with the test passphrase. Your entries are still there.
- [ ] Try a wrong passphrase. You get a clear message and no data shows.
- [ ] Switch to another app for a few seconds and come back. The app should be **locked** (this is deliberate).
- [ ] Backup: open the Backup tab and download the encrypted backup. Note where the file goes (Files app?).
- [ ] Share menu, then **Add to Home Screen**. The icon on your home screen should be a gold "£" on navy. Open it from there; it should open like an app.
- [ ] Turn on Airplane mode, then open the app from the home screen. It should still open (you will need to unlock).
- [ ] Delete test: remove one entry, confirm it disappears and stays gone after locking and unlocking.
- [ ] Rotate the phone sideways. Nothing should be cut off or need sideways scrolling.

## B. Android (Chrome)
- [ ] Repeat every item in section A that applies (open, create, add, lock/unlock, wrong passphrase, app switch, backup).
- [ ] Chrome menu, then **Install app** (or Add to Home screen). The icon should be the gold "£" on navy, and the app should open without the browser bar.
- [ ] Airplane mode, then open the installed app. It should still open.

## C. Tell me
For each item that did not work: which phone, which browser, what you tapped, and a screenshot. Items that work need only a tick.

## D. Afterwards
The app has no "delete everything" button yet, so clear the test data through the phone's browser settings:
- iPhone: Settings, then Apps, then Safari, then Advanced, then Website Data. Find the app's address and remove it.
- Android Chrome: tap the padlock beside the address, then Permissions or Site settings, then Delete data (or Clear and reset).
If you installed it to your home screen, remove the icon too.
