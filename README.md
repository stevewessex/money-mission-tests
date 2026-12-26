# The Money Mission

A private, free, local-first personal finance tracker that runs entirely in the browser. Financial data is encrypted on the member's own device (AES-GCM with a PBKDF2-derived key) and is never sent to a server.

## Status

**Not released to members.** The application is being remediated in reviewed stages. The nine problems found in the first review (KB1-KB9) are fixed and covered by regression tests in `tests/known-bugs.spec.js`. Still open: a device that already has an older service worker installed switches to the new one only when its browser next checks for updates. These must be resolved and independently verified before any member uses the app.

Nothing here claims that any browser or device is supported until the CI results show it. The mobile projects use emulated viewports and are not a substitute for testing on physical phones and tablets.

## What is in the repository

| Path | Purpose |
|---|---|
| `index.html`, `app.js`, `styles.css`, `sw.js`, `manifest.webmanifest` | The application ("runtime files"). Pinned by `baseline.sha256`. |
| `tests/` | Playwright tests (see below). Test code only; never deployed. |
| `tests/fixtures/golden-v1.json` | **Synthetic** vault records produced by the original app. Public throwaway passphrases. Never put real data here. |
| `baseline.sha256` | SHA-256 of the five runtime files. CI fails if they change without a deliberate baseline update. |
| `test-server.cjs` | Static server used by the tests. |
| `.github/workflows/` | `browsers.yml` runs the tests on five browser projects; `generate-lockfile.yml` is a one-off helper. |

## Rules

- Vault format stays exactly `{salt, iv, cipher, version: 1}` with PBKDF2 at 310,000 iterations until a migration is deliberately approved. Any vault written by any version must still open with the frozen original unlock logic in `tests/helpers.js` (`legacyUnlock`).
- Never commit real member details, payslips, passphrases, backups or financial records.
- The whole project must cost £0 to run. Hosting only distributes the app files; financial data is never uploaded or stored centrally.
- Changing a runtime file means updating `baseline.sha256` in the same reviewed commit.

## Tests

```
npm ci
npx playwright install --with-deps chromium firefox webkit
npm test                 # all five projects
npm run test:chromium    # Chromium desktop and mobile only
npm run verify:baseline  # runtime files unchanged?
```

- `tests/app.spec.js`: core behaviour (create, unlock, wrong passphrase, layout, calculations).
- `tests/golden-fixtures.spec.js`: the golden v1 vaults unlock, are not rewritten by unlocking, keep the exact v1 shape after edits, and round-trip through backup/restore.
- `tests/known-bugs.spec.js`: no tests marked `test.fail()`. KB2-KB4 were fixed in Stage 1, KB5, KB6 and KB8 in Stage 2, KB1 and KB9 in Stage 3, and KB7 in Stage 4, so all nine now run as normal regression tests. `tests/two-windows.spec.js` (KB10, Stage 5) checks that a window holding stale data cannot overwrite changes saved by another window. `tests/headers.spec.js` (Stage 6) checks the security headers in `_headers` are served and the app runs under them with no Content-Security-Policy violations. `tests/installable.spec.js` checks the manifest, the three app icons and the iPhone home-screen icon are present and served at the right sizes. `tests/erase.spec.js` (Stage 8) checks the "Erase everything" and forgotten-passphrase flows can't be triggered by accident and really delete the vault. `tests/recovery.spec.js` (Stage 9) checks the optional recovery key; see `RECOVERY-KEY.md` for how it works, in plain English and for reviewers. `tests/brand.spec.js` (Stage 11) checks the brand line, the advice notice, the logo and colour contrast; see `BRAND.md` for what is applied and what is still a draft. `tests/savings.spec.js` (Stage 12) checks the Savings page: savings you already have and goals, grouped, counted once, old entries still shown. `tests/signin.spec.js` (Stage 13) checks the first screen (Sign in or Set up) and moving a tracker to a new device with an encrypted backup file. `tests/dashboard.spec.js` (Stage 14) checks the Overview: monthly breakdown, current mission and progress card built from the member's own numbers. `tests/frequency.spec.js` (Stage 15) checks weekly (and other) contributions and payments convert to monthly equivalents; older entries count as monthly. `tests/retirement.spec.js` (Stage 16) checks the Retirement illustration against an independent calculation (pensions and savings you have, not goals; lower, middle and higher cases; State Pension 2026/27 line). See `DEPLOY.md` for hosting, `SECURITY-REVIEW-PACK.md` for what an independent reviewer needs, and `DEVICE-TEST-CHECKLIST.md` for the real-phone test. Each states the correct behaviour. When a stage fixes a bug, its test starts passing, Playwright reports "expected to fail but passed", and the fixing commit removes the `test.fail()` line.

## Lockfile

Run the **Generate lockfile** workflow from the Actions tab, download the `package-lock.json` artifact, and commit it to the repository root. CI then installs with `npm ci`.
