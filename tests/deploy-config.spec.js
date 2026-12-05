// Guards the hosting rules in DEPLOY.md: static files only, nothing else published, nothing that could be billed.
const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');

test('hosting config publishes only the built folder and has no Worker script, Functions or paid bindings', () => {
  const text = fs.readFileSync(path.join(root, 'wrangler.jsonc'), 'utf8').replace(/^\s*\/\/.*$/gm, '');
  const cfg = JSON.parse(text);
  expect(cfg.name).toBe('money-mission');
  expect(cfg.assets).toEqual({ directory: './dist' });
  expect(cfg.main, 'no Worker script').toBeUndefined();
  for (const k of ['kv_namespaces', 'd1_databases', 'r2_buckets', 'durable_objects', 'services', 'ai', 'triggers', 'vars', 'queues'])
    expect(cfg[k], k + ' must not be configured').toBeUndefined();
  expect(fs.existsSync(path.join(root, 'functions')), 'no Functions folder').toBe(false);
  expect(fs.existsSync(path.join(root, '_worker.js')), 'no _worker.js').toBe(false);
  const build = fs.readFileSync(path.join(root, 'build-site.sh'), 'utf8');
  expect(build).toContain('cp index.html app.js styles.css sw.js manifest.webmanifest _headers dist/');
  expect(build).toContain('cp -r icons dist/icons');
});
