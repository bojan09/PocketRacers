// The 100 Blender-modelled vehicles: data, geometry and driving.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { FLEET, FLEET_CLASSES, FLEET_CLASS_ORDER, RARITIES } from '../../src/data/fleet.js';
import { VEHICLES, ORIGINALS, makeVehicle, vehicleStats } from '../../src/data/vehicles.js';
import { familyInfo } from '../../src/data/vehicleFamilies.js';
import { ENGINE_PROFILES } from '../../src/audio/engine.js';
import { VOICES } from '../../src/audio/engineSynth.js';
import { parseGlb, meshBounds } from '../../src/gl/glb.js';
import { buildFleetCar, slotSurfaces } from '../../src/render3d/carMeshes.js';
import { GPU_STRIDE } from '../../src/gl/gl.js';

const load = (path) => {
  const b = readFileSync(new URL(`../../${path}`, import.meta.url));
  return parseGlb(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
};
const wheels = load('assets/models/wheels.glb');
const models = Object.fromEntries(FLEET.map((v) => [v.id, load(v.glb)]));

test('fleet: exactly 100 new vehicles in 12 classes and 5 rarities', () => {
  assert.equal(FLEET.length, 100);
  assert.equal(new Set(FLEET.map((v) => v.id)).size, 100);
  assert.equal(new Set(FLEET.map((v) => v.name)).size, 100);
  assert.equal(VEHICLES.length, ORIGINALS.length + 100);
  assert.ok(!FLEET.some((v) => ORIGINALS.some((o) => o.id === v.id || o.name === v.name)), 'all new');
  assert.equal(FLEET_CLASS_ORDER.length, 12);
  for (const c of FLEET_CLASS_ORDER) assert.ok(FLEET.filter((v) => v.family === c).length >= 8, c);
  for (const r of RARITIES) assert.ok(FLEET.filter((v) => v.rarity === r).length >= 9, r);
  for (const v of FLEET) {
    assert.ok(v.blurb && v.best, `${v.id} says what it is good at`);
    assert.ok(v.unlock, `${v.id} unlock`);
    assert.ok(FLEET_CLASSES[v.family], `${v.id} class`);
  }
});

test('fleet: a model file and a Blender source per vehicle, none left over', () => {
  const ids = new Set(FLEET.map((v) => v.id));
  const glbs = readdirSync(new URL('../../assets/models/vehicles/', import.meta.url)).map((f) => f.replace('.glb', ''));
  assert.deepEqual(new Set(glbs), ids);
  for (const v of FLEET) assert.ok(existsSync(new URL(`../../assets/blender/source/vehicles/${v.family}/${v.id}.blend`, import.meta.url)), `${v.id}.blend`);
});

test('fleet: every body is its own geometry, not a recolour or a stretched copy', () => {
  // Compare silhouettes: where the body is, on a coarse grid over its own
  // bounding box, so a scaled copy of another car would match exactly.
  const print = (m) => {
    const b = meshBounds(m);
    const N = 14;
    const g = new Set();
    for (let i = 0; i < m.count; i++) {
      const c = [0, 1, 2].map((k) => Math.min(N - 1, Math.floor(((m.pos[i * 3 + k] - b.lo[k]) / (b.hi[k] - b.lo[k])) * N)));
      g.add(c[0] * N * N + c[1] * N + c[2]);
    }
    return g;
  };
  const prints = FLEET.map((v) => [v.id, print(models[v.id].meshes.near), models[v.id].meshes.near.count]);
  const counts = new Map();
  for (let i = 0; i < prints.length; i++) {
    counts.set(prints[i][2], (counts.get(prints[i][2]) || 0) + 1);
    for (let j = i + 1; j < prints.length; j++) {
      const [a, A] = prints[i];
      const [b, B] = prints[j];
      let same = 0;
      for (const c of A) if (B.has(c)) same++;
      const iou = same / (A.size + B.size - same);
      assert.ok(iou < 0.72, `${a} and ${b} look alike (${iou.toFixed(2)})`);
    }
  }
});

test('fleet: sane geometry, a lighter far model, lights and glass', () => {
  for (const v of FLEET) {
    const { near, far } = models[v.id].meshes;
    const tris = (m) => m.prims.reduce((s, p) => s + p.idx.length / 3, 0);
    assert.ok(tris(near) > 1200 && tris(near) < 9000, `${v.id}: ${tris(near)} triangles`);
    assert.ok(tris(far) < tris(near) * 0.8 && tris(far) < 3000, `${v.id} far: ${tris(far)}`);
    const b = meshBounds(near);
    for (const k of [0, 1, 2]) assert.ok(Number.isFinite(b.lo[k]) && b.hi[k] - b.lo[k] < 8, `${v.id} size`);
    assert.ok(b.hi[2] - b.lo[2] > 1.4, `${v.id} length`);
    assert.ok(b.lo[1] > -0.06, `${v.id} sinks into the road: ${b.lo[1].toFixed(2)}`);
    const mats = new Set(near.prims.map((p) => p.mat));
    assert.ok(mats.has('lamp'), `${v.id} has brake lights`);
    assert.ok(mats.has('body'), `${v.id} can be repainted`);
    // Known material names only.
    const surf = slotSurfaces(makeVehicle(v.id).paint);
    for (const m of mats) assert.ok(surf(m), `${v.id} material ${m}`);
  }
});

test('fleet: builds for the GPU with wheels on the ground', () => {
  for (const v of FLEET) {
    const def = makeVehicle(v.id);
    const car = buildFleetCar(def, models[v.id], wheels);
    assert.ok(car.body.vertices.byteLength % GPU_STRIDE === 0 && car.body.indices.length > 3000, v.id);
    const { anchors } = car;
    anchors.wheels.forEach((w, i) => assert.ok(Math.abs(w[1] - anchors.wheelR[i]) < 0.02, `${v.id} wheel ${i} off the ground`));
    if (!v.meta.hover && v.meta.wheels.length) assert.ok(anchors.steer.some(Boolean), `${v.id} steers`);
  }
});

test('fleet: tyres never cut through bodywork, even on full lock', () => {
  const bad = [];
  // Wheels inside spats, spheres or a sealed shell: the cover wraps the tyre.
  const covered = new Set(['mach-needle', 'sundial', 'orbis', 'sole-mate']);
  for (const v of FLEET) {
    if (covered.has(v.id)) continue;
    const m = models[v.id].meshes.near;
    const W = v.meta.wheels.map(([x, y, z, r, w, steer]) => ({ x, y, z, r: r - 0.03, hw: w / 2 - 0.03, angles: steer ? [-1, 0, 1].map((k) => k * steer * v.meta.maxSteer) : [0] }));
    const painted = m.prims.filter((p) => p.mat === 'body' || p.mat === 'accent' || p.mat === 'stripe' || p.mat === 'glass');
    let hits = 0;
    for (const p of painted) {
      for (let t = 0; t < p.idx.length; t += 3) {
        const c = [0, 1, 2].map((k) => (m.pos[p.idx[t] * 3 + k] + m.pos[p.idx[t + 1] * 3 + k] + m.pos[p.idx[t + 2] * 3 + k]) / 3);
        for (const w of W) {
          const px = c[0] - w.x;
          const py = c[1] - w.y;
          const pz = c[2] - w.z;
          if (py * py + pz * pz > (w.r + w.hw) ** 2) continue;
          for (const a of w.angles) {
            const lx = Math.cos(a) * px - Math.sin(a) * pz;
            const lz = Math.sin(a) * px + Math.cos(a) * pz;
            if (Math.abs(lx) < w.hw && py * py + lz * lz < w.r * w.r) {
              hits++;
              break;
            }
          }
        }
      }
    }
    if (hits) bad.push(`${v.id}: ${hits}`);
  }
  assert.deepEqual(bad, []);
});

test('fleet: every engine has a voice and a gearbox; classes and stats are complete', () => {
  const engines = new Set();
  for (const v of FLEET) {
    const def = makeVehicle(v.id);
    assert.ok(ENGINE_PROFILES[def.engine], `${v.id}: ${def.engine} gearbox`);
    assert.ok(VOICES[def.engine], `${v.id}: ${def.engine} voice`);
    engines.add(def.engine);
    assert.ok(familyInfo(v.family).label, v.family);
    const s = vehicleStats(v.id);
    for (const [k, x] of Object.entries(s)) if (typeof x === 'number') assert.ok(x >= 1 && x <= 10, `${v.id} ${k} ${x}`);
  }
  assert.ok(engines.size >= 18, `${engines.size} different engines`);
});

test('fleet: no vehicle is beaten on every count, so each has a use', () => {
  // A vehicle is pointless if a cheaper one is at least as good at everything.
  const keys = ['maxSpeed', 'accel', 'brake', 'grip', 'steerSpeed', 'offroadTop', 'offroadGrip', 'iceGrip', 'wetGrip', 'tough', 'drift'];
  const all = FLEET.map((v) => ({ v, h: makeVehicle(v.id).handling }));
  const cost = (v) => RARITIES.indexOf(v.rarity) * 1e6 + (v.price || 0);
  for (const a of all) {
    const better = all.find((b) => b !== a && cost(b.v) <= cost(a.v) && keys.every((k) => (b.h[k] ?? 0) >= (a.h[k] ?? 0)));
    assert.ok(!better, `${a.v.id} is outclassed everywhere by ${better?.v.id}`);
  }
});
