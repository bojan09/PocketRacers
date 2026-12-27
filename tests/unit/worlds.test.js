// The ten worlds: content, layouts, shortcuts, and that a full field of AI
// drivers gets round every one of the thirty tracks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WORLDS, WORLD_TRACKS, tracksOf, opensAt } from '../../src/data/worlds/index.js';
import { TRACKS } from '../../src/data/tracks/index.js';
import { TOKENS_PER_TRACK } from '../../src/world/layoutFeatures.js';
import { TOKENS_PER_WORLD, WORLD_PRIZES } from '../../src/data/unlocks.js';
import { HAZARDS, PATCHES } from '../../src/world/hazards.js';
import { buildTrack3D, makeFrame } from '../../src/world/track3d.js';
import { parseGlb } from '../../src/gl/glb.js';
import { DrivingSession } from '../../src/sim/session.js';
import { Race } from '../../src/sim/race.js';
import { makeVehicle, VEHICLES } from '../../src/data/vehicles.js';

const built = new Map();
const trackOf = (d) => built.get(d.id) || built.set(d.id, buildTrack3D(d)).get(d.id);

test('exactly ten new worlds with three layouts each, next to the nine older tracks', () => {
  assert.equal(WORLDS.length, 10);
  assert.equal(new Set(WORLDS.map((w) => w.id)).size, 10);
  assert.equal(new Set(WORLDS.map((w) => w.name)).size, 10);
  assert.equal(WORLD_TRACKS.length, 30);
  assert.equal(new Set(WORLD_TRACKS.map((t) => t.id)).size, 30);
  assert.equal(new Set(WORLD_TRACKS.map((t) => t.name)).size, 30, 'layout names');
  assert.equal(TRACKS.length, 9);
  for (const w of WORLDS) {
    assert.equal(tracksOf(w.id).length, 3);
    assert.ok(w.blurb && w.music && w.ambience && w.rival.name, w.id);
    assert.ok(VEHICLES.some((v) => v.id === w.rival.car), `${w.id} rival car`);
    assert.ok(WORLD_PRIZES[w.id], `${w.id} prize`);
  }
  // Worlds share no surface palette or music.
  assert.equal(new Set(WORLDS.map((w) => w.music)).size, 10);
  assert.equal(new Set(WORLDS.map((w) => w.palette.grass + w.palette.road)).size, 10);
});

test('worlds open one after another as the player level rises', () => {
  assert.equal(WORLDS[0].level, 1, 'the first world is open from the start');
  for (let i = 1; i < WORLDS.length; i++) assert.ok(WORLDS[i].level > WORLDS[i - 1].level, WORLDS[i].id);
  for (const t of WORLD_TRACKS) assert.ok(opensAt(t.level).includes(t));
});

test('every prop a world places is in its model pack, with a budget', () => {
  for (const w of WORLDS) {
    const file = readFileSync(new URL(`../../assets/models/worlds/${w.id}.glb`, import.meta.url));
    const { meshes } = parseGlb(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
    const need = new Set(['token', 'gate', ...w.smash, w.gate]);
    for (const d of tracksOf(w.id)) {
      for (const r of d.decor) for (const p of r.p || r.at.map((a) => a.p)) need.add(p);
      for (const h of d.hazards) need.add({ lavaspout: 'vent' }[h.kind] || h.model || HAZARDS[h.kind].model);
      for (const q of d.patches || []) assert.ok(PATCHES[q.kind], q.kind);
    }
    for (const p of need) assert.ok(meshes[p], `${w.id}: no model "${p}"`);
    for (const [name, m] of Object.entries(meshes)) assert.ok(m.count < 65536, `${name} fits 16-bit indices`);
  }
});

test('layouts: length, ramps, hazards, tokens and shortcuts', () => {
  assert.equal(TOKENS_PER_WORLD, TOKENS_PER_TRACK * 3);
  for (const d of WORLD_TRACKS) {
    const T = trackOf(d);
    const len = T.count * T.segmentLength * T.metresPerUnit;
    assert.ok(len > 1400 && len < 2800, `${d.id} is ${len.toFixed(0)} m`);
    assert.equal(T.ramps.length, d.ramps.length, `${d.id} ramps placed`);
    assert.ok(T.hazards.length >= 2, `${d.id} hazards`);
    assert.equal(T.tokenDefs.length, TOKENS_PER_TRACK, `${d.id} tokens`);
    assert.ok(T.boosts.length >= 1, `${d.id} boosts`);
    assert.ok(T.decor.length > 150, `${d.id} scenery ${T.decor.length}`);
    for (const r of T.routes) assert.ok(r.lengthM < r.mainM - 20, `${d.id} ${r.name} is no shortcut`);
    // Solid ground everywhere: finite positions, no wild slopes.
    for (const s of T.segments) assert.ok(s.pos.every(Number.isFinite) && Math.abs(s.slope) < 0.32, `${d.id} slope ${s.slope} at ${s.index}`);
  }
  for (const w of WORLDS) assert.ok(tracksOf(w.id).some((d) => d.routes.length), `${w.id} has a shortcut`);
});

test('no road or shortcut lies under the water', () => {
  for (const d of [...TRACKS, ...WORLD_TRACKS]) {
    if (d.waterLevel === undefined) continue;
    const T = trackOf(d);
    const f = makeFrame();
    for (let route = 0; route <= T.routes.length; route++) {
      const r = T.routes[route - 1];
      const from = r ? r.i0 : 0;
      for (let i = 0; i < (r ? r.n : T.count); i += 2) {
        T.frame(((from + i) % T.count) * T.segmentLength, 0, f, route);
        assert.ok(f.pos[1] > d.waterLevel + 0.3, `${d.id} route ${route} is ${(d.waterLevel - f.pos[1]).toFixed(1)} m under water at ${i}`);
      }
    }
  }
});

test('scenery stays off the roads', () => {
  for (const d of WORLD_TRACKS) {
    const T = trackOf(d);
    for (const o of T.decor) {
      if (o.y !== null) continue; // gates, arches and lamps placed on purpose
      const half = d.propSizes[o.p] * o.s;
      for (let k = -12; k <= 12; k += 3) {
        const s = T.segments[(o.seg + k + T.count) % T.count];
        if (s.elevated) continue;
        const gap = Math.hypot(o.x - s.pos[0], o.z - s.pos[2]);
        // Torii gates and arches span the road: their middle is on it.
        if (['torii', 'arch', 'ice_arch', 'press_frame', 'pylon'].includes(o.p)) continue;
        assert.ok(gap > T.roadHalfWidthM + Math.min(half, 3) * 0.3, `${d.id}: ${o.p} ${gap.toFixed(1)} m from the centre line`);
      }
    }
  }
});

const IDLE = { steer: 0, analog: false, throttle: 0, brake: 0, nitro: false };
for (const w of WORLDS) {
  test(`${w.name}: AI drivers get round every layout`, () => {
    for (const d of tracksOf(w.id)) {
      const S = new DrivingSession(trackOf(d), makeVehicle('zippy'));
      const field = ['comet', 'bolt', 'trailhound', w.rival.loan || w.rival.car].map((id) => ({ car: makeVehicle(id), name: id }));
      const race = new Race(S, { opponents: field, laps: 1, gridSlot: 4 });
      S.player.z = S.player.prevZ = 0; // parked out of the way
      const took = new Set();
      const done = new Map();
      for (let t = 0; t < 150 && done.size < field.length; t += 1 / 120) {
        race.step(1 / 120, IDLE);
        for (const r of S.racers) {
          if (r.p.route) took.add(r.p.route);
          if (r.p.lap > 1 && !done.has(r)) done.set(r, t);
        }
      }
      const stuck = S.racers.filter((r) => !done.has(r)).map((r) => `${r.name} at ${(r.p.z / S.track.length).toFixed(3)}`);
      assert.equal(done.size, field.length, `${d.id}: ${stuck.join(', ')}`);
      if (process.env.LAPS) console.log(d.id, [...done.values()].map((t) => (t - 3).toFixed(1)).join(' '), 'routes', [...took].join(','));
    }
  });
}
