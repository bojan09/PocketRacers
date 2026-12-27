// Shared by the end-to-end tests: a static server, headless Chromium with
// phone emulation, and a tiny check() reporter. Development-only: uses the
// globally installed Playwright; the game itself has no dependencies.

import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { startServer } from '../../tools/serve.mjs';

const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  ({ chromium } = require('/opt/node22/lib/node_modules/playwright'));
}

export const shots = process.argv[2];
if (shots) mkdirSync(shots, { recursive: true });

export const server = await startServer(0);
export const base = `http://localhost:${server.address().port}/`;
export const browser = await chromium.launch();
export const results = [];
let failed = 0;

export async function check(name, fn) {
  try {
    await fn();
    results.push(`  ok   ${name}`);
  } catch (e) {
    failed++;
    results.push(`  FAIL ${name}\n       ${e.message.split('\n').slice(0, 14).join('\n       ')}`);
  }
  console.log(results[results.length - 1]);
}

/** @param o.pictures  the picture screens small children get (on for real players) */
export async function open(viewport, query = '', quality = 'low', { scale = 2, seed = {}, pictures = false } = {}) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: scale, hasTouch: true, isMobile: true });
  // Headless Chromium rasterises WebGL in software, so functional checks run
  // on the Low preset to stay fast; rendering cost is measured separately.
  await context.addInitScript(([q, seed, pictures]) => {
    if (localStorage.length || sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('pocketracers.settings', JSON.stringify({ v: 1, data: { graphics: q, pictures } }));
    // One player (🦊), so the game opens on the home screen.
    localStorage.setItem('pocketracers.profiles', JSON.stringify({ v: 1, list: ['fox'], current: 'fox' }));
    for (const [k, v] of Object.entries(seed)) localStorage.setItem(`pocketracers.${k}@fox`, JSON.stringify({ v: 1, ...v }));
  }, [quality, seed, pictures]);
  const page = await context.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base + query);
  await page.waitForFunction(() => window.__pocketRacers);
  const cdp = await context.newCDPSession(page);
  return { context, page, errors, cdp };
}

/** Sections to run: all, or `E2E=garage,maps node tests/e2e/smoke.mjs`. */
const only = process.env.E2E?.split(',');
export const section = (name) => !only || only.includes(name);

/** Tap through the reward screens that follow a level-up or a prize. */
export async function rewards(page) {
  while (await page.isVisible('#screen-reward')) {
    await page.click('#reward-ok');
    await page.waitForTimeout(100);
  }
}

export async function finish() {
  await browser.close();
  server.close();
  console.log(results.join('\n'));
  console.log(failed ? `\n${failed} check(s) failed` : '\nall e2e checks passed');
  process.exit(failed ? 1 : 0);
}
