// End-to-end smoke test in headless Chromium with mobile emulation and real
// multi-touch (CDP touch events). Development-only: uses the globally
// installed Playwright; the game itself has no dependencies.
//
//   node tests/e2e/smoke.mjs [screenshotDir]     (E2E=garage,maps runs only those sections)

import assert from 'node:assert/strict';
import http from 'node:http';
import { EVENTS } from '../../src/data/events.js';
import { ALL_EVENTS } from '../../src/core/career.js';
import { base, browser, check, finish, open, results, rewards, section, shots } from './harness.mjs';

const center = (page, sel) =>
  page.$eval(sel, (el) => {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
  });

const touch = (cdp, type, points) =>
  cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((p, i) => ({ x: p.x, y: p.y, id: p.id ?? i + 1 })) });

const state = (page) =>
  page.evaluate(() => {
    const g = window.__pocketRacers;
    const p = g.session.player;
    return { mode: g.mode, z: p.z, x: p.x, speed: p.speed, steer: p.steer, nitro: p.nitro, touch: { ...g.input.touch.state }, scheme: g.settings.controlScheme };
  });

/** Home → Drive → tap a map card (the current one by default). */
async function drive(page, map = null) {
  await page.click('#btn-drive');
  await page.click(map ? `.map-card[data-map="${map}"]` : '.map-card[aria-current="true"]');
  await page.waitForFunction(() => window.__pocketRacers.mode === 'driving');
  await page.waitForTimeout(200);
}

/** Answer the grown-up sum and open the grown-up panel from home. */
async function grownup(page) {
  await page.click('#btn-grownup');
  const q = await page.textContent('#gate-q');
  const [a, b] = q.split('+').map(Number);
  for (const d of String(a + b)) await page.click(`#gate-keys [data-key="${d}"]`);
  await page.waitForSelector('#screen-grownup:not([hidden])');
}

/** Pause and go back to the home screen. */
async function home(page) {
  await page.click('#btn-pause');
  await page.click('#btn-menu');
  await page.waitForFunction(() => window.__pocketRacers.mode === 'title');
}

const PLAYER = (key) => `pocketracers.${key}@fox`;

// ------------------------------------------------------------- landscape
if (section('landscape')) {
  const { context, page, errors, cdp } = await open({ width: 844, height: 390 });

  await check('title screen renders without errors', async () => {
    assert.equal((await state(page)).mode, 'title');
    if (shots) await page.screenshot({ path: `${shots}/landscape-title.png` });
  });

  await drive(page);
  await check('auto-accelerate drives forward', async () => {
    await page.waitForTimeout(1500);
    const s = await state(page);
    assert.ok(s.speed > 4000, `speed ${s.speed}`);
  });

  const right = await center(page, '.steer-buttons [data-control="right"]');
  const left = await center(page, '.steer-buttons [data-control="left"]');
  const nitro = await center(page, '[data-control="nitro"]');

  await check('multi-touch: steer right + nitro simultaneously', async () => {
    const x0 = (await state(page)).x;
    await touch(cdp, 'touchStart', [right]);
    await touch(cdp, 'touchStart', [right, nitro]);
    await page.waitForTimeout(400);
    const s = await state(page);
    if (shots) await page.screenshot({ path: `${shots}/landscape-nitro-steer.png` });
    assert.ok(s.touch.right && s.touch.nitro, JSON.stringify(s.touch));
    assert.ok(s.nitro, 'nitro active');
    assert.ok(s.steer > 0.5, `steer ${s.steer}`);
    assert.ok(s.x > x0, 'moved right');
    await touch(cdp, 'touchEnd', []);
    await page.waitForTimeout(50);
    const after = await state(page);
    assert.ok(!after.touch.right && !after.touch.nitro, 'released');
  });

  await check('sliding a thumb from left to right switches buttons', async () => {
    await touch(cdp, 'touchStart', [left]);
    await page.waitForTimeout(50);
    assert.ok((await state(page)).touch.left);
    await touch(cdp, 'touchMove', [{ x: (left.x + right.x) / 2, y: left.y }]);
    await touch(cdp, 'touchMove', [right]);
    // The browser hands out moves once per frame; software frames are slow.
    await page.waitForFunction(() => window.__pocketRacers.input.touch.state.right, null, { timeout: 3000 }).catch(() => {});
    const s = await state(page);
    assert.ok(s.touch.right && !s.touch.left, JSON.stringify(s.touch));
    await touch(cdp, 'touchEnd', []);
  });

  await check('touch cancel releases controls', async () => {
    await touch(cdp, 'touchStart', [left, nitro]);
    await page.waitForTimeout(50);
    await touch(cdp, 'touchCancel', []);
    await page.waitForTimeout(50);
    const s = await state(page);
    assert.ok(!s.touch.left && !s.touch.nitro, JSON.stringify(s.touch));
  });

  await check('losing focus releases controls and pauses', async () => {
    await touch(cdp, 'touchStart', [left]);
    await page.waitForTimeout(50);
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await page.waitForTimeout(50);
    const s = await state(page);
    assert.equal(s.mode, 'paused');
    assert.ok(!s.touch.left);
    await touch(cdp, 'touchEnd', []);
    if (shots) await page.screenshot({ path: `${shots}/landscape-pause.png` });
  });

  await check('switch to steering wheel (grown-up settings) and drag to steer', async () => {
    await page.click('#btn-menu');
    await grownup(page);
    await page.click('#screen-grownup [data-setting="controlScheme"] [data-value="wheel"]');
    await page.click('#grownup-done');
    await drive(page);
    await page.waitForTimeout(150);
    const w = await center(page, '[data-control="wheel"]');
    assert.ok(w.w > 50, 'wheel visible');
    const top = { x: w.x, y: w.y - w.h * 0.4 };
    await touch(cdp, 'touchStart', [top]);
    for (let i = 1; i <= 6; i++) {
      const a = -Math.PI / 2 + (i / 6) * 0.9;
      await touch(cdp, 'touchMove', [{ x: w.x + Math.cos(a) * w.w * 0.4, y: w.y + Math.sin(a) * w.h * 0.4 }]);
    }
    await page.waitForTimeout(200);
    const s = await state(page);
    if (shots) await page.screenshot({ path: `${shots}/landscape-wheel.png` });
    assert.ok(s.touch.wheel > 0.3, `wheel ${s.touch.wheel}`);
    assert.ok(s.steer > 0.3, `steer ${s.steer}`);
    await touch(cdp, 'touchEnd', []);
    await page.waitForTimeout(50);
    assert.equal((await state(page)).touch.wheel, 0, 'wheel recentres');
  });

  await check('settings persist across reload', async () => {
    await page.reload();
    await page.waitForFunction(() => window.__pocketRacers);
    assert.equal((await state(page)).scheme, 'wheel');
  });

  await check('no console errors (landscape)', async () => assert.deepEqual(errors, []));
  await context.close();
}

// -------------------------------------------------------------- portrait
if (section('portrait')) {
  // Phones play landscape only: portrait shows a blocking prompt and pauses.
  const { context, page, errors, cdp } = await open({ width: 390, height: 844 });
  // (setViewportSize fails here when the browser window counts as maximised.)
  const turn = (width, height) => cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: true });
  await check('portrait phone: rotate prompt covers the game', async () => {
    assert.ok(await page.isVisible('#rotate-screen'));
    assert.match(await page.textContent('#rotate-screen'), /sideways/);
    const top = await page.evaluate(() => document.elementFromPoint(195, 600)?.closest('#rotate-screen') !== null);
    assert.ok(top, 'prompt is on top of everything');
  });
  await check('turning to landscape hides the prompt; back to portrait pauses', async () => {
    await turn(844, 390);
    await page.waitForSelector('#rotate-screen', { state: 'hidden', timeout: 3000 });
    await drive(page);
    await turn(390, 844);
    await page.waitForFunction(() => window.__pocketRacers.mode === 'paused');
    assert.ok(await page.isVisible('#rotate-screen'));
    if (shots) await page.screenshot({ path: `${shots}/portrait-blocked.png` });
  });
  await check('no console errors (portrait)', async () => assert.deepEqual(errors, []));
  await context.close();
}
if (section('desktop')) {
  // Desktop browsers (mouse) are never blocked, whatever the window shape.
  const context = await browser.newContext({ viewport: { width: 500, height: 800 } });
  const page = await context.newPage();
  await page.goto(base);
  await page.waitForFunction(() => window.__pocketRacers);
  await check('desktop narrow window: no rotate prompt', async () => assert.ok(await page.isHidden('#rotate-screen')));
  await context.close();
}

// ------------------------------------------------------------------ tilt
if (section('tilt')) {
  const { context, page, errors } = await open({ width: 844, height: 390 });
  await check('tilt without sensor data falls back to buttons with a message', async () => {
    await grownup(page);
    await page.click('#screen-grownup [data-setting="controlScheme"] [data-value="tilt"]');
    await page.waitForTimeout(1800);
    const s = await state(page);
    assert.equal(s.scheme, 'buttons');
    assert.match(await page.textContent('#toast'), /buttons/i);
    await page.click('#grownup-done');
  });

  await check('tilt with sensor data: calibrates to neutral and steers', async () => {
    // Simulate a device held at a slight angle (the calibration offset),
    // then rotated like a wheel. Which Euler angle that changes depends on
    // the emulated screen rotation, so pick the matching one. Newer Chrome
    // asks for the motion sensors, like iOS does.
    await context.grantPermissions(['gyroscope', 'accelerometer', 'magnetometer']);
    const angle = await page.evaluate(() => screen.orientation?.angle ?? 0);
    await page.evaluate((angle) => {
      window.__fakeRoll = 5;
      setInterval(() => {
        const r = window.__fakeRoll;
        const o = angle === 90 ? { beta: r, gamma: -60 } : angle === 270 ? { beta: -r, gamma: 60 } : { beta: 30, gamma: r };
        window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, ...o }));
      }, 16);
    }, angle);
    await grownup(page);
    await page.click('#screen-grownup [data-setting="controlScheme"] [data-value="tilt"]');
    await page.waitForFunction(() => window.__pocketRacers.settings.controlScheme === 'tilt', null, { timeout: 3000 });
    await page.click('#grownup-done');
    await drive(page);
    let s = await state(page);
    assert.equal(s.scheme, 'tilt');
    await page.waitForTimeout(300);
    s = await state(page);
    assert.ok(Math.abs(s.steer) < 0.1, `neutral steer ${s.steer}`);
    await page.evaluate(() => (window.__fakeRoll = 25));
    // Sensor events are timer-driven, so allow for a busy headless renderer.
    await page.waitForFunction(() => window.__pocketRacers.session.player.steer > 0.4, null, { timeout: 2000 }).catch(() => {});
    s = await state(page);
    assert.ok(s.steer > 0.4, `tilted steer ${s.steer}`);
    if (shots) await page.screenshot({ path: `${shots}/landscape-tilt.png` });
  });
  await check('no console errors (tilt)', async () => assert.deepEqual(errors, []));
  await context.close();
}

// ------------------------------------------------- the very first start
if (section('firstrun')) {
  const start = async (graphics, reduced = {}) => {
    const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, ...reduced });
    await context.addInitScript((g) => {
      if (localStorage.length) return;
      // The screens with words; little.mjs starts afresh with the pictures.
      localStorage.setItem('pocketracers.settings', JSON.stringify({ v: 1, data: { graphics: g, pictures: false } }));
    }, graphics);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto(base);
    await page.waitForFunction(() => window.__pocketRacers);
    return { context, page, errors };
  };
  /** Drive the lesson at once, doing what the prompts say (or nothing). */
  const learn = (page, obey = true) =>
    page.evaluate((obey) => {
      const G = window.__pocketRacers;
      const L = G.race;
      const { loop, input, renderer } = G;
      loop.stop();
      // No pictures meanwhile: a hundred queued frames keep a software
      // renderer busy (and the page waiting) for up to half a minute.
      renderer.render = () => {};
      const read = input.read;
      input.read = () => {
        const v = L.view;
        const i = { steer: 0, analog: false, throttle: 1, brake: 0, nitro: false };
        if (!obey || v.praise > 0) return i;
        if (v.step === 'steer') i.steer = v.left ? 1 : -1;
        else if (v.step !== 'drift') i.nitro = true;
        else if (v.now) Object.assign(i, { steer: v.dir, brake: L.held ? 0 : 1, throttle: L.held ? 1 : 0 });
        return i;
      };
      const texts = new Set();
      for (let n = 0; n < 12000 && !L.results; n++) {
        loop.update(1 / 120);
        if (n % 60 === 0) {
          loop.render(1, 1 / 60, 1 / 60);
          texts.add(document.getElementById('lesson-title').textContent);
        }
      }
      input.read = read;
      delete renderer.render;
      loop.start();
      return { done: L.results?.done, time: L.clock, texts: [...texts] };
    }, obey);

  const { context, page, errors } = await start('low');
  await check('a new player sees one big button and drives at once', async () => {
    assert.equal(await page.evaluate(() => window.__pocketRacers.mode), 'title');
    assert.ok(await page.isVisible('#btn-races'));
    assert.ok(await page.isVisible('#btn-have-backup'));
    assert.ok(await page.isHidden('#btn-worlds'));
    if (shots) await page.screenshot({ path: `${shots}/first-welcome.png` });
    await page.click('#btn-races');
    await page.waitForFunction(() => window.__pocketRacers.mode === 'driving');
    assert.ok(await page.isVisible('#lesson'));
    assert.match(await page.textContent('#lesson-text'), /arrows: left/);
    assert.ok(await page.$('.ctl-steer[data-control=left].teach'));
    if (shots) await page.screenshot({ path: `${shots}/first-steer.png` });
  });
  await check('pause, restart and leave work during the first drive', async () => {
    await page.click('#btn-pause');
    await page.click('#btn-restart');
    await page.waitForFunction(() => window.__pocketRacers.mode === 'driving' && window.__pocketRacers.race.clock < 2);
    await page.click('#btn-pause');
    await page.click('#btn-menu');
    await page.waitForFunction(() => window.__pocketRacers.mode === 'title');
    assert.ok(await page.isVisible('#btn-have-backup'));
  });
  await check('steer, nitro, drift and takedown are taught in under a minute', async () => {
    await page.click('#btn-races');
    await page.waitForFunction(() => window.__pocketRacers.mode === 'driving');
    const r = await learn(page);
    assert.deepEqual(r.done, ['steer', 'nitro', 'drift', 'takedown']);
    assert.deepEqual(r.texts, ['Steer', 'Nitro', 'Drift', 'Takedown']);
    assert.ok(r.time < 60, `${r.time} s`);
  });
  await check('it wins a vehicle, which belongs to the player who is then made', async () => {
    await page.waitForSelector('#screen-firstcar:not([hidden])');
    assert.equal(await page.$$eval('.offer', (o) => o.length), 3);
    await page.click('[data-offer=duneflea]');
    await page.click('[data-profile=lion]');
    await page.click('[data-skill=racer]');
    await page.waitForFunction(() => window.__pocketRacers.mode === 'title');
    const s = () =>
      page.evaluate(() => {
        const G = window.__pocketRacers;
        return { list: G.profiles.list, car: G.garage.selected, credits: G.progress.points, trophies: G.achievements.count, km: G.achievements.state.stats?.km || 0, assist: G.session.assist };
      });
    assert.deepEqual(await s(), { list: ['lion'], car: 'duneflea', credits: 500, trophies: 0, km: 0, assist: false });
    assert.ok(await page.isVisible('#btn-worlds'));
    assert.ok(await page.isHidden('#btn-lesson'), 'the prize is offered once');
    await page.reload();
    await page.waitForFunction(() => window.__pocketRacers);
    assert.equal((await s()).car, 'duneflea');
  });
  await check('Play then starts the first race', async () => {
    await page.click('#btn-races');
    await page.waitForFunction(() => window.__pocketRacers.mode === 'driving');
    assert.equal(await page.evaluate(() => window.__pocketRacers.race.entrants.length), 6);
    assert.ok(await page.isHidden('#lesson'));
    assert.equal(await page.$('.teach'), null);
  });
  await check('no console errors (first start)', async () => assert.deepEqual(errors, []));
  await context.close();

  const b = await start('auto');
  await check('Auto graphics times the device once, before the first drive', async () => {
    await b.page.click('#btn-races');
    await b.page.waitForFunction(() => document.getElementById('loading-title').textContent === 'Checking your device');
    await b.page.waitForFunction(() => window.__pocketRacers.mode === 'driving');
    const s = await b.page.evaluate(() => {
      const { settings, blackbox } = window.__pocketRacers;
      return { check: settings.speedCheck, tier: settings.autoTier, text: blackbox.speed.text };
    });
    assert.equal(s.check, 1);
    assert.match(s.text, new RegExp(`high [\\d.]+ ms.*chose ${s.tier}`));
  });
  await check('the first drive can be skipped and is offered again on the home screen', async () => {
    await b.page.click('#lesson-skip');
    await b.page.click('[data-profile=frog]');
    await b.page.click('[data-skill=little]');
    await b.page.waitForFunction(() => window.__pocketRacers.mode === 'title');
    await b.page.evaluate(() => (document.getElementById('loading-title').textContent = ''));
    await b.page.click('#btn-lesson');
    await b.page.waitForFunction(() => window.__pocketRacers.mode === 'driving');
    assert.notEqual(await b.page.textContent('#loading-title'), 'Checking your device');
  });
  await check('someone who only watches still gets through and gets the vehicle', async () => {
    const r = await learn(b.page, false);
    assert.ok(r.time < 90, `${r.time} s`);
    await b.page.waitForSelector('#screen-firstcar:not([hidden])');
    await b.page.click('[data-offer=hachi]');
    await b.page.waitForFunction(() => window.__pocketRacers.mode === 'title');
    assert.ok(await b.page.evaluate(() => window.__pocketRacers.garage.owns('hachi')));
    assert.deepEqual(b.errors, []);
  });
  await b.context.close();
}

// ---------------------------------------------- performance log + backup
if (section('backup')) {
  const { context, page, errors } = await open({ width: 844, height: 390 }, '', 'low', { scale: 1, seed: { progress: { points: 4321 }, player: { xp: 6000 }, garage: { owned: ['zippy', 'lynx'], selected: 'lynx' } } });
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.addInitScript(() => (navigator.share = undefined));
  await page.reload();
  await page.waitForFunction(() => window.__pocketRacers);
  await check('a drive shows up in the performance log', async () => {
    await drive(page);
    await page.evaluate(() => {
      // Ten seconds of steady frames, then an error in the game.
      const G = window.__pocketRacers;
      for (let i = 0; i < 600; i++) G.blackbox.frame(1000 / 60, 5);
      G.blackbox.frame(180, 5);
      setTimeout(() => {
        throw new Error('A made-up problem');
      });
    });
    await page.waitForFunction(() => window.__pocketRacers.blackbox.errors.length === 1);
    assert.equal(errors.pop(), 'A made-up problem');
    await home(page);
    await grownup(page);
    assert.match(await page.textContent('#log-text'), /Last drive: \d+ frames per second/);
    const rows = await page.$$eval('#log-list li', (l) => l.map((x) => x.textContent));
    assert.equal(rows.length, 2);
    assert.match(rows[0], /Sunny Valley/);
    assert.match(rows[1], /A made-up problem/);
    await page.$eval('#log-text', (n) => n.scrollIntoView({ block: 'center' }));
    if (shots) await page.screenshot({ path: `${shots}/settings-log.png` });
  });
  await check('the report can be copied and says what the device is', async () => {
    await page.click('#log-share');
    await page.waitForFunction(() => document.getElementById('log-share').textContent.includes('Copied'));
    const text = await page.evaluate(() => navigator.clipboard.readText());
    assert.match(text, /Pocket Racers performance report[\s\S]+Browser: Mozilla[\s\S]+Graphics: .+WebGL[\s\S]+sunny-valley · free drive[\s\S]+A made-up problem/);
  });
  await check('a game that dies while driving is noticed at the next start', async () => {
    await page.click('#grownup-done');
    await drive(page);
    await page.evaluate(() => {
      // As if the browser had killed the page: no goodbye.
      const { blackbox } = window.__pocketRacers;
      for (let i = 0; i < 700; i++) blackbox.frame(1000 / 60, 5);
      blackbox.write = () => {};
    });
    await page.reload();
    await page.waitForFunction(() => window.__pocketRacers);
    const run = await page.evaluate(() => window.__pocketRacers.blackbox.runs[0]);
    assert.equal(run.crash, true);
    assert.ok(run.s >= 5);
  });
  let code = '';
  let had = 0; // credits in the backup (a trophy or level may have paid some since the seed)
  await check('a backup is made as a file and as text', async () => {
    await grownup(page);
    assert.match(await page.textContent('#backup-text'), /No backup yet/);
    await page.$eval('#backup-text', (n) => n.scrollIntoView({ block: 'center' }));
    if (shots) await page.screenshot({ path: `${shots}/settings-backup.png` });
    const [file] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => matchMedia('(pointer: coarse)').matches && (navigator.canShare = undefined)).then(() => page.click('#backup-save'))]);
    assert.match(file.suggestedFilename(), /^pocket-racers-\d{4}-\d\d-\d\d\.txt$/);
    await page.click('#backup-copy');
    await page.waitForFunction(() => document.getElementById('backup-text').textContent.startsWith('Copied'));
    code = await page.evaluate(() => navigator.clipboard.readText());
    had = await page.evaluate(() => window.__pocketRacers.progress.points);
    assert.ok(had >= 4321);
    assert.match(code, /^PR1\./);
    assert.ok(code.length < 6000, `${code.length} characters`);
    await page.click('#grownup-done');
    await grownup(page);
    assert.match(await page.textContent('#backup-text'), /Last backup:/);
  });
  await check('no console errors (log and backup)', async () => assert.deepEqual(errors, []));
  await context.close();

  // Another device, where somebody new just started.
  const two = await browser.newContext({ viewport: { width: 667, height: 375 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  await two.addInitScript(() => localStorage.length || localStorage.setItem('pocketracers.settings', JSON.stringify({ v: 1, data: { graphics: 'low', pictures: false } })));
  const p2 = await two.newPage();
  const errors2 = [];
  p2.on('pageerror', (e) => errors2.push(e.message));
  await p2.goto(base);
  await p2.waitForFunction(() => window.__pocketRacers);
  const who = () =>
    p2.evaluate(() => {
      const G = window.__pocketRacers;
      return [G.profiles.list.join(), G.progress.points, G.garage.selected, G.mode];
    });
  await check('a new device takes over a backup before the first drive', async () => {
    await p2.click('#btn-have-backup');
    if (shots) await p2.screenshot({ path: `${shots}/restore-empty.png` });
    await p2.fill('#restore-text', 'nonsense');
    await p2.waitForFunction(() => document.getElementById('restore-error').textContent.includes('not a Pocket Racers backup'));
    await p2.fill('#restore-text', code.slice(0, 200));
    await p2.waitForTimeout(400);
    assert.ok(await p2.isHidden('#restore-found'));
    await p2.setInputFiles('#restore-input', { name: 'pocket-racers.txt', mimeType: 'text/plain', buffer: Buffer.from(`Pocket Racers backup\n\n${code}\n`) });
    await p2.waitForSelector('#restore-found:not([hidden])');
    assert.ok((await p2.textContent('#restore-players')).includes(`${had.toLocaleString('en-US')} credits · `));
    if (shots) await p2.screenshot({ path: `${shots}/restore.png` });
    await Promise.all([p2.waitForNavigation(), p2.click('#restore-go')]);
    await p2.waitForFunction(() => window.__pocketRacers);
    assert.deepEqual(await who(), ['fox', had, 'lynx', 'title']);
  });
  await check('restoring over existing players asks twice and can be undone', async () => {
    await p2.evaluate(() => {
      const G = window.__pocketRacers;
      G.progress.add(1000);
      G.progress.save();
    });
    await grownup(p2);
    await p2.click('#backup-restore');
    await p2.fill('#restore-text', code);
    await p2.waitForSelector('#restore-found:not([hidden])');
    await p2.click('#restore-go');
    assert.equal(await p2.textContent('#restore-go'), 'Tap again to replace');
    await Promise.all([p2.waitForNavigation(), p2.click('#restore-go')]);
    await p2.waitForFunction(() => window.__pocketRacers);
    assert.equal((await who())[1], had);
    await grownup(p2);
    await p2.click('#backup-undo');
    await Promise.all([p2.waitForNavigation(), p2.click('#backup-undo')]);
    await p2.waitForFunction(() => window.__pocketRacers);
    assert.equal((await who())[1], had + 1000);
    assert.deepEqual(errors2, []);
  });
  await two.close();
}

// ---------------------------------------------------- seasonal events
if (section('season')) {
  const { context, page, errors } = await open({ width: 844, height: 390 }, '', 'low', { scale: 1 });
  const on = (date) =>
    page.evaluate((d) => {
      const G = window.__pocketRacers;
      G.daily.now = () => new Date(d);
      G.go('title');
    }, date);
  await check('out of season there is no sign of it', async () => {
    await on('2026-06-15T12:00');
    assert.ok(await page.isHidden('#btn-season'));
    await page.click('#btn-today');
    assert.equal(await page.$('#today-tabs [data-value=season]'), null);
    await page.click('#today-back');
  });
  await check('Halloween: the chip, five runs and the prizes', async () => {
    await on('2026-10-31T12:00');
    assert.match(await page.textContent('#btn-season'), /Fright Nights0\/15/);
    await page.click('#btn-season');
    assert.equal(await page.$$eval('.season-runs .event-card', (l) => l.length), 5);
    assert.equal(await page.$$eval('.season-prizes li', (l) => l.length), 5);
    assert.equal(await page.textContent('#today-hint'), '3 days left');
    if (shots) await page.screenshot({ path: `${shots}/season-halloween.png` });
  });
  /** Start a run, drive a moment, then call it won. */
  const win = async (slug, place = 1) => {
    await page.click(`.season-runs [data-event$=":${slug}"]`);
    await page.waitForFunction(() => window.__pocketRacers.mode === 'driving');
    const seen = await page.evaluate(() => {
      const G = window.__pocketRacers;
      for (let i = 0; i < 600; i++) G.loop.update(1 / 120);
      G.loop.render(1, 1 / 60, 1 / 60);
      const { def } = G.session.track;
      return { weather: G.renderer.weather?.kind, props: [...new Set(G.session.fun.props.filter((p) => !p.gate).map((p) => p.kind))].sort(), id: def.id };
    });
    if (shots) await page.screenshot({ path: `${shots}/season-${slug}.png` });
    await page.evaluate((place) => {
      const G = window.__pocketRacers;
      const R = G.race;
      const names = ['A', 'B', 'C', 'D', 'E'];
      names.splice(place - 1, 0, 'You');
      R.results = { place, total: 6, time: 90, bestLap: 44, standings: names.map((name, i) => ({ name, car: '', place: i + 1, time: 90 + i, player: name === 'You', eliminated: false })) };
      R.phase = 'finished';
      G.showResults();
    }, place);
    await page.waitForFunction(() => window.__pocketRacers.mode === 'results');
    return seen;
  };
  const leave = async () => {
    await page.click('#results-events');
    const got = [];
    while (await page.isVisible('#screen-reward')) {
      got.push(await page.textContent('#reward-title'));
      await page.click('#reward-ok');
    }
    return got;
  };
  await check('a familiar track is dressed up, and stars win a sticker', async () => {
    const a = await win('lantern');
    assert.deepEqual(a, { weather: 'leaves', props: ['lantern', 'pumpkin'], id: 'autumn-woods' });
    assert.match(await page.textContent('#results-points'), /3 stars in Fright Nights/);
    assert.equal(await page.textContent('#results-next span'), 'Next');
    await leave();
    assert.ok(await page.isVisible('.season-runs'), 'back on the season page');
    const b = await win('jungle');
    assert.equal(b.weather, 'leaves');
    const got = await leave();
    assert.ok(got.includes('Jack-o’-lantern sticker'), got.join());
    assert.match(await page.textContent('.season-prizes h3'), /6 of 15 stars/i);
  });
  await check('Next never sends a Little Driver into the knockout', async () => {
    const little = (on) =>
      page.evaluate((on) => {
        const { profiles, player } = window.__pocketRacers;
        profiles.setLittleDriver(profiles.current, on);
        if (on) window.__kept = { ...player.season };
        player.season = on ? { ...player.season, 'halloween-2026:riot': 1, 'halloween-2026:spectre': 1 } : window.__kept;
      }, on);
    await little(true);
    await win('lantern');
    assert.ok(await page.isHidden('#results-next'), 'only the knockout is left');
    await leave();
    await little(false);
    await win('lantern');
    assert.ok(await page.isVisible('#results-next'));
    await leave();
  });
  await check('the garage offers what was won and locks the rest', async () => {
    await page.click('#today-back');
    await page.click('#btn-garage');
    await page.click('#screen-garage [data-tab=pattern]');
    const locked = await page.$$eval('#screen-garage .to-win', (l) => l.map((b) => b.dataset.value).sort());
    assert.deepEqual(locked, ['cauldron', 'gingerbread', 'haunt', 'knit', 'snowman']);
    const look = () => page.evaluate(() => window.__pocketRacers.garage.custom(window.__pocketRacers.garage.selected));
    await page.click('.pics [data-value=haunt]');
    assert.notEqual((await look()).livery, 'haunt');
    await page.click('.stickers [data-value=lantern]');
    assert.ok(Object.values(await look()).includes('lantern'));
    await page.click('#garage-back');
  });
  await check('the ordinary track is itself again', async () => {
    await page.evaluate(() => {
      const G = window.__pocketRacers;
      G.startEvent(G.quickEvent({ track: 'autumn-woods', mode: 'race', laps: 1, difficulty: 'easy' }));
    });
    await page.waitForFunction(() => window.__pocketRacers.mode === 'driving');
    assert.ok(!(await page.evaluate(() => window.__pocketRacers.session.track.def.env.night)));
    await home(page);
  });
  await check('winter runs into January; stars and prizes survive a reload', async () => {
    await page.reload();
    await page.waitForFunction(() => window.__pocketRacers);
    await on('2027-01-06T20:00');
    assert.match(await page.textContent('#btn-season'), /Winter Lights0\/15/);
    await page.click('#btn-season');
    assert.equal(await page.textContent('#today-hint'), 'Last day');
    const w = await win('lagoon', 2);
    assert.deepEqual(w, { weather: 'snow', props: ['gift'], id: 'tropical-paradise-1' });
    await leave();
    const record = await page.evaluate(() => JSON.parse(localStorage.getItem('pocketracers.player@fox')).season);
    assert.deepEqual(record, { 'halloween-2026:lantern': 3, 'halloween-2026:jungle': 3, 'winter-2026:lagoon': 2 });
    await on('2027-01-07T08:00');
    assert.ok(await page.isHidden('#btn-season'));
  });
  await check('no console errors (season)', async () => assert.deepEqual(errors, []));
  await context.close();
}

// ------------------------------------------------- stamps and gold paint
if (section('stamps')) {
  const { context, page, errors } = await open({ width: 844, height: 390 }, '', 'low', {
    scale: 1,
    seed: { player: { xp: 3000, stamps: { 'zippy:star': 29, 'zippy:flag': 1 } }, garage: { owned: ['zippy', 'chomper'], selected: 'zippy' } },
  });
  const race = async (mode = 'race') => {
    await page.evaluate((mode) => {
      const G = window.__pocketRacers;
      G.startEvent(G.quickEvent({ track: 'sunny-valley', mode, laps: 1, difficulty: 'easy' }));
    }, mode);
    await page.waitForFunction(() => window.__pocketRacers.mode === 'driving');
  };
  /** Let these happen on the road, then draw a frame. */
  const happen = (...events) =>
    page.evaluate((events) => {
      const G = window.__pocketRacers;
      for (const e of events) G.session.emit({ points: 10, combo: 1, label: '', ...e });
      G.loop.render(1, 1 / 60, 1 / 60);
    }, events);
  const filled = () => page.$$eval('#hud-car .car-stamp', (l) => l.map((n) => [n.dataset.goal, n.classList.contains('done')]));
  await check('the drive shows three pictures that fill up', async () => {
    await race();
    assert.deepEqual(await filled(), [['star', false], ['jump', false], ['flag', false]]);
    await happen({ type: 'score', kind: 'star' });
    assert.deepEqual(await filled(), [['star', true], ['jump', false], ['flag', false]]);
    assert.ok(await page.$('.popup.stamped'));
    if (shots) await page.screenshot({ path: `${shots}/stamps-drive.png` });
  });
  await check('real driving fills them too', async () => {
    const stars = await page.evaluate(() => {
      const G = window.__pocketRacers;
      G.player.stamps['zippy:star'] = 0;
      G.loop.stop();
      for (let i = 0; i < 6000 && !G.race.results; i++) {
        G.loop.update(1 / 120);
        if (i % 600 === 0) G.loop.render(1, 1 / 60, 1 / 60);
      }
      G.loop.render(1, 1 / 60, 1 / 60);
      const n = G.player.stamps['zippy:star'];
      G.player.stamps['zippy:star'] = 30;
      G.loop.start();
      return n;
    });
    assert.ok(stars > 0, 'stars were picked up on the way');
  });
  await check('the third stamp turns the vehicle gold, chosen by picture', async () => {
    await race();
    const J = { type: 'score', kind: 'jump', airTime: 1 };
    await happen(J, J, J, { type: 'finish', place: 6 });
    await page.evaluate(() => {
      const G = window.__pocketRacers;
      const names = ['A', 'B', 'C', 'D', 'E', 'You'];
      G.race.results = { place: 6, total: 6, time: 90, bestLap: 44, standings: names.map((name, i) => ({ name, car: '', place: i + 1, time: 90 + i, player: name === 'You', eliminated: false })) };
      G.race.phase = 'finished';
      G.showResults();
    });
    assert.equal(await page.$$eval('#results-car .car-stamp.done', (l) => l.length), 3);
    await page.click('#results-events');
    for (let i = 0; i < 8 && !(await page.isVisible('.gold-pick')); i++) await page.click('#reward-ok');
    assert.ok(await page.isHidden('#reward-ok'), 'the two pictures are the buttons');
    if (shots) await page.screenshot({ path: `${shots}/stamps-gold.png` });
    await page.click('[data-gold=true]');
    while (await page.isVisible('#screen-reward')) await page.click('#reward-ok');
    assert.equal(await page.evaluate(() => window.__pocketRacers.car.finish ?? window.__pocketRacers.garage.custom('zippy').finish), 'gold');
  });
  await check('a gold vehicle has nothing left to fill; a borrowed one never does', async () => {
    await race();
    assert.ok(await page.isHidden('#hud-car'));
    await page.evaluate(() => {
      const G = window.__pocketRacers;
      G.startEvent({ ...G.quickEvent({ track: 'sunny-valley', mode: 'race', laps: 1, difficulty: 'easy' }), loaner: 'ghost-kei', forceLoaner: true });
    });
    await page.waitForFunction(() => window.__pocketRacers.mode === 'driving' && window.__pocketRacers.car.id === 'ghost-kei');
    assert.ok(await page.isHidden('#hud-car'));
    await happen({ type: 'nitro' }, { type: 'score', kind: 'star' });
    assert.ok(!(await page.evaluate(() => Object.keys(window.__pocketRacers.player.stamps).some((k) => k.startsWith('ghost-kei')))));
    await home(page);
  });
  await check('the garage: gold paint only where it was earned, and a colour takes it off', async () => {
    await page.click('#btn-garage');
    assert.ok(await page.$('.car-card.gold[data-id=zippy] .crown'));
    await page.click('#screen-garage [data-tab=paint]');
    const look = (id) => page.evaluate((id) => window.__pocketRacers.garage.custom(id), id);
    await page.click('[data-key=body] [data-value="#1d4ed8"]');
    assert.equal((await look('zippy')).finish, 'gloss');
    await page.click('[data-key=finish] [data-value=gold]');
    assert.equal((await look('zippy')).finish, 'gold');
    await page.evaluate(() => window.__pocketRacers.garageScreen.preview('chomper'));
    await page.click('[data-key=finish] [data-value=gold]');
    assert.notEqual((await look('chomper')).finish, 'gold', 'locked');
    await page.click('#garage-back');
  });
  await check('stamps survive a reload', async () => {
    await page.reload();
    await page.waitForFunction(() => window.__pocketRacers);
    assert.deepEqual(await page.evaluate(() => ({ ...window.__pocketRacers.player.stamps })), { 'zippy:star': 30, 'zippy:flag': 2, 'zippy:jump': 3 });
  });
  await check('no console errors (stamps)', async () => assert.deepEqual(errors, []));
  await context.close();
}

// ------------------------------------------------------ players + lock
if (section('players')) {
  // An older save (from before profiles) becomes 🦊's; 🐼 is added fresh.
  const context = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  await context.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('pocketracers.settings', JSON.stringify({ v: 1, data: { graphics: 'low', pictures: false } }));
    localStorage.setItem('pocketracers.progress', JSON.stringify({ v: 1, points: 5000 }));
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(base);
  await page.waitForFunction(() => window.__pocketRacers);
  const pts = () => page.evaluate(() => window.__pocketRacers.progress.points);
  await check('old progress goes to the first player only; one player opens on home', async () => {
    assert.deepEqual(await page.evaluate(() => window.__pocketRacers.profiles.list), ['fox']);
    assert.equal(await page.evaluate(() => window.__pocketRacers.mode), 'title');
    assert.equal(await pts(), 5000);
  });
  await check("a second player starts fresh; launch then asks who's playing", async () => {
    await page.click('#btn-profile');
    await page.click('#profile-row .add');
    const q = await page.textContent('#gate-q');
    const [a, b] = q.split('+').map(Number);
    for (const d of String(a + b)) await page.click(`#gate-keys [data-key="${d}"]`);
    await page.click('[data-profile=panda]');
    await page.click('[data-skill=little]');
    await page.waitForFunction(() => window.__pocketRacers.mode === 'title');
    assert.equal(await pts(), 0);
    await page.reload();
    await page.waitForFunction(() => window.__pocketRacers);
    assert.equal(await page.evaluate(() => window.__pocketRacers.mode), 'profiles');
    assert.deepEqual(await page.$$eval('#profile-row [data-profile]', (b) => b.map((x) => x.dataset.profile)), ['fox', 'panda']);
  });
  await check('each player has their own points and cars', async () => {
    await page.click('[data-profile=fox]');
    assert.equal(await pts(), 5000);
    await page.evaluate(() => window.__pocketRacers.garage.unlock('trailhound', window.__pocketRacers.progress));
    assert.ok((await pts()) < 5000);
    await page.click('#btn-profile');
    await page.click('[data-profile=panda]');
    assert.equal(await pts(), 0, 'panda untouched');
    assert.ok(!(await page.evaluate(() => window.__pocketRacers.garage.owns('trailhound'))));
    await page.click('#btn-profile');
    await page.click('[data-profile=fox]');
    assert.ok(await page.evaluate(() => window.__pocketRacers.garage.owns('trailhound')));
  });
  await check('a wrong answer keeps the grown-up panel locked', async () => {
    await page.click('#btn-grownup');
    const q = await page.textContent('#gate-q');
    const [a, b] = q.split('+').map(Number);
    const wrong = String(a + b + 1);
    for (const d of wrong) await page.click(`#gate-keys [data-key="${d}"]`);
    await page.waitForFunction(() => document.getElementById('screen-gate').hidden);
    assert.ok(await page.isHidden('#screen-grownup'));
  });
  await check('adding a player needs the lock and starts fresh', async () => {
    await page.click('#btn-profile');
    await page.click('#profile-row .add');
    assert.ok(await page.isVisible('#screen-gate'));
    const q = await page.textContent('#gate-q');
    const [a, b] = q.split('+').map(Number);
    for (const d of String(a + b)) await page.click(`#gate-keys [data-key="${d}"]`);
    await page.click('[data-profile=unicorn]');
    await page.click('[data-skill=little]');
    await page.waitForFunction(() => window.__pocketRacers.mode === 'title');
    assert.equal(await page.evaluate(() => window.__pocketRacers.profiles.current), 'unicorn');
    assert.equal(await pts(), 0);
    assert.equal(await page.textContent('#home-avatar'), '🦄');
  });
  await check('grown-ups can remove a player (two taps)', async () => {
    await grownup(page);
    await page.click('[data-remove=unicorn]');
    assert.ok(await page.evaluate(() => window.__pocketRacers.profiles.list.includes('unicorn')), 'first tap only asks');
    await page.click('[data-remove=unicorn]');
    assert.deepEqual(await page.evaluate(() => window.__pocketRacers.profiles.list), ['fox', 'panda']);
    assert.equal(await page.evaluate(() => localStorage.getItem('pocketracers.progress@unicorn')), null);
    await page.click('#grownup-done');
  });
  await check('no console errors (players)', async () => assert.deepEqual(errors, []));
  await context.close();
}

// --------------------------------------------------------- Little Driver
if (section('assist')) {
  const { context, page, errors } = await open({ width: 844, height: 390 });
  const next = () => page.evaluate(() => window.__pocketRacers.nextEvent().id);
  await check('Little Driver is on by default and skips knockout races in ▶ Play', async () => {
    // Finish everything but two races, so the knockout would be next.
    const before = ALL_EVENTS.map((e) => e.id).filter((id) => id !== 'knockout' && id !== 'frosty');
    await page.evaluate((ids) => {
      for (const id of ids) window.__pocketRacers.career.record(id, 3, 60);
    }, before);
    assert.equal(await page.evaluate(() => window.__pocketRacers.session.assist), true);
    assert.equal(await next(), 'frosty');
  });
  await check('grown-ups can turn Little Driver off per player', async () => {
    await grownup(page);
    await page.click('[data-little-driver=fox]');
    assert.equal(await page.getAttribute('[data-little-driver=fox]', 'aria-pressed'), 'false');
    await page.click('#grownup-done');
    assert.equal(await page.evaluate(() => window.__pocketRacers.session.assist), false);
    assert.equal(await next(), 'knockout');
  });
  await check('no console errors (Little Driver)', async () => assert.deepEqual(errors, []));
  await context.close();
}

// ------------------------------------------------------- badges + offline
if (section('badges')) {
  const { context, page, errors } = await open({ width: 844, height: 390 });
  await check('badges screen lists every badge with progress', async () => {
    await page.click('#btn-badges');
    await page.waitForSelector('#screen-badges:not([hidden])');
    const n = await page.$$eval('.badge-card', (c) => c.length);
    assert.ok(n >= 20, `${n} badges`);
    assert.equal(await page.$$eval('.badge-card.earned', (c) => c.length), 0);
    assert.equal(await page.locator('#sticker-book .sticker').count(), 32, 'sticker book has every animal');
    assert.equal(await page.locator('#sticker-book .sticker.got').count(), 0);
    await page.click('#badges-back');
    await page.waitForFunction(() => window.__pocketRacers.mode === 'title');
  });
  await check('a jump in free drive earns a badge, pays points and pops up', async () => {
    await drive(page);
    const before = await page.evaluate(() => window.__pocketRacers.progress.points);
    await page.evaluate(() => window.__pocketRacers.session.fun.onLand(0.8, 0, 0));
    await page.waitForSelector('.badge-pop');
    const after = await page.evaluate(() => ({ pts: window.__pocketRacers.progress.points, got: window.__pocketRacers.achievements.earned('jump') }));
    assert.ok(after.got);
    assert.ok(after.pts >= before + 150, `${before} -> ${after.pts}`);
    assert.match(await page.textContent('.badge-pop'), /Lift Off/);
  });
  await check('driving past a hidden animal finds it: points, sticker, badge', async () => {
    const before = await page.evaluate(() => window.__pocketRacers.progress.points);
    await page.evaluate(() => {
      const S = window.__pocketRacers.session;
      const a = S.fun.animals.find((x) => x.id === 'bunny');
      S.player.z = a.z - 12 / S.track.metresPerUnit;
      S.player.x = a.x * 0.8;
    });
    await page.waitForFunction(() => window.__pocketRacers.achievements.found('bunny'), null, { timeout: 5000 });
    const after = await page.evaluate(() => window.__pocketRacers.progress.points);
    assert.ok(after >= before + 500, `${before} -> ${after}`);
    assert.ok(await page.evaluate(() => window.__pocketRacers.achievements.earned('animal')));
  });
  await check('HONK button honks while driving', async () => {
    const t0 = await page.evaluate(() => window.__pocketRacers.session.lastHonk);
    await page.click('#btn-honk');
    const t1 = await page.evaluate(() => window.__pocketRacers.session.lastHonk);
    assert.ok(t1 > t0);
    await home(page);
    await page.click('#btn-badges');
    assert.equal(await page.locator('#sticker-book .sticker.got').count(), 1);
    assert.equal(await page.locator('#sticker-book .sticker.got[data-animal=bunny]').count(), 1);
    await page.click('#badges-back');
    await page.waitForFunction(() => window.__pocketRacers.mode === 'title');
    await drive(page);
  });
  await check('graphics settings offer Auto', async () => {
    await home(page);
    await grownup(page);
    assert.match(await page.textContent('#graphics-auto'), /Auto/);
  });
  await check('no console errors (badges)', async () => assert.deepEqual(errors, []));
  await context.close();
}
if (section('offline')) {
  const { context, page, errors } = await open({ width: 844, height: 390 }, '?sw');
  await check('installed game works offline', async () => {
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 15000 }).catch(() => page.reload());
    await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 15000 });
    await context.setOffline(true);
    await page.reload();
    await page.waitForFunction(() => window.__pocketRacers);
    await drive(page);
    await page.waitForTimeout(500);
    assert.ok((await state(page)).speed > 0);
    await context.setOffline(false);
  });
  await check('no console errors (offline)', async () => assert.deepEqual(errors, []));
  await context.close();
}

if (section('update')) {
  // A server whose service worker changes when we say so: a new release.
  let release = '';
  const front = http.createServer(async (req, res) => {
    const from = await fetch(new URL(req.url, base));
    let body = Buffer.from(await from.arrayBuffer());
    if (release && req.url.startsWith('/sw.js')) body = body.toString().replace(/VERSION = '\w+'/, `VERSION = '${release}'`);
    res.writeHead(from.status, { 'Content-Type': from.headers.get('content-type') || 'text/plain', 'Cache-Control': 'no-cache' }).end(body);
  });
  await new Promise((ready) => front.listen(0, ready));
  const { context, page, errors } = await open({ width: 844, height: 390 });
  const url = `http://localhost:${front.address().port}/?sw`;
  const shell = (name) => page.waitForFunction((n) => caches.keys().then((all) => all.some((k) => k.startsWith('pocketracers-shell-') && k.endsWith(n))), name, { timeout: 25000 });
  /** Marks the page, so a reload shows. */
  const mark = () => page.evaluate(() => (window.marked = true));
  const reloaded = () => page.waitForFunction(() => !window.marked && window.__pocketRacers, null, { timeout: 25000 });
  // A slow device, always busy drawing. Browsers look for a new version by
  // themselves only in a quiet moment, and here there is none.
  await page.addInitScript(() => {
    const burn = () => {
      for (const end = performance.now() + 60; performance.now() < end; );
      requestAnimationFrame(burn);
    };
    burn();
  });
  await page.goto(url);
  await page.waitForFunction(() => window.__pocketRacers && navigator.serviceWorker.controller, null, { timeout: 20000 });

  await check('an installed game finds a new version by itself, and starts it', async () => {
    release = 'second';
    await page.reload();
    await page.waitForFunction(() => window.__pocketRacers);
    await mark();
    await shell('second');
    await reloaded();
    assert.equal((await state(page)).mode, 'title');
  });
  await check('a new version waits for the end of the drive', async () => {
    release = 'third';
    await page.reload();
    await page.waitForFunction(() => window.__pocketRacers);
    await mark();
    await drive(page);
    await shell('third');
    await page.waitForTimeout(500);
    assert.ok(await page.evaluate(() => window.marked), 'the drive was cut off');
  });
  await check('and also starts while the game asks who is playing', async () => {
    release = 'fourth';
    await page.evaluate(() => localStorage.setItem('pocketracers.profiles', JSON.stringify({ v: 1, list: ['fox', 'panda'], current: 'fox' })));
    await page.goto(url);
    await page.waitForFunction(() => window.__pocketRacers?.mode === 'profiles');
    await mark();
    await shell('fourth');
    await reloaded();
  });
  await check('no console errors (update)', async () => assert.deepEqual(errors, []));
  await context.close();
  front.closeAllConnections();
  front.close();
}

// ----------------------------------------------------------- performance
if (section('garage')) {
  // Garage: browse, customise, unlock with earned points, drive the new vehicle.
  const { context, page, errors } = await open({ width: 844, height: 390 });
  await page.evaluate((k) => {
    localStorage.setItem(k, JSON.stringify({ v: 1, points: 2600 }));
  }, PLAYER('progress'));
  await page.reload();
  await page.waitForFunction(() => window.__pocketRacers);
  await check('garage opens on the selected vehicle', async () => {
    await page.click('#btn-garage');
    assert.equal(await page.evaluate(() => window.__pocketRacers.mode), 'garage');
    assert.equal(await page.textContent('#garage-name'), 'Zippy GT');
    assert.match(await page.textContent('#garage-bank'), /2,600/);
  });
  await check('arrows and cards preview other vehicles', async () => {
    await page.click('#garage-next');
    assert.notEqual(await page.textContent('#garage-name'), 'Zippy GT');
    assert.equal(await page.textContent('#garage-name'), await page.textContent('.car-card[data-id=zippy] + .car-card b'));
    await page.click('.car-card:has-text("Trailhound")');
    assert.equal(await page.textContent('#garage-name'), 'Trailhound');
    assert.match(await page.textContent('#garage-action'), /Unlock/);
  });
  await check('paint, rims and style change the preview and persist', async () => {
    await page.click('[data-tab=paint]');
    await page.click('.swatches[data-key=body] button[data-value="#ff006e"]');
    await page.click('[data-tab=wheels]');
    await page.click('.pics[data-key=rimStyle] button[data-value=star]');
    await page.click('.choices[data-key=ride] button[data-value=max]');
    const custom = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).custom.trailhound, PLAYER('garage'));
    assert.deepEqual(custom, { body: '#ff006e', rimStyle: 'star', ride: 'max' });
    assert.equal(await page.evaluate(() => window.__pocketRacers.renderer.carDef.paint.body), '#ff006e');
  });
  await check('unlock spends points; too expensive says "not yet" and shakes', async () => {
    await page.click('#garage-action');
    assert.match(await page.textContent('#garage-bank'), /600/);
    assert.match(await page.textContent('#garage-action'), /Use this car/);
    await page.click('[data-tab=cars]');
    await page.click('.car-card:has-text("Bolt R")');
    assert.match(await page.getAttribute('#garage-action', 'class'), /cant/);
    await page.click('#garage-action');
    assert.match(await page.getAttribute('#garage-action', 'class'), /shake/);
    assert.ok(!(await page.evaluate(() => window.__pocketRacers.garage.owns('bolt'))));
    await page.click('.car-card:has-text("Trailhound")');
  });
  await check('kit, neon and a performance upgrade', async () => {
    await page.click('[data-tab=parts]');
    await page.click('.pics[data-key=face] button[data-value=bullbar]');
    await page.click('.pics[data-key=topper] button[data-value=duck]');
    assert.equal(await page.getAttribute('.pics[data-key=topper] button[data-value=duck]', 'aria-pressed'), 'true');
    await page.click('[data-tab=lights]');
    await page.click('.swatches[data-key=neon] button[data-value="#8ac926"]');
    const custom = await page.evaluate(() => window.__pocketRacers.garage.custom('trailhound'));
    assert.deepEqual([custom.face, custom.topper, custom.neon], ['bullbar', 'duck', '#8ac926']);
    await page.click('[data-tab=tune]');
    const before = await page.evaluate(() => window.__pocketRacers.progress.points);
    await page.click('.tune-buy[data-upgrade=tyres]');
    const st = await page.evaluate(() => ({ up: window.__pocketRacers.garage.upgrades('trailhound'), pts: window.__pocketRacers.progress.points }));
    assert.equal(st.up.tyres, 1);
    assert.ok(st.pts < before);
    await page.click('[data-tab=cars]');
  });
  await check('random look: pattern, sticker and rims change; undo brings the old look back', async () => {
    const look = () => page.evaluate(() => window.__pocketRacers.garage.custom('trailhound'));
    const before = await look();
    await page.click('#garage-random');
    const a = await look();
    assert.ok(a.livery && a.livery !== 'clean', 'pattern');
    assert.ok(['stDoor', 'stRear', 'stHood', 'stRoof'].some((k) => a[k] && a[k] !== 'none'), 'sticker');
    assert.notEqual(a.rimStyle, before.rimStyle);
    await page.click('#garage-random');
    assert.notDeepEqual(await look(), a);
    await page.click('#garage-undo');
    await page.click('#garage-undo');
    assert.deepEqual(await look(), before);
    // Undo belongs to one vehicle: another one starts without a history.
    await page.click('#garage-next');
    assert.ok(await page.isDisabled('#garage-undo'));
    await page.click('#garage-prev');
    assert.deepEqual(await look(), before);
  });
  await check('✓ picks the vehicle and goes home; it drives', async () => {
    await page.click('#garage-action');
    await page.waitForFunction(() => window.__pocketRacers.mode === 'title');
    await drive(page);
    const car = await page.evaluate(() => ({ id: window.__pocketRacers.car.id, session: window.__pocketRacers.session.car.id }));
    assert.deepEqual(car, { id: 'trailhound', session: 'trailhound' });
    await page.waitForTimeout(600);
    assert.ok(await page.evaluate(() => window.__pocketRacers.session.player.speed > 0));
  });
  await check('selection survives a reload', async () => {
    await page.reload();
    await page.waitForFunction(() => window.__pocketRacers);
    assert.equal(await page.evaluate(() => window.__pocketRacers.car.id), 'trailhound');
    assert.match(await page.textContent('#title-car'), /Trailhound/);
  });
  await check('no console errors (garage)', async () => assert.deepEqual(errors, []));
  await context.close();
}

if (section('races')) {
  // Races: events list, countdown, AI opponents, finish, results, career save.
  const { context, page, errors } = await open({ width: 844, height: 390 });
  await check('grown-ups can open the full race list', async () => {
    await grownup(page);
    await page.click('#gu-races');
    assert.equal(await page.evaluate(() => window.__pocketRacers.mode), 'events');
    assert.equal(await page.locator('.event-card').count(), EVENTS.length);
    assert.ok((await page.locator('.event-card.locked').count()) >= 5);
    await page.click('#events-back');
  });
  await check('▶ Play starts the first race straight away, with 5 AI opponents', async () => {
    await page.click('#btn-races', { force: true }); // it gently pulses
    await page.waitForFunction(() => window.__pocketRacers.mode === 'driving');
    assert.equal(await page.evaluate(() => window.__pocketRacers.race && window.__pocketRacers.nextEvent().id), 'rookie');
    const st = await page.evaluate(() => ({ phase: window.__pocketRacers.race.phase, racers: window.__pocketRacers.session.racers.length }));
    assert.deepEqual(st, { phase: 'countdown', racers: 5 });
    await page.waitForFunction(() => window.__pocketRacers.race.phase === 'racing', null, { timeout: 8000 });
    await page.waitForTimeout(1500);
    const moving = await page.evaluate(() => window.__pocketRacers.session.racers.every((r) => r.p.speed > 2000));
    assert.ok(moving, 'AI cars are racing');
    assert.match(await page.textContent('#hud-pos'), /^\d\/6$/);
    assert.equal(await page.textContent('#hud-lap'), '1/3');
  });
  await check('finishing shows results, pays points and saves stars', async () => {
    const before = await page.evaluate(() => window.__pocketRacers.progress.points);
    await page.evaluate(() => (window.__pocketRacers.session.player.lap = 4));
    await page.waitForFunction(() => window.__pocketRacers.mode === 'results', null, { timeout: 8000 });
    assert.ok(await page.isVisible('#screen-results'));
    assert.equal(await page.locator('#results-standings li').count(), 6);
    const after = await page.evaluate(() => window.__pocketRacers.progress.points);
    assert.ok(after > before);
    const saved = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).events.rookie.stars, PLAYER('career'));
    assert.ok(saved >= 1);
    assert.ok(await page.isVisible('#results-next'), 'next race offered');
    assert.equal(await page.locator('#results-podium .step').count(), 3, 'podium with the top three');
    const place = await page.evaluate(() => window.__pocketRacers.race.results.place);
    if (place <= 3) {
      assert.equal(await page.textContent('#results-podium .me .who'), '🦊');
      assert.ok((await page.locator('#results-confetti i').count()) > 0, 'confetti for a podium finish');
    }
    assert.ok((await page.locator('#results-badges .badge-chip').count()) >= 1, 'badges shown inside the results');
  });
  await check('retry restarts the race; menu returns to free drive', async () => {
    await page.click('#results-retry');
    await rewards(page);
    await page.waitForFunction(() => window.__pocketRacers.mode === 'driving' && window.__pocketRacers.race?.phase === 'countdown');
    await page.click('#btn-pause');
    await page.click('#btn-menu');
    const st = await page.evaluate(() => ({ mode: window.__pocketRacers.mode, race: !!window.__pocketRacers.race, racers: window.__pocketRacers.session.racers.length }));
    assert.deepEqual(st, { mode: 'title', race: false, racers: 0 });
  });
  await check('no console errors (races)', async () => assert.deepEqual(errors, []));
  await context.close();
}

if (section('maps')) {
  // Maps: picture cards; every map loads and drives.
  const { context, page, errors } = await open({ width: 844, height: 390 });
  await check('every map card loads its map and drives', async () => {
    const all = await page.$$eval('.map-card', (c) => c.map((b) => b.dataset.map));
    assert.deepEqual(all, ['island', 'bigland', 'sunny-valley', 'desert-canyon', 'snowy-peaks', 'night-city', 'tropical-coast', 'autumn-woods', 'candy-land', 'dino-valley', 'moon-base']);
    const ids = all.filter((id) => id !== 'island' && id !== 'bigland'); // race maps (open worlds are checked below)
    for (const id of ids) {
      await drive(page, id);
      await page.waitForTimeout(700);
      assert.equal(await page.evaluate(() => window.__pocketRacers.trackId), id);
      assert.ok(await page.evaluate(() => window.__pocketRacers.session.player.speed > 1000), `${id} drives`);
      await home(page);
    }
  });
  await check('the island: drive anywhere, then home leaves it', async () => {
    await drive(page, 'island');
    await page.waitForTimeout(900);
    const st = await page.evaluate(() => ({ world: window.__pocketRacers.worldMode, speed: window.__pocketRacers.free.player.speed }));
    assert.ok(st.world, 'in the open world');
    assert.ok(st.speed > 1000, `drives (${st.speed})`);
    // The island map: small map shows, tapping opens the big one (driving
    // stops), the house button drives home and closes it.
    assert.ok(await page.isVisible('#minimap'));
    assert.ok(!(await page.isVisible('#hud-lap')), 'no laps on the island');
    assert.ok(await page.evaluate(() => window.__pocketRacers.explore.percent >= 1), 'map uncovered near the start');
    // A flag race starts just ahead of the start: gates pill and an arrow.
    await page.waitForFunction(() => window.__pocketRacers.free.flag.race, null, { timeout: 5000 });
    assert.ok(await page.isVisible('#hud-flag'), 'flag race pill');
    assert.match(await page.textContent('#hud-flag'), /\d+\/\d+/);
    assert.ok(await page.isVisible('#road-arrow'), 'arrow to the next gate');
    await page.tap('#minimap');
    assert.ok(await page.isVisible('#world-map'));
    assert.match(await page.textContent('#world-map-pct'), /^\d+%$/);
    const z0 = await page.evaluate(() => window.__pocketRacers.free.player.z);
    await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => window.__pocketRacers.free.player.z), z0, 'paused while the map is open');
    await page.tap('#btn-go-home');
    assert.ok(!(await page.isVisible('#world-map')));
    assert.equal(await page.evaluate(() => window.__pocketRacers.free.flag.race), null, 'going home ends the race');
    await page.waitForSelector('#hud-flag', { state: 'hidden', timeout: 1000 });
    await home(page);
    assert.ok(!(await page.isVisible('#minimap')));
    assert.equal(await page.evaluate(() => window.__pocketRacers.worldMode), false);
    await drive(page, 'tropical-coast');
    await home(page);
  });
  await check('Big Land: endless roads, distance from home, map', async () => {
    await drive(page, 'bigland');
    await page.waitForTimeout(1500);
    const st = await page.evaluate(() => ({ world: window.__pocketRacers.worldMode, endless: window.__pocketRacers.free.world.endless, speed: window.__pocketRacers.free.player.speed }));
    assert.ok(st.world && st.endless, 'in Big Land');
    assert.ok(st.speed > 1000, `drives (${st.speed})`);
    assert.ok(await page.isVisible('#hud-far'), 'distance pill');
    assert.match(await page.textContent('#hud-far'), /\d+\.\d km/);
    assert.ok(await page.isVisible('#minimap'));
    await page.tap('#minimap');
    assert.match(await page.textContent('#world-map-pct'), /^\d+\.\d km$/);
    await page.tap('#btn-go-home');
    await home(page);
    assert.ok(!(await page.isVisible('#hud-far')));
    assert.equal(await page.evaluate(() => window.__pocketRacers.worldMode), false);
  });
  await check('chosen map is remembered', async () => {
    await page.reload();
    await page.waitForFunction(() => window.__pocketRacers);
    assert.equal(await page.evaluate(() => window.__pocketRacers.trackId), 'tropical-coast');
    await page.click('#btn-drive');
    assert.equal(await page.getAttribute('.map-card[aria-current="true"]', 'data-map'), 'tropical-coast');
  });
  await check('no console errors (maps)', async () => assert.deepEqual(errors, []));
  await context.close();
}

if (section('perf')) {
  const { context, page, cdp } = await open({ width: 844, height: 390 }, '', 'high');
  await drive(page);
  // Time only our render() call (headless Chromium rasterises in software,
  // so wall-clock frame time says little about a phone's GPU canvas).
  const measure = () =>
    page.evaluate(async () => {
      const g = window.__pocketRacers;
      let total = 0;
      let n = 0;
      for (let i = 0; i < 20; i++) {
        const t0 = performance.now();
        g.renderer.render(g.session, 1, 1 / 60);
        total += performance.now() - t0;
        n++;
        await new Promise((r) => setTimeout(r, 0));
      }
      return total / n;
    });
  const plain = await measure();
  results.push(`  info High preset render() submit time: ${plain.toFixed(2)} ms (headless, software raster; device FPS must be measured on a phone)`);
  void cdp;
  await context.close();
}

await finish();
