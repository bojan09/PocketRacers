// End-to-end tests of the content in the real, running game: every world and
// layout, every mode played to its results, every vehicle drawn, saves and
// true offline play. Sections run on their own or in parallel processes:
//
//   E2E=worlds-a,worlds-b node tests/e2e/content.mjs

import assert from 'node:assert/strict';
import { WORLDS, tracksOf } from '../../src/data/worlds/index.js';
import { MODES, isChallenge } from '../../src/data/modes.js';
import { ORIGINALS, VEHICLES } from '../../src/data/vehicles.js';
import { base, check, finish, open, results, rewards, section, server } from './harness.mjs';

const NEW_VEHICLES = VEHICLES.filter((v) => !ORIGINALS.includes(v));
const PHONE = { width: 844, height: 390 };
const veteran = { player: { xp: 200000 }, progress: { points: 500000 } }; // everything open by level

/** Drive with a simple autopilot, faster than real time, until `until`. */
const drive = (page, seconds, nitro = false) =>
  page.evaluate(
    ([seconds, nitro]) => {
      const G = window.__pocketRacers;
      const S = G.session;
      G.loop.stop();
      for (let i = 0; i < seconds * 120 && G.race?.phase !== 'finished'; i++) {
        const P = S.player;
        const seg = S.track.segAt(P.z, P.route);
        const input = { steer: Math.max(-1, Math.min(1, -P.x * 1.5 + (seg.curve || 0) * 0.12)), analog: true, throttle: 1, brake: 0, nitro: nitro || i % 400 > 200 };
        if (G.raceEvent?.mode === 'drift' && Math.abs(seg.curve || 0) > 1.5) {
          // Into the bend, with a tap of the brake to let go.
          input.steer = Math.sign(seg.curve) * (Math.abs(P.x) > 0.7 && P.x * seg.curve > 0 ? -0.3 : 1);
          input.brake = i % 150 < 14 ? 1 : 0;
        }
        // Through the game's own update, so recordings and counters run too.
        G.input.read = () => input;
        G.loop.update(1 / 120);
        if (S.events.length > 60) S.events.splice(0, 30);
      }
      delete G.input.read;
      G.loop.start();
      return { phase: G.race?.phase, clock: G.race?.clock, status: G.race?.status, z: S.player.z, speed: S.player.speed };
    },
    [seconds, nitro],
  );
const mode = (page) => page.evaluate(() => window.__pocketRacers.mode);
const until = (page, m, timeout = 20000) => page.waitForFunction((m) => window.__pocketRacers.mode === m, m, { timeout });

/** Home > Worlds > world > Quick race > layout > mode > Start. */
async function quickRace(page, world, track, m) {
  if ((await mode(page)) === 'title') await page.click('#btn-worlds');
  await page.click(`[data-world="${world}"]`);
  await page.click('#world-info .seg >> text=Quick race');
  await page.click(`.layout[data-track="${track}"]`);
  await page.click(`.modes >> text="${m === 'roam' ? 'Free roam' : MODES[m].name.replace(/ (Challenge|Rush|Battle)$/, '')}"`);
  if (m !== 'roam' && MODES[m].laps) await page.click(`.seg.laps >> text="${m === 'elimination' ? 2 : 1}"`);
  await page.click('#quick-start');
  await until(page, 'driving');
}

async function leave(page) {
  await page.click('#btn-pause');
  await page.click('#btn-menu');
  await page.waitForFunction(() => window.__pocketRacers.mode !== 'paused');
  await rewards(page);
}

/** Is there a real picture on the canvas (not one flat colour)? */
const colours = (page) =>
  page.evaluate(() => {
    const G = window.__pocketRacers;
    G.renderer.render(G.session, 1, 1 / 60);
    const src = document.getElementById('game');
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 32;
    const x = c.getContext('2d');
    x.drawImage(src, 0, 0, 64, 32);
    const d = x.getImageData(0, 0, 64, 32).data;
    const seen = new Set();
    for (let i = 0; i < d.length; i += 4) seen.add(((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4));
    return seen.size;
  });

// ------------------------------------------------------- worlds and layouts
for (const [part, list] of [['worlds-a', WORLDS.slice(0, 5)], ['worlds-b', WORLDS.slice(5)]]) {
  if (!section(part)) continue;
  const { context, page, errors } = await open(PHONE, '', 'low', { scale: 1, seed: veteran });
  for (const w of list) {
    await check(`${w.name}: six events and every layout races`, async () => {
      if ((await mode(page)) === 'title') await page.click('#btn-worlds');
      await page.click(`[data-world="${w.id}"]`);
      await page.click('#world-info .seg >> text=Events');
      assert.equal(await page.locator('#world-info .event-card').count(), 6);
      const tracks = tracksOf(w.id);
      assert.equal(tracks.length, 3);
      for (const t of tracks) {
        await quickRace(page, w.id, t.id, 'race');
        const at = await page.evaluate(() => ({ id: window.__pocketRacers.trackId, rivals: window.__pocketRacers.session.racers.length}));
        assert.deepEqual([at.id, at.rivals], [t.id, 5]);
        const s = await drive(page, 9);
        assert.equal(s.phase, 'racing');
        assert.ok(s.speed > 3000, `${t.id} speed ${s.speed}`);
        const n = await colours(page);
        assert.ok(n >= 25, `${t.id}: only ${n} colours on screen`);
        await leave(page);
      }
    });
  }
  await check(`no console errors (${part})`, async () => assert.deepEqual(errors, []));
  await context.close();
}

// ------------------------------------------------------------------- modes
const ids = Object.keys(MODES);
for (const [part, list] of [['modes-a', ids.slice(0, 4)], ['modes-b', ids.slice(4, 7)], ['modes-c', ids.slice(7)], ['modes-d', []]]) {
  if (!section(part)) continue;
  const { context, page, errors } = await open(PHONE, '', 'low', { scale: 1, seed: { player: { xp: 200000 } } });
  for (const [i, m] of list.entries()) {
    const w = WORLDS[(ids.indexOf(m) * 3 + 1) % 10];
    const t = tracksOf(w.id)[i % 3];
    await page.evaluate(() => window.__pocketRacers.mode !== 'title' && window.__pocketRacers.mode !== 'worlds' && window.__pocketRacers.toTitle());
    await check(`${MODES[m].name} plays to its results (${t.name})`, async () => {
      const before = await page.evaluate(() => window.__pocketRacers.progress.points);
      await quickRace(page, w.id, t.id, m);
      assert.equal(await page.evaluate(() => window.__pocketRacers.raceEvent.mode), m);
      await drive(page, 4);
      if (isChallenge(m)) assert.ok(await page.isVisible('#hud-goal'), 'goal panel');
      const end = await drive(page, 600, m === 'smash');
      assert.equal(end.phase, 'finished');
      await until(page, 'results', 12000);
      const r = await page.evaluate(() => window.__pocketRacers.race.results);
      if (isChallenge(m)) assert.ok(r.score > 0, `score ${r.score}`);
      else assert.ok(r.place >= 1);
      const after = await page.evaluate(() => window.__pocketRacers.progress.points);
      assert.ok(after > before, `credits ${before} -> ${after}`);
      if (m === 'timetrial') {
        await page.click('#results-retry');
        await rewards(page);
        await until(page, 'driving');
        await page.waitForTimeout(300);
        assert.ok(await page.evaluate(() => !!window.__pocketRacers.renderer.ghostCar), 'ghost of the best run');
        await leave(page);
      } else {
        await page.click('#results-events');
        await rewards(page);
      }
      await until(page, 'worlds');
    });
  }
  if (part === 'modes-d') {
    await check('free roam: a hidden token is found, counted and paid once', async () => {
      const w = WORLDS[2];
      const t = tracksOf(w.id)[0];
      await quickRace(page, w.id, t.id, 'roam');
      const take = () =>
        page.evaluate(() => {
          const S = window.__pocketRacers.session;
          const k = S.fun.tokens[0];
          Object.assign(S.player, { z: k.z - 300, x: k.x, route: k.route || 0, speed: 6000 });
          if (k.h > 3) S.player.y = k.h;
        });
      const count = () => page.evaluate((id) => window.__pocketRacers.player.tokens[id] || 0, t.id);
      assert.equal(await count(), 0);
      await take();
      await page.waitForFunction((id) => window.__pocketRacers.player.tokens[id] > 0, t.id, { timeout: 6000 });
      const paid = await page.evaluate(() => window.__pocketRacers.progress.points);
      await take();
      await page.waitForTimeout(700);
      const again = await page.evaluate(() => window.__pocketRacers.progress.points);
      assert.ok(again - paid < 500, `paid again: ${paid} -> ${again}`);
      await leave(page);
    });
    await check('championship: three rounds add up to a table and a trophy', async () => {
      await page.evaluate(() => window.__pocketRacers.startCup(Object.values(window.__pocketRacers.CUP_BY_ID)[0], 0));
      for (let round = 0; round < 6; round++) {
        await until(page, 'driving');
        await drive(page, 600);
        await until(page, 'results', 12000);
        assert.equal(await page.evaluate(() => window.__pocketRacers.player.cupRun?.round ?? -1) >= 0 || !(await page.isVisible('#results-next')), true);
        if (!(await page.isVisible('#results-next'))) break;
        await page.click('#results-next');
        await rewards(page);
      }
      assert.ok(await page.evaluate(() => Object.values(window.__pocketRacers.player.cups)[0] >= 1), 'trophy saved');
      assert.equal(await page.evaluate(() => window.__pocketRacers.player.cupRun), null);
    });
  }
  await check(`no console errors (${part})`, async () => assert.deepEqual(errors, []));
  await context.close();
}

// ---------------------------------------------------------------- vehicles
const THIRD = Math.ceil(NEW_VEHICLES.length / 2);
for (const [part, list] of [['cars-a', NEW_VEHICLES.slice(0, THIRD)], ['cars-b', NEW_VEHICLES.slice(THIRD)], ['cars-c', VEHICLES.filter((v) => !NEW_VEHICLES.includes(v))]]) {
  if (!section(part)) continue;
  const { context, page, errors } = await open(PHONE, '', 'low', { scale: 1, seed: { ...veteran, garage: { owned: VEHICLES.map((v) => v.id) } } });
  await check(`${list.length} vehicles load, can be chosen, are drawn and drive (${part})`, async () => {
    await page.click('#btn-garage');
    const bad = [];
    for (const v of list) {
      const r = await page.evaluate(async (id) => {
        const G = window.__pocketRacers;
        G.garageScreen.preview(id);
        const def = G.makeVehicle(id);
        // The drawn model, not the box shown while it loads.
        const model = !def.glb || !!(await G.renderer.models.load(def.glb));
        await new Promise((r) => setTimeout(r, 0));
        G.renderer.render(G.session, 1, 1 / 60);
        const drawn = G.renderer.player.ready !== false && !!G.renderer.player.body && G.renderer.carDef.id === id;
        G.garage.select(id);
        const S = G.session;
        S.setCar(def, true);
        const z = S.player.z;
        for (let i = 0; i < 240; i++) S.step(1 / 120, { steer: 0, throttle: 1, brake: 0, nitro: false });
        S.events.length = 0;
        return { chosen: G.garage.selected === id, moved: S.player.z !== z, speed: S.player.speed, model, drawn };
      }, v.id);
      if (!r.chosen || !r.moved || !(r.speed > 1500) || !r.model || !r.drawn) bad.push([v.id, r]);
    }
    assert.equal(bad.length, 0, JSON.stringify(bad.slice(0, 4)));
  });
  await check(`no console errors (${part})`, async () => assert.deepEqual(errors, []));
  await context.close();
}

// ------------------------------------------------------------------- saves
if (section('saves')) {
  const { context, page, errors } = await open(PHONE, '', 'low', { scale: 1, seed: veteran });
  const reload = async (p = page) => {
    await p.reload();
    await p.waitForFunction(() => window.__pocketRacers);
  };
  const facts = (p = page) =>
    p.evaluate(() => {
      const G = window.__pocketRacers;
      return { car: G.garage.selected, points: G.progress.points, xp: G.player.xp, stars: G.career.totalStars, look: G.garage.custom('silverwing'), badges: G.achievements.count };
    });
  let kept;
  await check('a finished race, a new car and its look survive a refresh', async () => {
    await page.evaluate(() => {
      const G = window.__pocketRacers;
      G.garage.unlock('silverwing', G.progress);
      G.garage.select('silverwing');
      G.garage.setCustom('silverwing', 'body', '#112233');
      G.startEvent(G.nextEvent());
    });
    await until(page, 'driving');
    await drive(page, 600);
    await until(page, 'results', 12000);
    kept = await facts();
    assert.ok(kept.stars >= 1);
    await reload();
    assert.deepEqual(await facts(), kept);
  });
  await check('cleared local storage: everything comes back from the database', async () => {
    await page.waitForTimeout(300);
    await page.evaluate(() => localStorage.clear());
    await reload();
    assert.deepEqual(await facts(), kept);
  });
  await check('refresh during the results does not pay twice', async () => {
    await page.evaluate(() => window.__pocketRacers.startEvent(window.__pocketRacers.nextEvent()));
    await until(page, 'driving');
    await drive(page, 600);
    await until(page, 'results', 12000);
    const a = await facts();
    await reload();
    assert.deepEqual(await facts(), a);
    await reload();
    assert.deepEqual(await facts(), a);
  });
  await check('a second tab takes over; the first one stops saving', async () => {
    const other = await context.newPage();
    await other.goto(base);
    await other.waitForFunction(() => window.__pocketRacers);
    assert.ok(await page.isVisible('#other-tab'));
    const a = await facts(other);
    await page.evaluate(() => { window.__pocketRacers.progress.add(9999); window.__pocketRacers.progress.save(); });
    await other.waitForTimeout(300);
    await reload(other);
    assert.equal((await facts(other)).points, a.points);
    await Promise.all([page.waitForEvent('load'), page.click('#other-tab-play')]);
    await page.waitForFunction(() => window.__pocketRacers);
    assert.ok(await page.isHidden('#other-tab'));
    assert.ok(await other.isVisible('#other-tab'));
    await other.close();
  });
  await check('no console errors (saves)', async () => assert.deepEqual(errors, []));
  await context.close();
}

// ----------------------------------------------------------- truly offline
if (section('packs')) {
  const { context, page, errors } = await open(PHONE, '?sw', 'low', { scale: 1, seed: veteran });
  await check('settings: one button downloads every vehicle and world', async () => {
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 15000 }).catch(() => page.reload());
    await page.waitForFunction(() => navigator.serviceWorker.controller && window.__pocketRacers, null, { timeout: 15000 });
    await page.click('#btn-grownup');
    const [a, b] = (await page.textContent('#gate-q')).split('+').map(Number);
    for (const d of String(a + b)) await page.click(`#gate-keys [data-key="${d}"]`);
    await page.waitForSelector('#screen-grownup:not([hidden])');
    assert.match(await page.textContent('#offline-text'), /not on this device yet/);
    await page.click('#offline-get');
    await page.waitForFunction(() => /Everything is on this device/.test(document.getElementById('offline-text').textContent), null, { timeout: 60000 });
    await page.click('#grownup-done');
  });
  await check('server gone and network off: the game starts, every world and car works', async () => {
    await context.setOffline(true);
    server.close();
    server.closeAllConnections?.();
    const failed = [];
    page.on('requestfailed', (r) => failed.push(r.url()));
    await page.reload();
    await page.waitForFunction(() => window.__pocketRacers);
    for (const w of WORLDS) {
      const t = tracksOf(w.id)[1];
      await page.evaluate((id) => window.__pocketRacers.startRoam(id), t.id);
      await until(page, 'driving');
      const ready = await page.evaluate(() => window.__pocketRacers.renderer.field.ready);
      assert.ok(ready !== false, `${w.id} pack`);
      await page.evaluate(() => window.__pocketRacers.toTitle());
    }
    const missing = await page.evaluate(async (list) => {
      const out = [];
      for (const id of list) {
        const def = window.__pocketRacers.makeVehicle(id);
        if (def.glb && !(await window.__pocketRacers.renderer.models.load(def.glb))) out.push(id);
      }
      return out;
    }, NEW_VEHICLES.map((v) => v.id));
    assert.deepEqual(missing, []);
    assert.deepEqual(failed, []);
  });
  await check('offline: win a challenge, get paid, close and reopen, still there', async () => {
    const before = await page.evaluate(() => window.__pocketRacers.progress.points);
    await page.evaluate(() => window.__pocketRacers.startEvent(window.__pocketRacers.quickEvent({ track: 'neon-tokyo-1', mode: 'traffic', difficulty: 'easy' })));
    await until(page, 'driving');
    await drive(page, 600);
    await until(page, 'results', 12000);
    const after = await page.evaluate(() => window.__pocketRacers.progress.points);
    assert.ok(after > before);
    const again = await context.newPage();
    await page.close();
    await again.goto(`${base}?sw`);
    await again.waitForFunction(() => window.__pocketRacers);
    assert.equal(await again.evaluate(() => window.__pocketRacers.progress.points), after);
  });
  await check('no console errors (packs)', async () => assert.deepEqual(errors, []));
  await context.close();
}

void results;
await finish();
