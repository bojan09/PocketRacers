import test from 'node:test';
import assert from 'node:assert/strict';
import { Bedtime, NIGHTFALL, STAY, playDay } from '../../src/core/bedtime.js';
import { Player } from '../../src/core/player.js';
import { loadSettings } from '../../src/core/settings.js';
import { duskOf } from '../../src/render3d/dusk.js';
import { nightcap, eyelid } from '../../src/render3d/sleeper.js';

const HOUR = 3600;
const memory = () => {
  const d = {};
  return { getItem: (k) => d[k] ?? null, setItem: (k, v) => (d[k] = v) };
};
/** A bedtime with a clock and a limit one can set. */
function setup(limit = HOUR) {
  const store = memory();
  const player = new Player(store);
  const at = { ms: new Date(2026, 11, 27, 16, 0).getTime(), limit };
  const bed = new Bedtime({ player, limit: () => at.limit, now: () => at.ms });
  bed.roll();
  /** Play for some seconds; what happened, and when. */
  const play = (seconds, doing, dt = 0.5) => {
    const out = [];
    for (let t = 0; t < seconds; t += dt) {
      at.ms += dt * 1000;
      const e = bed.step(dt, doing);
      if (e) out.push([e, Math.round(player.rest.played)]);
    }
    return out;
  };
  return { store, player, at, bed, play };
}

test('nothing happens for an hour; then dusk falls, once', () => {
  const { bed, play } = setup();
  bed.drive();
  assert.deepEqual(play(HOUR - 5, 'race'), []);
  assert.equal(bed.level, 0);
  assert.equal(bed.due, false);
  assert.deepEqual(play(20, 'race'), [['dusk', HOUR]]);
  assert.ok(bed.level > 0 && bed.level < 0.3);
  play(NIGHTFALL, 'race');
  assert.equal(bed.level, 1);
});

test('the race being driven may be finished; then the car sleeps', () => {
  const { bed, play, player } = setup();
  play(HOUR - 5, 'race');
  assert.deepEqual(play(100, 'race'), [['dusk', HOUR]]);
  bed.back();
  assert.equal(bed.due, true);
  bed.sleep();
  assert.equal(player.rest.asleep, 1);
  assert.equal(bed.level, 1);
  assert.deepEqual(play(600, 'menu'), [], 'and time stands still');
});

test('dusk in the menus: one last drive, then sleep', () => {
  const { bed, play } = setup();
  play(HOUR + 60, 'menu');
  assert.equal(bed.due, false, 'one more');
  bed.drive();
  assert.deepEqual(play(120, 'race'), []);
  assert.equal(bed.over, false, 'restarting the last drive is fine');
  bed.back();
  assert.equal(bed.due, true, 'that was it');
});

test('whoever dawdles, or drives on and on, is brought home', () => {
  for (const doing of ['menu', 'roam', 'race']) {
    const { bed, play } = setup();
    bed.drive();
    const [dusk, home] = play(HOUR + 600, doing);
    assert.equal(dusk[0], 'dusk');
    assert.equal(home[0], 'home', doing);
    assert.ok(Math.abs(home[1] - HOUR - STAY[doing]) <= 1, `${doing}: ${home[1]}`);
    assert.equal(bed.due, true);
  }
  // The clock of the last drive starts with the drive.
  const { bed, play } = setup();
  play(HOUR + 100, 'menu');
  bed.drive();
  const [home] = play(400, 'roam');
  assert.ok(Math.abs(home[1] - HOUR - 100 - STAY.roam) <= 1, String(home));
});

test('it sleeps past midnight and until five in the morning', () => {
  const { bed, at, player } = setup();
  bed.step(HOUR, 'race');
  bed.step(1, 'race');
  bed.sleep();
  at.ms = new Date(2026, 11, 28, 0, 30).getTime();
  assert.equal(bed.roll(), false);
  at.ms = new Date(2026, 11, 28, 4, 59).getTime();
  assert.equal(bed.roll(), false);
  assert.equal(bed.due, true);
  at.ms = new Date(2026, 11, 28, 5, 1).getTime();
  assert.equal(bed.roll(), true, 'good morning');
  assert.equal(bed.roll(), false);
  assert.deepEqual(player.rest, { day: '2026-12-28', played: 0, dusk: 0, asleep: 0 });
  assert.equal(playDay(new Date(2026, 0, 1, 3).getTime()), '2025-12-31');
});

test('a new day also resets the time of someone who did not play it all', () => {
  const { bed, play, at, player } = setup();
  play(1000, 'race');
  at.ms += 24 * 3600e3;
  assert.equal(bed.roll(), false, 'nobody was asleep');
  assert.equal(player.rest.played, 0);
});

test('grown-ups: wake up, allow more, or switch bedtime off', () => {
  const { bed, play, at, player } = setup();
  play(HOUR + 100, 'race');
  bed.back();
  bed.sleep();
  bed.wake();
  assert.equal(bed.due, false);
  assert.equal(bed.level, 0);
  assert.deepEqual(play(HOUR - 5, 'race'), [], 'the full hour again');
  play(60, 'race');
  bed.sleep();
  at.limit = 2 * HOUR;
  assert.equal(bed.due, false, 'two hours are not over yet');
  const s = setup();
  s.play(HOUR + 50, 'race');
  s.at.limit = 0;
  s.play(1, 'race');
  assert.equal(s.bed.level, 0);
  assert.equal(s.bed.due, false);
  assert.deepEqual(s.play(4 * HOUR, 'race', 5), []);
  assert.ok(player);
});

test('it is saved with the player; damaged saves are cleaned', () => {
  const { bed, play, store, player } = setup();
  play(1234, 'race');
  bed.sleep();
  player.save();
  assert.deepEqual(new Player(store).rest, { day: '2026-12-27', played: 1234, dusk: 0, asleep: 1 });
  for (const rest of [null, 7, 'x', { day: 5, played: 99 }, { day: '27.12.', asleep: 1 }]) {
    store.setItem('pocketracers.player', JSON.stringify({ v: 1, rest }));
    assert.deepEqual(new Player(store).rest, { day: '', played: 0, dusk: 0, asleep: 0 });
  }
  store.setItem('pocketracers.player', JSON.stringify({ v: 1, rest: { day: '2026-12-27', played: -5, dusk: NaN, asleep: 'yes' } }));
  assert.deepEqual(new Player(store).rest, { day: '2026-12-27', played: 0, dusk: 0, asleep: 1 });
  const settings = memory();
  assert.equal(loadSettings(settings).sleepAfter, '60', 'an hour unless changed');
  settings.setItem('pocketracers.settings', JSON.stringify({ v: 1, data: { sleepAfter: '5' } }));
  assert.equal(loadSettings(settings).sleepAfter, '60');
});

test('dusk: day stays as it is, night is dark, and dark maps never get brighter', () => {
  const day = { skyTop: [0.2, 0.5, 0.9], skyHorizon: [0.7, 0.85, 1], fog: [0.75, 0.88, 0.96], sun: [1, 0.95, 0.85], skyAmb: [0.5, 0.55, 0.6], groundAmb: [0.3, 0.3, 0.25], groundRefl: [0.2, 0.3, 0.1], stars: 0, fogNear: 100 };
  assert.equal(duskOf(day, 0), day);
  const light = (p) => ['skyTop', 'skyHorizon', 'fog', 'sun', 'skyAmb', 'groundAmb'].map((k) => p[k].reduce((a, b) => a + b));
  const night = duskOf(day, 1);
  light(night).forEach((v, i) => assert.ok(v < light(day)[i] * 0.65, String(i)));
  assert.equal(night.stars, 1);
  assert.equal(night.fogNear, 100);
  assert.equal(day.stars, 0, 'the map’s own palette is left alone');
  const dusk = duskOf(day, 0.4);
  assert.ok(dusk.skyHorizon[0] > dusk.skyHorizon[2] * 1.5, 'a red sunset');
  const dark = Object.fromEntries(Object.entries(day).map(([k, v]) => [k, Array.isArray(v) ? [0.02, 0.02, 0.05] : v]));
  for (const k of [0.2, 0.4, 0.7, 1]) light(duskOf(dark, k)).forEach((v, i) => assert.ok(v < light(dark)[i] + 0.12, `${k}: ${i} ${v}`));
});

test('nightcap and eyelids are small closed shapes', () => {
  for (const [mb, max] of [[nightcap(), 12000], [eyelid([1, 0, 0]), 12000]]) {
    assert.ok(mb.vertexCount > 100 && mb.vertexCount < max, String(mb.vertexCount));
    for (const v of mb.array()) assert.ok(Number.isFinite(v));
  }
});
