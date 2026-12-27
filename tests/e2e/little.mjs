// End-to-end tests of what small children get: picture screens and the voice.
// Unlike the other files these play with the settings a new player has.
//
//   node tests/e2e/little.mjs [screenshotDir]     (E2E=kid runs only those sections)

import assert from 'node:assert/strict';
import { base, browser, check, finish, open, section, shots } from './harness.mjs';

const PHONE = { width: 844, height: 390 };
const SEED = { player: { xp: 3000, feats: { lesson: 1 }, stamps: { 'zippy:star': 12 } }, progress: { points: 9000 }, garage: { owned: ['zippy', 'chomper'], selected: 'zippy' } };
const mode = (page, m) => page.waitForFunction((m) => window.__pocketRacers.mode === m, m, { timeout: 40000 });
const shot = async (page, name) => shots && (await page.screenshot({ path: `${shots}/little-${name}.png` }));

/** Every word on the screen: visible text with at least two letters in a row. */
const words = (page) =>
  page.evaluate(() => {
    const out = [];
    const walk = document.createTreeWalker(document.getElementById('app'), NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const n = walk.currentNode;
      if (!/[a-z]{2}/i.test(n.data)) continue;
      const e = n.parentElement;
      const s = getComputedStyle(e);
      if (e.closest('svg') || !e.getClientRects().length || s.visibility === 'hidden' || s.fontSize === '0px' || !e.checkVisibility({ opacityProperty: true })) continue;
      out.push(n.data.trim());
    }
    return out;
  });

/** End the race being driven in `place`. */
const cross = (page, place) =>
  page.evaluate((place) => {
    const G = window.__pocketRacers;
    const who = Array.from({ length: 6 }, (_, i) => (i + 1 === place ? 'You' : `R${i}`));
    G.race.results = { place, total: 6, time: 90, bestLap: 44, standings: who.map((name, i) => ({ name, car: '', place: i + 1, time: 90 + i, player: name === 'You', eliminated: false })) };
    G.race.phase = 'finished';
    G.showResults();
  }, place);

// -------------------------------------------------- picture screens + voice
if (section('kid')) {
  const { context, page, errors } = await open(PHONE, '', 'low', { scale: 1, seed: SEED, pictures: true });
  const said = () => page.evaluate(() => window.__pocketRacers.audio.voice.said);
  await check('the home screen is pictures: no word to read', async () => {
    assert.ok(await page.isVisible('#kid-play'));
    assert.ok(await page.isHidden('#screen-title'));
    assert.deepEqual(await words(page), []);
    const size = await page.$eval('#kid-play', (b) => b.getBoundingClientRect().width);
    assert.ok(size > 150, `Play is ${size} px wide`);
    await shot(page, 'home');
  });
  await check('nothing overlaps or leaves the screen, also on a small phone', async () => {
    for (const viewport of [PHONE, { width: 667, height: 375 }, { width: 568, height: 320 }, { width: 1180, height: 820 }]) {
      await page.setViewportSize(viewport);
      const bad = await page.evaluate(() => {
        const list = [...document.querySelectorAll('#screen-kid button')].map((b) => ({ id: b.id || b.dataset.kid, r: b.getBoundingClientRect() }));
        const out = list.filter(({ r }) => r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight).map((x) => x.id);
        list.forEach((a, i) => list.slice(i + 1).forEach((b) => a.r.left < b.r.right && b.r.left < a.r.right && a.r.top < b.r.bottom && b.r.top < a.r.bottom && out.push(`${a.id}/${b.id}`)));
        return out;
      });
      assert.deepEqual(bad, [], JSON.stringify(viewport));
    }
    await page.setViewportSize(PHONE);
  });
  await check('Play starts a race a small child can follow, counted down out loud', async () => {
    await page.click('#kid-play');
    await mode(page, 'driving');
    assert.ok(['race', 'rival', 'smash', 'stunt'].includes(await page.evaluate(() => window.__pocketRacers.raceEvent.mode)));
    await page.waitForFunction(() => /^(Three|Two|One|Go)!$/.test(window.__pocketRacers.audio.voice.said));
    await page.evaluate(() => {
      const G = window.__pocketRacers;
      for (let i = 0; i < 900; i++) G.loop.update(1 / 120);
    });
    await page.waitForTimeout(1200);
    const left = (await words(page)).filter((w) => w !== 'GO!');
    assert.deepEqual(left, []);
    await shot(page, 'race');
  });
  await check('pause: three round buttons, no words', async () => {
    await page.click('#btn-pause');
    assert.deepEqual((await words(page)).filter((w) => w !== 'GO!'), []);
    await shot(page, 'pause');
    await page.click('#btn-resume');
  });
  await check('even last place gets a star, praise and one big button onward', async () => {
    const before = await page.evaluate(() => window.__pocketRacers.raceEvent.id);
    await cross(page, 6);
    assert.equal(await page.$$eval('#kid-stars .on', (l) => l.length), 1);
    assert.deepEqual(await words(page), []);
    assert.ok(['You did it!', 'Great driving!', 'That was fun!'].includes(await said()));
    await page.waitForTimeout(900);
    await shot(page, 'results');
    await page.click('#kid-next');
    while (await page.isVisible('#reward-ok')) await page.click('#reward-ok');
    await mode(page, 'driving');
    assert.notEqual(await page.evaluate(() => window.__pocketRacers.raceEvent.id), before);
  });
  await check('winning says so; prizes are pictures; a bare level-up is skipped', async () => {
    await cross(page, 1);
    assert.equal(await page.$$eval('#kid-stars .on', (l) => l.length), 3);
    await page.evaluate(() => {
      const list = window.__pocketRacers.campaign.pending;
      list.length = 0;
      list.push({ kind: 'level', level: 9, credits: 10, tracks: [] }, { kind: 'vehicle', id: 'chomper' });
    });
    await page.click('#kid-home');
    assert.ok(await page.isVisible('#reward-pic.vehicle'));
    assert.deepEqual(await words(page), []);
    await shot(page, 'prize');
    await page.click('#reward-ok');
    await mode(page, 'title');
    assert.ok(await page.isHidden('#screen-reward'));
  });
  await check('the garage shows what can be driven, and names it', async () => {
    await page.click('[data-kid=cars]');
    await mode(page, 'garage');
    assert.deepEqual(await words(page), []);
    const cards = await page.$$eval('.car-card', (l) => l.map((c) => [c.dataset.id, !!c.querySelector('.gift')]));
    assert.ok(cards.some(([id, gift]) => id === 'chomper' && !gift));
    assert.ok(cards.length < 175 && cards.some(([, gift]) => gift), 'and what can be had now, as a gift');
    await page.click('.car-card[data-id=chomper]');
    assert.equal(await said(), 'Monster truck!');
    await shot(page, 'garage');
    const [gift] = cards.find(([, g]) => g);
    await page.click(`.car-card[data-id="${gift}"]`);
    await page.click('#garage-action');
    assert.ok(await page.evaluate((id) => window.__pocketRacers.garage.owns(id), gift));
    for (const tab of ['paint', 'pattern', 'wheels', 'parts']) {
      await page.click(`#garage-tabs [data-tab=${tab}]`);
      assert.deepEqual((await words(page)).filter((w) => !/^\d+$/.test(w)), [], tab);
    }
    await page.click('#garage-action');
    await mode(page, 'title');
    assert.equal(await page.evaluate(() => window.__pocketRacers.car.id), gift);
  });
  await check('exploring: places as pictures', async () => {
    await page.click('[data-kid=explore]');
    assert.deepEqual(await words(page), []);
    await page.click('[data-map=island]');
    await mode(page, 'driving');
    assert.deepEqual(await words(page), []);
    await page.evaluate(() => window.__pocketRacers.toTitle());
  });
  await check('every spoken line plays in the browser', async () => {
    const short = await page.evaluate(async () => {
      const { LINES } = await import('./src/data/voice.js');
      const v = window.__pocketRacers.audio.voice;
      const out = [];
      for (const line of LINES) {
        const clip = await v.clip(line);
        if (!clip || clip.duration < 0.4 || clip.duration > 3) out.push([line, clip?.duration]);
      }
      return out;
    });
    assert.deepEqual(short, []);
  });
  await check('a grown-up can have the full menus back, and the voice off', async () => {
    await page.evaluate(() => window.__pocketRacers.go('grownup'));
    await page.click('[data-setting=pictures]');
    await page.$eval('[data-setting=voiceVolume]', (r) => {
      r.value = '0';
      r.dispatchEvent(new Event('input'));
    });
    await page.click('#grownup-done');
    assert.ok(await page.isVisible('#btn-worlds'));
    assert.ok(await page.isHidden('#screen-kid'));
    assert.equal(await page.evaluate(() => window.__pocketRacers.audio.voice.say('hello')), false);
  });
  await check('bigger players never get picture screens', async () => {
    await page.evaluate(() => {
      const G = window.__pocketRacers;
      G.go('grownup');
    });
    await page.click('[data-setting=pictures]');
    await page.click('[data-little-driver=fox]');
    await page.click('#grownup-done');
    assert.ok(await page.isVisible('#btn-worlds'));
    assert.equal(await page.evaluate(() => window.__pocketRacers.audio.voice.on), false);
  });
  await check('no console errors (kid)', async () => assert.deepEqual(errors, []));
  await context.close();
}

// ------------------------------------------------------------------ rescue
if (section('rescue')) {
  const { context, page, errors } = await open(PHONE, '', 'low', { scale: 1, seed: SEED, pictures: true });
  const said = () => page.evaluate(() => window.__pocketRacers.audio.voice.said);
  await check('five rescue vehicles to pick from, by picture', async () => {
    await page.evaluate(() => (Element.prototype.requestFullscreen = () => Promise.reject(new Error('not now')))); // the window can't be resized then
    await page.tap('[data-kid=rescue]');
    await mode(page, 'rescue');
    assert.match(await said(), /help/);
    assert.deepEqual(await words(page), []);
    for (const viewport of [{ width: 568, height: 320 }, { width: 1180, height: 820 }, PHONE]) {
      await page.setViewportSize(viewport);
      const boxes = await page.$$eval('#screen-rescue button', (list) => list.map((b) => b.getBoundingClientRect().toJSON()));
      assert.equal(boxes.length, 6);
      boxes.forEach((a, i) => {
        assert.ok(a.left >= 0 && a.top >= 0 && a.right <= viewport.width && a.bottom <= viewport.height, `button ${i} is on the screen`);
        for (const b of boxes.slice(i + 1)) assert.ok(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top, 'none overlap');
      });
    }
  });
  await check('the big button puts the fire out', async () => {
    await page.tap('[data-rescue=firetruck]');
    await mode(page, 'driving');
    assert.equal(await page.evaluate(() => window.__pocketRacers.car.id), 'firetruck');
    assert.deepEqual(await words(page), []);
    // Drive up to it without drawing, then press for real.
    await page.evaluate(() => {
      const { race } = window.__pocketRacers;
      const input = { steer: 0, analog: true, throttle: 1, brake: 0, nitro: false };
      for (let i = 0; i < 120 * 40 && race.view.at !== 'work'; i++) race.step(1 / 120, input);
    });
    await page.waitForFunction(() => document.querySelector('.ctl-nitro.job.do'));
    const before = await page.evaluate(() => window.__pocketRacers.race.view.left);
    for (let i = 0; i < 3; i++) await page.locator('.ctl-nitro').tap({ force: true });
    await page.waitForFunction((v) => window.__pocketRacers.race.view.left < v - 0.05 || window.__pocketRacers.race.view.at !== 'work', before);
    assert.ok((await page.evaluate(() => window.__pocketRacers.race.presses)) > 0, 'the press counted');
    await shot(page, 'rescue-fire');
  });
  await check('every rescue ends with three stars, and the next is one tap away', async () => {
    const ids = await page.evaluate(() => {
      const list = [...document.querySelectorAll('[data-rescue]')].map((b) => b.dataset.rescue);
      return [...list.slice(1), list[0]];
    });
    const have = () => page.evaluate(() => window.__pocketRacers.progress.points);
    for (const id of ids) {
      const credits = await have();
      if (id !== ids[0]) {
        await page.tap(`[data-rescue=${id}]`);
        await mode(page, 'driving');
      }
      await page.evaluate(() => {
        const { race } = window.__pocketRacers;
        for (let i = 0; i < 120 * 200 && !race.results; i++) race.step(1 / 120, { steer: 0, analog: true, throttle: 1, brake: 0, nitro: i % 30 < 8 });
      });
      await mode(page, 'results');
      assert.equal(await page.locator('#kid-stars .on').count(), 3);
      assert.deepEqual(await words(page), []);
      assert.ok((await have()) > credits, 'it pays');
      if (id === 'scoop') await shot(page, 'rescue-done');
      await page.evaluate(() => (window.__pocketRacers.campaign.pending.length = 0));
      await page.tap('#kid-next');
      await mode(page, 'rescue');
    }
    await page.tap('#rescue-back');
    await mode(page, 'title');
    assert.equal(await page.evaluate(() => window.__pocketRacers.car.id), 'zippy', 'back in the own car');
  });
  await check('no errors', () => assert.deepEqual(errors, []));
  await context.close();
}

// ------------------------------------------------------------------ bedtime
if (section('bedtime')) {
  const { context, page, errors } = await open(PHONE, '', 'low', { scale: 1, seed: SEED, pictures: true });
  const G = (f, a) => page.evaluate(f, a);
  const said = () => G(() => window.__pocketRacers.audio.voice.said);
  /** As if this much had been played today. */
  const played = (s, dusk = 0) =>
    G(
      ([s, dusk]) => {
        const G = window.__pocketRacers;
        G.bedtime.roll();
        Object.assign(G.player.rest, { played: s, dusk });
      },
      [s, dusk],
    );
  const pass = (seconds) =>
    G((n) => {
      for (let i = 0; i < n * 4; i++) window.__pocketRacers.passTime(0.25);
    }, seconds);
  const dark = () => G(() => window.__pocketRacers.renderer.dusk);
  const sum = async () => {
    const [a, b] = (await page.textContent('#gate-q')).split('+').map(Number);
    for (const d of String(a + b)) await page.tap(`#gate-keys [data-key="${d}"]`);
  };
  await check('play time counts while driving, not while paused', async () => {
    await page.tap('[data-kid=explore]');
    await page.tap('[data-map=sunny-valley]');
    await mode(page, 'driving');
    await pass(60);
    const t = await G(() => window.__pocketRacers.player.rest.played);
    assert.ok(t >= 60 && t < 120, String(t));
    await page.tap('#btn-pause');
    const at = await G(() => window.__pocketRacers.player.rest.played);
    await pass(60);
    assert.equal(await G(() => window.__pocketRacers.player.rest.played), at);
    await page.tap('#btn-resume');
    await mode(page, 'driving');
  });
  await check('after an hour the sky darkens over the drive', async () => {
    await played(3599);
    assert.equal(await dark(), 0);
    await pass(2);
    assert.match(await said(), /dark/);
    await pass(40);
    const k = await dark();
    assert.ok(k > 0.4 && k < 0.7, String(k));
    await shot(page, 'bed-dusk');
    await pass(55);
    assert.equal(await dark(), 1);
    await page.waitForTimeout(200);
    await shot(page, 'bed-night');
  });
  await check('then it is time to go home, and the car sleeps', async () => {
    const line = await G(() => {
      const G = window.__pocketRacers;
      for (let i = 0; i < 400 && !/home/.test(G.audio.voice.said); i++) G.passTime(0.25);
      return G.audio.voice.said;
    });
    assert.match(line, /go home/);
    await mode(page, 'sleep');
    assert.ok(await page.isVisible('#screen-sleep'));
    assert.match(await said(), /Good night/);
    assert.equal(await G(() => window.__pocketRacers.audio.song), 'lullaby');
    assert.equal(await G(() => window.__pocketRacers.renderer.asleep), true);
    assert.deepEqual(await words(page), []);
    await page.waitForFunction(() => getComputedStyle(document.getElementById('dozing')).opacity === '0');
    await page.waitForTimeout(2500);
    await shot(page, 'bed-sleep');
    await page.touchscreen.tap(400, 200);
    await page.waitForFunction(() => window.__pocketRacers.renderer.nap.poke > 0);
    assert.equal(await G(() => window.__pocketRacers.mode), 'sleep');
  });
  await check('no way around it: every start leads back to bed, also after a restart', async () => {
    for (const f of ['startRoam("sunny-valley")', 'startRescue("firetruck")', 'startEvent(window.__pocketRacers.nextEvent())', 'go("garage")', 'go("maps")', 'toTitle()']) {
      await G((f) => new Function(`return window.__pocketRacers.${f}`)(), f);
      assert.equal(await G(() => window.__pocketRacers.mode), 'sleep', f);
    }
    await page.reload();
    await page.waitForFunction(() => window.__pocketRacers);
    assert.equal(await G(() => window.__pocketRacers.mode), 'sleep');
  });
  await check('the settings say how long was played', async () => {
    await page.tap('#sleep-grownup');
    await sum();
    await mode(page, 'grownup');
    assert.match(await page.textContent('#rest-text'), /6\d min \(asleep\)/);
    assert.equal(await page.getAttribute('[data-setting=sleepAfter] [data-value="60"]', 'aria-pressed'), 'true');
    await page.$eval('#rest-text', (n) => n.scrollIntoView({ block: 'center' }));
    await shot(page, 'bed-settings');
    await page.click('#grownup-done');
    await mode(page, 'sleep');
  });
  await check('a grown-up can wake the car up: another full hour', async () => {
    await page.tap('#sleep-wake');
    await page.tap('#gate-cancel');
    assert.equal(await G(() => window.__pocketRacers.mode), 'sleep');
    await page.tap('#sleep-wake');
    await sum();
    await mode(page, 'title');
    assert.match(await said(), /morning/);
    assert.ok((await G(() => window.__pocketRacers.player.rest.played)) < 5);
    await page.waitForFunction(() => window.__pocketRacers.renderer.dusk === 0);
    assert.equal(await G(() => window.__pocketRacers.renderer.asleep), false);
  });
  await check('the last race may be finished', async () => {
    await G(() => window.__pocketRacers.startEvent(window.__pocketRacers.nextEvent()));
    await mode(page, 'driving');
    await played(3600, 100);
    await cross(page, 1);
    await mode(page, 'results');
    await page.tap('#kid-next');
    while (await page.isVisible('#screen-reward')) {
      await page.locator('#screen-reward button:visible').first().click({ force: true });
      await page.waitForTimeout(150);
    }
    await mode(page, 'sleep');
  });
  await check('in the morning it is awake again', async () => {
    await G(() => {
      const { bedtime } = window.__pocketRacers;
      bedtime.now = () => Date.now() + 24 * 3600e3;
      for (let i = 0; i < 30; i++) window.__pocketRacers.passTime(0.25);
    });
    await mode(page, 'title');
    assert.match(await said(), /morning/);
    assert.ok(await page.isVisible('#kid-play'));
  });
  await check('older drivers have no bedtime', async () => {
    await G(() => {
      const G = window.__pocketRacers;
      G.profiles.setLittleDriver('fox', false);
      Object.assign(G.player.rest, { played: 9000, dusk: 500 });
      G.toTitle();
    });
    assert.equal(await G(() => window.__pocketRacers.mode), 'title');
    await pass(5);
    assert.equal(await dark(), 0);
  });
  await check('no errors', () => assert.deepEqual(errors, []));
  await context.close();
}

// ---------------------------------------------------- brand new, and the wash
if (section('wash')) {
  const { context, page, errors } = await open(PHONE, '', 'low', { scale: 1, seed: { ...SEED, player: { ...SEED.player, mud: { zippy: 40 } } }, pictures: true });
  const G = (f, a) => page.evaluate(f, a);
  await check('driving makes the car dirty, more so beside the road', async () => {
    const mud = await G(() => {
      const G = window.__pocketRacers;
      return G.player.mud.zippy;
    });
    assert.equal(mud, 40);
    assert.ok(Math.abs((await G(() => window.__pocketRacers.renderer.mudLevel)) - 0.4) < 0.01, 'also in the showroom');
    await page.tap('[data-kid=explore]');
    await page.tap('[data-map=sunny-valley]');
    await mode(page, 'driving');
    const drive = (seconds, x) =>
      G(
        ([seconds, x]) => {
          const G = window.__pocketRacers;
          const before = G.player.mud.zippy;
          for (let i = 0; i < seconds * 120; i++) {
            if (x) G.session.player.x = x;
            G.loop.update(1 / 120);
          }
          return G.player.mud.zippy - before;
        },
        [seconds, x],
      );
    const road = await drive(10, 0.01);
    const grass = await drive(10, 1.3);
    assert.ok(road > 1 && road < 12, `${road} on the road`);
    assert.ok(grass > road * 1.5, `${grass} on the grass`);
    await G(() => window.__pocketRacers.toTitle());
  });
  await check('a finger rubs the mud off, and then it shines', async () => {
    const credits = await G(() => window.__pocketRacers.progress.points);
    await page.tap('[data-kid=wash]');
    await mode(page, 'wash');
    assert.match(await G(() => window.__pocketRacers.audio.voice.said), /mud|dirty|bath|wash/i);
    assert.deepEqual(await words(page), []);
    await page.waitForFunction(() => window.__pocketRacers.renderer.mudLevel >= 0.85);
    await shot(page, 'wash-mud');
    const cdp = await context.newCDPSession(page);
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x: x * PHONE.width, y: y * PHONE.height }] });
    await touch('touchStart', 0.5, 0.5);
    for (let k = 0; k < 900 && (await page.isHidden('#wash-next')); k++) {
      await touch('touchMove', 0.5 + 0.18 * Math.sin(k * 0.5), 0.52 + 0.17 * Math.sin(k * 0.13));
      if (k === 20) await shot(page, 'wash-rub');
    }
    await touch('touchEnd');
    assert.ok(await page.isVisible('#wash-next'), 'it gets clean');
    assert.match(await G(() => window.__pocketRacers.audio.voice.said), /clean|shiny/i);
    assert.equal(await G(() => window.__pocketRacers.player.mud.zippy), undefined);
    assert.equal(await G(() => window.__pocketRacers.renderer.mudLevel), 0);
    assert.ok((await G(() => window.__pocketRacers.progress.points)) > credits);
    await shot(page, 'wash-clean');
  });
  await check('then another vehicle, or home in the own one', async () => {
    await page.tap('#wash-next');
    assert.notEqual(await G(() => window.__pocketRacers.renderer.carDef.id), 'zippy');
    await page.waitForFunction(() => window.__pocketRacers.renderer.mudLevel >= 0.85);
    await page.tap('#wash-home');
    await mode(page, 'title');
    assert.equal(await G(() => window.__pocketRacers.renderer.carDef.id), 'zippy');
    assert.equal(await G(() => window.__pocketRacers.renderer.mudLevel), 0, 'still clean');
  });
  await check('no errors', () => assert.deepEqual(errors, []));
  await context.close();

  // A new phone, nothing set: from the first tap to the picture home.
  const fresh = await browser.newContext({ viewport: PHONE, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  const p = await fresh.newPage();
  await p.goto(base);
  await p.waitForFunction(() => window.__pocketRacers);
  await check('a new little player ends up on the picture home', async () => {
    await p.evaluate(() => Object.assign(window.__pocketRacers.settings, { graphics: 'low' }));
    await p.tap('#btn-races');
    await mode(p, 'driving');
    await p.tap('#lesson-skip');
    await p.tap('[data-profile=frog]');
    await p.tap('[data-skill=little]');
    await mode(p, 'title');
    assert.ok(await p.isVisible('#kid-play'));
    assert.equal(await p.evaluate(() => window.__pocketRacers.audio.voice.on), true);
    assert.equal(await p.evaluate(() => window.__pocketRacers.progress.points), 0, 'no trophy for the cars that come with the game');
  });
  await fresh.close();
}

await finish();
