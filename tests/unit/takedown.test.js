// Takedowns: which hits wreck a car, what it costs it, and that nobody is
// ever stuck or gains from it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACK_BY_ID } from '../../src/data/tracks/index.js';
import { buildTrack3D } from '../../src/world/track3d.js';
import { makeVehicle } from '../../src/data/vehicles.js';
import { DrivingSession } from '../../src/sim/session.js';
import { GHOST_TIME, WRECK_TIME, takedownKind } from '../../src/sim/takedown.js';

const track = buildTrack3D(TRACK_BY_ID['sunny-valley']);
const DT = 1 / 120;
const GO = { steer: 0, analog: true, throttle: 1, brake: 0, nitro: false };

/** Player at full speed right behind (or beside) one rival. */
function scene({ dz = 900, dx = 0, rivalSpeed = 9000, speed = 13000, rival = 'zippy', me = 'comet' } = {}) {
  const S = new DrivingSession(track, makeVehicle(me), { trafficCount: 0 });
  const [r] = S.setRacers([{ car: makeVehicle(rival), name: 'Rosa', z: 40000 + dz, x: dx }]);
  Object.assign(S.player, { z: 40000, prevZ: 40000, speed });
  r.p.speed = rivalSpeed;
  return { S, r };
}
const down = (S) => S.events.filter((e) => e.type === 'takedown');

test('ramming with nitro takes a rival down; a light nudge does not', () => {
  const { S, r } = scene();
  for (let t = 0; t < 1 && !down(S).length; t += DT) S.step(DT, { ...GO, nitro: true });
  assert.equal(down(S).length, 1);
  assert.equal(down(S)[0].how, 'ram');
  assert.equal(down(S)[0].name, 'Rosa');
  assert.ok(r.p.wreck > 0 && S.fun.stats.takedowns === 1);
  const nudge = scene({ rivalSpeed: 12700 });
  for (let t = 0; t < 1.2; t += DT) nudge.S.step(DT, GO);
  assert.equal(down(nudge.S).length, 0, 'same pace, no nitro: just a bump');
});

test('a hard sideways shove is a side slam, and a wall slam next to the rail', () => {
  const mine = makeVehicle('comet').handling;
  const me = { speed: 12000, latVel: 1.6, superTime: 0, airborne: false, nitro: false };
  assert.equal(takedownKind(me, mine, { speed: 12000, latVel: 0 }, 0, false, 1), 'slam');
  assert.equal(takedownKind(me, mine, { speed: 12000, latVel: 0 }, 0, false, 1, true), 'rail');
  assert.equal(takedownKind(me, mine, { speed: 12000, latVel: 0 }, 0, false, -1), null, 'moving away');
  assert.equal(takedownKind({ ...me, speed: 2000 }, mine, { speed: 0, latVel: 0 }, 0, false, 1), null, 'too slow');
  // Heavy vehicles stand their ground longer.
  assert.equal(takedownKind({ ...me, latVel: 1.3 }, mine, { speed: 12000, latVel: 0 }, 0.9, false, 1), null);
});

test('landing on a rival is a touchdown', () => {
  const { S } = scene({ dz: 100 });
  Object.assign(S.player, { airborne: true, air: 0.9, prevAir: 0.9, vy: -3 });
  S.step(DT, GO);
  assert.equal(down(S)[0]?.how, 'land');
});

test('a wrecked rival tumbles, comes back on the road behind, and can not be hit again at once', () => {
  const { S, r } = scene();
  while (!down(S).length) S.step(DT, { ...GO, nitro: true });
  let high = 0;
  let rolled = 0;
  for (let t = 0; t < WRECK_TIME + 0.05 && r.p.wreck > 0; t += DT) {
    S.step(DT, GO);
    high = Math.max(high, r.p.air);
    rolled = Math.max(rolled, Math.abs(r.p.roll));
    assert.ok(Number.isFinite(r.p.z) && Number.isFinite(r.p.x));
  }
  assert.ok(high > 0.5 && high < 4, `flew ${high.toFixed(2)} m`);
  assert.ok(rolled > 1.5, 'rolled over');
  assert.equal(r.p.wreck, 0);
  assert.ok(r.p.ghost > 0 && r.p.ghost <= GHOST_TIME);
  assert.ok(Math.abs(r.p.x) <= 0.6 && r.p.roll === 0 && r.p.air === 0 && !r.p.airborne);
  assert.ok(r.p.speed > 0.4 * r.car.handling.maxSpeed);
  assert.ok(S.player.z - r.p.z > 5000, 'lost ground');
  // Untouchable while it blinks.
  Object.assign(S.player, { z: r.p.z - 400, x: r.p.x, speed: 14000 });
  S.step(DT, { ...GO, nitro: true });
  assert.equal(down(S).length, 1);
});

test('takedowns refill nitro and charge the gold meter', () => {
  const { S } = scene();
  S.player.nitroFuel = 0.3;
  S.takedown(S.racers[0], 'ram', 1, true);
  assert.ok(S.player.nitroFuel > 0.65);
  assert.ok(S.player.superCharge >= 0.25);
  assert.ok(S.fun.score >= 400);
});

test('traffic: nitro smashes a car away, and a new one joins ahead', () => {
  const S = new DrivingSession(track, makeVehicle('comet'), { trafficCount: 1 });
  const c = S.traffic[0];
  Object.assign(c, { z: 41500, x: 0, targetX: 0, laneTimer: 99, speed: 5000, cruise: 5000 });
  Object.assign(S.player, { z: 40000, prevZ: 40000, speed: 13000 });
  for (let t = 0; t < 1 && !down(S).length; t += DT) S.step(DT, { ...GO, nitro: true });
  assert.equal(down(S)[0]?.racer, false);
  assert.equal(S.fun.stats.smashups, 1);
  assert.ok(S.player.speed > 11000, 'the player keeps going');
  for (let t = 0; t < WRECK_TIME + 0.1; t += DT) S.step(DT, GO);
  assert.equal(c.wreck, 0);
  const ahead = (c.z - S.player.z + track.length) % track.length;
  assert.ok(ahead > track.length * 0.3 && ahead < track.length * 0.7);
});

test('the player is never wrecked, and hard knocks are counted', () => {
  const S = new DrivingSession(track, makeVehicle('comet'), { trafficCount: 1 });
  Object.assign(S.traffic[0], { z: 41500, x: 0, targetX: 0, laneTimer: 99, speed: 4000, cruise: 4000 });
  Object.assign(S.player, { z: 40000, prevZ: 40000, speed: 13000 });
  for (let t = 0; t < 1; t += DT) S.step(DT, GO);
  assert.equal(S.player.wreck, 0);
  assert.ok(S.harm >= 1);
});
