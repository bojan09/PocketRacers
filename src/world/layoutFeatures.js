// Places a world track's features: ramps, boosts, stars, cones, hazards,
// slippery patches, smashable obstacles, hidden tokens and scenery.
//
// Signature elements are authored as fractions of the lap and nudged to the
// nearest spot where they work (a ramp needs a straight run-out, nothing goes
// in front of a shortcut's entrance). The rest is spread evenly by seed.

import { mulberry32, clamp } from '../core/util.js';
import { HAZARDS } from './hazards.js';

const RAMP_SHAPES = {
  small: { width: 0.62, length: 7, height: 1.4 },
  jump: { width: 0.7, length: 9, height: 2.0 },
  mega: { width: 0.74, length: 10, height: 2.4, trick: 'mega' },
  barrel: { width: 0.62, length: 7, height: 1.5, trick: 'barrel' },
};
export const TOKENS_PER_TRACK = 5;

export function layoutFeatures(def, segments, segM, routes) {
  const count = segments.length;
  const rand = mulberry32((def.seed || 1) * 31 + 5);
  const RW = def.roadHalfWidth / 240;
  const SL = def.segmentLength;
  const S = (m) => Math.max(1, Math.round(m / segM));
  const at = (i) => segments[((i % count) + count) % count];
  const idx = (t) => Math.round((((t % 1) + 1) % 1) * count) % count;

  // Shortcut ends: the main road keeps its verge and centre clear there.
  for (const r of routes) {
    for (let i = r.i0 - S(12); i <= r.i0 + r.open0 + S(6); i++) at(i).fork = r.side;
    for (let i = r.i0 + r.open1 - S(6); i <= r.i1 + S(12); i++) at(i).fork = r.side;
    for (let i = r.i0; i <= r.i1; i++) at(i).nearRoute = r.side;
  }

  // Which stretches already hold something.
  const taken = new Uint8Array(count);
  const claim = (i, len, pad = 0) => {
    for (let k = -pad; k < len + pad; k++) taken[(((i + k) % count) + count) % count] = 1;
  };
  const free = (i, len) => {
    for (let k = 0; k < len; k++) if (taken[(((i + k) % count) + count) % count]) return false;
    return true;
  };
  const calm = (i, len, curve) => {
    for (let k = 0; k < len; k += 2) if (Math.abs(at(i + k).curve) > curve) return false;
    return true;
  };
  /** Nearest spot to i that passes the test, within `reach` metres. */
  const nudge = (i, ok, reach = 160) => {
    for (let d = 0; d <= S(reach); d++) for (const s of d ? [d, -d] : [0]) if (ok(i + s)) return (i + s + count) % count;
    return -1;
  };
  claim(-S(60), S(150)); // the grid and the first metres of the race

  // --- Ramps ---------------------------------------------------------------
  const ramps = [];
  // Flight is longer in low gravity.
  const flight = Math.sqrt(1 / (def.env?.gravity ?? 1));
  for (const r of def.ramps || []) {
    // First choice: a straight near the wanted spot. Then a gentle bend, then
    // further away, then a smaller ramp that needs less room.
    const kind = r.kind || 'jump';
    const tries = [
      [kind, 1.7, 160, 1],
      [kind, 2.8, 220, 1],
      [kind, 3.4, 300, 0.8],
      [kind === 'barrel' ? 'barrel' : 'small', 3.6, 400, 0.6],
    ];
    for (const [k, tol, reach, room] of tries) {
      const shape = RAMP_SHAPES[k];
      const run = S(shape.length + (shape.trick === 'mega' ? 95 : 75) * flight * room);
      const i = nudge(
        idx(r.t),
        (i) => {
          if (!free(i - S(10), run)) return false;
          for (let k = -S(20); k < run; k += 2) {
            const s = at(i + k);
            if (s.tunnel || (s.fork && k < S(shape.length + 25)) || Math.abs(s.curve) > tol) return false;
          }
          return true;
        },
        reach,
      );
      if (i < 0) continue;
      ramps.push({ seg: i, x: r.x ?? 0, roll: r.x > 0 ? 1 : -1, ...shape });
      claim(i, run, S(10));
      break;
    }
  }

  // --- Hazards -------------------------------------------------------------
  const hazards = [];
  for (const h of def.hazards || []) {
    const K = HAZARDS[h.kind];
    if (!K) throw new Error(`${def.id}: unknown hazard ${h.kind}`);
    const n = h.count || 1;
    for (let q = 0; q < n; q++) {
      const len = S(K.clear ?? 14);
      const ok = (i) => {
        const s = at(i);
        return !s.fork && !(s.tunnel && !K.indoor) && !s.ramp && Math.abs(s.curve) < (K.maxCurve ?? 3.4) && free(i - len, len * 2);
      };
      const i = nudge(idx(h.t) + q * S(h.gap ?? 34), ok, 120);
      if (i < 0) continue;
      claim(i - len, len * 2);
      const phase = h.phase ?? q / n;
      hazards.push({ id: hazards.length, kind: h.kind, z: i * SL, x: h.x ?? 0, side: h.side ?? (q % 2 ? 1 : -1), period: (h.period ?? K.period ?? 4) * (0.94 + rand() * 0.12), phase, model: h.model || K.model });
    }
  }

  // --- Slippery and slow patches ---------------------------------------------
  const patches = [];
  for (const q of def.patches || []) {
    const len = S(q.len ?? 14);
    const n = q.count || 1;
    for (let k = 0; k < n; k++) {
      const i = nudge(idx(q.t) + k * S(q.gap ?? 45), (j) => !at(j).fork && !at(j + len).fork && free(j, len), 90);
      if (i < 0) continue;
      claim(i, len);
      const w = q.w ?? 0.8;
      const x = Array.isArray(q.x) ? q.x[k % q.x.length] : (q.x ?? 0);
      patches.push({ kind: q.kind, z0: i * SL, z1: (i + len) * SL, seg: i, segEnd: i + len, xa: x - w / 2, xb: x + w / 2 });
    }
  }

  // --- Boost pads on the way out of corners ------------------------------------
  const boosts = [];
  const wantBoosts = def.boosts ?? 5;
  for (let k = 0; k < wantBoosts; k++) {
    const i = nudge(idx((k + 0.35 + rand() * 0.3) / wantBoosts), (j) => !at(j).fork && calm(j, S(30), 1.6) && free(j - S(4), S(16)), 130);
    if (i < 0) continue;
    const x = [-0.45, 0, 0.45][Math.floor(rand() * 3)];
    boosts.push({ seg: i, x, width: 0.52 });
    claim(i, S(8), S(4));
  }

  // --- Stars along the good line, and down every shortcut -------------------------
  const stars = [];
  const rows = def.starRows ?? 8;
  for (let k = 0; k < rows; k++) {
    const n = 5 + Math.floor(rand() * 3);
    const every = S(5.5);
    const i = nudge(idx((k + 0.6) / rows), (j) => free(j, n * every), 90);
    if (i < 0) continue;
    // Inside of the bend, where a fast line runs anyway.
    const c = at(i + Math.floor((n * every) / 2)).curve;
    const x = Math.abs(c) > 1 ? Math.sign(c) * 0.42 : (rand() - 0.5) * 1.1;
    stars.push({ seg: i, count: n, every, x: +x.toFixed(2) });
  }
  for (const r of routes) {
    const n = 6;
    const every = Math.floor((r.n * 0.5) / n);
    stars.push({ seg: r.i0 + Math.round(r.n * 0.25), count: n, every, x: 0, route: r.id });
  }

  // --- Cones ---------------------------------------------------------------------
  const cones = [];
  for (let k = 0; k < (def.coneRows ?? 3); k++) {
    const slalom = k % 2 === 0;
    const n = slalom ? 5 : 4;
    const every = slalom ? S(9) : 0;
    const i = nudge(idx((k + 0.2 + rand() * 0.4) / 3), (j) => !at(j).fork && calm(j, S(45), 2.4) && free(j, slalom ? n * every : S(6)), 120);
    if (i < 0) continue;
    cones.push({ seg: i, count: n, every, x: slalom ? [0.42, -0.42] : [-0.75, -0.3, 0.3, 0.75] });
    claim(i, slalom ? n * every : S(6), S(4));
  }

  // --- Smashable obstacles: verge groups, a few on the road, shortcut gates --------
  const smash = [];
  const kinds = def.smash || [];
  const modelOf = (kind) => (def.propKinds?.includes(kind) ? null : kind); // null: built in, not from the pack
  const clearSide = (i, side) => {
    const s = at(i);
    return !s.tunnel && !s.bridge && !s.elevated && !s.rail && s.fork !== side && s.nearRoute !== side;
  };
  if (kinds.length) {
    let i = S(70);
    while (i < count - S(50)) {
      const side = rand() < 0.5 ? -1 : 1;
      const kind = kinds[Math.floor(rand() * kinds.length)];
      const n = 2 + Math.floor(rand() * 3);
      const gap = S(2.6 + rand() * 1.4);
      const x = side * (1.16 + rand() * 0.2);
      let ok = true;
      for (let k = -2; k <= n * gap + 2 && ok; k++) ok = clearSide(i + k, side);
      if (ok) for (let k = 0; k < n; k++) smash.push({ z: ((i + k * gap) % count) * SL, x: x + (rand() - 0.5) * 0.12, kind, yaw: rand() * 6.28, model: modelOf(kind) });
      i += S(ok ? 30 + rand() * 34 : 7);
    }
    // On the racing line: optional points for tough cars, a small slow-down for others.
    for (let k = 0; k < (def.roadSmash ?? 4); k++) {
      const j = nudge(idx((k + 0.75) / (def.roadSmash ?? 4)), (q) => !at(q).fork && free(q, S(8)) && !at(q).tunnel, 120);
      if (j < 0) continue;
      claim(j, S(8));
      const x0 = (rand() - 0.5) * 0.9;
      for (const dx of [-0.16, 0.16]) smash.push({ z: j * SL, x: x0 + dx, kind: kinds[k % kinds.length], yaw: rand() * 6.28, model: modelOf(kinds[k % kinds.length]), road: true });
    }
  }
  for (const r of routes) {
    if (!r.gate) continue;
    // A flimsy barrier hides the way in.
    const u = r.open0 + S(6);
    for (const x of [-0.72, -0.24, 0.24, 0.72]) smash.push({ z: (r.i0 + u) * SL, x, kind: r.gate, model: r.gate, yaw: 0, route: r.id, gate: true });
  }

  // --- Hidden tokens ------------------------------------------------------------------
  const tokens = [];
  const token = (z, x, h = 1.1, route = 0) => tokens.push({ id: `${def.id}:${tokens.length}`, z, x, h, route });
  for (const r of routes) if (tokens.length < 3) token((r.i0 + r.n * 0.62) * SL, tokens.length % 2 ? 0.45 : -0.45, 1.1, r.id);
  const big = ramps.find((r) => r.trick === 'mega') || ramps[0];
  if (big) token((big.seg + S(big.length + 34)) * SL, clamp(big.x, -0.4, 0.4), 4.6);
  let guard = 0;
  while (tokens.length < TOKENS_PER_TRACK && guard++ < 200) {
    // Off the road, on the outside, away from the others.
    const i = idx(0.12 + ((tokens.length * 0.37 + guard * 0.071) % 0.8));
    const side = rand() < 0.5 ? -1 : 1;
    const s = at(i);
    if (tokens.some((t) => Math.abs(t.z - i * SL) < S(120) * SL)) continue;
    if (clearSide(i, side) && clearSide(i + S(8), side)) token(i * SL, side * (1.55 + rand() * 0.35));
    else if (guard > 80 && !s.fork) token(i * SL, (rand() < 0.5 ? -1 : 1) * 0.86);
  }

  // --- Zones (low gravity, wind) ----------------------------------------------------------
  const zones = (def.zones || []).map((z) => ({ kind: z.kind, z0: idx(z.from) * SL, z1: idx(z.to) * SL, value: z.value }));

  const decor = placeDecor(def, segments, segM, routes, { rand: mulberry32((def.seed || 1) * 97 + 1), S, at, idx, RW });
  return { ramps, boosts, stars, cones, hazards, patches, smash, tokens, zones, decor };
}

/**
 * Scenery from the world's model pack. Rules:
 *  { p: ['name',...], every: m, off: [min, max] m from the road's edge,
 *    side, chance, scale: [a, b], face: 'road'|'along'|'random', solid: m,
 *    from, to, cluster, on: 'bridge'|'tunnel'|'elevated'|'open' }
 *  { at: [{ p, t, off, side, yaw, s, y }] } single landmarks
 */
function placeDecor(def, segments, segM, routes, { rand, S, at, idx, RW }) {
  const out = [];
  const count = segments.length;
  // Every road, bucketed, so nothing is planted on another stretch of track.
  const CELL = 24;
  const grid = new Map();
  const add = (s, hw, deck) => {
    const k = `${Math.floor(s.pos[0] / CELL)},${Math.floor(s.pos[2] / CELL)}`;
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push([s.pos[0], s.pos[2], hw, deck]);
  };
  for (let i = 0; i < count; i += 3) add(segments[i], RW, segments[i].elevated);
  for (const r of routes) for (let i = 0; i <= r.n; i += 3) add(r.segs[i], r.halfWidthM, false);
  const roadGap = (x, z, reach, underDeck) => {
    let best = Infinity;
    const c = Math.ceil((reach + RW) / CELL);
    const bx = Math.floor(x / CELL);
    const bz = Math.floor(z / CELL);
    for (let i = bx - c; i <= bx + c; i++)
      for (let j = bz - c; j <= bz + c; j++)
        for (const [px, pz, hw, deck] of grid.get(`${i},${j}`) || []) {
          if (deck && underDeck) continue;
          best = Math.min(best, Math.hypot(px - x, pz - z) - hw);
        }
    return best;
  };
  // Big things keep clear of each other.
  const spots = new Map();
  const roomFor = (x, z, r) => {
    const c = 40;
    const bx = Math.floor(x / c);
    const bz = Math.floor(z / c);
    for (let i = bx - 1; i <= bx + 1; i++) for (let j = bz - 1; j <= bz + 1; j++) for (const [px, pz, pr] of spots.get(`${i},${j}`) || []) if (Math.hypot(px - x, pz - z) < pr + r) return false;
    const k = `${bx},${bz}`;
    if (!spots.has(k)) spots.set(k, []);
    spots.get(k).push([x, z, r]);
    return true;
  };

  const sizes = def.propSizes || {};
  const put = (kind, seg, i, off, side, rule) => {
    const size = sizes[kind] ?? 1;
    const scale = rule.scale ? rule.scale[0] + rand() * (rule.scale[1] - rule.scale[0]) : 1;
    const r = size * scale;
    const xm = side * (RW + off + (rule.edge ? 0 : r));
    const x = seg.pos[0] + seg.flatR[0] * xm;
    const z = seg.pos[2] + seg.flatR[2] * xm;
    if (!rule.force && roadGap(x, z, r + 4, rule.underDeck) < r * 0.92 + (rule.keep ?? 0.8)) return;
    if (!rule.force && r > 0.9 && !roomFor(x, z, r * (rule.pack ?? 0.85))) return;
    // Local +z of a model faces the road.
    const toRoad = Math.atan2(-side * seg.flatR[0], -side * seg.flatR[2]);
    const alongYaw = Math.atan2(seg.T[0], seg.T[2]);
    const yaw = rule.face === 'random' ? rand() * Math.PI * 2 : rule.face === 'along' ? alongYaw + (rule.yaw || 0) : toRoad + (rule.yaw || 0) + (rand() - 0.5) * (rule.jitter ?? 0.1);
    const nearRoad = off < 5;
    out.push({ p: kind, x, z, y: rule.level ? seg.pos[1] + (rule.y || 0) : null, dy: rule.y || 0, roadY: nearRoad ? seg.pos[1] - 0.12 : null, s: scale, yaw, tint: (rand() - 0.5) * (rule.tint ?? 0.16), phase: rand(), seg: ((i % count) + count) % count, side, ...(rule.float && { float: true }), ...(rule.p && !rule.every && { keep: true }) });
    if (rule.solid) seg.sprites.push({ kind: 'prop', offset: xm / RW, w: rule.solid * scale * 240 * 2, solid: 1, yaw: 0, scale: 1 });
  };

  const suits = (s, side, rule) => {
    if (rule.on === 'elevated') return s.elevated;
    if (rule.on === 'bridge') return s.bridge;
    if (rule.on === 'tunnel') return s.tunnel;
    if (s.tunnel || s.bridge) return false;
    if (s.elevated && !rule.underDeck) return false;
    if (s.fork === side && (rule.off?.[0] ?? 0) < 14) return false;
    return true;
  };

  for (const rule of def.decor || []) {
    if (rule.at) {
      for (const a of rule.at) {
        const i = idx(a.t);
        put(a.p, at(i), i, a.off ?? 20, a.side ?? 1, { ...rule, ...a, scale: a.s ? [a.s, a.s] : null, force: a.force });
      }
      continue;
    }
    const step = S(rule.every);
    const from = rule.from ? idx(rule.from) : 0;
    const to = rule.to ? idx(rule.to) : count;
    for (let i = from; i < to; i += step) {
      for (const side of rule.side === 'both' || !rule.side ? [-1, 1] : [rule.side === 'left' ? -1 : 1]) {
        if (rand() > (rule.chance ?? 1)) continue;
        const j = i + (rule.even ? 0 : Math.floor(rand() * step));
        const s = at(j);
        if (!suits(s, side, rule)) continue;
        const off = rule.off[0] + rand() * (rule.off[1] - rule.off[0]);
        put(rule.p[Math.floor(rand() * rule.p.length)], s, j, off, side, rule);
      }
    }
  }
  return out;
}
