// The three stamps of every vehicle, and turning gold.
import test from 'node:test';
import assert from 'node:assert/strict';
import { GOALS, addTo, stampsOf, goalKind, goalKinds, goldCount, isGold } from '../../src/data/stamps.js';
import { VEHICLES, VEHICLE_BY_ID, makeVehicle, resolveLook } from '../../src/data/vehicles.js';
import { FINISHES, cleanLook, randomLook } from '../../src/data/looks.js';
import { DrivingSession } from '../../src/sim/session.js';
import { buildTrack3D } from '../../src/world/track3d.js';
import { TRACK_BY_ID } from '../../src/data/tracks/index.js';
import { ICONS } from '../../src/ui/icons.js';
import { mulberry32 } from '../../src/core/util.js';
import { Player } from '../../src/core/player.js';
import { Achievements } from '../../src/core/achievements.js';
import { Progress } from '../../src/core/progress.js';
import { Campaign } from '../../src/core/campaign.js';

function memory() {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}
function campaign(storage = memory()) {
  const player = new Player(storage);
  const achievements = new Achievements(memory());
  const progress = new Progress(memory());
  return new Campaign({ player, achievements, progress });
}
const finish = (c, id) => {
  for (const kind of goalKinds(VEHICLE_BY_ID[id])) for (let i = 0; i < GOALS[kind].need; i++) c.drove(id, kind);
};

test('every vehicle has three different goals: stars, one of its own, and the flag', () => {
  const special = new Set();
  for (const v of VEHICLES) {
    const kinds = goalKinds(v);
    assert.equal(new Set(kinds).size, 3, v.id);
    assert.equal(kinds[0], 'star');
    assert.equal(kinds[2], 'flag');
    special.add(kinds[1]);
  }
  assert.deepEqual([...special].sort(), ['crash', 'honk', 'jump', 'nitro']);
  for (const g of Object.values(GOALS)) assert.ok(ICONS.includes(g.icon) && g.need > 0 && g.text);
});

test('what happens on the road counts toward the right goal, once', () => {
  assert.equal(goalKind({ type: 'score', kind: 'star' }), 'star');
  assert.equal(goalKind({ type: 'score', kind: 'smash' }), 'crash');
  assert.equal(goalKind({ type: 'score', kind: 'prop' }), 'crash');
  assert.equal(goalKind({ type: 'takedown' }), 'crash');
  assert.equal(goalKind({ type: 'score', kind: 'takedown' }), null, 'the points for it are not a second one');
  assert.equal(goalKind({ type: 'score', kind: 'jump' }), 'jump');
  assert.equal(goalKind({ type: 'score', kind: 'trick' }), 'jump');
  assert.equal(goalKind({ type: 'honk' }), 'honk');
  assert.equal(goalKind({ type: 'nitro' }), 'nitro');
  assert.equal(goalKind({ type: 'finish', place: 6 }), 'flag', 'any place will do');
  assert.equal(goalKind({ type: 'flagFinish' }), 'flag');
  assert.equal(goalKind({ type: 'eliminated' }), null);
  assert.equal(goalKind({ type: 'constructor' }), null);
  assert.equal(goalKind({ type: 'score', kind: 'constructor' }), null);
});

test('one press of nitro is one, however long it is held', () => {
  const s = new DrivingSession(buildTrack3D(TRACK_BY_ID['sunny-valley']), makeVehicle('bolt'), { trafficCount: 0 });
  let n = 0;
  const drive = (nitro, seconds) => {
    for (let t = 0; t < seconds; t += 1 / 120) {
      s.step(1 / 120, { steer: 0, analog: false, throttle: 1, brake: 0, nitro });
      n += s.events.filter((e) => e.type === 'nitro').length;
      s.events.length = 0;
    }
  };
  drive(false, 1);
  assert.equal(n, 0);
  drive(true, 20);
  assert.equal(n, 1);
  s.player.nitroFuel = 1;
  drive(false, 0.2);
  drive(true, 0.2);
  assert.equal(n, 2);
});

test('counts stop at the goal and ignore goals the vehicle does not have', () => {
  const record = {};
  const v = VEHICLES.find((x) => goalKinds(x)[1] === 'honk');
  assert.equal(addTo(record, v.id, 'crash'), null);
  assert.equal(addTo(record, 'nonsense', 'star'), null);
  assert.deepEqual(record, {});
  for (let i = 1; i < GOALS.honk.need; i++) assert.equal(addTo(record, v.id, 'honk').done, false);
  assert.equal(addTo(record, v.id, 'honk').done, true);
  assert.equal(addTo(record, v.id, 'honk'), null, 'done is done');
  assert.equal(stampsOf(record, v.id)[1].have, GOALS.honk.need);
  assert.equal(isGold(record, v.id), false);
});

test('each stamp pays once, the third turns the vehicle gold', () => {
  const store = memory();
  const c = campaign(store);
  finish(c, 'zippy');
  assert.ok(isGold(c.player.stamps, 'zippy'));
  assert.equal(goldCount(c.player.stamps), 1);
  const golds = c.pending.filter((p) => p.kind === 'gold');
  assert.deepEqual(golds, [{ kind: 'gold', id: 'zippy' }]);
  const { points } = c.progress;
  assert.ok(points > 0);
  finish(c, 'zippy');
  assert.equal(c.progress.points, points, 'nothing is paid twice');
  assert.ok(isGold(new Player(store).stamps, 'zippy'), 'saved');
});

test('damaged saves give no gold', () => {
  const store = memory();
  store.setItem('pocketracers.player', JSON.stringify({ v: 1, stamps: { 'zippy:star': -4, 'zippy:flag': 'x', 'ghost:star': 30, constructor: 9, 'constructor:star': 30 } }));
  const p = new Player(store);
  assert.equal(isGold(p.stamps, 'zippy'), false);
  assert.equal(goldCount(p.stamps), 0);
  assert.equal(new Player(memory()).stamps.zippy, undefined);
});

test('gold paints the whole vehicle, keeps the rest, and is never drawn by chance', () => {
  const v = VEHICLE_BY_ID.zippy;
  const custom = cleanLook(v, { finish: 'gold', body: '#1d4ed8', livery: 'dots', stDoor: 'star' });
  const look = resolveLook(v, custom);
  assert.equal(look.finish, 'gold');
  assert.notEqual(look.body, '#1d4ed8');
  assert.equal(look.livery, 'dots');
  assert.equal(look.stDoor, 'star');
  assert.equal(resolveLook(v, { ...custom, finish: 'gloss' }).body, '#1d4ed8', 'the old colour comes back');
  assert.ok(FINISHES.gold);
  const rng = mulberry32(5);
  for (let i = 0; i < 400; i++) assert.notEqual(randomLook(v, rng).finish, 'gold');
});
