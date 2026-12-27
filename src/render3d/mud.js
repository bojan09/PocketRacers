// Mud on the player's vehicle, and rubbing it off again. One small texture
// says where mud sticks first and how much of it is still there. It lies on
// the body the way wraps do (see render3d/wrap.js and `wrapUv` in gl.js):
//   0    .. 0.31  left flank      0.31 .. 0.62  right flank
//   0.62 .. 1     top, unfolded over the nose and tail by the car's height
// Pure arrays, no DOM, so tests can run it.

import { mulberry32 } from '../core/util.js';

export const SIZE = 128;
const SAMPLES = 500; // points on the body that say how clean it is

/** Smooth noise in space, 0..1. */
function noise3(seed) {
  const r = mulberry32(seed);
  const T = Float32Array.from({ length: 4096 }, () => r());
  const at = (x, y, z) => T[((x & 15) << 8) | ((y & 15) << 4) | (z & 15)];
  const f = (t) => t * t * (3 - 2 * t);
  return (x, y, z) => {
    const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
    const [u, v, w] = [f(x - i), f(y - j), f(z - k)];
    const row = (b, c) => at(i, b, c) * (1 - u) + at(i + 1, b, c) * u;
    const side = (c) => row(j, c) * (1 - v) + row(j + 1, c) * v;
    return side(k) * (1 - w) + side(k + 1) * w;
  };
}

/**
 * Where texel (i, j) lies on a body: `s` the band (-1 left, 1 right, 0 top),
 * x across (-1..1), h up (0..1), z along (0 nose .. 1 tail). For the top band
 * the ends hang down over the nose and tail; `over` is height / length.
 */
function placeOf(i, j, over) {
  const u = (i + 0.5) / SIZE;
  const v = (j + 0.5) / SIZE;
  if (v < 0.62) {
    const s = v < 0.31 ? -1 : 1;
    return { s, x: s, h: Math.min(1, Math.max(0, ((s < 0 ? 0.306 : 0.616) - v) / 0.302)), z: u };
  }
  const x = Math.min(1, Math.max(-1, (v - 0.81) / 0.186));
  const along = u * (1 + 2 * over) - over; // in car lengths
  if (along < 0) return { s: 0, x, h: 1 + along / over, z: 0, end: true };
  if (along > 1) return { s: 0, x, h: 1 - (along - 1) / over, z: 1, end: true };
  return { s: 0, x, h: 1, z: along };
}

let shared = null;
/** Where mud sticks first (255) and last (0), spread evenly over 0..255. */
function pattern() {
  if (shared) return shared;
  const n1 = noise3(7);
  const n2 = noise3(19);
  const r = mulberry32(3);
  // Splashes thrown up by the wheels.
  const splats = Array.from({ length: 34 }, () => ({ x: r() * 2 - 1, h: r() ** 1.6, z: r(), r: 0.05 + r() * 0.13 }));
  const v = new Float32Array(SIZE * SIZE);
  for (let j = 0; j < SIZE; j++) {
    for (let i = 0; i < SIZE; i++) {
      const p = placeOf(i, j, 0.32);
      const [X, Y, Z] = [p.x * 0.95, p.h * 1.35, p.z * 4.3]; // metres of a middling car
      let q = n1(X * 1.5 + 9, Y * 1.5, Z * 1.5) * 0.62 + n2(X * 4, Y * 4 + 5, Z * 4) * 0.38;
      q += (1 - p.h) * 0.34;
      for (const s of splats) {
        const d = Math.hypot((p.x - s.x) * 0.95, (p.h - s.h) * 1.35, (p.z - s.z) * 4.3) / (s.r * 3);
        if (d < 1) q += (1 - d * d) * 0.45;
      }
      v[j * SIZE + i] = q;
    }
  }
  const order = [...v.keys()].sort((a, b) => v[a] - v[b]);
  shared = new Uint8Array(v.length);
  order.forEach((at, rank) => (shared[at] = Math.round((rank / (v.length - 1)) * 255)));
  return shared;
}

/** How much of the pattern shows at a mud level of 0..1 (as in the shader). */
export const reach = (level) => 1 - level * 0.86;

/** Where a ray first meets a mesh, in the mesh's own space, or null. */
export function hitShape({ vertices, indices }, o, d) {
  const f = new Float32Array(vertices);
  const count = indices ? indices.length : f.length / 6;
  let best = Infinity;
  let at = -1;
  for (let k = 0; k < count; k += 3) {
    const a = (indices ? indices[k] : k) * 6;
    const b = (indices ? indices[k + 1] : k + 1) * 6;
    const c = (indices ? indices[k + 2] : k + 2) * 6;
    const ax = f[a];
    const ay = f[a + 1];
    const az = f[a + 2];
    const e1x = f[b] - ax;
    const e1y = f[b + 1] - ay;
    const e1z = f[b + 2] - az;
    const e2x = f[c] - ax;
    const e2y = f[c + 1] - ay;
    const e2z = f[c + 2] - az;
    const px = d[1] * e2z - d[2] * e2y;
    const py = d[2] * e2x - d[0] * e2z;
    const pz = d[0] * e2y - d[1] * e2x;
    const det = e1x * px + e1y * py + e1z * pz;
    if (Math.abs(det) < 1e-12) continue;
    const tx = o[0] - ax;
    const ty = o[1] - ay;
    const tz = o[2] - az;
    const u = (tx * px + ty * py + tz * pz) / det;
    if (u < 0 || u > 1) continue;
    const qx = ty * e1z - tz * e1y;
    const qy = tz * e1x - tx * e1z;
    const qz = tx * e1y - ty * e1x;
    const v = (d[0] * qx + d[1] * qy + d[2] * qz) / det;
    if (v < 0 || u + v > 1) continue;
    const t = (e2x * qx + e2y * qy + e2z * qz) / det;
    if (t > 0.01 && t < best) [best, at] = [t, k];
  }
  return at < 0 ? null : [o[0] + d[0] * best, o[1] + d[1] * best, o[2] + d[2] * best];
}

export class MudMap {
  constructor() {
    this.data = new Uint8Array(SIZE * SIZE * 2);
    const P = pattern();
    for (let k = 0; k < P.length; k++) this.data[k * 2] = P[k];
    this.reset();
  }

  /** As muddy as it gets. */
  reset() {
    for (let k = 1; k < this.data.length; k += 2) this.data[k] = 255;
    this.dirty = true;
  }

  /**
   * The body to clean. @param box [nose z, length, height, half width, ride height]
   * Points spread over the body (not its underside) tell how clean it is.
   */
  setBody(shape, box, seed = 1) {
    this.box = box;
    const [front, L, H, half, ride] = box;
    this.places = Array.from({ length: SIZE * SIZE }, (_, k) => {
      const p = placeOf(k % SIZE, (k / SIZE) | 0, H / L);
      return { ...p, X: p.x * half, Y: ride + p.h * H, Z: front + p.z * L };
    });
    const f = new Float32Array(shape.vertices);
    const { indices } = shape;
    const count = indices ? indices.length : f.length / 6;
    const list = [];
    let sum = 0;
    for (let k = 0; k < count; k += 3) {
      const [a, b, c] = [0, 1, 2].map((q) => (indices ? indices[k + q] : k + q) * 6);
      const u = [f[b] - f[a], f[b + 1] - f[a + 1], f[b + 2] - f[a + 2]];
      const v = [f[c] - f[a], f[c + 1] - f[a + 1], f[c + 2] - f[a + 2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const area = Math.hypot(...n);
      if (area < 1e-6) continue;
      const mid = [0, 1, 2].map((q) => (f[a + q] + f[b + q] + f[c + q]) / 3);
      // Only the outer shell: seats and floors never get rubbed.
      const out = Math.abs(mid[0]) > half * 0.6 || mid[1] > ride + H * 0.45 || mid[2] < front + L * 0.12 || mid[2] > front + L * 0.88;
      if (!out || mid[1] < ride + H * 0.15) continue;
      sum += area;
      list.push({ sum, a: [f[a], f[a + 1], f[a + 2]], u, v, n: n.map((q) => q / area) });
    }
    const r = mulberry32(seed);
    this.samples = [];
    for (let k = 0; k < SAMPLES && list.length; k++) {
      const want = r() * sum;
      const t = list.find((q) => q.sum >= want) || list.at(-1);
      let [p, q] = [r(), r()];
      if (p + q > 1) [p, q] = [1 - p, 1 - q];
      this.samples.push(this.texelAt([0, 1, 2].map((i) => t.a[i] + t.u[i] * p + t.v[i] * q), t.n));
    }
  }

  /** The texel the shader reads at a point of the body (mirrors `wrapUv`). */
  texelAt(p, n) {
    const [front, L, H, half, ride] = this.box;
    const h = Math.min(1, Math.max(0, (p[1] - ride) / H));
    const u = p[2] - front;
    let q;
    if (Math.abs(n[0]) > 0.58) q = [u / L, (p[0] > 0 ? 0.616 : 0.306) - 0.302 * h];
    else {
      const e = Math.min(1, Math.max(0, (Math.abs(n[2]) - 0.35) / 0.55));
      const fold = e * e * (3 - 2 * e) * Math.sign(n[2]) * (1 - h) * H;
      q = [(u + fold + H) / (L + 2 * H), 0.81 + 0.186 * Math.min(1, Math.max(-1, p[0] / half))];
    }
    const [i, j] = q.map((v) => Math.min(SIZE - 1, Math.max(0, Math.floor(v * SIZE))));
    return j * SIZE + i;
  }

  /** Rub around a point of the body (and the same place on its other side). */
  rub(p, radius) {
    const { data, places } = this;
    const x = Math.abs(p[0]);
    let gone = 0;
    for (let k = 0; k < places.length; k++) {
      const q = places[k];
      const left = data[k * 2 + 1];
      if (!left) continue;
      const dz = q.Z - p[2];
      const dy = q.Y - p[1];
      const dx = Math.abs(q.X) - x;
      // Each band only knows two of its three coordinates.
      let d2;
      if (q.s) d2 = dz * dz + dy * dy;
      else if (q.end) d2 = dx * dx + dy * dy + Math.max(0, Math.abs(dz) - radius * 1.6) ** 2 * 9;
      else d2 = dx * dx + dz * dz;
      const d = Math.sqrt(d2) / radius;
      if (d >= 1) continue;
      const now = Math.min(left, Math.round(255 * Math.max(0, (d - 0.55) / 0.45)));
      gone += left - now;
      data[k * 2 + 1] = now;
    }
    if (gone) this.dirty = true;
    return gone;
  }

  /** Wash off everything in front of `z` (0 nose .. 1 tail). */
  rinse(z) {
    this.places.forEach((q, k) => {
      if (q.z <= z) this.data[k * 2 + 1] = 0;
    });
    this.dirty = true;
  }

  /** How much of the mud that shows at `level` is still there, 1..0. */
  left(level) {
    const from = reach(level) * 255;
    let all = 0;
    let still = 0;
    for (const k of this.samples || []) {
      if (this.data[k * 2] < from) continue;
      all++;
      still += this.data[k * 2 + 1] > 110 ? 1 : 0;
    }
    return all ? still / all : 0;
  }
}
