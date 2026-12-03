// The app must be installable: a manifest with proper icons, an iOS home-screen icon, and every icon actually served as a PNG of the stated size.
const { test, expect } = require('@playwright/test');

const pngSize = buf => ({ w: buf.readUInt32BE(16), h: buf.readUInt32BE(20), isPng: buf.subarray(1, 4).toString() === 'PNG' });

test('manifest and icons make the app installable', async ({ page }) => {
  await page.goto('/');
  const manifestHref = await page.locator('link[rel="manifest"]').getAttribute('href');
  const manifest = await (await page.request.get(manifestHref)).json();
  expect(manifest.name).toBeTruthy();
  expect(manifest.short_name).toBeTruthy();
  expect(manifest.start_url).toBe('/');
  expect(manifest.display).toBe('standalone');

  const icons = manifest.icons;
  const has = (size, purpose) => icons.some(i => i.sizes === size && i.type === 'image/png' && (i.purpose || 'any') === purpose);
  expect(has('192x192', 'any'), '192px any icon').toBe(true);
  expect(has('512x512', 'any'), '512px any icon').toBe(true);
  expect(has('512x512', 'maskable'), '512px maskable icon').toBe(true);

  for (const icon of icons) {
    const res = await page.request.get(icon.src);
    expect(res.status(), icon.src).toBe(200);
    expect(res.headers()['content-type'], icon.src).toContain('image/png');
    const { w, h, isPng } = pngSize(await res.body());
    expect(isPng, icon.src + ' is a PNG').toBe(true);
    expect(`${w}x${h}`, icon.src + ' real size matches the manifest').toBe(icon.sizes);
  }

  const touch = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href');
  const res = await page.request.get(touch);
  expect(res.status()).toBe(200);
  const t = pngSize(await res.body());
  expect(t.isPng && t.w === 180 && t.h === 180, 'apple-touch-icon is a 180x180 PNG').toBe(true);
  await expect(page.locator('link[rel="icon"]')).toHaveCount(1);
});
