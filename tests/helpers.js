// Shared helpers for the browser tests. TEST CODE ONLY; nothing here ships to members.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { expect } = require('@playwright/test');

const ROOT = path.resolve(__dirname, '..');
const RUNTIME_FILES = ['index.html', 'app.js', 'styles.css', 'sw.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png', 'icons/logo-emblem.svg'];
const PASS = 'SamplePassphrase!234';
const SECTIONS = ['income', 'bills', 'debts', 'savings', 'pensions', 'payslips'];
const enc = new TextEncoder();
const dec = new TextDecoder();

const golden = () => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'golden-v1.json'), 'utf8')).fixtures;

// ---- FROZEN copy of the ORIGINAL unlock logic (commit 1aaf063). Do NOT modernise. ----
// Every vault record written by any future version must still open with this.
async function legacyUnlock(record, passphrase) {
  const salt = new Uint8Array(record.salt);
  const material = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 310000, hash: 'SHA-256' },
    material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(record.iv) }, key, new Uint8Array(record.cipher));
  return JSON.parse(dec.decode(plain));
}
// Builds a backup file the way the ORIGINAL app would (v1 layout), from arbitrary data. Used to craft hostile or partial backups.
async function craftBackup(passphrase, data) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const material = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 310000, hash: 'SHA-256' },
    material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(data)));
  return { format: 'money-mission-encrypted-backup', salt: [...salt], iv: [...iv], cipher: [...new Uint8Array(cipher)], version: 1 };
}
const backupFile = obj => ({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(obj)) });

// ---- UI helpers (wait on real UI state, never on fixed sleeps) ----
async function createTracker(page, name = 'Sample Member', pass = PASS) {
  await page.goto('/');
  await page.locator('#chooseSetUp').click();                        // a fresh device first asks: Sign in or Set up
  await page.locator('#memberName').fill(name);
  await page.locator('#pass').fill(pass);
  await page.locator('#pass2').fill(pass);
  await page.locator('#createButton').click();
  await expect(page.locator('#workspace')).toBeVisible({ timeout: 30000 });
}
async function unlockTracker(page, pass = PASS) {
  await expect(page.locator('#unlockFields')).toBeVisible({ timeout: 15000 });
  await page.locator('#unlockPass').fill(pass);
  await page.locator('#unlockButton').click();
  await expect(page.locator('#workspace')).toBeVisible({ timeout: 30000 });
}
async function openTab(page, tabName) { await page.locator(`[data-tab="${tabName}"]`).click(); }
async function openAddForm(page, section) { await openTab(page, section); await page.locator(`[data-add="${section}"]`).click(); await expect(page.locator('#modal')).toBeVisible(); }
async function addEntry(page, section, fields, selects = {}) {
  await openAddForm(page, section);
  for (const [k, v] of Object.entries(fields)) await page.locator('#f_' + k).fill(String(v));
  for (const [k, v] of Object.entries(selects)) await page.locator('#f_' + k).selectOption(v);
  await page.locator('#itemForm button[type=submit]').click();
  await expect(page.locator('#modal')).toBeHidden();
}
function readVaultRecord(page) {
  return page.evaluate(() => new Promise((res, rej) => {
    const r = indexedDB.open('money-mission-vault');
    r.onsuccess = () => { const g = r.result.transaction('vault').objectStore('vault').get('member-vault'); g.onsuccess = () => { const v = g.result; r.result.close(); res(v); }; g.onerror = () => rej(g.error); };
    r.onerror = () => rej(r.error);
  }));
}
// Writes a record straight into IndexedDB exactly where the app keeps it (database v1, store 'vault', key 'member-vault').
async function seedVault(page, record) {
  await page.goto('/');
  await page.evaluate(rec => new Promise((res, rej) => {
    const q = indexedDB.open('money-mission-vault', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('vault');
    q.onsuccess = () => { const db = q.result, tx = db.transaction('vault', 'readwrite'); tx.objectStore('vault').put(rec, 'member-vault'); tx.oncomplete = () => { db.close(); res(); }; tx.onerror = () => rej(tx.error); };
    q.onerror = () => rej(q.error);
  }), record);
  await page.reload();
}
function acceptDialogs(page, promptText) {
  const seen = { prompt: 0, confirm: 0 };
  page.on('dialog', d => { seen[d.type()] = (seen[d.type()] || 0) + 1; return d.type() === 'prompt' ? d.accept(promptText) : d.accept(); });
  return seen;
}
async function downloadBackup(page) {
  await openTab(page, 'backup');
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#exportBackup').click()]);
  const p = await download.path();
  return { json: JSON.parse(fs.readFileSync(p, 'utf8')), filename: download.suggestedFilename(), file: p };
}
// Negative assertions ("nothing else happened") need a short settle time; keep it in one place.
const settle = (page, ms = 1200) => page.waitForTimeout(ms);

// Serves a private COPY of the runtime files so a test can change app.js between loads (simulating a new deployment).
function startTempServer() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-'));
  for (const f of RUNTIME_FILES) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.copyFileSync(path.join(ROOT, f), path.join(dir, f)); }
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml' };
  const server = http.createServer((req, res) => {
    const p = new URL(req.url, 'http://x').pathname;
    const file = path.join(dir, p === '/' ? 'index.html' : p.slice(1));
    if (!file.startsWith(dir + path.sep)) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (e, d) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(d); });
  });
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve({ url: 'http://127.0.0.1:' + server.address().port, dir, close: () => new Promise(r => server.close(r)) })));
}

module.exports = { PASS, SECTIONS, RUNTIME_FILES, golden, legacyUnlock, craftBackup, backupFile, createTracker, unlockTracker, openTab, openAddForm, addEntry, readVaultRecord, seedVault, acceptDialogs, downloadBackup, settle, startTempServer };
