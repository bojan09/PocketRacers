// Vehicle wraps: patterns, stickers and race numbers painted onto one small
// texture per vehicle and projected onto its body panels by the car shader.
//
// Texture layout (u runs front to back in every band):
//   0    .. 0.31  left flank      0.31 .. 0.62  right flank
//   0.62 .. 1     top, unfolded over the nose and tail by the car's height
// The painter only needs a 2D context, so tests can run it with a stub.

import { drawSticker, starPath, STICKERS, STICKER_IDS } from '../data/stickers.js';
import { MOUNTS } from '../data/mounts.js';
import { STICKER_SIZES, stickerSpots, spotMount } from '../data/looks.js';
import { mulberry32 } from '../core/util.js';

export const BANDS = { left: [0, 0.31], right: [0.31, 0.62], top: [0.62, 1] };

/** What a vehicle's wrap shows, or null when it is plain paint. */
export function wrapSpec(v, look) {
  const box = MOUNTS[v.id]?.box;
  if (!box) return null;
  const stickers = stickerSpots(v)
    .filter((k) => look[k] && look[k] !== 'none')
    .map((k) => ({ spot: k, id: look[k], at: spotMount(v, k) }));
  if (look.livery === 'clean' && !stickers.length) return null;
  const [front, rear, height, half] = box;
  return { front, length: rear - front, height, half, cab: MOUNTS[v.id].cab, hood: MOUNTS[v.id].hood, pattern: look.livery, stickers, size: STICKER_SIZES[look.stSize] || 1, num: look.num ?? 1, numStyle: look.numStyle, look };
}

const TAU = Math.PI * 2;
const hex2 = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const alpha = (h, a) => `rgba(${hex2(h).join(',')},${a})`;
const mix = (a, b, t) => {
  const [A, B] = [hex2(a), hex2(b)];
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`;
};
const lum = (h) => {
  const [r, g, b] = hex2(h);
  return (0.3 * r + 0.59 * g + 0.11 * b) / 255;
};

// ------------------------------------------------------------ small pens

const poly = (c, pts, fill) => {
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  if (fill) c.fillStyle = fill;
  c.fill();
};
const disc = (c, x, y, r, fill) => {
  if (fill) c.fillStyle = fill;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
};
/** One repeat of the knitted chart, bottom row first. */
const KNIT = [
  '............', '#.#.#.#.#.#.', '............', '+++.....+++.', '.+.+...+.+..', '..+.+.+.+...', '+..+.o.+..+.', '..+.+.+.+...', '.+.+...+.+..', '+++.....+++.', '............', '#.#.#.#.#.#.', '............', 'o...o...o...', '.o.o.o.o.o.o', '..o...o...o.',
];
/** Closed smooth outline through points. */
const blob = (c, pts, fill) => {
  const n = pts.length;
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  c.beginPath();
  c.moveTo(...mid(pts[n - 1], pts[0]));
  for (let i = 0; i < n; i++) c.quadraticCurveTo(...pts[i], ...mid(pts[i], pts[(i + 1) % n]));
  c.closePath();
  if (fill) c.fillStyle = fill;
  c.fill();
};
const splodge = (c, r, x, y, rx, ry, fill, n = 9, rough = 0.35) =>
  blob(c, Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * TAU) * rx * (1 - rough + r() * rough * 2), y + Math.sin((i / n) * TAU) * ry * (1 - rough + r() * rough * 2)]), fill);
/** Visit a jittered grid of points covering the band. */
const scatter = (V, r, step, fn, jitter = 0.35) => {
  let k = 0;
  for (let j = -1; j * step < V.v1 - V.v0 + step; j++) {
    for (let i = -1; i * step < V.u1 - V.u0 + step; i++) {
      fn(V.u0 + (i + (j & 1 ? 0.5 : 0) + (r() - 0.5) * jitter) * step, V.v0 + (j + (r() - 0.5) * jitter) * step, k++);
    }
  }
};
const fillAll = (c, V, style) => {
  c.fillStyle = style;
  c.fillRect(V.u0, V.v0, V.u1 - V.u0, V.v1 - V.v0);
};
const art = (c, path, x, y, size, fill, turn = 0) => {
  c.save();
  c.translate(x, y);
  if (turn) c.rotate(turn);
  c.scale(size / 100, size / 100);
  c.translate(-50, -50);
  if (fill) c.fillStyle = fill;
  c.fill(path);
  c.restore();
};

// --------------------------------------------------------------- patterns
//
// Each pattern draws one band in metres. V = {side, u0, u1, v0, v1, L, H, W,
// cab}: on the flanks u = distance from the nose and v = height; on top v
// runs from -W to W across the car. k = {a, s, b}: accent, stripe, body.

const along = (c, V, v, h, fill) => {
  c.fillStyle = fill;
  c.fillRect(V.u0, v, V.u1 - V.u0, h);
};

const PAINT = {
  racing(c, V, k) {
    if (V.side) return;
    for (const s of [-1, 1]) along(c, V, s > 0 ? V.W * 0.09 : -V.W * 0.3, V.W * 0.21, k.s);
  },
  tri(c, V, k) {
    if (V.side) return;
    along(c, V, -V.W * 0.21, V.W * 0.42, k.a);
    for (const s of [-1, 1]) along(c, V, s > 0 ? V.W * 0.26 : -V.W * 0.33, V.W * 0.07, k.s);
  },
  offset(c, V, k) {
    if (V.side) return along(c, V, V.H * 0.28, V.H * 0.045, k.a);
    along(c, V, V.W * 0.16, V.W * 0.34, k.a);
    along(c, V, V.W * 0.56, V.W * 0.07, k.s);
  },
  side(c, V, k) {
    if (!V.side) return;
    const y = (u) => V.H * (0.36 + (0.16 * u) / V.L);
    poly(c, [[V.L * 0.06, y(0)], [V.L, y(V.L) - V.H * 0.03], [V.L, y(V.L) + V.H * 0.12], [V.L * 0.2, y(0) + V.H * 0.08]], k.s);
    poly(c, [[V.L * 0.16, y(0) - V.H * 0.03], [V.L, y(V.L) - V.H * 0.1], [V.L, y(V.L) - V.H * 0.06], [V.L * 0.16, y(0)]], k.a);
  },
  twotone(c, V, k) {
    if (V.side) {
      along(c, V, V.H * 0.62, V.H, k.a);
      return along(c, V, V.H * 0.6, V.H * 0.025, k.s);
    }
    if (V.cab) {
      c.fillStyle = k.a;
      c.fillRect(V.cab[0], V.v0, V.cab[1] - V.cab[0], V.v1 - V.v0);
    }
  },
  lower(c, V, k) {
    if (V.side) {
      along(c, V, 0, V.H * 0.36, k.a);
      return along(c, V, V.H * 0.36, V.H * 0.03, k.s);
    }
    for (const [a, b] of [[V.u0, -V.H * 0.64], [V.L + V.H * 0.64, V.u1]]) {
      c.fillStyle = k.a;
      c.fillRect(a, V.v0, b - a, V.v1 - V.v0);
    }
  },
  split(c, V, k) {
    const m = V.L * 0.47;
    const lean = V.side ? V.H * 0.5 : 0;
    poly(c, [[V.u0, V.v0], [m + lean / 2, V.v0], [m - lean / 2, V.v1], [V.u0, V.v1]], k.a);
    poly(c, [[m + lean / 2, V.v0], [m + lean / 2 + 0.09, V.v0], [m - lean / 2 + 0.09, V.v1], [m - lean / 2, V.v1]], k.s);
  },
  fade(c, V, k) {
    const g = c.createLinearGradient(0, 0, V.L, 0);
    g.addColorStop(0, alpha(k.a, 0));
    g.addColorStop(0.35, alpha(k.a, 0));
    g.addColorStop(0.75, alpha(k.a, 1));
    g.addColorStop(1, k.s);
    fillAll(c, V, g);
  },
  sunset(c, V, k) {
    const cols = ['#ffd23f', '#ff8c42', '#ff4d5e', '#c2255c', '#5b21b6'];
    if (V.side) cols.forEach((col, i) => poly(c, [[V.L * 0.12, V.H * (0.3 + i * 0.045)], [V.L, V.H * (0.34 + i * 0.085)], [V.L, V.H * (0.425 + i * 0.085)], [V.L * 0.12, V.H * (0.345 + i * 0.045)]], col));
    else cols.forEach((col, i) => along(c, V, V.W * (-0.35 + i * 0.14), V.W * 0.145, col));
  },
  rainbow(c, V) {
    const cols = ['#ff3b4a', '#ff8c2a', '#ffd23a', '#4fc04a', '#3a8df0', '#8f5cf5'];
    if (V.side) {
      const w = V.H * 0.075;
      cols.forEach((col, i) => {
        c.strokeStyle = col;
        c.lineWidth = w * 1.06;
        c.beginPath();
        const y = V.H * 0.72 - i * w;
        c.moveTo(-0.1, y - V.H * 0.18);
        c.bezierCurveTo(V.L * 0.3, y - V.H * 0.2, V.L * 0.45, y + V.H * 0.12, V.L + 0.1, y + V.H * 0.06);
        c.stroke();
      });
    } else cols.forEach((col, i) => along(c, V, V.W * (-0.54 + i * 0.18), V.W * 0.185, col));
  },
  flames(c, V, k, r) {
    // Tongues licking back from the nose: three layers, hot to cool.
    const base = V.side ? 0 : V.v0;
    const h = V.v1 - V.v0;
    const layer = (reach, fill, inset) => {
      const n = V.side ? 5 : 7;
      const pts = [];
      for (let i = 0; i < n; i++) {
        const y0 = base + (h * i) / n;
        const y1 = base + (h * (i + 1)) / n;
        const tip = V.L * reach * (0.62 + 0.38 * Math.abs(Math.sin(i * 2.4 + 1)) + r() * 0.12);
        pts.push([y0, y1, tip]);
      }
      c.fillStyle = fill;
      c.beginPath();
      c.moveTo(V.u0, V.v0);
      for (const [y0, y1, tip] of pts) {
        const m = (y0 + y1) / 2 + h * 0.03;
        const root = V.L * 0.1 * reach;
        c.bezierCurveTo(tip * 0.55, y0 + inset, tip * 0.5, m - h * 0.05, tip, m);
        c.bezierCurveTo(tip * 0.6, y1 - inset * 0.4, root + tip * 0.42, y1, root + tip * 0.16, y1);
      }
      c.lineTo(V.u0, V.v1);
      c.closePath();
      c.fill();
    };
    layer(0.72, k.s, 0);
    layer(0.6, k.a, h * 0.02);
    layer(0.4, '#ffd23a', h * 0.03);
  },
  lightning(c, V, k, r) {
    const rows = V.side ? [V.H * 0.45] : [-V.W * 0.45, V.W * 0.45];
    for (const v of rows) {
      const up = [];
      const dn = [];
      const n = 9;
      const h = V.side ? V.H * 0.16 : V.W * 0.24;
      for (let i = 0; i <= n; i++) {
        const u = V.L * (i / n);
        const z = (i & 1 ? 1 : -1) * h * (0.7 + r() * 0.5);
        const w = h * 0.55 * (0.35 + i / n);
        up.push([u + 0.05, v + z + w]);
        dn.unshift([u - 0.05, v + z - w]);
      }
      const pts = [...up, ...dn];
      c.lineJoin = 'miter';
      c.strokeStyle = k.a;
      c.lineWidth = 0.09;
      c.beginPath();
      pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
      c.stroke();
      c.fillStyle = k.s;
      c.fill();
    }
  },
  shards(c, V, k, r) {
    const cols = [k.a, k.s, mix(k.b, k.a, 0.5)];
    for (let i = 0; i < 20; i++) {
      const u = V.L * (0.3 + r() * 0.95);
      const v = V.v0 + r() * (V.v1 - V.v0);
      const l = 0.4 + r() * 0.9;
      const h = 0.08 + r() * 0.2;
      poly(c, [[u - l, v + h * (r() - 0.5)], [u + l * 0.4, v - h], [u + l * 0.6, v + h * r()]], cols[i % 3]);
    }
  },
  zigzag(c, V, k) {
    const s = 0.34;
    for (let row = 0; row * s < V.v1 - V.v0 + s; row++) {
      if (row % 3 === 2) continue;
      c.strokeStyle = row % 3 ? k.s : k.a;
      c.lineWidth = 0.1;
      c.lineJoin = 'miter';
      c.beginPath();
      for (let i = 0; i * 0.2 < V.u1 - V.u0 + 0.4; i++) c[i ? 'lineTo' : 'moveTo'](V.u0 + i * 0.2, V.v0 + row * s + (i & 1 ? 0.16 : 0));
      c.stroke();
    }
  },
  candycane(c, V, k) {
    const h = V.v1 - V.v0;
    for (let i = -2; i * 0.5 < V.u1 - V.u0 + h; i++) {
      const u = V.u0 + i * 0.5;
      poly(c, [[u, V.v0], [u + 0.24, V.v0], [u + 0.24 + h * 0.6, V.v1], [u + h * 0.6, V.v1]], k.a);
      poly(c, [[u + 0.31, V.v0], [u + 0.36, V.v0], [u + 0.36 + h * 0.6, V.v1], [u + 0.31 + h * 0.6, V.v1]], k.s);
    }
  },
  chequer(c, V, k) {
    const s = 0.19;
    const from = V.side ? V.L * 0.42 : V.L * 0.42;
    for (let i = 0; from + i * s < V.u1; i++) {
      // Squares break up toward the front.
      for (let j = Math.floor(V.v0 / s) - 1; j * s < V.v1; j++) {
        if ((i + j) & 1) continue;
        const g = Math.min(1, 0.35 + i * 0.12);
        c.fillStyle = k.a;
        const m = ((1 - g) * s) / 2;
        c.fillRect(from + i * s + m, j * s + m, s * g, s * g);
      }
    }
  },
  harlequin(c, V, k, r) {
    const cols = [k.a, k.s, mix(k.a, k.s, 0.5), null];
    const cuts = V.side ? [0, 0.27, 0.5, 0.72, 1] : [-0.4, 0, 0.32, 0.68, 1, 1.4];
    for (let i = 0; i < cuts.length - 1; i++) {
      const rows = V.side ? 1 : 2;
      for (let j = 0; j < rows; j++) {
        const col = cols[(i * (V.side ? 1 : 2) + j * 3 + (V.side ? 0 : 1)) % 4];
        if (!col) continue;
        c.fillStyle = col;
        c.fillRect(V.L * cuts[i], V.v0 + ((V.v1 - V.v0) * j) / rows, V.L * (cuts[i + 1] - cuts[i]), (V.v1 - V.v0) / rows);
      }
    }
    void r;
  },
  tartan(c, V, k) {
    const s = 0.52;
    const bands = [[0, 0.17, alpha(k.a, 0.75)], [0.22, 0.03, k.s], [0.34, 0.08, alpha(k.a, 0.6)], [0.45, 0.015, k.s]];
    for (let i = Math.floor(V.u0 / s); i * s < V.u1; i++) for (const [o, w, col] of bands) (c.fillStyle = col), c.fillRect(i * s + o, V.v0, w, V.v1 - V.v0);
    for (let j = Math.floor(V.v0 / s); j * s < V.v1; j++) for (const [o, w, col] of bands) along(c, V, j * s + o, w, col);
  },
  bricks(c, V, k, r) {
    const s = 0.13;
    const cols = [k.a, k.a, k.s, mix(k.b, k.a, 0.45)];
    for (let i = 0; i * s < V.u1 - V.u0; i++) {
      const u = V.u0 + i * s;
      const p = Math.max(0.03, Math.min(0.95, (u / V.L) * 1.1 - 0.15));
      for (let j = 0; j * s < V.v1 - V.v0; j++) {
        if (r() > p) continue;
        c.fillStyle = cols[Math.floor(r() * 4)];
        c.fillRect(u, V.v0 + j * s, s * 1.02, s * 1.02);
      }
    }
  },
  camo(c, V, k, r) {
    scatter(V, r, 0.62, (u, v) => splodge(c, r, u, v, 0.4, 0.22, mix(k.b, k.a, 0.75), 10, 0.45), 0.8);
    scatter(V, r, 0.74, (u, v) => splodge(c, r, u + 0.2, v + 0.1, 0.3, 0.16, k.s, 9, 0.5), 0.9);
    scatter(V, r, 0.86, (u, v) => splodge(c, r, u, v + 0.2, 0.24, 0.13, mix(k.b, '#000000', 0.45), 9, 0.5), 0.9);
  },
  digital(c, V, k, r) {
    const s = 0.085;
    const cols = [mix(k.b, k.a, 0.8), k.s, mix(k.b, '#000000', 0.45)];
    scatter(V, r, 0.5, (u, v, n) => {
      c.fillStyle = cols[n % 3];
      for (let q = 0; q < 16; q++) {
        const x = Math.round((u + (r() + r() - 1) * 0.42) / s) * s;
        const y = Math.round((v + (r() + r() - 1) * 0.24) / s) * s;
        c.fillRect(x, y, s * (1 + Math.floor(r() * 3)) * 1.01, s * 1.01);
      }
    }, 0.7);
  },
  contour(c, V, k, r) {
    c.lineWidth = 0.028;
    const hills = Array.from({ length: Math.ceil(V.L * 1.1) }, () => [V.u0 + r() * (V.u1 - V.u0), V.v0 + r() * (V.v1 - V.v0), 6 + Math.floor(r() * 5), r() * 9]);
    for (const [x, y, n, ph] of hills) {
      for (let q = 1; q <= n; q++) {
        c.strokeStyle = q % 3 ? k.a : k.s;
        c.beginPath();
        for (let i = 0; i <= 36; i++) {
          const t = (i / 36) * TAU;
          const R = q * 0.105 * (1 + 0.22 * Math.sin(t * 3 + ph) + 0.12 * Math.sin(t * 5 + ph * 2));
          c[i ? 'lineTo' : 'moveTo'](x + Math.cos(t) * R * 1.35, y + Math.sin(t) * R);
        }
        c.stroke();
      }
    }
  },
  waves(c, V, k) {
    const s = 0.24;
    for (let row = Math.ceil((V.v1 - V.v0) / s); row >= 0; row--) {
      const v = V.v0 + row * s;
      const col = [k.a, k.s, null][row % 3];
      if (!col) continue;
      c.strokeStyle = col;
      c.lineWidth = 0.11;
      c.beginPath();
      for (let u = V.u0; u < V.u1 + 0.05; u += 0.05) c[u === V.u0 ? 'moveTo' : 'lineTo'](u, v + Math.sin(u * 7 + row * 1.3) * 0.065);
      c.stroke();
    }
  },
  tiger(c, V, k, r) {
    const dark = lum(k.b) > 0.25 ? '#14151b' : k.a;
    const step = 0.23;
    for (let i = 0; i * step < V.u1 - V.u0; i++) {
      for (const edge of V.side ? [V.v1, V.v0] : [V.v0, V.v1]) {
        if (V.side && edge === V.v0 && i % 2) continue;
        const dir = edge === V.v0 ? 1 : -1;
        const len = (V.v1 - V.v0) * (edge === V.v0 && V.side ? 0.22 : 0.38) * (0.7 + r() * 0.6);
        const u = V.u0 + (i + r() * 0.4) * step;
        const w = 0.055 + r() * 0.05;
        const b = (r() - 0.3) * 0.22;
        c.fillStyle = dark;
        c.beginPath();
        c.moveTo(u - w, edge);
        c.quadraticCurveTo(u - w * 0.3 + b * 1.4, edge + dir * len * 0.5, u + b, edge + dir * len);
        c.quadraticCurveTo(u + w * 1.4 + b * 1.4, edge + dir * len * 0.45, u + w, edge);
        c.fill();
      }
    }
  },
  zebra(c, V, k, r) {
    const dark = contrastTo(k);
    for (let i = 0; i * 0.26 < V.u1 - V.u0 + 0.6; i++) {
      const u = V.u0 + i * 0.26 - 0.2;
      const L = [];
      const R = [];
      const ph = r() * 6;
      for (let q = 0; q <= 8; q++) {
        const v = V.v0 + ((V.v1 - V.v0) * q) / 8;
        const m = u + Math.sin(q * 0.9 + ph) * 0.07 + q * 0.025;
        const w = 0.055 + 0.03 * Math.sin(q * 1.4 + ph);
        L.push([m - w, v]);
        R.unshift([m + w, v]);
      }
      poly(c, [...L, ...R], dark);
      if (i % 3 === 0) poly(c, [[u + 0.05, V.v1], [u + 0.2, V.v1], [u + 0.16, V.v0 + (V.v1 - V.v0) * 0.55]], dark);
    }
  },
  leopard(c, V, k, r) {
    const dark = contrastTo(k);
    scatter(V, r, 0.27, (u, v) => {
      const R = 0.07 + r() * 0.03;
      disc(c, u, v, R * 0.72, mix(k.b, k.a, 0.6));
      const a0 = r() * TAU;
      for (let q = 0; q < 3; q++) {
        const a = a0 + (q / 3) * TAU;
        c.strokeStyle = dark;
        c.lineCap = 'round';
        c.lineWidth = 0.045;
        c.beginPath();
        c.arc(u, v, R, a, a + 1.35);
        c.stroke();
      }
    }, 0.45);
  },
  giraffe(c, V, k, r) {
    const s = 0.36;
    scatter(V, r, s, (u, v) => {
      const n = 5 + Math.floor(r() * 2);
      const a0 = r() * TAU;
      poly(c, Array.from({ length: n }, (_, i) => [u + Math.cos(a0 + (i / n) * TAU) * s * (0.42 + r() * 0.09), v + Math.sin(a0 + (i / n) * TAU) * s * (0.42 + r() * 0.09)]), k.a);
    }, 0.18);
  },
  cow(c, V, k, r) {
    const dark = contrastTo(k);
    scatter(V, r, 0.8, (u, v) => splodge(c, r, u, v, 0.28 + r() * 0.16, 0.18 + r() * 0.12, dark, 8, 0.4), 0.7);
  },
  scales(c, V, k) {
    const s = 0.17;
    let row = 0;
    for (let u = V.u1 + s; u > V.u0 - s; u -= s * 0.62) {
      for (let j = Math.floor(V.v0 / s) - 1; j * s < V.v1 + s; j++) {
        const v = (j + (row & 1 ? 0.5 : 0)) * s;
        disc(c, u, v, s * 0.56, mix(k.b, '#000000', 0.4));
        disc(c, u + 0.012, v, s * 0.5, row % 3 === 0 ? k.a : mix(k.b, k.a, 0.35 + 0.15 * (row % 3)));
      }
      row++;
    }
  },
  web(c, V, k) {
    c.strokeStyle = contrastTo(k);
    c.lineWidth = 0.022;
    const [x, y] = V.side ? [V.L * 0.98, V.H * 0.95] : [V.L * 0.02, 0];
    const n = 18;
    const arm = Array.from({ length: n }, (_, i) => (i / n) * TAU);
    c.beginPath();
    for (const a of arm) {
      c.moveTo(x, y);
      c.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9);
    }
    for (let R = 0.22; R < V.L + 1; R *= 1.32) {
      arm.forEach((a, i) => {
        const b = arm[(i + 1) % n] + (i === n - 1 ? TAU : 0);
        const m = (a + b) / 2;
        c.moveTo(x + Math.cos(a) * R, y + Math.sin(a) * R);
        c.quadraticCurveTo(x + Math.cos(m) * R * 0.86, y + Math.sin(m) * R * 0.86, x + Math.cos(b) * R, y + Math.sin(b) * R);
      });
    }
    c.stroke();
  },
  haunt(c, V, k, r, P2D) {
    const bat = new P2D('M50 42C46 34 42 34 40 30L38 40C28 30 14 30 2 40C12 42 16 50 18 60C26 54 34 56 38 64C42 60 46 62 50 72C54 62 58 60 62 64C66 56 74 54 82 60C84 50 88 42 98 40C86 30 72 30 62 40L60 30C58 34 54 34 50 42Z');
    const night = c.createLinearGradient(0, V.v0, 0, V.v1);
    night.addColorStop(V.side ? 1 : 0, mix(k.b, '#000000', 0.55));
    night.addColorStop(V.side ? 0 : 1, V.side ? k.b : mix(k.b, '#000000', 0.55));
    fillAll(c, V, night);
    const upright = V.side ? Math.PI : -Math.PI / 2;
    scatter(V, r, 0.52, (u, v, n) => {
      if (n % 7 === 5) {
        // A crescent moon.
        disc(c, u, v, 0.09, k.s);
        disc(c, u + 0.045, v + 0.02, 0.078, mix(k.b, '#000000', 0.4));
      } else art(c, bat, u, v, 0.5 + r() * 0.24, n % 3 ? k.a : '#f4f6fa', upright + (r() - 0.5) * 0.7);
    });
  },
  knit(c, V, k) {
    // A jumper: bands of a stitched chart, two threads on the body colour.
    const s = 0.052;
    const rows = Math.ceil((V.v1 - V.v0) / s);
    const pale = contrastTo(k);
    for (let j = 0; j < rows; j++) {
      const line = KNIT[j % KNIT.length];
      const v = V.v0 + j * s;
      for (let i = Math.floor(V.u0 / s); i * s < V.u1; i++) {
        const t = line[((i % line.length) + line.length) % line.length];
        const u = i * s;
        // Each stitch is a little V.
        const w = s * 0.5;
        const h = s * 0.42;
        const col = t === '#' ? k.a : t === '+' ? pale : t === 'o' ? k.s : mix(k.b, '#000000', 0.1);
        poly(c, [[u, v + h], [u + w, v], [u + w, v + s * 0.8], [u, v + h + s * 0.8]], col);
        poly(c, [[u + s, v + h], [u + w, v], [u + w, v + s * 0.8], [u + s, v + h + s * 0.8]], col);
      }
    }
  },
  hex(c, V, k, r) {
    const s = 0.15;
    const w = s * Math.sqrt(3);
    for (let j = Math.floor(V.v0 / (s * 1.5)) - 1; j * s * 1.5 < V.v1 + s; j++) {
      for (let i = Math.floor(V.u0 / w) - 1; i * w < V.u1 + w; i++) {
        const q = r();
        const p = ((i * w) / V.L) * 0.8;
        if (q > p + 0.08) continue;
        const u = (i + (j & 1 ? 0.5 : 0)) * w;
        poly(c, Array.from({ length: 6 }, (_, n) => [u + Math.cos((n / 6) * TAU + TAU / 12) * s * 0.9, j * s * 1.5 + Math.sin((n / 6) * TAU + TAU / 12) * s * 0.9]), q < p * 0.25 ? k.s : q < p * 0.7 ? k.a : mix(k.b, k.a, 0.45));
      }
    }
  },
  circuit(c, V, k, r) {
    c.lineWidth = 0.026;
    c.lineJoin = 'round';
    for (let i = 0; i < V.L * 7; i++) {
      let u = V.u0 + r() * (V.u1 - V.u0);
      let v = V.v0 + r() * (V.v1 - V.v0);
      c.strokeStyle = i % 4 ? k.a : k.s;
      c.beginPath();
      c.moveTo(u, v);
      for (let q = 0; q < 3; q++) {
        u += 0.15 + r() * 0.3;
        c.lineTo(u, v);
        const d = (r() < 0.5 ? -1 : 1) * (0.06 + r() * 0.12);
        u += Math.abs(d);
        v += d;
        c.lineTo(u, v);
      }
      c.stroke();
      disc(c, u, v, 0.034, i % 4 ? k.a : k.s);
    }
  },
  carbon(c, V, k) {
    fillAll(c, V, '#1c1e24');
    const s = 0.075;
    for (let j = 0; j * s < V.v1 - V.v0; j++) {
      for (let i = 0; i * s < V.u1 - V.u0; i++) {
        c.fillStyle = (i + j) & 1 ? '#2b2e37' : '#121318';
        c.fillRect(V.u0 + i * s, V.v0 + j * s, s * 1.02, s * 1.02);
      }
    }
    if (V.side) along(c, V, V.H * 0.3, V.H * 0.035, k.a);
    else for (const m of [-1, 1]) along(c, V, m * V.W * 0.34 - 0.03, 0.06, k.a);
  },
  galaxy(c, V, k, r) {
    fillAll(c, V, '#120b30');
    for (let i = 0; i < 18; i++) {
      const u = V.u0 + r() * (V.u1 - V.u0);
      const v = V.v0 + r() * (V.v1 - V.v0);
      const R = 0.3 + r() * 0.7;
      const g = c.createRadialGradient(u, v, 0, u, v, R);
      const col = ['#7b2ff7', '#f72585', '#4361ee', '#2ec4f0', k.a][i % 5];
      g.addColorStop(0, alpha(col, 0.62));
      g.addColorStop(1, alpha(col, 0));
      c.fillStyle = g;
      c.fillRect(u - R, v - R, R * 2, R * 2);
    }
    for (let i = 0; i < 110; i++) disc(c, V.u0 + r() * (V.u1 - V.u0), V.v0 + r() * (V.v1 - V.v0), 0.008 + r() ** 3 * 0.026, '#ffffff');
  },
  clouds(c, V, k, r) {
    const g = c.createLinearGradient(0, V.v0, 0, V.v1);
    g.addColorStop(0, '#bfe8ff');
    g.addColorStop(1, '#3f9df0');
    if (V.side) fillAll(c, V, g);
    else fillAll(c, V, '#4aa4f2');
    scatter(V, r, 0.85, (u, v) => {
      for (const [x, y, R] of [[0, 0, 0.15], [0.17, -0.02, 0.12], [-0.17, -0.02, 0.11], [0.07, 0.09, 0.12], [-0.08, 0.07, 0.1]]) disc(c, u + x, v + y, R, '#ffffff');
      c.fillRect(u - 0.24, v - 0.13, 0.5, 0.1);
    }, 0.6);
  },
  stars(c, V, k, r, P2D) {
    const p = new P2D(starPath(50, 50, 5, 50, 21));
    scatter(V, r, 0.42, (u, v, n) => art(c, p, u, v, 0.13 + r() * 0.17, n % 3 ? k.a : k.s, r() * TAU), 0.5);
  },
  hearts(c, V, k, r, P2D) {
    const p = new P2D('M50 92C20 70 6 50 8 32C10 12 38 6 50 28C62 6 90 12 92 32C94 50 80 70 50 92Z');
    // Hearts stand the right way up on the flanks.
    scatter(V, r, 0.4, (u, v, n) => art(c, p, u, v, 0.15 + r() * 0.12, n % 3 ? k.a : k.s, (V.side ? Math.PI : -Math.PI / 2) + (r() - 0.5) * 0.7), 0.4);
  },
  dots(c, V, k, r) {
    scatter(V, r, 0.3, (u, v) => disc(c, u, v, 0.082, k.a), 0);
  },
  bubbles(c, V, k, r) {
    scatter(V, r, 0.36, (u, v, n) => {
      const R = 0.04 + r() * 0.12;
      const col = n % 3 ? k.a : k.s;
      disc(c, u, v, R, alpha(col, 0.45));
      c.strokeStyle = col;
      c.lineWidth = 0.02;
      c.stroke();
      disc(c, u - R * 0.35, v + R * 0.35, R * 0.2, 'rgba(255,255,255,.9)');
    }, 0.8);
  },
  flowers(c, V, k, r) {
    scatter(V, r, 0.46, (u, v, n) => {
      const R = 0.075 + r() * 0.04;
      const t = r() * TAU;
      for (let q = 0; q < 5; q++) disc(c, u + Math.cos(t + (q / 5) * TAU) * R, v + Math.sin(t + (q / 5) * TAU) * R, R * 0.72, n % 2 ? k.a : k.s);
      disc(c, u, v, R * 0.6, '#ffd23a');
    }, 0.45);
  },
  confetti(c, V, k, r) {
    const cols = ['#ff3b4a', '#ffd23a', '#4fc04a', '#3a8df0', '#ff7ab8', '#8f5cf5', '#ffffff'];
    scatter(V, r, 0.19, (u, v) => {
      c.save();
      c.translate(u, v);
      c.rotate(r() * TAU);
      c.fillStyle = cols[Math.floor(r() * cols.length)];
      if (r() < 0.3) disc(c, 0, 0, 0.032);
      else c.fillRect(-0.05, -0.018, 0.1, 0.036);
      c.restore();
    }, 0.9);
  },
  splatter(c, V, k, r) {
    for (let i = 0; i < V.L * 2.4; i++) {
      const u = V.u0 + r() * (V.u1 - V.u0);
      const v = V.v0 + r() * (V.v1 - V.v0);
      const col = i % 3 ? k.a : k.s;
      const R = 0.1 + r() * 0.16;
      splodge(c, r, u, v, R, R, col, 11, 0.45);
      for (let q = 0; q < 9; q++) {
        const a = r() * TAU;
        const d = R * (1.3 + r() * 1.3);
        disc(c, u + Math.cos(a) * d, v + Math.sin(a) * d, 0.012 + r() * 0.032);
      }
    }
  },
  drips(c, V, k, r) {
    if (!V.side) return fillAll(c, V, k.a);
    // Paint running down from the roof line and bonnet.
    const y = V.H * 0.6;
    along(c, V, y, V.H, k.a);
    c.fillStyle = k.a;
    for (let u = -0.05; u < V.L; u += 0.15 + r() * 0.12) {
      const w = 0.045 + r() * 0.03;
      const len = V.H * (0.05 + r() * 0.3);
      c.fillRect(u, y - len, w * 2, len + 0.02);
      disc(c, u + w, y - len, w * 1.12);
    }
  },
  stickerbomb(c, V, k, r, P2D) {
    fillAll(c, V, mix(k.b, k.a, 0.5));
    const ids = STICKER_IDS;
    scatter(V, r, 0.3, (u, v) => {
      c.save();
      c.translate(u, v);
      orient(c, V);
      c.rotate((r() - 0.5) * 1.3);
      const s = (0.34 + r() * 0.12) / 100;
      c.scale(s, s);
      c.translate(-50, -50);
      drawSticker(c, ids[Math.floor(r() * ids.length)], { accent: k.a, stripe: k.s }, P2D);
      c.restore();
    }, 0.5);
  },
};
export const PAINTED_PATTERNS = Object.keys(PAINT);

/** Near-black or near-white, whichever shows on the body colour. */
const contrastTo = (k) => (lum(k.b) > 0.42 ? '#16171d' : '#f4f6fa');

/** Turn a sticker's own "right" and "down" to face the way people read it. */
function orient(c, V, readFromFront = false) {
  if (V.side) c.scale(V.mirror ? -1 : 1, -1);
  else if (readFromFront) c.transform(0, -1, -1, 0, 0, 0);
  else c.transform(0, 1, 1, 0, 0, 0);
}

/** Race number in one of four styles, in the 100 x 100 sticker box. */
export function drawNumber(c, num, style, look) {
  const text = String(num);
  const dark = '#14151b';
  const size = text.length > 1 ? 56 : 68;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  const put = (fill, stroke, w, s = size) => {
    c.font = `900 italic ${s}px "Arial Black", Impact, "Helvetica Neue", Arial, sans-serif`;
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = w;
      c.strokeText(text, 50, 54);
    }
    c.fillStyle = fill;
    c.fillText(text, 50, 54);
  };
  if (style === 'block') put(look.stripe, lum(look.stripe) > 0.5 ? dark : '#ffffff', 12, size * 1.35);
  else if (style === 'outline') put(look.accent, '#ffffff', 16, size * 1.3);
  else if (style === 'plate') {
    c.fillStyle = dark;
    c.fillRect(2, 14, 96, 74);
    c.fillStyle = '#ffd23a';
    c.fillRect(6, 18, 88, 66);
    put(dark);
  } else {
    disc(c, 50, 50, 49, dark);
    disc(c, 50, 50, 45, '#ffffff');
    put(dark);
  }
}

/** Paint a whole wrap (see the layout above) onto a size x size context. */
export function paintWrap(c, spec, size, P2D = globalThis.Path2D) {
  const { front, length: L, height: H, half: W, look } = spec;
  const k = { a: look.accent, s: look.stripe, b: look.body };
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, size, size);
  const cab = spec.cab ? [spec.cab[0] - front, spec.cab[1] - front] : null;
  for (const [name, [b0, b1]] of Object.entries(BANDS)) {
    const side = name !== 'top';
    const V = side ? { side, mirror: name === 'right', u0: 0, u1: L, v0: 0, v1: H } : { side, u0: -H, u1: L + H, v0: -W, v1: W };
    Object.assign(V, { L, H, W, cab });
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.beginPath();
    c.rect(0, b0 * size, size, (b1 - b0) * size);
    c.clip();
    // Metres to pixels; heights count upwards on the flanks.
    const sx = size / (V.u1 - V.u0);
    const inset = 0.004 * size;
    const sy = ((b1 - b0) * size - 2 * inset) / (V.v1 - V.v0);
    if (side) c.setTransform(sx, 0, 0, -sy, 0, b1 * size - inset);
    else c.setTransform(sx, 0, 0, sy, -V.u0 * sx, b0 * size + inset - V.v0 * sy);
    PAINT[spec.pattern]?.(c, V, k, mulberry32(7 + spec.pattern.length * 31), P2D);
    for (const st of spec.stickers) {
      const onSide = st.spot === 'stDoor' || st.spot === 'stRear';
      if (onSide !== side) continue;
      c.save();
      let s;
      if (side) {
        c.translate(st.at[0] - front, st.at[1]);
        s = Math.max(0.3, st.at[2]) * (st.spot === 'stDoor' ? 1 : 0.92);
      } else {
        c.translate(st.at[0] - front, 0);
        s = Math.max(0.3, Math.min(st.at[1], W * 1.1, 0.95));
      }
      orient(c, V, st.spot === 'stHood');
      // Art that faces the nose is drawn that way on both flanks already.
      const dir = side && V.mirror && FACES_FRONT.has(st.id);
      if (dir) c.scale(-1, 1);
      s = (s * spec.size) / 100;
      c.scale(s, s);
      c.translate(-50, -50);
      if (st.id === 'number') drawNumber(c, spec.num, spec.numStyle, look);
      else drawSticker(c, st.id, look, P2D);
      c.restore();
    }
    c.restore();
  }
  c.setTransform(1, 0, 0, 1, 0, 0);
}

const FACES_FRONT = new Set(Object.keys(STICKERS).filter((id) => STICKERS[id].dir));

/** Small swatch of a pattern for the garage buttons: a flank and roof strip. */
export function paintPatternSwatch(c, w, h, pattern, look, P2D = globalThis.Path2D) {
  const k = { a: look.accent, s: look.stripe, b: look.body };
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = look.body;
  c.fillRect(0, 0, w, h);
  const split = Math.round(h * 0.5);
  const L = 3.2;
  const m = w / L;
  for (const side of [true, false]) {
    const H = side ? (h - split) / m : split / m / 2;
    c.save();
    c.beginPath();
    c.rect(0, side ? split : 0, w, side ? h - split : split);
    c.clip();
    if (side) c.setTransform(m, 0, 0, -m, 0, h);
    else c.setTransform(m, 0, 0, m, 0, split / 2);
    const V = side ? { side, mirror: false, u0: 0, u1: L, v0: 0, v1: H, L, H, W: 1, cab: [L * 0.35, L * 0.8] } : { side, u0: 0, u1: L, v0: -H, v1: H, L, H: 0.01, W: H, cab: [L * 0.35, L * 0.8] };
    PAINT[pattern]?.(c, V, k, mulberry32(7 + pattern.length * 31), P2D);
    c.restore();
  }
  c.setTransform(1, 0, 0, 1, 0, 0);
}
