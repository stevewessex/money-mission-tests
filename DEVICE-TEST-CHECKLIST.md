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

## C2. Recovery key test
- [ ] Backup tab, then **Create a recovery key**. Enter your test passphrase. **Write the key on paper.** Tick the box, tap Finish.
- [ ] Lock the app. On the unlock screen tap **Forgot your passphrase?** and read "How a recovery key works". Is it clear to you?
- [ ] Type the key from your paper, choose a **new** passphrase, tap **Recover my tracker**. Your test entries should still be there.
- [ ] Lock again and check the **new** passphrase unlocks, and the old one does not.
- [ ] Mistype one character of the recovery key on purpose. You should get a clear message, and nothing changes.

## C3. New-device test (needs two devices, or your phone plus a computer)
- [ ] On device 1, open the Backup tab and download the encrypted backup. Send the file to device 2 (email it to yourself is fine).
- [ ] On device 2, open the site. The first screen should ask **Sign in or Set up**. Choose **Sign in**.
- [ ] Choose the file, type the passphrase from device 1, tap **Bring my tracker here**. Your test entries should appear.
- [ ] Try a wrong passphrase first: you should get a clear message and nothing should be created.
- [ ] Is it clear to you what to do at each step? Tell me anything confusing.

## D. Erase test and tidy-up
- [ ] On the unlock screen tap "Forgot your passphrase?". Read the warning. Tick the box, type ERASE, and check the red button only works when both are done. Tap Cancel the first time and check unlock still works.
- [ ] Then on the Backup tab, scroll to "Erase everything", do it properly (tick and type ERASE), and check the app returns to the "create" screen with nothing left from your test.
If you installed it to your home screen, remove the icon too. (Clearing the browser's website data for the address also works.)
