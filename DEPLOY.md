# Putting The Money Mission online (free hosting)

Decision (agreed): a separate web address on free static hosting, not part of the existing website. Cloudflare is the host.
The hosting only hands out the app files. Members' financial information is never uploaded or stored there; it stays encrypted on each member's own device.

## What gets hosted
Only the files `build-site.sh` copies into `dist/`: `index.html`, `app.js`, `styles.css`, `sw.js`, `manifest.webmanifest`, `_headers` and the four app icons in `icons/`.
Tests, package files and these guides are not hosted. `wrangler.jsonc` tells Cloudflare to publish only `dist/`. A test (`tests/deploy-config.spec.js`) checks there is no Worker script, no Functions folder and nothing billable configured.

## Free-plan facts (from Cloudflare's own documentation, read 4-5 December 2026; these can change and are not promises)
- Requests for static files are documented as free and unlimited, and storing them costs nothing extra. Only requests that run Worker code are billed.
- Builds: the free plan allows 3,000 build minutes a month and one build at a time. Each build of this app takes about a minute or less.
- The `_headers` file is supported for static files and applies the security headers.
- Cloudflare is steering new projects to this "Workers with static assets" setup. The older Cloudflare Pages route also still exists (500 builds a month on the free plan, 20,000 files, 25 MiB per file). The app is plain static files, so it can move between them, or to another host, without changing the app.

## Rules that keep it at £0
- Never add a `functions/` folder, a `_worker.js` file or a `main` entry in `wrangler.jsonc`. Worker code is billed.
- Never add paid add-ons (Workers Paid, extra storage or database products, paid plans). If Cloudflare ever asks for a payment card or shows a charge, stop and ask.

## Steps (in the Cloudflare dashboard; names may differ slightly)
1. Sign in at `dash.cloudflare.com`, then **Create an app** and connect GitHub (choose `money-mission-tests`).
2. On the settings page enter:
   - Project name: `money-mission` (this must match `name` in `wrangler.jsonc`)
   - Build command: `sh build-site.sh`
   - Deploy command: `npx wrangler deploy` (leave the default)
   - Turn **Enable Preview builds** off (there are no other branches to preview)
   - Leave any environment variables and root directory empty
3. Click **Deploy**. When it finishes Cloudflare shows an address ending `.workers.dev`. Open it: you should see "Create your private vault".
4. Every later push to `main` redeploys automatically.

## After it is live
- Open the address on a phone and on a computer, create a vault with a test passphrase, add an entry, lock, unlock.
- Check the security headers with a free checker such as securityheaders.com. Expect a good grade and a Content-Security-Policy.
- Try installing it: on Android Chrome use the menu's Install app / Add to Home screen; on iPhone Safari use Share then Add to Home Screen. The icons and manifest are tested here, but the install prompt itself can only be checked on a real phone.
- A custom address on your own domain is optional; the DNS steps have not been verified for your setup. Start with the `.workers.dev` address.
- The README still says the app is not released to members. It has not had an independent security review, a real-device test, or a full accessibility check.
