// Building blocks the worlds pick from for their roads: side barriers,
// tunnels, elevated decks, shortcut roads, slippery patches and zone markers.
// Everything is added to a chunk's MeshBuilder; nothing here is animated.

import { hexToRgb } from '../gl/math.js';

const mul = (c, k) => [Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k)];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const hash = (i, k = 0) => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const DARK = [0.13, 0.14, 0.17];

/**
 * Side barriers. `e(s, out, h)` is the point `out` metres outside the
 * barrier line and h metres above the road at segment s.
 */
export const RAILS = {
  metal(mb, e, a, b, i, C) {
    const beam = a.bridge ? [0.3, 0.55, 0.95] : Math.floor(i / 6) % 2 ? C.rumbleB : C.rail;
    mb.material(0.7, 0);
    mb.quad(e(a, 0, 0.45), e(b, 0, 0.45), e(b, 0, 0.8), e(a, 0, 0.8), beam);
    mb.quad(e(a, 0, 0.8), e(b, 0, 0.8), e(b, 0.17, 0.8), e(a, 0.17, 0.8), beam);
    if (i % 6 === 0) {
      const p = e(a, 0.17, 0.4);
      mb.box(p[0], p[1], p[2], 0.07, 0.42, 0.07, C.railPost);
    }
  },
  // Dark glass panels under a glowing strip.
  neon(mb, e, a, b, i, C) {
    mb.material(0.75, 0);
    mb.quad(e(a, 0, 0), e(b, 0, 0), e(b, 0.05, 0.72), e(a, 0.05, 0.72), C.railPost);
    mb.quad(e(a, 0.2, -0.1), e(a, 0.2, 0.72), e(b, 0.2, 0.72), e(b, 0.2, -0.1), C.railPost);
    mb.quad(e(a, 0.03, 0.72), e(b, 0.03, 0.72), e(b, 0.03, 0.86), e(a, 0.03, 0.86), C.edge, 0.9);
    mb.quad(e(a, 0.03, 0.86), e(b, 0.03, 0.86), e(b, 0.2, 0.86), e(a, 0.2, 0.86), C.edge, 0.9);
    mb.quad(e(a, 0.2, 0.72), e(a, 0.2, 0.86), e(b, 0.2, 0.86), e(b, 0.2, 0.72), C.edge, 0.9);
  },
  barrier(mb, e, a, b, i, C) {
    const c = Math.floor(i / 6) % 2 ? C.rail : [0.72, 0.71, 0.68];
    mb.material(0.08, 0.7);
    mb.quad(e(a, 0, 0), e(b, 0, 0), e(b, 0.14, 0.3), e(a, 0.14, 0.3), c);
    mb.quad(e(a, 0.14, 0.3), e(b, 0.14, 0.3), e(b, 0.2, 0.9), e(a, 0.2, 0.9), c);
    mb.quad(e(a, 0.2, 0.9), e(b, 0.2, 0.9), e(b, 0.42, 0.9), e(a, 0.42, 0.9), mul(c, 1.1));
    mb.quad(e(a, 0.42, 0.9), e(b, 0.42, 0.9), e(b, 0.6, -0.1), e(a, 0.6, -0.1), c);
  },
  wood(mb, e, a, b, i, C) {
    const c = mul(C.railPost, 0.95 + hash(i) * 0.2);
    mb.material(0.03, 0.6);
    for (const [h0, h1] of [[0.3, 0.5], [0.66, 0.88]]) {
      mb.quad(e(a, 0.04, h0), e(b, 0.04, h0), e(b, 0.04, h1), e(a, 0.04, h1), c);
      mb.quad(e(a, 0.04, h1), e(b, 0.04, h1), e(b, 0.14, h1), e(a, 0.14, h1), mul(c, 1.15));
      mb.quad(e(a, 0.14, h0), e(a, 0.14, h1), e(b, 0.14, h1), e(b, 0.14, h0), c);
    }
    if (i % 4 === 0) {
      const p = e(a, 0.2, 0.45);
      mb.box(p[0], p[1], p[2], 0.1, 0.58, 0.1, mul(C.railPost, 0.75));
    }
  },
  rock(mb, e, a, b, i, C) {
    mb.material(0.03, 0.8);
    if (i % 4 === 0) {
      const k = 0.8 + hash(i) * 0.5;
      const p = e(a, 0.55, 0.2);
      mb.box(p[0], p[1], p[2], 0.62 * k, 0.55 * k, 0.62 * k, mul(C.rock, 0.8 + hash(i, 2) * 0.45), 0, 0.66);
    } else {
      const p = e(a, 0.5, 0.05);
      mb.box(p[0], p[1], p[2], 0.45, 0.4, 0.45, mul(C.rock, 0.75 + hash(i, 3) * 0.3), 0, 0.6);
    }
  },
  // A ploughed bank of snow.
  snow(mb, e, a, b, i, C) {
    const h = (s) => 0.62 + hash(Math.round(s.index / 2)) * 0.3;
    mb.material(0.12, 0.5);
    mb.quad(e(a, 0, 0), e(b, 0, 0), e(b, 0.5, h(b)), e(a, 0.5, h(a)), mul(C.snow, 0.93));
    mb.quad(e(a, 0.5, h(a)), e(b, 0.5, h(b)), e(b, 0.95, h(b)), e(a, 0.95, h(a)), C.snow);
    mb.quad(e(a, 0.95, h(a)), e(b, 0.95, h(b)), e(b, 1.7, -0.3), e(a, 1.7, -0.3), mul(C.snow, 0.9));
  },
};

/** Which tunnels run through a hill (the rest are built structures). */
export const HILL_TUNNELS = new Set(['rock', 'ice', 'lava']);

const W = 1.22;
const EAVES = 5.6;
const TOP = 7.2;

/** Walls, ceiling and lights of a tunnel between two segments. */
export function addTunnel(mb, type, P, a, b, i, C) {
  if (type === 'glass') {
    // Open tube: glowing hoops over low walls.
    mb.material(0.7, 0);
    for (const x of [-W, W]) {
      const n = -Math.sign(x) * 0.02;
      mb.quad(P(a, x, -0.4), P(b, x, -0.4), P(b, x, 1.1), P(a, x, 1.1), C.railPost);
      mb.quad(P(a, x + n, 1.02), P(b, x + n, 1.02), P(b, x + n, 1.16), P(a, x + n, 1.16), C.edge, 0.9);
    }
    // Hoops: a dark frame with a lit inner face.
    if (i % 10 === 0) {
      const pts = [[-W, 0.6], [-W, EAVES * 0.72], [-0.78, TOP * 0.93], [0, TOP + 0.35], [0.78, TOP * 0.93], [W, EAVES * 0.72], [W, 0.6]];
      const c2 = Math.floor(i / 10) % 2 ? C.edge : C.light;
      for (let k = 0; k < pts.length - 1; k++) {
        const [x0, h0] = pts[k];
        const [x1, h1] = pts[k + 1];
        mb.quad(P(a, x0, h0), P(a, x1, h1), P(b, x1, h1), P(b, x0, h0), c2, 0.85);
        mb.quad(P(a, x0 * 1.04, h0 + 0.25), P(b, x0 * 1.04, h0 + 0.25), P(b, x1 * 1.04, h1 + 0.25), P(a, x1 * 1.04, h1 + 0.25), C.railPost);
        mb.quad(P(a, x0, h0), P(a, x0 * 1.04, h0 + 0.25), P(a, x1 * 1.04, h1 + 0.25), P(a, x1, h1), C.railPost);
        mb.quad(P(b, x0, h0), P(b, x1, h1), P(b, x1 * 1.04, h1 + 0.25), P(b, x0 * 1.04, h0 + 0.25), C.railPost);
      }
    }
    return;
  }
  const wall = C.tunnel;
  const walk = type === 'lava' ? mul(wall, 0.8) : type === 'ice' ? mul(wall, 1.1) : [0.75, 0.75, 0.78];
  mb.material(type === 'ice' ? 0.55 : type === 'city' || type === 'steel' ? 0.3 : 0.08, type === 'city' ? 0.4 : 0.9);
  if (type === 'city' || type === 'steel') {
    // Dark skirting, panelled wall, a continuous light line at eye height.
    const panel = Math.floor(i / 6) % 2 ? wall : mul(wall, 0.86);
    for (const x of [-W, W]) {
      const n = -Math.sign(x) * 0.012;
      mb.quad(P(a, x, -0.3), P(b, x, -0.3), P(b, x, 1.2), P(a, x, 1.2), mul(wall, 0.55));
      mb.quad(P(a, x, 1.2), P(b, x, 1.2), P(b, x, EAVES), P(a, x, EAVES), panel, 0.3);
      const strip = x < 0 ? C.edge : C.light;
      mb.quad(P(a, x + n, 2.5), P(b, x + n, 2.5), P(b, x + n, 2.72), P(a, x + n, 2.72), strip, 0.95);
    }
    mb.quad(P(a, -W, EAVES), P(b, -W, EAVES), P(b, W, EAVES), P(a, W, EAVES), mul(wall, 0.7), 0.25);
    if (i % 8 === 0) {
      for (const x of [-0.5, 0.5]) mb.quad(P(a, x - 0.13, EAVES - 0.06), P(a, x + 0.13, EAVES - 0.06), P(b, x + 0.13, EAVES - 0.06), P(b, x - 0.13, EAVES - 0.06), C.light, 1);
    }
    if (type === 'steel' && i % 12 === 0) {
      for (const x of [-W, W]) {
        const p = P(a, x * 0.985, EAVES / 2);
        mb.box(p[0], p[1], p[2], 0.22, EAVES / 2, 0.22, Math.floor(i / 12) % 2 ? [0.95, 0.75, 0.15] : DARK);
      }
    }
    return;
  }
  mb.quad(P(a, -W, -0.3), P(b, -W, -0.3), P(b, -W, EAVES), P(a, -W, EAVES), wall);
  mb.quad(P(a, W, -0.3), P(a, W, EAVES), P(b, W, EAVES), P(b, W, -0.3), wall);
  mb.quad(P(a, -W, EAVES), P(b, -W, EAVES), P(b, -0.55, TOP), P(a, -0.55, TOP), wall);
  mb.quad(P(a, -0.55, TOP), P(b, -0.55, TOP), P(b, 0.55, TOP), P(a, 0.55, TOP), mul(wall, 0.85));
  mb.quad(P(a, 0.55, TOP), P(b, 0.55, TOP), P(b, W, EAVES), P(a, W, EAVES), wall);
  if (type === 'rock' || type === 'ice') {
    if (i % 12 === 0) mb.quad(P(a, -0.12, TOP - 0.05), P(a, 0.12, TOP - 0.05), P(b, 0.12, TOP - 0.05), P(b, -0.12, TOP - 0.05), C.light, 1);
  }
  if (type === 'ice' && i % 6 === 0) {
    // Icicles along the shoulders of the arch.
    for (const x of [-0.92, 0.92]) {
      const p = P(a, x + (hash(i) - 0.5) * 0.2, 6.1);
      const h = 0.5 + hash(i, 4) * 0.9;
      mb.box(p[0], p[1] - h / 2, p[2], 0.05, h / 2, 0.05, [0.85, 0.96, 1], 0.1, 3.4);
    }
  }
  if (type === 'lava') {
    // Molten seams low on the walls light the tube from below.
    for (const x of [-W, W]) {
      const n = -Math.sign(x) * 0.014;
      const h0 = 0.35 + hash(a.index >> 1, 1) * 0.5;
      const h1 = 0.35 + hash(b.index >> 1, 1) * 0.5;
      mb.quad(P(a, x + n, h0), P(b, x + n, h1), P(b, x + n, h1 + 0.35), P(a, x + n, h0 + 0.35), C.light, 0.95);
    }
  }
  for (const s of [-1, 1]) {
    mb.quad(P(a, s * W, 0.25), P(a, s * 1.12, 0.25), P(b, s * 1.12, 0.25), P(b, s * W, 0.25), walk);
    mb.quad(P(a, s * 1.12, -0.3), P(b, s * 1.12, -0.3), P(b, s * 1.12, 0.25), P(a, s * 1.12, 0.25), walk);
  }
}

/** Outside of a built tunnel: a long flat-roofed block. */
export function addTunnelBlock(mb, type, F, RW, a, b, i, C) {
  const w = RW * W + 1.4;
  const h = 7.4;
  const c = type === 'steel' ? mul(C.tunnel, 0.9) : C.deck;
  mb.material(0.12, 0.8);
  for (const s of [-1, 1]) {
    mb.quad(F(a, s * w, -3), F(b, s * w, -3), F(b, s * w, h), F(a, s * w, h), Math.floor(i / 12) % 2 ? c : mul(c, 0.88));
    if (type === 'city') mb.quad(F(a, s * (w + 0.03), h - 1.2), F(b, s * (w + 0.03), h - 1.2), F(b, s * (w + 0.03), h - 0.9), F(a, s * (w + 0.03), h - 0.9), C.edge, 0.9);
  }
  mb.quad(F(a, -w, h), F(b, -w, h), F(b, w, h), F(a, w, h), mul(c, 0.75));
}

/** Front of a built tunnel: a lintel over the road with a lit or striped sign. */
export function addBlockPortal(mb, type, F, RW, s, dir, C) {
  const w = RW * W + 1.4;
  const o = (p, d = 0.06) => [p[0] + s.T[0] * dir * d, p[1], p[2] + s.T[2] * dir * d];
  const c = mul(type === 'steel' ? C.tunnel : C.deck, 1.1);
  mb.material(0.1, 0.8);
  for (const k of [-1, 1]) mb.quad(o(F(s, k * w, -3)), o(F(s, k * RW * W, -3)), o(F(s, k * RW * W, EAVES)), o(F(s, k * w, EAVES)), c);
  mb.quad(o(F(s, -w, EAVES)), o(F(s, w, EAVES)), o(F(s, w, 8.2)), o(F(s, -w, 8.2)), c);
  const n = 16;
  for (let k = 0; k < n; k++) {
    const x0 = -RW + (2 * RW * k) / n;
    const x1 = -RW + (2 * RW * (k + 1)) / n;
    const col = type === 'steel' ? (k % 2 ? DARK : [1, 0.78, 0.12]) : k % 2 ? C.edge : C.light;
    mb.quad(o(F(s, x0, 6.3), 0.12), o(F(s, x1, 6.3), 0.12), o(F(s, x1, 7.1), 0.12), o(F(s, x0, 7.1), 0.12), col, type === 'steel' ? 0.15 : 0.9);
  }
}

/** Side faces and underside of a raised road. */
export function addDeck(mb, P, a, b, i, C, depth = 1.2) {
  mb.material(0.12, 0.8);
  for (const x of [-W + 0.04, W - 0.04]) {
    mb.quad(P(a, x, 0.02), P(b, x, 0.02), P(b, x, -depth), P(a, x, -depth), C.deck);
    mb.quad(P(a, Math.sign(x) * 1.12, 0.02), P(a, x, 0.02), P(b, x, 0.02), P(b, Math.sign(x) * 1.12, 0.02), C.deck);
    if (C.glow) {
      const k = x * 1.002;
      mb.quad(P(a, k, -0.45), P(b, k, -0.45), P(b, k, -0.7), P(a, k, -0.7), C.edge, 0.9);
    }
  }
  mb.quad(P(a, -W + 0.04, -depth), P(b, -W + 0.04, -depth), P(b, W - 0.04, -depth), P(a, W - 0.04, -depth), mul(C.deck, 0.7));
}

/** One leg of an elevated road: column, flared head and foot. */
export function addPillar(mb, s, bottom, RW, C) {
  const top = s.pos[1] - 1.2;
  if (top - bottom < 1.2) return;
  mb.material(0.1, 0.8);
  const [x, , z] = s.pos;
  const h = (top - bottom) / 2;
  mb.box(x, bottom + h, z, 1.25, h, 1.25, C.pillar);
  mb.box(x, top - 0.9, z, 1.3, 0.9, 1.3, C.pillar, 0, 2.6);
  mb.box(x, bottom + 0.4, z, 1.8, 0.5, 1.8, mul(C.pillar, 0.85));
  if (C.glow) mb.box(x, bottom + Math.min(h, 2.4) * 1.1, z, 1.3, 0.12, 1.3, C.edge, 0.9);
}

/** Colours of a shortcut's surface: base, wheel tracks, gloss, detail. */
function routeLook(kind, C) {
  switch (kind) {
    case 'sand':
      return { base: mul(C.shoulder, 0.98), rut: mul(C.shoulder, 0.86), spec: 0, detail: 1 };
    case 'snow':
      return { base: mul(C.snow, 0.95), rut: [0.76, 0.85, 0.94], spec: 0.15, detail: 0.6 };
    case 'ice':
      return { base: [0.62, 0.83, 0.94], rut: [0.8, 0.93, 0.99], spec: 0.9, detail: 0.5 };
    case 'rock':
      return { base: mul(C.rock, 1.25), rut: mul(C.rock, 0.95), spec: 0.04, detail: 1 };
    case 'dust':
      return { base: mul(C.grass, 0.92), rut: mul(C.grass, 0.72), spec: 0, detail: 1 };
    case 'alley':
      return { base: mul(C.road, 1.25), rut: mul(C.road, 1.05), spec: 0.55, detail: 0.9 };
    case 'neon':
      return { base: mul(C.road, 0.9), rut: mix(C.road, C.edge2, 0.16), spec: 0.5, detail: 0.5, glow: true };
    default:
      return { base: mix(C.shoulder, C.rock, 0.45), rut: mul(mix(C.shoulder, C.rock, 0.5), 0.78), spec: 0, detail: 1 };
  }
}

/**
 * A shortcut's road, verges and barriers for segments from..to.
 * Sides are left open where it runs into the main road.
 */
export function addRoute(mb, r, from, to, track, terrain, C, rail) {
  const look = routeLook(r.kind, C);
  const RW = track.roadHalfWidthM;
  const bw = r.halfWidthM;
  const P = (s, x, h = 0) => [s.pos[0] + s.R[0] * x * bw + s.U[0] * h, s.pos[1] + s.R[1] * x * bw + s.U[1] * h, s.pos[2] + s.R[2] * x * bw + s.U[2] * h];
  const M = (s, xm, h = 0) => [s.pos[0] + s.R[0] * xm + s.U[0] * h, s.pos[1] + s.R[1] * xm + s.U[1] * h, s.pos[2] + s.R[2] * xm + s.U[2] * h];
  const isOpen = (i) => i <= r.open0 || i >= r.open1;
  for (let i = from; i < to; i += 2) {
    const a = r.segs[i];
    const b = r.segs[Math.min(r.n, i + 2)];
    if (a === b) break;
    const vary = 0.95 + hash(i >> 1) * 0.1;
    // Surface with two darker wheel tracks.
    const xs = [-1, -0.56, -0.2, 0.2, 0.56, 1];
    for (let k = 0; k < 5; k++) {
      const rut = k === 1 || k === 3;
      mb.material(look.spec, look.detail);
      mb.quad(P(a, xs[k]), P(a, xs[k + 1]), P(b, xs[k + 1]), P(b, xs[k]), mul(rut ? look.rut : look.base, vary));
    }
    if (look.glow) {
      mb.material(0.3, 0);
      for (const x of [-0.97, 0.93]) mb.quad(P(a, x, 0.02), P(a, x + 0.04, 0.02), P(b, x + 0.04, 0.02), P(b, x, 0.02), C.edge2, 0.9);
      if (i % 24 < 4) {
        // Arrows along the way.
        const t = P(b, 0, 0.03);
        mb.tri(P(a, -0.35, 0.03), P(a, 0.35, 0.03), t, C.edge2, 0.8);
      }
    }
    const open = isOpen(i);
    for (const side of [-1, 1]) {
      const toMain = side === -r.side;
      if (toMain && (open || isOpen(i + 2))) {
        // Fill the sliver between the two roads.
        const ma = a.main;
        const mbs = b.main;
        const edge = (s) => M(s, r.side * RW * 1.12, 0.0);
        mb.material(look.spec, look.detail);
        mb.quad(P(a, side), edge(ma), edge(mbs), P(b, side), mul(look.base, vary));
        continue;
      }
      // Verge falling away to the ground, deep enough to reach it.
      const x1 = side * (1 + 1.1 / bw);
      const low = (s) => {
        const p = P(s, x1);
        return Math.min(-2.2, terrain.sampler.height(p[0], p[2]) - p[1] - 0.6);
      };
      mb.material(0, 1);
      mb.quad(P(a, side), P(a, x1, -0.15), P(b, x1, -0.15), P(b, side), mul(look.base, 0.88));
      mb.quad(P(a, x1, -0.15), P(a, x1 * 1.15, low(a)), P(b, x1 * 1.15, low(b)), P(b, x1, -0.15), C.grass);
      const e = (s, out, h) => M(s, side * (bw * 1.06 + out), h);
      if (i > r.open0 + 6 && i < r.open1 - 6) RAILS[rail](mb, e, a, b, i, C);
    }
  }
  // Striped nose where the roads part and meet.
  for (const i of [r.open0 + 5, r.open1 - 5]) {
    if (i < from || i >= to) continue;
    const s = r.segs[i];
    const p = M(s, -r.side * (bw + 0.7), 0.45);
    mb.material(0.25, 0);
    for (let k = 0; k < 4; k++) mb.box(p[0], p[1] - 0.3 + k * 0.32, p[2], 0.55, 0.16, 0.55, k % 2 ? DARK : [1, 0.78, 0.12], k % 2 ? 0 : 0.2);
  }
}

const PATCH_LOOK = {
  ice: { c: [0.74, 0.91, 0.99], rim: [0.9, 0.97, 1], spec: 0.95, glow: 0 },
  water: { c: [0.2, 0.27, 0.35], rim: [0.26, 0.31, 0.37], spec: 1, glow: 0 },
  oil: { c: [0.05, 0.04, 0.08], rim: [0.16, 0.1, 0.24], spec: 0.95, glow: 0 },
  sand: { c: null, rim: null, spec: 0, glow: 0 },
  mud: { c: [0.27, 0.19, 0.12], rim: [0.36, 0.27, 0.18], spec: 0.35, glow: 0 },
  lava: { c: [1, 0.36, 0.05], rim: [0.16, 0.08, 0.06], spec: 0, glow: 0.95 },
  snow: { c: null, rim: null, spec: 0.1, glow: 0 },
};

/** A string of coloured bulbs between two poles, across the road. */
export function addBulbs(mb, s, F, RW, colours, turn) {
  const X = 1.36 * RW;
  const top = 6.8;
  const n = 14;
  mb.material(0.2, 0);
  for (const side of [-1, 1]) {
    const p = F(s, side * X, top / 2 - 0.8);
    mb.box(p[0], p[1], p[2], 0.09, top / 2 + 0.8, 0.09, [0.16, 0.18, 0.24]);
  }
  const at = (k) => F(s, X * ((2 * k) / n - 1), top - 1.5 * (1 - ((2 * k) / n - 1) ** 2));
  for (let k = 0; k < n; k++) {
    const a = at(k);
    const b = at(k + 1);
    const up = (p, h) => [p[0], p[1] + h, p[2]];
    mb.quad(a, b, up(b, 0.05), up(a, 0.05), [0.1, 0.11, 0.15]);
    mb.quad(up(a, 0.05), up(b, 0.05), b, a, [0.1, 0.11, 0.15]);
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.17, (a[2] + b[2]) / 2];
    mb.box(m[0], m[1], m[2], 0.13, 0.17, 0.13, colours[(k + turn) % colours.length], 1, 0.5);
  }
}

/** A puddle, ice sheet, sand drift...: an uneven blob laid on the road. */
export function addPatch(mb, q, at, P, C) {
  const L = PATCH_LOOK[q.kind];
  const c = L.c || (q.kind === 'snow' ? mul(C.snow, 0.97) : mul(C.shoulder, 1.02));
  const rim = L.rim || mul(c, 0.9);
  const n = q.segEnd - q.seg;
  const mid = (q.xa + q.xb) / 2;
  const half = (q.xb - q.xa) / 2;
  const w = (k, side) => {
    const u = k / n;
    return Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)) * (0.86 + 0.28 * hash(q.seg + k, side + 5));
  };
  const lift = q.kind === 'sand' || q.kind === 'snow' || q.kind === 'mud' ? 0.06 : 0;
  for (let k = 0; k < n; k++) {
    const a = at(q.seg + k);
    const b = at(q.seg + k + 1);
    const lane = (s, kk, f, h) => (side) => P(s, Math.max(-0.99, Math.min(0.99, mid + side * half * w(kk, side) * f)), h);
    const oa = lane(a, k, 1.12, 0.036);
    const ob = lane(b, k + 1, 1.12, 0.036);
    const ia = lane(a, k, 0.94, 0.044 + lift);
    const ib = lane(b, k + 1, 0.94, 0.044 + lift);
    mb.material(L.spec * 0.6, q.kind === 'sand' || q.kind === 'snow' ? 0.8 : 0.3);
    for (const s of [-1, 1]) mb.quad(oa(s), ia(s), ib(s), ob(s), rim);
    mb.material(L.spec, L.glow ? 0 : 0.35);
    mb.quad(ia(-1), ia(1), ib(1), ib(-1), c, L.glow);
  }
}

/** Glowing guide lines and hoops where gravity is lighter. */
export function addZone(mb, z, from, to, SL, at, P) {
  const c = [0.62, 0.4, 1];
  const c2 = [0.45, 0.95, 1];
  const i0 = Math.round(z.z0 / SL);
  const i1 = Math.round(z.z1 / SL);
  mb.material(0.4, 0);
  for (let i = Math.max(from, i0); i < Math.min(to, i1); i++) {
    const a = at(i);
    const b = at(i + 1);
    if (i % 10 < 5) for (const x of [-0.88, 0.85]) mb.quad(P(a, x, 0.04), P(a, x + 0.03, 0.04), P(b, x + 0.03, 0.04), P(b, x, 0.04), c, 0.9);
    // Hoops at both ends, floating rings in between.
    if ((i - i0) % 60 === 0 || i === i1 - 1) {
      const N = 20;
      const pt = (s, k, r) => {
        const t = (k / N) * Math.PI;
        return P(s, -Math.cos(t) * 1.3 * r, Math.sin(t) * 7.6 * r);
      };
      for (let k = 0; k < N; k++) {
        mb.quad(pt(a, k, 1), pt(a, k + 1, 1), pt(a, k + 1, 1.05), pt(a, k, 1.05), k % 2 ? c : c2, 0.9);
        mb.quad(pt(a, k, 1), pt(b, k, 1), pt(b, k + 1, 1), pt(a, k + 1, 1), c, 0.7);
      }
    }
  }
}

/** Colours the parts above need, from a map's palette and style. */
export function partColours(pal, style) {
  const col = (k) => hexToRgb(pal[k]);
  const edge = style.edge ? hexToRgb(style.edge) : col('tunnelLight');
  return {
    road: col('road'),
    shoulder: col('shoulder'),
    grass: col('grass'),
    rock: col('rockFace'),
    snow: hexToRgb(pal.snow),
    rail: col('rail'),
    railPost: col('railPost'),
    rumbleB: col('rumbleB'),
    tunnel: col('tunnel'),
    light: col('tunnelLight'),
    edge,
    edge2: style.arrows ? hexToRgb(style.arrows) : col('rumbleB'),
    glow: !!style.edge,
    deck: style.deck ? hexToRgb(style.deck) : [0.62, 0.62, 0.66],
    pillar: hexToRgb(style.pillar || style.deck || '#9a9aa2'),
  };
}
