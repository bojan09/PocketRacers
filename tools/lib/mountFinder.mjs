// Finds where stickers and bolt-on parts sit on a vehicle, by looking at the
// finished model from the side, above and the front (orthographic depth maps).
// Works on any triangle soup, so the Blender fleet and the code-built
// originals are measured the same way.

const CELL = 0.03;
const r2 = (v) => Math.round(v * 1000) / 1000;

/**
 * @param tris  [{p: [ax,ay,az, bx,by,bz, cx,cy,cz], k: 'body'|'glass'|'light'|'other'}]
 * @param {[number, number, number]} ax  map axes: across, up, depth (0 x, 1 y, 2 z)
 * @param sign  +1 keeps the largest depth, -1 the smallest
 */
function depthMap(tris, [ua, va, da], sign, [u0, u1], [v0, v1], keep = () => true) {
  const w = Math.max(1, Math.ceil((u1 - u0) / CELL));
  const h = Math.max(1, Math.ceil((v1 - v0) / CELL));
  const depth = new Float32Array(w * h).fill(-Infinity);
  const kind = new Array(w * h).fill('');
  const face = new Float32Array(w * h);
  for (const { p, k } of tris) {
    if (!keep(p)) continue;
    const U = [p[ua], p[3 + ua], p[6 + ua]];
    const V = [p[va], p[3 + va], p[6 + va]];
    const D = [p[da] * sign, p[3 + da] * sign, p[6 + da] * sign];
    const det = (V[1] - V[2]) * (U[0] - U[2]) + (U[2] - U[1]) * (V[0] - V[2]);
    if (Math.abs(det) < 1e-9) continue;
    const e1 = [p[3] - p[0], p[4] - p[1], p[5] - p[2]];
    const e2 = [p[6] - p[0], p[7] - p[1], p[8] - p[2]];
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const facing = Math.abs(n[da]) / (Math.hypot(...n) || 1);
    const i0 = Math.max(0, Math.floor((Math.min(...U) - u0) / CELL));
    const i1 = Math.min(w - 1, Math.floor((Math.max(...U) - u0) / CELL));
    const j0 = Math.max(0, Math.floor((Math.min(...V) - v0) / CELL));
    const j1 = Math.min(h - 1, Math.floor((Math.max(...V) - v0) / CELL));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const u = u0 + (i + 0.5) * CELL;
        const v = v0 + (j + 0.5) * CELL;
        const a = ((V[1] - V[2]) * (u - U[2]) + (U[2] - U[1]) * (v - V[2])) / det;
        const b = ((V[2] - V[0]) * (u - U[2]) + (U[0] - U[2]) * (v - V[2])) / det;
        if (a < -0.001 || b < -0.001 || a + b > 1.001) continue;
        const d = a * D[0] + b * D[1] + (1 - a - b) * D[2];
        const q = j * w + i;
        if (d > depth[q]) {
          depth[q] = d;
          kind[q] = k;
          face[q] = facing;
        }
      }
    }
  }
  return { w, h, u0, v0, depth, kind, face, at: (u, v) => Math.min(h - 1, Math.max(0, Math.floor((v - v0) / CELL))) * w + Math.min(w - 1, Math.max(0, Math.floor((u - u0) / CELL))) };
}

/** Painted, outward-facing cells, with thin gaps (shut lines, handles) closed. */
function paintMask(map, facing) {
  const { w, h } = map;
  const m = new Uint8Array(w * h);
  for (let q = 0; q < m.length; q++) m[q] = map.kind[q] === 'body' && map.face[q] > facing ? 1 : 0;
  const pass = (src, want) => {
    const out = new Uint8Array(src.length);
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        let hit = !want;
        for (let b = -1; b <= 1; b++) {
          for (let a = -1; a <= 1; a++) {
            const x = i + a;
            const y = j + b;
            const v = x >= 0 && y >= 0 && x < w && y < h ? src[y * w + x] : 0;
            if (want ? v : !v) hit = want;
          }
        }
        out[j * w + i] = hit ? 1 : 0;
      }
    }
    return out;
  };
  return pass(pass(m, true), false);
}

/** Large filled square with its middle in [ua, ub], preferring those near `target`. */
function bestSquare(map, mask, ua, ub, target, min = 0.16) {
  const { w, h, u0, v0 } = map;
  const run = new Int16Array(w * h);
  let best = null;
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const q = j * w + i;
      if (!mask[q]) continue;
      run[q] = i && j ? 1 + Math.min(run[q - 1], run[q - w], run[q - w - 1]) : 1;
      for (let n = run[q]; n * CELL >= min; n--) {
        const s = n * CELL;
        if (best && s <= best.score) break;
        const u = u0 + (i + 1 - n / 2) * CELL;
        if (u < ua || u > ub) continue;
        const score = s - Math.abs(u - target) * 0.22;
        if (!best || score > best.score) best = { u, v: v0 + (j + 1 - n / 2) * CELL, s, score };
      }
    }
  }
  return best;
}

/** Largest painted square on the centre line of the top view between z = a and b. */
function centreSquare(map, mask, a, b, min = 0.2) {
  const { w, h, u0, v0 } = map; // u = z, v = x
  const mid = Math.floor(-v0 / CELL);
  const free = new Float32Array(w);
  for (let i = 0; i < w; i++) {
    let n = 0;
    while (mid + n < h && mid - 1 - n >= 0 && mask[(mid + n) * w + i] && mask[(mid - 1 - n) * w + i]) n++;
    free[i] = n * 2;
  }
  let best = null;
  const i0 = Math.max(0, Math.ceil((a - u0) / CELL));
  const i1 = Math.min(w, Math.floor((b - u0) / CELL));
  for (let i = i0; i < i1; i++) {
    let width = Infinity;
    for (let j = i; j < i1; j++) {
      width = Math.min(width, free[j]);
      if (!width) break;
      const s = Math.min(width, j - i + 1) * CELL;
      if (s >= min && (!best || s > best.s + 1e-6)) best = { z: u0 + ((i + j + 1) / 2) * CELL, s };
    }
  }
  return best;
}

/**
 * @param tris    triangle soup (see depthMap)
 * @param wheels  [[x, y, z, r, w]]
 * @param opts    {bike, exhausts: [[x, y, z]]}
 */
export function findMounts(tris, wheels, { bike = false, exhausts = [] } = {}) {
  let front = Infinity;
  let rear = -Infinity;
  let half = 0;
  let height = 0;
  for (const { p } of tris) {
    for (let i = 0; i < 9; i += 3) {
      front = Math.min(front, p[i + 2]);
      rear = Math.max(rear, p[i + 2]);
      half = Math.max(half, Math.abs(p[i]));
      height = Math.max(height, p[i + 1]);
    }
  }
  const out = { box: [r2(front), r2(rear), r2(height), r2(half)] };
  const zs = wheels.map((w) => w[2]);
  const r = wheels.length ? Math.max(...wheels.map((w) => w[3])) : 0;
  const zA = wheels.length ? Math.min(...zs) : front + 0.8;
  const zB = wheels.length ? Math.max(...zs) : rear - 0.8;

  // Stickers on the flank: the door, then the rear and front quarters.
  const side = depthMap(tris, [2, 1, 0], 1, [front, rear], [0, height], (p) => p[0] + p[3] + p[6] > 0);
  const paint = paintMask(side, 0.6);
  let door = bestSquare(side, paint, zA + r * 0.5, zB - r * 0.5, (zA + zB) / 2) || bestSquare(side, paint, front, rear, (zA + zB) / 2);
  // Bare frames and pods: whatever painted patch there is.
  if (!door) door = bestSquare(side, paintMask(side, 0.2), front, rear, (zA + zB) / 2, 0.09);
  if (door) {
    out.door = [r2(door.u), r2(door.v), r2(door.s)];
    // Leave the door's own space free, then look behind and ahead of it.
    const clear = paint.slice();
    for (let j = 0; j < side.h; j++) for (let i = 0; i < side.w; i++) if (Math.abs(side.u0 + (i + 0.5) * CELL - door.u) < door.s * 0.58) clear[j * side.w + i] = 0;
    const q = bestSquare(side, clear, door.u, rear, zB) || bestSquare(side, clear, front, door.u, zA);
    if (q) out.quarter = [r2(q.u), r2(q.v), r2(q.s)];
  }

  // From above: height profile, windscreen, bonnet, roof and rear deck.
  const top = depthMap(tris, [2, 0, 1], 1, [front, rear], [-half, half]);
  const topPaint = paintMask(top, 0.55);
  const yAt = (z, x = 0) => top.depth[top.at(z, x)];
  const ridge = (z) => Math.max(yAt(z, 0.015), yAt(z, -0.015), yAt(z, 0.09), yAt(z, -0.09));
  let roofY = 0;
  let glassZ = null;
  for (let z = front + 0.02; z < rear; z += CELL) {
    const y = ridge(z);
    roofY = Math.max(roofY, y);
    if (glassZ === null && z > front + 0.15 && top.kind[top.at(z, 0.02)] === 'glass') glassZ = z;
  }
  let roofFrom = null;
  let roofTo = null;
  for (let z = front + 0.02; z < rear; z += CELL) {
    if (ridge(z) < roofY - 0.12) continue;
    roofFrom ??= z;
    roofTo = z;
  }
  const hoodEnd = glassZ ?? Math.min(0, roofFrom);
  const cs = (a, b, min) => {
    const s = centreSquare(top, topPaint, a, b, min);
    return s && [r2(s.z), r2(s.s)];
  };
  const hoodSticker = cs(front, hoodEnd, 0.2);
  if (hoodSticker) out.hoodArt = hoodSticker;
  const roofSticker = cs(Math.max(roofFrom - 0.1, hoodEnd), Math.max(roofTo + 0.1, hoodEnd + 0.6), 0.24);
  if (roofSticker) out.roofArt = roofSticker;

  // The greenhouse: the span taller than the belt line (two-tone paint).
  const belt = height * 0.62;
  let cab = null;
  for (let z = front + 0.02; z < rear; z += CELL) {
    if (ridge(z) < belt) continue;
    cab ??= [z, z];
    cab[1] = z;
  }
  if (cab) out.cab = cab.map(r2);

  // Exhaust tips that point backwards (not a lorry's chimneys).
  const pipes = exhausts.filter((e) => e[1] < 1.25 && e[2] > rear - 0.9);
  if (pipes.length) out.pipes = pipes.map((e) => e.map(r2));

  // Roof topper: the flattest high spot on the centre line.
  let spot = null;
  for (let z = front + 0.25; z < rear - 0.2; z += 0.05) {
    const h = [-0.18, -0.09, 0, 0.09, 0.18].flatMap((dz) => [yAt(z + dz, 0.015), yAt(z + dz, 0.13), yAt(z + dz, -0.13)]).filter(Number.isFinite);
    if (h.length < (bike ? 3 : 12)) continue;
    const hi = Math.max(...h);
    const lo = Math.min(...h);
    const score = lo - (hi - lo) * 1.5 - Math.abs(z) * 0.05;
    if (!spot || score > spot.score) spot = { y: hi, z, score };
  }
  if (spot) out.roof = [r2(spot.y), r2(spot.z)];

  // Exhaust tips and aerials work everywhere; the rest needs a car body.
  const slope = (z, d = 0.12) => {
    const t = Math.atan2(ridge(z + d) - ridge(z - d), 2 * d);
    return Number.isFinite(t) && Math.abs(t) < 1.3 ? t : 0;
  };
  if (!bike) {
    // Rear wing: high and as far back as possible.
    let deck = null;
    for (let z = rear - 0.12; z > Math.max(zB - 1.2, rear - 2.2); z -= 0.03) {
      const y = Math.min(yAt(z, 0.3), yAt(z, -0.3), ridge(z));
      if (!Number.isFinite(y) || y < 0.35) continue;
      const tilt = slope(z);
      const score = y - (rear - z) * 0.5 - Math.abs(tilt) * 0.25;
      if (!deck || score > deck.score) deck = { z, y: Math.max(y, ridge(z) - 0.05), tilt, score };
    }
    if (deck) {
      let w = 0.2;
      while (w < half && yAt(deck.z, w) > deck.y - 0.16) w += 0.03;
      out.deck = [r2(deck.y), r2(deck.z), r2(Math.min(half, Math.max(0.5, w))), r2(Math.max(-0.35, Math.min(0.35, deck.tilt)))];
      const x = -Math.max(0.12, out.deck[2] * 0.72);
      const z = deck.z - 0.12;
      const y = yAt(z, x);
      out.aerial = [r2(x), r2(Number.isFinite(y) ? y - 0.01 : deck.y), r2(z)];
    }
    // Bonnet: midway between the nose and the windscreen, if there is one.
    if (hoodEnd - front > 0.75) {
      let best = null;
      for (let z = front + 0.35; z < hoodEnd - 0.3; z += 0.03) {
        const y = ridge(z);
        const t = slope(z, 0.2);
        const edge = yAt(z, 0.24);
        if (!Number.isFinite(y) || !Number.isFinite(edge) || Math.abs(t) > 0.42) continue;
        const score = -Math.abs(z - (front + (hoodEnd - front) * 0.52)) - Math.abs(t) * 0.5 - Math.abs(y - edge) * 2;
        if (!best || score > best.score) best = { z, y, t, score };
      }
      if (best) out.hood = [r2(best.y), r2(best.z), r2(best.t), r2(Math.min(1.15, (hoodEnd - front) / 1.15))];
    }
    // Sill: between the wheels, on the lower body edge.
    const z0 = zA + r + 0.1;
    const z1 = zB - r - 0.1;
    if (wheels.length && z1 - z0 > 0.5) {
      const mid = (z0 + z1) / 2;
      let low = null;
      for (let y = 0.06; y < height * 0.6; y += CELL) {
        const d = [z0 + 0.1, mid, z1 - 0.1].map((z) => side.depth[side.at(z, y)]);
        if (d.every((x) => x > half * 0.55)) {
          low = [Math.max(...d), y];
          break;
        }
      }
      // Not past a middle axle: the parts would run through its wheels.
      if (low && !wheels.some((w) => w[2] > z0 && w[2] < z1)) out.sill = [r2(low[0]), r2(low[1] + 0.06), r2(z0), r2(z1)];
    }
  }

  // Nose: how far forward the front reaches at headlamp height.
  const face = depthMap(tris, [0, 1, 2], -1, [-half, half], [0, height], (p) => p[2] + p[5] + p[8] < 0);
  const lamps = tris.filter((t) => t.k === 'light' && t.p[2] < 0 && t.p[5] < 0 && t.p[0] + t.p[3] + t.p[6] > 0.15);
  let lamp = null;
  if (lamps.length) {
    let area = 0;
    const c = [0, 0, 0];
    let hi = 0;
    for (const { p } of lamps) {
      if (p[1] > height * 0.8) continue;
      const e1 = [p[3] - p[0], p[4] - p[1], p[5] - p[2]];
      const e2 = [p[6] - p[0], p[7] - p[1], p[8] - p[2]];
      const a = Math.hypot(e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]);
      area += a;
      for (let k = 0; k < 3; k++) c[k] += (a * (p[k] + p[3 + k] + p[6 + k])) / 3;
      hi = Math.max(hi, p[1], p[4], p[7]);
    }
    if (area) lamp = [c[0] / area, hi, c[2] / area];
  }
  const noseY = Math.min(height * 0.62, Math.max(0.36, lamp ? lamp[1] - 0.1 : height * 0.42));
  let noseZ = Infinity;
  for (const x of [0, 0.12, -0.12]) for (const dy of [-0.06, 0, 0.06]) noseZ = Math.min(noseZ, -face.depth[face.at(x + 0.001, noseY + dy)]);
  if (Number.isFinite(noseZ) && noseZ < front + 1.1) out.nose = [r2(noseY), r2(noseZ)];
  if (lamp && !bike) out.lamp = lamp.map(r2);
  if (!bike) {
    // Chin: the lowest front edge of the body, for a splitter.
    let chin = null;
    for (let y = 0.05; y < 0.62 && !chin; y += CELL) {
      const d = [-0.3, 0, 0.3].map((x) => -face.depth[face.at(x + 0.001, y)]);
      if (d.every((z) => z < front + 0.55)) chin = [y, Math.min(...d)];
    }
    // Only under a closed front: below a bare bumper it would hang in the air.
    if (chin) {
      const open = (x, y, d) => -face.depth[face.at(x, y)] > chin[1] + d;
      for (let y = chin[0]; y < Math.min(noseY, 0.6); y += CELL)
        if (open(0.001, y, 0.32) || open(half * 0.6, y, 0.55)) {
          chin = null;
          break;
        }
    }
    if (chin) {
      let w = 0.3;
      while (w < half && -face.depth[face.at(w, chin[0] + 0.05)] < front + 0.9) w += 0.03;
      out.chin = [r2(chin[0]), r2(chin[1]), r2(Math.min(half, w))];
    }
  }
  return out;
}

/** Triangle soup from a parsed vehicle GLB. */
export function soupFromGlb(mesh) {
  const out = [];
  const kind = { body: 'body', glass: 'glass', light: 'light' };
  for (const { mat, idx } of mesh.prims) {
    if (mat === 'glow') continue;
    for (let i = 0; i < idx.length; i += 3) {
      const p = [];
      for (let k = 0; k < 3; k++) for (let c = 0; c < 3; c++) p.push(mesh.pos[idx[i + k] * 3 + c]);
      out.push({ p, k: kind[mat] || 'other' });
    }
  }
  return out;
}

/** Marker colours for the code-built bodies, whose slots live in the colour. */
export const MARKER_PAINT = { body: '#ff00ff', accent: '#808080', stripe: '#808080', rim: '#808080', glass: '#00ff00', livery: 'clean', ride: 0 };

/** Triangle soup from a MeshBuilder painted with MARKER_PAINT. */
export function soupFromBuilder(mb, stride) {
  const d = mb.array();
  const out = [];
  for (let i = 0; i + 3 * stride <= d.length; i += 3 * stride) {
    const [r, g, b, e] = [d[i + 6], d[i + 7], d[i + 8], d[i + 9]];
    const k = e > 0.9 ? 'light' : r > 0.3 && g < 0.03 && Math.abs(r - b) < 0.03 ? 'body' : g > 0.3 && r < 0.03 && b < 0.03 ? 'glass' : 'other';
    out.push({ p: [0, 1, 2].flatMap((v) => [d[i + v * stride], d[i + v * stride + 1], d[i + v * stride + 2]]), k });
  }
  return out;
}
