// Draws the app icons from a photo of the real starter car, taken with the
// game's own renderer. Run `npm run icon`, then `npm run sw`.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from './serve.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let chromium;
try {
  ({ chromium } = createRequire(import.meta.url)('playwright'));
} catch {
  ({ chromium } = createRequire(`${execSync('npm root -g').toString().trim()}/`)('playwright'));
}
const server = await startServer(0);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
await page.addInitScript(() => localStorage.setItem('pocketracers.settings', JSON.stringify({ v: 1, data: { graphics: 'high' } })));
await page.goto(`http://localhost:${server.address().port}/`);
await page.waitForFunction(() => window.__pocketRacers);
const car = await page.evaluate(async () => {
  const booth = await import('/tools/lib/photoBooth.js');
  return booth.photographVehicles(window.__pocketRacers, ['zippy'], 1, 480, 280);
});

/** @param round  corner radius  @param k  size of the car (smaller for maskable) */
const svg = (round, k) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <clipPath id="c"><rect width="512" height="512" rx="${round}"/></clipPath>
  <g clip-path="url(#c)">
    <rect width="512" height="512" fill="#11151f"/>
    <path d="M330 0H512V150L236 512H0V433Z" fill="#ffcc29"/>
    <path d="M512 196V262L322 512H272Z" fill="#ff4557"/>
    <image href="${car}" x="${256 - 240 * k}" y="${256 - 140 * k}" width="${480 * k}" height="${280 * k}"/>
  </g>
</svg>
`;
await writeFile(path.join(root, 'icons/icon.svg'), svg(112, 1));
for (const [name, size, round, k] of [['icon-512', 512, 112, 1], ['icon-192', 192, 112, 1], ['icon-180', 180, 0, 0.96], ['icon-maskable-512', 512, 0, 0.76]]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg(round, k)}`);
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(root, `icons/${name}.png`), omitBackground: true });
}
await browser.close();
server.close();
