import test from 'node:test';
import assert from 'node:assert/strict';
import { Lesson, LESSON_TRACK, STEPS } from '../../src/sim/lesson.js';
import { lessonVariant } from '../../src/sim/challenge.js';
import { DrivingSession } from '../../src/sim/session.js';
import { buildTrack3D } from '../../src/world/track3d.js';
import { TRACK_BY_ID } from '../../src/data/tracks/index.js';
import { makeVehicle } from '../../src/data/vehicles.js';

const DT = 1 / 120;
const T = buildTrack3D(lessonVariant(TRACK_BY_ID[LESSON_TRACK]));

/** Drive the lesson; `drive(view, player, t)` gives the input. */
function run(drive, { car = 'zippy', assist = true } = {}) {
  const S = new DrivingSession(T, makeVehicle(car));
  S.assist = assist;
  const lesson = new Lesson(S, { rival: makeVehicle('dusty') });
  const seen = [];
  let t = 0;
  let off = 0;
  while (!lesson.results && t < 200) {
    const input = { steer: 0, analog: false, throttle: 1, brake: 0, nitro: false, ...drive(lesson.view, S.player, t, lesson) };
    if (input.brake) input.throttle = 0;
    lesson.step(DT, input);
    for (const e of S.events) if (e.type === 'lesson') seen.push(e);
    S.events.length = 0;
    if (Math.abs(S.player.x) > 1.1) off += DT;
    t += DT;
  }
  return { lesson, seen, t, off, S };
}

/** Does what the prompt says, `late` seconds after it appears. */
const pupil = (late) => {
  let since = 0;
  let last = '';
  return (v, p, t) => {
    const key = `${v.step}${v.now}${v.praise > 0}`;
    if (key !== last) {
      last = key;
      since = t;
    }
    if (v.praise > 0 || t - since < late) return {};
    if (v.step === 'steer') return { steer: v.left ? 1 : -1 };
    if (v.step === 'nitro' || v.step === 'takedown') return { nitro: true };
    return v.now ? { steer: v.dir, brake: t - since < late + 0.4 ? 1 : 0 } : {};
  };
};

test('following the prompts teaches all four moves within a minute', () => {
  for (const late of [0.3, 0.8]) {
    const { lesson, seen, t, off } = run(pupil(late));
    assert.deepEqual(lesson.results.done, STEPS, `slow by ${late} s: ${JSON.stringify(seen)}`);
    assert.ok(t < 60, `${t.toFixed(1)} s`);
    assert.ok(off < 3, `${off.toFixed(1)} s off the road`);
  }
});

test('someone who never touches the controls still gets through in 90 seconds', () => {
  const { lesson, seen, t } = run(() => ({}));
  assert.ok(lesson.results);
  assert.ok(t <= 90, `${t.toFixed(1)} s`);
  assert.equal(seen.length, 4);
  assert.equal(run(() => ({ throttle: 0 })).lesson.phase, 'finished', 'even when standing still');
});

test('braking at the wrong time or steering the wrong way does not break it', () => {
  const { lesson, t } = run((v, p, t0) => ({ brake: Math.floor(t0) % 2, steer: Math.sin(t0 * 3) > 0 ? 1 : -1, nitro: Math.floor(t0) % 3 === 0 }));
  assert.ok(lesson.results && t <= 90);
});

test('the rival comes back when it has been passed', () => {
  let passed = false;
  const { lesson } = run((v, p, t, L) => {
    if (v.step !== 'takedown') return {};
    // Keep clear of it until it is behind.
    const r = L.rival.p;
    if (!passed) {
      if (r.z < p.z - 1500) passed = true;
      return { steer: p.x < r.x + 0.75 ? 1 : 0, nitro: true };
    }
    return {};
  });
  assert.ok(lesson.results);
  assert.ok(lesson.rival.p);
});

test('nothing on the lesson road can stop a beginner', () => {
  assert.deepEqual([T.hazards.length, T.patches.length, T.routes.length], [0, 0, 0]);
});
