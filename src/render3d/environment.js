// Distant mountain ring and cloud puffs (the sky itself is a shader).

import { MeshBuilder } from '../gl/meshBuilder.js';
import { hexToRgb } from '../gl/math.js';
import { mulberry32 } from '../core/util.js';

export function buildMountains(pal, center, radius, seed = 3) {
  const rand = mulberry32(seed);
  const mb = new MeshBuilder();
  const base = hexToRgb(pal.mountains);
  const snow = hexToRgb(pal.snow);
  // Two rings of broad, overlapping peaks; the far ring is lighter (haze).
  for (const [ring, rr, hMin, hMax, tint] of [
    [0, radius * 1.18, 90, 190, 1.12],
    [1, radius, 50, 120, 1],
  ]) {
    const N = 26;
    for (let i = 0; i < N; i++) {
      const a = ((i + ring * 0.5) / N) * Math.PI * 2;
      const spread = (Math.PI * 2 * 1.7) / N;
      const h = hMin + rand() * (hMax - hMin);
      const r = rr * (0.94 + rand() * 0.12);
      const L = [center[0] + Math.cos(a - spread) * r, -25, center[2] + Math.sin(a - spread) * r];
      const R = [center[0] + Math.cos(a + spread) * r, -25, center[2] + Math.sin(a + spread) * r];
      const sh = (rand() - 0.5) * spread * 0.6;
      const P = [center[0] + Math.cos(a + sh) * r * 1.02, h, center[2] + Math.sin(a + sh) * r * 1.02];
      const M = [center[0] + Math.cos(a) * r * 0.97, h * 0.45, center[2] + Math.sin(a) * r * 0.97];
      const k = (0.86 + rand() * 0.14) * tint;
      const c = [Math.min(1, base[0] * k), Math.min(1, base[1] * k), Math.min(1, base[2] * k)];
      mb.tri(L, M, P, c);
      mb.tri(M, R, P, [c[0] * 0.9, c[1] * 0.9, c[2] * 0.92]);
      if (h > 150) {
        const t = 0.8;
        const lerp3 = (A, B) => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t + 0.5, A[2] + (B[2] - A[2]) * t];
        mb.tri(lerp3(L, P), lerp3(M, P), [P[0], P[1] + 0.5, P[2]], snow);
        mb.tri(lerp3(M, P), lerp3(R, P), [P[0], P[1] + 0.5, P[2]], snow);
      }
    }
  }
  return mb;
}

/** Soft cloud puffs (rendered as camera-facing billboards). */
export function buildCloudPuffs(center, seed = 11) {
  const rand = mulberry32(seed);
  const puffs = [];
  for (let i = 0; i < 24; i++) {
    const a = rand() * Math.PI * 2;
    const r = 300 + rand() * 1100;
    const cx = center[0] + Math.cos(a) * r;
    const cz = center[2] + Math.sin(a) * r;
    const cy = 170 + rand() * 120;
    const s = 22 + rand() * 26;
    const n = 6 + Math.floor(rand() * 5);
    for (let k = 0; k < n; k++) {
      const ox = (rand() - 0.5) * s * 3.2;
      const oy = (rand() - 0.3) * s * 0.6;
      const oz = (rand() - 0.5) * s * 1.6;
      // Lighter tops, slightly blue-grey undersides.
      const lift = Math.max(0, Math.min(1, 0.5 + oy / (s * 0.8)));
      const shade = 0.86 + lift * 0.14;
      puffs.push({ baseX: cx + ox, x: cx + ox, y: cy + oy, z: cz + oz, size: s * (0.7 + rand() * 0.6), r: shade, g: shade, b: Math.min(1, shade + 0.05), a: 0.85 });
    }
  }
  return puffs.slice(0, 300);
}

/**
 * Skyline around a built-up world, in place of mountains.
 * kind: 'city' lit towers, 'cyber' neon spires, 'factory' chimneys and
 * sheds, 'retro' wireframe peaks.
 */
export function buildSkyline(kind, pal, center, radius, edge, seed = 5) {
  const rand = mulberry32(seed);
  const mb = new MeshBuilder();
  const base = hexToRgb(pal.mountains);
  const glow = hexToRgb(edge || pal.tunnelLight);
  const warm = hexToRgb(pal.tunnelLight);
  const other = hexToRgb(pal.rumbleB);
  // A frame on the ring: x along it, y up, z toward the middle.
  const place = (a, r) => {
    const c = Math.cos(a);
    const s = Math.sin(a);
    return (x, y, z = 0) => [center[0] + c * (r - z) - s * x, y - 12, center[2] + s * (r - z) + c * x];
  };
  const box = (at, x, y, w, h, d, col, top = 1) => {
    const t = w * top;
    mb.quad(at(x - w, y, d), at(x + w, y, d), at(x + t, y + h, d), at(x - t, y + h, d), col);
    mb.quad(at(x - w, y, -d), at(x - w, y, d), at(x - t, y + h, d), at(x - t, y + h, -d), [col[0] * 0.75, col[1] * 0.75, col[2] * 0.75]);
    mb.quad(at(x + w, y, d), at(x + w, y, -d), at(x + t, y + h, -d), at(x + t, y + h, d), [col[0] * 0.75, col[1] * 0.75, col[2] * 0.75]);
  };
  if (kind === 'retro') {
    const N = 34;
    const line = (A, B, w, col) => mb.quad([A[0], A[1] - w, A[2]], [B[0], B[1] - w, B[2]], [B[0], B[1] + w, B[2]], [A[0], A[1] + w, A[2]], col, 0.95);
    for (let i = 0; i < N; i++) {
      const at = place((i / N) * Math.PI * 2, radius * (0.98 + (i % 2) * 0.05));
      const w = (Math.PI * radius * 1.5) / N;
      const h = 60 + rand() * 90;
      const px = (rand() - 0.5) * w * 0.5;
      const L = at(-w, 0);
      const R = at(w, 0);
      const T = at(px, h);
      const M = at(px * 0.4, 0, w * 0.35);
      mb.tri(L, M, T, base);
      mb.tri(M, R, T, [base[0] * 0.8, base[1] * 0.8, base[2] * 0.8]);
      const c = i % 3 ? glow : other;
      for (const p of [L, M, R]) line(p, T, 0.8, c);
      for (const k of [0.35, 0.68]) {
        const m = (A) => A.map((v, j) => v + (T[j] - v) * k);
        line(m(L), m(M), 0.6, c);
        line(m(M), m(R), 0.6, c);
      }
    }
    return mb;
  }
  const N = kind === 'factory' ? 54 : 84;
  for (let i = 0; i < N; i++) {
    const a = ((i + rand() * 0.5) / N) * Math.PI * 2;
    const back = i % 2;
    const at = place(a, radius * (back ? 1.16 : 0.96) + rand() * 40);
    const k = (back ? 1.5 : 1) * (0.85 + rand() * 0.3);
    const col = [Math.min(1, base[0] * k), Math.min(1, base[1] * k), Math.min(1, base[2] * k)];
    if (kind === 'factory') {
      const w = 34 + rand() * 40;
      const h = 22 + rand() * 30;
      box(at, 0, 0, w, h, 14, col);
      for (let c = 0; c < 1 + Math.floor(rand() * 3); c++) {
        const x = (rand() - 0.5) * w * 1.4;
        const ch = 60 + rand() * 90;
        box(at, x, 0, 4.5, ch, 4, [col[0] * 1.1, col[1] * 1.05, col[2]], 0.65);
        mb.quad(at(x - 4, ch - 9, 4.4), at(x + 4, ch - 9, 4.4), at(x + 4, ch - 5, 4.4), at(x - 4, ch - 5, 4.4), [1, 0.25, 0.15], 0.8);
      }
      continue;
    }
    const cyber = kind === 'cyber';
    const w = (cyber ? 13 : 16) + rand() * 20;
    const h = (cyber ? 90 : 55) + rand() * rand() * (cyber ? 300 : 190) + back * 40;
    box(at, 0, 0, w, h, 12, col, cyber ? 0.5 + rand() * 0.45 : 1);
    if (cyber) {
      const c = [glow, other, warm][i % 3];
      const x = (rand() - 0.5) * w * 0.5;
      mb.quad(at(x - 1.3, h * 0.12, 12.6), at(x + 1.3, h * 0.12, 12.6), at(x + 0.9, h * 0.97, 12.6), at(x - 0.9, h * 0.97, 12.6), c, 0.9);
      for (let q = 0; q < 3; q++) {
        const y = h * (0.2 + 0.25 * q + rand() * 0.1);
        mb.quad(at(-w * 0.72, y, 12.7), at(w * 0.72, y, 12.7), at(w * 0.72, y + 2.4, 12.7), at(-w * 0.72, y + 2.4, 12.7), c, 0.75);
      }
      continue;
    }
    // Rows of lit windows, some dark, plus a rooftop sign now and then.
    const cols = 3 + Math.floor(rand() * 3);
    const rows = Math.min(9, Math.floor(h / 11));
    for (let x = 0; x < cols; x++) {
      for (let y = 1; y < rows; y++) {
        if (rand() < 0.45) continue;
        const cx = -w + ((x + 0.5) * 2 * w) / cols;
        const cy = (y * h) / rows;
        const hw = (w / cols) * 0.62;
        mb.quad(at(cx - hw, cy, 12.6), at(cx + hw, cy, 12.6), at(cx + hw, cy + 3.4, 12.6), at(cx - hw, cy + 3.4, 12.6), rand() < 0.8 ? warm : other, 0.6);
      }
    }
    if (rand() < 0.3) mb.quad(at(-w * 0.8, h - 14, 12.8), at(w * 0.8, h - 14, 12.8), at(w * 0.8, h - 3, 12.8), at(-w * 0.8, h - 3, 12.8), rand() < 0.5 ? glow : other, 0.85);
  }
  return mb;
}

/** Sky shader modes, by the name a map's env.sky uses. */
export const SKY_MODES = { city: 1, aurora: 2, retro: 3, earth: 4, ash: 5, moon: 6 };
