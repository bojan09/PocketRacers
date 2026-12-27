import test from 'node:test';
import assert from 'node:assert/strict';
import { Rescue, JOBS, PER_RUN } from '../../src/sim/rescue.js';
import { RESCUERS, RESCUE_TRACKS, PATIENTS, BROKEN_CARS, RUNAWAYS } from '../../src/data/rescue.js';
import { lessonVariant } from '../../src/sim/challenge.js';
import { DrivingSession } from '../../src/sim/session.js';
import { buildTrack3D } from '../../src/world/track3d.js';
import { TRACK_BY_ID } from '../../src/data/tracks/index.js';
import { VEHICLE_BY_ID, makeVehicle } from '../../src/data/vehicles.js';
import { isPrize } from '../../src/data/unlocks.js';
import { ANIMAL_MODELS } from '../../src/render3d/animals.js';
import { ICONS } from '../../src/ui/icons.js';
import { narrate } from '../../src/audio/narrator.js';
import { SAY } from '../../src/data/voice.js';

const DT = 1 / 120;
const tracks = {};
const trackOf = (id) => (tracks[id] ||= buildTrack3D(lessonVariant(TRACK_BY_ID[id])));

/** Do a job; `drive(t, run)` gives the input. */
function run(r, drive, { track = 'sunny-valley', limit = 240 } = {}) {
  const S = new DrivingSession(trackOf(track), makeVehicle(r.id));
  S.assist = true;
  const cars = (r.job === 'tow' ? BROKEN_CARS : r.job === 'chase' ? RUNAWAYS : []).slice(0, 3).map((c) => makeVehicle(c));
  const job = new Rescue(S, { job: r.job, cars, whom: PATIENTS.slice(0, 3) });
  const seen = [];
  let t = 0;
  let off = 0;
  while (!job.results && t < limit) {
    job.step(DT, { steer: 0, analog: true, throttle: 1, brake: 0, nitro: false, ...drive(t, job) });
    for (const e of S.events) if (e.type === 'job' || e.type === 'finish') seen.push(e);
    S.events.length = 0;
    if (Math.abs(S.player.x) > 1.1) off += DT;
    assert.ok(Number.isFinite(S.player.z) && Number.isFinite(S.player.x), 'the car is somewhere');
    t += DT;
  }
  return { S, job, seen, t, off };
}
const taps = (t) => ({ nitro: (t * 3) % 1 < 0.4 });

test('five rescue vehicles, each with its own job, free from the start', () => {
  assert.deepEqual(RESCUERS.map((r) => r.job).sort(), JOBS.slice().sort());
  for (const r of RESCUERS) {
    const v = VEHICLE_BY_ID[r.id];
    assert.ok(v && !isPrize(v) && v.price === 0, `${r.id} is free`);
    assert.ok(makeVehicle(r.id).siren, `${r.id} has a siren`);
    assert.ok(ICONS.includes(r.icon) && ICONS.includes(r.act), `${r.id} has its pictures`);
  }
  for (const id of [...BROKEN_CARS, ...RUNAWAYS]) assert.ok(VEHICLE_BY_ID[id], id);
  for (const id of PATIENTS) assert.ok(ANIMAL_MODELS[id], id);
  for (const id of RESCUE_TRACKS) assert.ok(TRACK_BY_ID[id], id);
});

for (const r of RESCUERS) {
  test(`${r.job}: three of them, done in about a minute`, () => {
    const { job, seen, t, off } = run(r, taps);
    assert.ok(job.results, 'it ends');
    assert.ok(t > 15 && t < 80, `${t.toFixed(0)} s`);
    assert.ok(off < 1, 'the road is never left');
    const count = (at) => seen.filter((e) => e.at === at).length;
    assert.equal(count('call'), PER_RUN);
    assert.equal(count('ok'), PER_RUN);
    assert.equal(count('fixed'), r.job === 'tow' ? PER_RUN : 0);
    assert.equal(seen.at(-1).type, 'finish');
    assert.ok(job.spots.every((s) => s.done));
  });

  test(`${r.job}: nobody can fail, on any map: hands off, brake held, all over the place`, () => {
    for (const track of RESCUE_TRACKS) {
      assert.ok(run(r, () => ({}), { track }).job.results, `${track}: hands off`);
      const wild = (t) => ({ steer: Math.sin(t * 0.7) > 0 ? 1 : -1, nitro: (t * 7) % 5 < 1, brake: t % 9 < 2 ? 1 : 0 });
      assert.ok(run(r, wild, { track }).job.results, `${track}: wild`);
    }
    assert.ok(run(r, () => ({ steer: 1, brake: 1 })).job.results, 'brake held all the time');
  });
}

test('pressing the button is quicker than waiting, and every press shows', () => {
  const fire = RESCUERS.find((r) => r.job === 'fire');
  const busy = run(fire, taps);
  const idle = run(fire, () => ({}));
  assert.ok(busy.t < idle.t - 8, `${busy.t.toFixed(0)} s against ${idle.t.toFixed(0)} s`);
  const left = busy.seen.filter((e) => e.at === 'press' && e.i === 0).map((e) => e.left);
  assert.ok(left.length >= 5 && left.every((v, k) => !k || v < left[k - 1]), 'less to do after each one');
});

test('a towed car hangs behind the truck until the workshop, then drives off by itself', () => {
  const tow = RESCUERS.find((r) => r.job === 'tow');
  let worst = 0;
  let dragged = 0;
  run(tow, (t, job) => {
    if (job.view.at === 'tow') {
      const S = job.session;
      const L = S.track.length;
      const gap = (((S.player.z - job.towed.p.z) % L) + L) % L;
      worst = Math.max(worst, Math.abs(gap * S.track.metresPerUnit - (job.nose + job.towed.car.lengthWorld / 2) * S.track.metresPerUnit - 0.7));
      dragged += DT;
    }
    return taps(t);
  });
  assert.ok(dragged > 6, `${dragged.toFixed(0)} s on the hook`);
  assert.ok(worst < 0.8, `${worst.toFixed(2)} m out of place`);
});

test('the cars of a job are never in the way', () => {
  const tow = RESCUERS.find((r) => r.job === 'tow');
  const hits = [];
  const S = new DrivingSession(trackOf('sunny-valley'), makeVehicle(tow.id));
  S.assist = true;
  const job = new Rescue(S, { job: 'tow', cars: BROKEN_CARS.slice(0, 3).map((c) => makeVehicle(c)) });
  for (let t = 0; t < 60 && !job.results; t += DT) {
    job.step(DT, { steer: 0, analog: true, throttle: 1, brake: 0, nitro: (t * 3) % 1 < 0.4 });
    hits.push(...S.events.filter((e) => e.type === 'hit' || e.type === 'takedown' || e.type === 'bump'));
    S.events.length = 0;
  }
  assert.deepEqual(hits, []);
});

test('the voice tells what is going on in every job', () => {
  for (const { job } of RESCUERS) {
    const said = [];
    const voice = { say: (key) => said.push(key) > 0 };
    for (const at of ['call', 'act', 'press', 'ok']) if (job !== 'chase' || at !== 'act') narrate(voice, { type: 'job', job, at });
    assert.equal(said.length, job === 'chase' ? 2 : 3, 'nothing for a single press');
    for (const key of said) assert.ok(SAY[key], key);
  }
});
