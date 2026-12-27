import test from 'node:test';
import assert from 'node:assert/strict';
import { BlackBox, FrameStats } from '../../src/core/blackbox.js';
import { speedCheck, timeLevel, describeCheck } from '../../src/core/speedCheck.js';
import { AutoQuality } from '../../src/core/autoQuality.js';
import { loadSettings } from '../../src/core/settings.js';

const memory = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m };
};
const drive = { where: 'sunny-valley', mode: 'race', car: 'zippy-gt', q: 'auto high' };
const seconds = (box, s, ms = 16.7) => {
  for (let i = 0; i < (s * 1000) / ms; i++) box.frame(ms, 4);
};

test('frame statistics: average, slowest 1%, hitches and the longest frame', () => {
  const s = new FrameStats();
  for (let i = 0; i < 990; i++) s.add(16.7, 5);
  for (let i = 0; i < 10; i++) s.add(100, 5);
  const sum = s.summary();
  assert.ok(sum.fps >= 56 && sum.fps <= 58, `${sum.fps} fps`);
  assert.equal(sum.low, 10);
  assert.equal(sum.hitches, 10);
  assert.equal(sum.longest, 100);
  assert.equal(sum.work, 5);
});

test('a finished drive is kept with its numbers; a very short one is not', () => {
  const store = memory();
  const box = new BlackBox(store, { tab: 'a' });
  box.start(drive);
  box.go();
  seconds(box, 2);
  box.stop();
  assert.equal(box.runs.length, 0);
  box.start(drive);
  box.go();
  seconds(box, 20);
  box.quality('medium');
  box.hold(); // pause
  box.go();
  seconds(box, 20);
  box.stop();
  const again = new BlackBox(store, { tab: 'a' });
  assert.equal(again.runs.length, 1, 'a pause does not split the drive');
  assert.ok(again.runs[0].s >= 39 && again.runs[0].s <= 40);
  assert.equal(again.runs[0].q, 'auto high > medium');
  assert.ok(!again.runs[0].crash);
  assert.equal(again.overview().fps, 60);
});

test('a drive that was never closed shows up as an unexpected stop', () => {
  const store = memory();
  let t = 1e12;
  const box = new BlackBox(store, { tab: 'a', now: () => t });
  box.start(drive);
  box.go();
  seconds(box, 11);
  // The tab dies here. A second tab opened within moments leaves it alone.
  assert.equal(new BlackBox(store, { tab: 'b', now: () => t + 3000 }).runs.length, 0);
  // The same tab reloading (as iOS does after a crash) knows at once.
  const back = new BlackBox(store, { tab: 'a', now: () => t + 1000 });
  assert.equal(back.runs.length, 1);
  assert.ok(back.runs[0].crash);
  assert.ok(back.runs[0].s >= 9, 'up to the last mark');
  assert.match(back.report(), /STOPPED UNEXPECTEDLY · /);
  assert.equal(new BlackBox(store, { tab: 'a' }).runs.length, 1, 'reported once');
  // Dying while a world loads is told apart.
  back.start(drive);
  t += 60000;
  const third = new BlackBox(store, { tab: 'c', now: () => t });
  assert.ok(third.runs[0].loading);
  assert.match(third.report(), /WHILE LOADING/);
});

test('errors are counted, trimmed and never written once per frame', () => {
  const store = memory();
  let writes = 0;
  const set = store.setItem;
  store.setItem = (...a) => (writes++, set(...a));
  const box = new BlackBox(store, { tab: 'a' });
  for (let i = 0; i < 1000; i++) box.error('Boom', 'Error: Boom\n at f (https://example.com/src/main.js:1:2)');
  assert.equal(box.errors.length, 1);
  assert.equal(box.errors[0].n, 1000);
  assert.ok(writes < 20, `${writes} writes`);
  assert.ok(!box.errors[0].at.includes('example.com'));
  for (let i = 0; i < 60; i++) box.error(`E${i}`);
  assert.equal(new BlackBox(store).errors.length, 30);
  box.clear();
  assert.equal(new BlackBox(store).errors.length, 0);
});

test('a broken or missing log starts empty', () => {
  const store = memory();
  store.setItem('pocketracers-log', '{"runs":[null,5,{"where":7}],"errors":"x","speed":3}');
  store.setItem('pocketracers-log-open', '][');
  const box = new BlackBox(store);
  assert.deepEqual([box.runs, box.errors, box.speed?.text ?? ''], [[], [], '']);
  assert.equal(new BlackBox(null).overview(), null);
  assert.match(new BlackBox(null).report({ Browser: 'Test' }), /Browser: Test/);
});

// ------------------------------------------------------------- speed check

/** A pretend device: ms per frame at each level. */
async function check(ms) {
  let t = 0;
  let level = 'high';
  const used = [];
  const r = await speedCheck(
    (l) => used.push((level = l)),
    () => (t += ms[level]),
    { now: () => t, rest: async () => {} },
  );
  return { ...r, used, took: t };
}

test('the speed check picks the best level a device can keep up with', async () => {
  const fast = await check({ high: 5, medium: 3 });
  assert.deepEqual([fast.level, fast.ceiling, fast.used], ['high', 'high', ['high']]);
  const mid = await check({ high: 19, medium: 10 });
  assert.deepEqual([mid.level, mid.ceiling], ['medium', 'high'], 'High may still work out while driving');
  const old = await check({ high: 60, medium: 12 });
  assert.deepEqual([old.level, old.ceiling], ['medium', 'medium'], 'High is never tried again');
  const slow = await check({ high: 300, medium: 90 });
  assert.deepEqual([slow.level, slow.ceiling], ['low', 'low']);
  assert.ok(slow.took < 3200, `${slow.took} ms`);
  assert.match(describeCheck(old), /high 60\.0 ms, medium 12\.0 ms; chose medium/);
});

test('one slow frame does not spoil a measurement', async () => {
  let t = 0;
  let n = 0;
  const ms = await timeLevel(() => (t += ++n === 7 ? 90 : 8), { now: () => t, rest: async () => {} });
  assert.equal(ms, 8);
});

test('Auto never climbs past what the check allowed', () => {
  const q = new AutoQuality('high', 'medium');
  assert.equal(q.level, 'medium');
  for (let i = 0; i < 60 * 60; i++) assert.equal(q.frame(1000 / 60), null);
});

test('older settings get the new fields', () => {
  const s = loadSettings({ getItem: () => JSON.stringify({ v: 1, data: { graphics: 'auto', autoTier: 'medium', autoCeiling: 'ultra' } }) });
  assert.deepEqual([s.autoTier, s.autoCeiling, s.autoFails, s.speedCheck], ['medium', 'high', 0, 0]);
});
