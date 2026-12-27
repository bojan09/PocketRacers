import test from 'node:test';
import assert from 'node:assert/strict';
import { MudMap, SIZE, hitShape, reach } from '../../src/render3d/mud.js';
import { MeshBuilder } from '../../src/gl/meshBuilder.js';
import { packVertices } from '../../src/gl/gl.js';
import { buildOriginalCar } from '../../src/render3d/carMeshes.js';
import { VEHICLES, makeVehicle } from '../../src/data/vehicles.js';
import { Player } from '../../src/core/player.js';

const BOX = [-2, 4, 1.4, 0.9, 0]; // nose, length, height, half width, ride height
/** A plain brick of a car. */
function brick() {
  const m = new MeshBuilder();
  m.box(0, 0.7, 0, 0.9, 0.7, 2, [1, 0, 0]);
  return { vertices: packVertices(m.array(), m.vertexCount), indices: null };
}
const memory = () => {
  const d = {};
  return { getItem: (k) => d[k] ?? null, setItem: (k, v) => (d[k] = v) };
};

test('mud spreads evenly: at every level about that much of the car is covered', () => {
  const mud = new MudMap();
  for (const level of [0.2, 0.5, 0.9]) {
    let n = 0;
    for (let k = 0; k < SIZE * SIZE; k++) if (mud.data[k * 2] >= reach(level) * 255) n++;
    assert.ok(Math.abs(n / (SIZE * SIZE) - level * 0.86) < 0.02, `${level}: ${(n / (SIZE * SIZE)).toFixed(2)}`);
  }
});

test('a ray finds the place under the finger', () => {
  const p = hitShape(brick(), [5, 0.7, 0.5], [-1, 0, 0]);
  assert.ok(Math.abs(p[0] - 0.9) < 1e-4 && Math.abs(p[2] - 0.5) < 1e-4, 'the near side, not the far one');
  assert.equal(hitShape(brick(), [5, 3, 0], [-1, 0, 0]), null);
});

test('rubbing cleans where the finger is, and the same place on the other side', () => {
  const mud = new MudMap();
  mud.setBody(brick(), BOX);
  assert.equal(mud.left(0.9), 1);
  const at = (p, n) => mud.data[mud.texelAt(p, n) * 2 + 1];
  assert.ok(mud.rub([0.9, 0.7, 0], 0.5) > 0);
  assert.equal(at([0.9, 0.7, 0], [1, 0, 0]), 0);
  assert.equal(at([-0.9, 0.7, 0], [-1, 0, 0]), 0, 'mirrored');
  assert.equal(at([0.9, 0.7, 1.4], [1, 0, 0]), 255, 'not a metre away');
  assert.equal(at([0, 1.4, 0], [0, 1, 0]), 255, 'nor on the roof');
  assert.equal(mud.rub([0.9, 0.7, 0], 0.5), 0, 'nothing more to rub off there');
  const left = mud.left(0.9);
  assert.ok(left < 1 && left > 0.6, String(left));
  // The nose and the roof, too.
  mud.rub([0, 0.7, -2], 0.4);
  assert.equal(at([0, 0.7, -2], [0, 0, -1]), 0);
  mud.rub([0.3, 1.4, 0], 0.4);
  assert.equal(at([0.3, 1.4, 0], [0, 1, 0]), 0);
});

test('a rinse from nose to tail leaves nothing', () => {
  const mud = new MudMap();
  mud.setBody(brick(), BOX);
  mud.rinse(0.5);
  assert.ok(mud.left(1) > 0.3 && mud.left(1) < 0.7);
  mud.rinse(1);
  assert.equal(mud.left(1), 0);
  mud.reset();
  assert.equal(mud.left(1), 1);
});

test('every kind of vehicle can be rubbed clean by going over its sides, top and ends', () => {
  const kinds = [...new Map(VEHICLES.filter((v) => !v.glb).map((v) => [v.family, v])).values()];
  assert.ok(kinds.length > 10);
  for (const v of kinds) {
    const cpu = buildOriginalCar(makeVehicle(v.id), null);
    const [front, length, height, half] = cpu.anchors.mudBox;
    for (const q of cpu.anchors.mudBox) assert.ok(Number.isFinite(q), v.id);
    const mud = new MudMap();
    mud.setBody(cpu.body, [front, length, height, half, cpu.anchors.ride]);
    const r = Math.max(0.36, length * 0.105);
    // Fingers from the side, from above, from the front and the back.
    const rays = [];
    for (let z = front; z <= front + length; z += r * 0.7) {
      for (let y = 0.2; y < height; y += r * 0.6) rays.push([[9, y, z], [-1, -0.05, 0]]);
      for (let x = 0; x <= half; x += r * 0.6) rays.push([[x, 9, z], [0, -1, 0]]);
    }
    for (let x = 0; x <= half; x += r * 0.6) for (let y = 0.2; y < height; y += r * 0.6) rays.push([[x, y, front - 9], [0, 0, 1]], [[x, y, front + length + 9], [0, 0, -1]]);
    for (const [o, d] of rays) {
      const p = hitShape(cpu.body, o, d);
      if (p) mud.rub(p, r);
    }
    assert.ok(mud.left(0.86) < 0.2, `${v.id}: ${(mud.left(0.86) * 100).toFixed(0)}% left`);
  }
});

test('how dirty each vehicle is gets saved; damaged saves are cleaned', () => {
  const store = memory();
  const p = new Player(store);
  p.setMud('zippy', 41.7);
  p.setMud('chomper', 400);
  p.setMud('lynx', 20);
  p.setMud('lynx', 0);
  p.save();
  assert.deepEqual(new Player(store).mud, { zippy: 41, chomper: 100 });
  store.setItem('pocketracers.player', JSON.stringify({ v: 1, mud: { zippy: 'x', bean: -4, hopper: 1e9 } }));
  assert.deepEqual(new Player(store).mud, { hopper: 100 });
});
