# The Money Mission: pack for an independent security reviewer

Prepared 3 December 2026 from commit `2c4f42a` of `stevewessex/money-mission-tests`. Written by the developer (Claude, working for Steve White) to help someone else check the work. **It is not a review, and nothing here has been independently verified.** The README states the app is not released to members; this pack is the starting point for deciding whether it can be.

## 1. What the app is
A free, single-page, browser-only personal finance tracker: income, bills, debts, savings, pensions and payslip figures. No backend, no accounts, no analytics. Static files only: `index.html`, `app.js`, `styles.css`, `sw.js`, `manifest.webmanifest`, four PNG icons and a `_headers` file. No runtime third-party dependencies (Playwright is a development-only test tool). `app.js` contains no `fetch`, XHR or WebSocket calls.

## 2. Data at rest
- One record in IndexedDB: database `money-mission-vault`, store `vault`, key `member-vault`. Shape: `{ salt: number[16], iv: number[12], cipher: number[], version: 1 }`. Nothing else is stored in the browser (no localStorage or sessionStorage).
- Plaintext inside the cipher is the JSON of the whole tracker (name, creation time, and all six sections).
- Cipher: AES-GCM, 256-bit key, 12-byte random IV generated fresh on every save, no additional authenticated data.
- Key derivation: PBKDF2, HMAC-SHA-256, **310,000 iterations**, 16-byte random salt per vault, via Web Crypto. The derived key is created non-extractable.
- The passphrase is never stored. Minimum length is **10 characters** (no other strength rule). There is no recovery: forgetting it loses the data unless the member holds a backup.
- Optionally, a second record under the key `member-vault-recovery` holds the vault key wrapped by a member-held recovery key (see `RECOVERY-KEY.md`). The v1 vault record is unchanged.
- Backups are `{ format: "money-mission-encrypted-backup", ...the same record }`, downloaded as a file; same passphrase protects them.

## 3. Data in use
- While unlocked, the decrypted object and the CryptoKey live in JavaScript memory. Locking sets them to null and clears the rendered page, any open form, the name heading and the passphrase field. JavaScript cannot wipe memory, so remnants may persist until garbage collection.
- Auto-lock: after 5 minutes without a click, and immediately when the tab/app is hidden or switched away from (`visibilitychange`). Typing alone does not reset the idle timer.
- User-entered text is passed through an HTML-escaping helper (`safe`) before it is placed in the page (reviewer to confirm coverage); ids from restored backups are validated against `^[A-Za-z0-9_-]{1,64}$` and also escaped.

## 4. Hosting and browser protections
Planned host: Cloudflare Pages Free (see `DEPLOY.md`). Headers in `_headers`: `Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`, plus `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Strict-Transport-Security: max-age=31536000` (no includeSubDomains or preload, because the temporary host is a shared workers.dev domain), a restrictive `Permissions-Policy`, and `Cache-Control: no-cache` on `sw.js`. `style-src 'unsafe-inline'` is there because one rendered fragment uses an inline style attribute. The service worker is network-first with an offline fallback and caches only same-origin GET responses.

## 4a. Hosting-side assumptions to check
The test server applies `_headers` itself. Whether Cloudflare applies them identically on the live site has **not** been checked (the app is not deployed yet).

## 5. What has been tested (34 tests per browser project)
Run in GitHub Actions on five browser projects: Chromium, Firefox and WebKit on desktop, plus phone-sized emulations of Chromium and WebKit. Highlights:
- **Format stability:** golden v1 vault fixtures unlock, are not rewritten by unlocking, keep the exact v1 shape after edits, and round-trip through backup and restore (ASCII and non-ASCII passphrases).
- **Ten defects found in the first review, each now a regression test (KB1-KB10):** lock leaves data in the page; double submit creates two entries; failed save reported as saved; a stale second create form overwrote an existing vault; backups missing sections were accepted; a hostile backup id could run script; installed clients never received new code; restore showed no success message; Escape did not close the edit dialog; a stale second window overwrote another window's saved changes.
- **Headers:** the app runs under the production CSP with zero violations (browser `securitypolicyviolation` events and console checked).
- **Installability:** manifest and icons are present and correctly sized.
- **Recovery key:** see the test list in `RECOVERY-KEY.md`; includes mutation checks that creation verifies the passphrase, that recovery is bound to the vault salt, and that erase removes the recovery record.
- **Erase everything:** cannot happen with a wrong word, wrong case, a missing tick, Cancel or Escape; a wrong passphrase never deletes anything; when done deliberately the stored record is really gone and a fresh tracker can be created.
- **Integrity:** CI checks the five runtime files and four icons against reviewed SHA-256 hashes (`baseline.sha256`).
To reproduce: `npm ci`, `npx playwright install`, `npx playwright test`.

## 6. What has NOT been done
No independent audit, penetration test or code review. No accessibility review. No testing on real iPhones or Android phones (iOS and Android behaviour is emulated only; Safari itself is not tested, only the WebKit engine). The live hosted site has not been tested. No review of the legal and privacy wording. The financial calculations are indicative only and have not been checked by a financial professional.

## 7. Questions and known limitations for the reviewer
1. **PBKDF2 iteration count.** 310,000 is fixed in code and not stored in the record. As far as the developer knows, current OWASP guidance for PBKDF2-HMAC-SHA-256 is higher (the 2023 cheat sheet cites 600,000); please confirm. Raising it needs a versioned format and a migration, which the project has so far ruled out until the first release is proven safe.
2. **Passphrase strength and Unicode.** Only a 10-character minimum. The passphrase is not Unicode-normalised, and a test records that an accented passphrase typed in decomposed (NFD) form fails to unlock a vault created in composed (NFC) form. Is that acceptable, and how should it be handled without breaking existing vaults?
3. **Offline guessing.** An attacker who copies the IndexedDB record or a backup file can guess passphrases offline at the PBKDF2 rate; there is no rate limit by design.
4. **No AAD / metadata authentication.** Salt and version are not bound to the ciphertext; tampering produces a failed decryption rather than a distinct error.
5. **Same key, many saves.** One derived key encrypts every save with a random 96-bit IV. Please confirm the number of saves expected over a vault's life is comfortably within safe limits.
6. **Backup and restore trust.** A backup restores only after decryption with its own passphrase, then structural validation. Restore replaces the vault and re-keys it to the backup's passphrase.
7. **Residual risk from the local device.** Anyone with an unlocked device or malware on it can read the open tracker. Lock-on-hide mitigates the case of walking away.
8. **Cross-window conflicts** are detected by comparing the stored record's IV before each write; the stale window refuses to save. Restore deliberately overwrites without that check.
9. **Service worker upgrades.** A device with an older worker installed switches to the new one only when its browser next checks for updates.
10. **Forgotten passphrase, recovery key and erasing.** There is no server-side recovery: nothing but the device holds anything. Members may create an optional **recovery key** (160 random bits, shown once, kept on paper) that wraps the vault key; it is designed in `RECOVERY-KEY.md` and needs your review (HKDF use, binding to the vault salt, `deriveBits` equivalence, storing the wrapped key beside the vault). The unlock screen's "Forgot your passphrase?" offers the recovery key or, as a last resort, "Erase and start again"; the Backup tab also has "Erase everything". Erasing needs a tick box and typing ERASE exactly and deletes both records. Please review the wording and whether erasing is hard enough to trigger by accident.
11. **Moving to a new device.** There are no accounts and no sync. A new device brings a tracker over from an encrypted backup file plus its passphrase (first screen: Sign in, then Bring my tracker). On a fresh device this creates the vault only if none exists; on a device that already has a tracker it replaces it only after an explicit tick, and deletes any recovery-key record (which is bound to the old vault). Please review the wording and whether the replace path is safe enough. The two devices are independent copies afterwards.
12. **Anything else** the reviewer finds. Please report with steps to reproduce so each finding can become a failing test first.

## 8. Where to look
`app.js` is 62 lines of dense code: key handling and saving lines 11-15, idle timer 19, lock 23, restore validation 47-50, visibility lock 54. Tests are in `tests/`. Decisions and limits are in `README.md` and `DEPLOY.md`.
