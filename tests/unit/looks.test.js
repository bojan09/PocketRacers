import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { VEHICLES, VEHICLE_BY_ID, makeVehicle, resolveLook } from '../../src/data/vehicles.js';
import { KIT, LOOK_GROUPS, LOOK_KEYS, PALETTES, PATTERNS, STICKER_SPOTS, WHEEL_STYLES, TYRES, cleanLook, contrast, kitPart, kitSlots, randomLook, stickerSpots } from '../../src/data/looks.js';
import { STICKERS, stickerSvg } from '../../src/data/stickers.js';
import { MOUNTS } from '../../src/data/mounts.js';
import { PART_THUMBS, VEHICLE_THUMBS } from '../../src/data/thumbs.js';
import { paintPatternSwatch, paintWrap, wrapSpec } from '../../src/render3d/wrap.js';
import { boltOnPlacements, buildFleetCar, buildOriginalCar } from '../../src/render3d/carMeshes.js';
import { parseGlb, meshBounds } from '../../src/gl/glb.js';
import { packMesh } from '../../src/gl/packGlb.js';
import { Garage, sanitizeGarage } from '../../src/core/garage.js';
import { Player, levelFor, xpForLevel } from '../../src/core/player.js';
import { FEATS, TOKENS_PER_WORLD, isPrize, newPrizes, unlockState } from '../../src/data/unlocks.js';
import { mulberry32 } from '../../src/core/util.js';

const glb = (f) => {
  const b = readFileSync(new URL(`../../assets/models/${f}`, import.meta.url));
  return parseGlb(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
};
const wheels = glb('wheels.glb');
const parts = glb('accessories.glb');
const memory = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) };
};

/** A 2D context that only counts what is painted. */
function stubContext() {
  const calls = { n: 0 };
  const grad = { addColorStop() {} };
  return new Proxy(calls, {
    get(t, k) {
      if (k === 'n') return t.n;
      if (k in t) return t[k];
      if (/^create.*Gradient$/.test(k)) return () => grad;
      if (k === 'createPattern') return () => ({});
      if (k === 'measureText') return () => ({ width: 10, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 });
      if (k === 'getTransform') return () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 });
      return () => {
        if (/^(fill|stroke)/.test(k)) t.n++;
      };
    },
    set(t, k, v) {
      t[k] = v;
      return true;
    },
  });
}
class Path {}

test('catalogue: plenty of everything, each with a model or a picture', () => {
  assert.ok(Object.keys(WHEEL_STYLES).length >= 41, 'rims');
  assert.ok(Object.keys(PATTERNS).length >= 45, 'patterns');
  assert.ok(Object.keys(STICKERS).length >= 70, 'stickers');
  assert.ok(Object.keys(TYRES).length >= 16, 'tyres');
  for (const id of Object.keys(WHEEL_STYLES)) {
    if (id === 'stock') continue;
    assert.ok(wheels.meshes[id], `rim model ${id}`);
    assert.ok(`rim_${id}` in PART_THUMBS.index, `rim picture ${id}`);
  }
  let n = 0;
  for (const slot of Object.keys(KIT)) {
    for (const o of Object.keys(KIT[slot].options)) {
      const m = kitPart(slot, o);
      if (!m) continue;
      n++;
      assert.ok(parts.meshes[m], `part model ${m}`);
      assert.ok(m in PART_THUMBS.index, `part picture ${m}`);
    }
  }
  assert.ok(n >= 95, `${n} bolt-on parts`);
  for (const v of VEHICLES) assert.ok(v.id in VEHICLE_THUMBS.index, `picture of ${v.id}`);
  for (const id of Object.keys(STICKERS)) assert.match(stickerSvg(id, resolveLook(VEHICLES[0])), /^<svg[\s\S]*<\/svg>$/, id);
});

test('random look: valid for every vehicle, always a pattern and a sticker', () => {
  for (const v of VEHICLES) {
    assert.ok(stickerSpots(v).length >= 1, `${v.id} has a place for a sticker`);
    for (let seed = 1; seed <= 12; seed++) {
      const look = randomLook(v, mulberry32(seed * 977), { calm: seed % 3 === 0 });
      assert.deepEqual(cleanLook(v, look), look, `${v.id} survives validation`);
      assert.ok(look.livery && look.livery !== 'clean', `${v.id} pattern`);
      assert.ok(Object.keys(STICKER_SPOTS).some((s) => look[s] && look[s] !== 'none'), `${v.id} sticker`);
      assert.ok(look.rimStyle !== 'stock', `${v.id} rims`);
      assert.ok(makeVehicle(v.id, look).wrap, `${v.id} wrap`);
    }
  }
});

test('random looks differ from each other', () => {
  const v = VEHICLE_BY_ID.zippy;
  const seen = new Set();
  for (let i = 1; i <= 200; i++) seen.add(JSON.stringify(randomLook(v, mulberry32(i))));
  assert.equal(seen.size, 200);
});

test('palettes keep patterns visible on the paint', () => {
  assert.ok(PALETTES.length >= 40);
  for (const p of PALETTES) assert.ok(contrast(p[0], p[1]) >= 0.3, p.join(' '));
});

test('shuffle groups cover every choice once', () => {
  const keys = Object.values(LOOK_GROUPS).flat();
  assert.equal(new Set(keys).size, keys.length);
  for (const k of Object.keys(LOOK_KEYS)) assert.ok(keys.includes(k), k);
});

test('saved looks: bad values dropped, names from older saves carried over', () => {
  const v = VEHICLE_BY_ID.trailhound;
  assert.deepEqual(cleanLook(v, { body: 'red', livery: 'toString', rimStyle: '__proto__', stDoor: 'nope', num: 5.5, spoiler: 9, evil: 1 }), {});
  const old = cleanLook(v, { rimStyle: 'spokes', bullbar: 'bullbar', topper: 'duck' });
  assert.equal(old.rimStyle, 'five');
  assert.equal(old.face, 'bullbar');
  assert.equal(old.topper, 'duck');
  assert.equal(cleanLook(v, { num: 7 }).num, 7);
  const g = sanitizeGarage({ v: 1, owned: ['zippy'], custom: { zippy: { livery: 'flames', stDoor: 'number', num: 42 } } });
  assert.deepEqual(g.custom.zippy, { livery: 'flames', stDoor: 'number', num: 42 });
});

test('every pattern paints; stickers and numbers are drawn on top', () => {
  const v = VEHICLE_BY_ID.scythe;
  for (const livery of Object.keys(PATTERNS)) {
    if (livery === 'clean') continue;
    const c = stubContext();
    paintWrap(c, wrapSpec(v, resolveLook(v, { livery })), 512, Path);
    assert.ok(c.n > 0, livery);
    const s = stubContext();
    paintPatternSwatch(s, 84, 50, livery, resolveLook(v, { livery }), Path);
    assert.ok(s.n > 0, `${livery} swatch`);
  }
  const plain = stubContext();
  const dressed = stubContext();
  paintWrap(plain, wrapSpec(v, resolveLook(v, { livery: 'dots', stDoor: 'none', stRear: 'none', stHood: 'none', stRoof: 'none' })), 512, Path);
  paintWrap(dressed, wrapSpec(v, resolveLook(v, { livery: 'dots', stDoor: 'number', stHood: 'crown' })), 512, Path);
  assert.ok(dressed.n > plain.n);
});

test('bolt-ons sit on the vehicle and clear the tyres (every part, every vehicle)', () => {
  const surface = () => ({ rgb: [1, 1, 1] });
  const cache = new Map();
  let checked = 0;
  for (const v of VEHICLES) {
    const slots = kitSlots(v);
    const at = MOUNTS[v.id];
    const wheelsOf = !v.glb ? buildOriginalCar(makeVehicle(v.id), wheels, parts).anchors : null;
    const list = wheelsOf ? wheelsOf.wheels.map((w, i) => [...w, wheelsOf.wheelR[i], 0.24]) : v.meta.wheels.map((w) => [w[0], w[1], w[2], w[3], w[4]]);
    for (const slot of slots) {
      for (const o of Object.keys(KIT[slot].options)) {
        const name = kitPart(slot, o);
        if (!name) continue;
        for (const { xf } of boltOnPlacements(makeVehicle(v.id, { [slot]: o }))) {
          const key = `${name}|${JSON.stringify(xf)}`;
          if (cache.has(key)) continue;
          cache.set(key, 1);
          const f = new Float32Array(packMesh(parts.meshes[name], surface, xf).vertices);
          for (let i = 0; i < f.length; i += 6) {
            const [x, y, z] = [f[i], f[i + 1], f[i + 2]];
            assert.ok(Number.isFinite(x + y + z), `${v.id} ${name}`);
            assert.ok(y > -0.02, `${v.id} ${name} below the road: ${y.toFixed(2)}`);
            assert.ok(Math.abs(x) < at.box[3] + 1.1, `${v.id} ${name} sticks out sideways`);
            for (const [wx, wy, wz, r, w] of list) assert.ok(Math.abs(x - wx) > w / 2 - 0.03 || Math.hypot(y - wy, z - wz) > r - 0.03, `${v.id} ${name} inside a tyre at ${[x, y, z].map((n) => n.toFixed(2))} wheel ${[wx, wy, wz, r, w]}`);
          }
          checked++;
        }
      }
    }
  }
  assert.ok(checked > 1000, `${checked} placements`);
});

test('a fully dressed vehicle stays within the triangle budget', () => {
  const heavy = (slot) => Object.keys(KIT[slot].options).map((o) => [o, kitPart(slot, o)]).filter(([, m]) => m).sort((a, b) => parts.meshes[b[1]].count - parts.meshes[a[1]].count)[0][0];
  const kit = Object.fromEntries(Object.keys(KIT).map((s) => [s, heavy(s)]));
  const v = VEHICLE_BY_ID.scythe;
  const def = makeVehicle('scythe', { ...kit, neon: '#ff2e88' });
  const car = buildFleetCar(def, glb(`vehicles/${v.id}.glb`), wheels, parts);
  const tris = (m) => (m ? (m.indices ? m.indices.length : m.vertices.byteLength / 24) / 3 : 0);
  assert.ok(tris(car.extras) > 200 && tris(car.extras) < 9000, `${tris(car.extras)} extra triangles`);
  assert.ok(meshBounds(parts.meshes[kitPart('topper', 'crown')]).hi[1] > 0.1);
});

test('levels: rise ever more slowly, saved per player, bad saves survive', () => {
  assert.equal(levelFor(0), 1);
  for (let l = 2; l < 60; l++) assert.ok(xpForLevel(l + 1) - xpForLevel(l) >= xpForLevel(l) - xpForLevel(l - 1), `level ${l}`);
  const s = memory();
  const p = new Player(s);
  assert.equal(p.addXp(xpForLevel(4)), 3);
  p.toggleFavourite('scythe');
  p.save();
  const q = new Player(s);
  assert.equal(q.level, 4);
  assert.ok(q.isFavourite('scythe'));
  s.setItem('pocketracers.player', '{"v":1,"xp":"lots","cups":[1],"favourites":[1,"zippy"]}');
  assert.deepEqual([new Player(s).xp, new Player(s).favourites], [0, ['zippy']]);
});

test('unlocks: prizes are won, never bought; every fleet vehicle has a way in', () => {
  const player = new Player(memory());
  const garage = new Garage(memory());
  const ctx = { points: 1e9, level: 60, stars: 999, player, owned: 3 };
  const rich = { spend: () => true };
  let prizes = 0;
  for (const v of VEHICLES) {
    const u = unlockState(v, ctx);
    assert.ok(u.text, v.id);
    if (isPrize(v)) {
      prizes++;
      assert.ok(!garage.owns(v.id) && !u.ok && !garage.unlock(v.id, rich), `${v.id} is a prize`);
      if (v.unlock.feat) assert.ok(FEATS[v.unlock.feat], v.unlock.feat);
    } else assert.ok(u.ok, `${v.id} can be bought`);
  }
  assert.equal(prizes, 20);
  assert.equal(newPrizes(VEHICLES, garage, ctx).length, 0);
  player.cups.pro = 3;
  player.tokens['neon-tokyo-1'] = player.tokens['neon-tokyo-2'] = player.tokens['neon-tokyo-3'] = 31;
  assert.equal(TOKENS_PER_WORLD, 15);
  const won = newPrizes(VEHICLES, garage, ctx).map((v) => v.id).sort();
  assert.deepEqual(won, ['ghost-kei', 'voltaic']);
  assert.ok(garage.award('voltaic') && garage.owns('voltaic') && !garage.award('voltaic'));
});
