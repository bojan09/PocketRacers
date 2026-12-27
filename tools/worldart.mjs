// Photographs every place in the game (the ten worlds, the classic circuits
// and the two open maps) with the game's own renderer, for the menus and the
// loading screen: assets/art/<id>.webp. Run `npm run art` after changing how
// a world looks, then `npm run sw`.
//
//   node tools/worldart.mjs [id ...]            only these
//   node tools/worldart.mjs --try 0.1,0.3 DIR   every place at these spots, into DIR
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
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
const W = 720;
const H = 360;

/** file: [track, share of the lap, metres to the right and up of the road] */
const SHOTS = {
  'tropical-paradise': ['tropical-paradise-1', 0.75, -7, 6],
  'desert-outlaws': ['desert-outlaws-1', 0.35, -7, 6],
  'neon-tokyo': ['neon-tokyo-1', 0.02, -4, 5],
  'alpine-legends': ['alpine-legends-1', 0.75, -7, 6],
  'arctic-rush': ['arctic-rush-1', 0.15, -7, 6],
  'industrial-mayhem': ['industrial-mayhem-1', 0.02, -4, 5],
  'retro-arcade': ['retro-arcade-1', 0.02, -4, 5],
  'volcanic-inferno': ['volcanic-inferno-1', 0.02, -7, 6],
  'cyber-metropolis': ['cyber-metropolis-1', 0.15, -4, 5],
  'lunar-speedway': ['lunar-speedway-1', 0.02, -7, 6],
  classic: ['sunny-valley', 0.15, -7, 6],
  'sunny-valley': ['sunny-valley', 0.35, -7, 6],
  'desert-canyon': ['desert-canyon', 0.35, -7, 6],
  'snowy-peaks': ['snowy-peaks', 0.02, -7, 6],
  'night-city': ['night-city', 0.15, -4, 5],
  'tropical-coast': ['tropical-coast', 0.15, -7, 6],
  'autumn-woods': ['autumn-woods', 0.02, -7, 6],
  'candy-land': ['candy-land', 0.02, -7, 6],
  'dino-valley': ['dino-valley', 0.15, -7, 6],
  'moon-base': ['moon-base', 0.55, -7, 6],
  // Open maps: turned from the start by so much (radians), and how high.
  island: { turn: 0.5, up: 34 },
  bigland: { turn: -0.6, up: 22 },
};

const args = process.argv.slice(2);
const trying = args[0] === '--try';
const spots = trying ? args[1].split(',').map(Number) : null;
const dir = trying ? path.resolve(args[2]) : path.join(root, 'assets/art');
const named = args.slice(trying ? 3 : 0);
const ids = named.length ? named : Object.keys(SHOTS);

const server = await startServer(0);
const browser = await chromium.launch();
await mkdir(dir, { recursive: true });
const queue = [...ids];
let bytes = 0;

async function worker() {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.error('page error', e.message));
  await page.addInitScript(() => {
    localStorage.setItem('pocketracers.settings', JSON.stringify({ v: 1, data: { graphics: 'high' } }));
    localStorage.setItem('pocketracers.profiles', JSON.stringify({ v: 1, list: ['fox'], current: 'fox' }));
  });
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => window.__pocketRacers);
  for (let id = queue.shift(); id; id = queue.shift()) {
    const open = Array.isArray(SHOTS[id]) ? null : SHOTS[id];
    const [track, at, x, y] = open ? [id] : SHOTS[id];
    for (const f of open ? [0] : spots || [at]) {
      const url = await page.evaluate(
        async ([track, f, x, y, open]) => {
          const G = window.__pocketRacers;
          const R = G.renderer;
          G.loop.stop();
          const { x: px = 0, y: py = 0, z: pz = 0, yaw = 0 } = (open && G.free?.player) || {};
          const view = { x: px, y: py, z: pz, yaw: yaw + (open?.turn || 0), up: open?.up || 0 };
          const frame = () => {
            if (open) {
              const p = view;
              const s = Math.sin(p.yaw);
              const c = Math.cos(p.yaw);
              R.debugCamera = { eye: [p.x - s * 20, p.y + p.up, p.z + c * 20], target: [p.x + s * 60, p.y, p.z - c * 60] };
              R.renderWorld(G.free, 1, 0.1);
            } else R.render(G.session, 1, 0.1);
          };
          if (open) {
            if (G.free?.world?.endless !== (track === 'bigland')) await G.enterWorld(track);
          } else {
            await G.loadTrack(track);
            await R.worldReady;
            const S = G.session;
            const T = S.track;
            S.reset();
            S.time = 1.5;
            S.traffic.length = 0;
            Object.assign(S.player, { z: f * T.length, prevZ: f * T.length, x: 0.35, prevX: 0.35, speed: 9000 });
            const at = (m) => T.findSegment(((f * T.length + m / T.metresPerUnit) % T.length + T.length) % T.length);
            const a = at(-13);
            const b = at(26);
            R.debugCamera = { eye: [a.pos[0] + a.R[0] * x, a.pos[1] + y, a.pos[2] + a.R[2] * x], target: [b.pos[0], b.pos[1] + 2.4, b.pos[2]] };
            R.camDir = null;
          }
          await new Promise((ok) => setTimeout(ok, 400));
          for (let i = 0; i < 4; i++) frame();
          const cv = document.createElement('canvas');
          [cv.width, cv.height] = [innerWidth, innerHeight];
          cv.getContext('2d').drawImage(R.gl.canvas, 0, 0, cv.width, cv.height);
          return cv.toDataURL('image/webp', 0.72);
        },
        [track, f, x, y, open],
      );
      const data = Buffer.from(url.split(',')[1], 'base64');
      bytes += data.length;
      await writeFile(path.join(dir, `${id}${trying ? `-${f}` : ''}.webp`), data);
    }
  }
}
await Promise.all([worker(), worker(), worker()]);
await browser.close();
server.close();
console.log(`${ids.length} places, ${Math.round(bytes / 1024)} KB in ${path.relative(root, dir)}`);
