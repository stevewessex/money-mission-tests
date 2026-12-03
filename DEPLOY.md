# Putting The Money Mission online (free hosting)

Decision (agreed): a separate web address on free static hosting, not part of the existing website. Cloudflare Pages Free is the preferred host.
The hosting only hands out the app files. Members' financial information is never uploaded or stored there; it stays encrypted on each member's own device.

## What gets hosted
Only the files `build-site.sh` copies into `dist/`: `index.html`, `app.js`, `styles.css`, `sw.js`, `manifest.webmanifest`, `_headers` and the four app icons in `icons/`.
Tests, package files and this guide are not hosted. CI checks this on every push ("deploy bundle contains only the app files").

## Free-plan limits (from Cloudflare's own documentation, read 3 December 2026; these can change and are not promises)
- Requests for static files are documented as free and unlimited, as long as the site uses no Pages Functions.
- Free plan: 500 builds a month, one build at a time, builds time out after 20 minutes.
- Free plan: up to 20,000 files per site and 25 MiB per file. This app is 6 small files.
- A `_headers` file may hold up to 100 rules; this one has 2.
- Cloudflare now recommends a newer product (Workers Static Assets) for brand-new projects. Pages still works and is documented, but Cloudflare could retire or change it. The app is plain static files, so it can be moved to another free static host without changing the app.

## Rules that keep it at £0
- Never add a `functions/` folder or a `_worker.js` file. Functions are billed as Workers and have their own daily limit.
- Never add paid add-ons (Pro plan, Workers Paid, extra analytics products). If Cloudflare ever asks for a payment card or shows a charge, stop and ask.

## Steps (about 15 minutes, in the Cloudflare dashboard; menu names may differ slightly)
1. Create a free Cloudflare account and sign in.
2. Go to **Workers & Pages**, then **Create**, then choose **Pages**, then **Connect to Git**.
3. Connect GitHub. When GitHub asks which repositories to allow, choose **Only select repositories** and pick `money-mission-tests`.
4. Settings to enter:
   - Production branch: `main`
   - Framework preset: `None`
   - Build command: `sh build-site.sh`
   - Build output directory: `dist`
   - Environment variables: none
5. Click **Save and Deploy**. When it finishes, Cloudflare shows an address ending `.pages.dev`. Open it: you should see "Create your private vault".
6. Every later push to `main` redeploys automatically (each one counts as one of the 500 monthly builds).

## After it is live
- Open the address on a phone and on a computer, create a vault with a test passphrase, add an entry, lock, unlock.
- Check the security headers with a free checker such as securityheaders.com. Expect a good grade and a Content-Security-Policy.
- Try installing it: on Android Chrome use the menu's Install app / Add to Home screen; on iPhone Safari use Share then Add to Home Screen. The icons and manifest are tested here, but the install prompt itself can only be checked on a real phone.
- A custom address on your own domain is optional and free to add on Pages, but I have not verified the DNS steps for your setup. Start with the `.pages.dev` address.
- The README still says the app is not released to members. It has not had an independent security review, a real-device test, or a full accessibility check.
