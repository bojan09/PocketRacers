// Builds the static track geometry in chunks: road surface, kerbs, lane
// markings, verges, guard rails, bridge deck + pillars, rock tunnels, the
// start gantry, and all placed scenery (merged for few draw calls).

import { MeshBuilder, faceNormal } from '../gl/meshBuilder.js';
import { hexToRgb, mat4 } from '../gl/math.js';
import { mulberry32 } from '../core/util.js';
import { MODEL_BUILDERS, grassTuft } from './models.js';
import { rampLift } from '../world/track3d.js';
import { RAILS, HILL_TUNNELS, addTunnel, addTunnelBlock, addBlockPortal, addDeck, addPillar, addRoute, addPatch, addZone, addBulbs, partColours } from './roadParts.js';

export const CHUNK = 60; // segments per chunk
const STEP = 2; // segments per road strip
const FACES_ROAD = new Set(['lamp', 'house', 'barn', 'shop', 'hut', 'snowman']);

export function buildTrackChunks(track, terrain) {
  const pal = track.palette;
  const col = (k) => hexToRgb(pal[k]);
  const segs = track.segments;
  const count = track.count;
  const RW = track.roadHalfWidthM;
  const rand = mulberry32(track.def.seed + 9);
  const at = (i) => segs[((i % count) + count) % count];

  // Point on the road surface: lateral x (half-widths) and height h above it.
  const P = (s, x, h = 0) => [
    s.pos[0] + s.R[0] * x * RW + s.U[0] * h,
    s.pos[1] + s.R[1] * x * RW + s.U[1] * h,
    s.pos[2] + s.R[2] * x * RW + s.U[2] * h,
  ];
  // Point using the flat (unbanked) basis and absolute metres.
  const F = (s, xm, ym) => [s.pos[0] + s.flatR[0] * xm, s.pos[1] + ym, s.pos[2] + s.flatR[2] * xm];

  const road = col('road');
  const roadAlt = col('roadAlt');
  const lane = col('lane');
  const rumbleA = col('rumbleA');
  const rumbleB = col('rumbleB');
  const shoulder = col('shoulder');
  const grass = col('grass');
  const rail = col('rail');
  const railPost = col('railPost');
  const tunnel = col('tunnel');
  const rockC = col('rockFace');
  const lightC = col('tunnelLight');
  // The worlds choose their own tunnels, barriers and lights.
  const style = track.def.style || {};
  const C = partColours(pal, style);
  const deck = C.deck;
  const railType = style.rail || 'metal';
  const tunnelType = style.tunnel || 'rock';
  const edgeGlow = !!style.edge;
  const openAt = (i, side) => track.routes.length > 0 && at(i).nearRoute === side && track.openSide(at(i).z + 1, side, 0);
  const wet = !!track.def.env?.wet; // rain-soaked asphalt reflects the sky and lights

  const models = {};
  const modelFor = (kind) => {
    // A few variants per kind for variety.
    if (!models[kind]) models[kind] = [0, 1, 2].map(() => MODEL_BUILDERS[kind](rand));
    return models[kind][Math.floor(rand() * models[kind].length)];
  };
  const animated = [];
  const bulbs = (style.bulbs || []).map(hexToRgb);
  const bulbGap = Math.round(46 / (track.segmentLength * track.metresPerUnit));
  const m = mat4.create();
  // Verge tufts: green grass, dry desert grass, or none (snow, city).
  const tuftKind = track.def.env?.tufts ?? 'grass';
  const tufts = tuftKind ? [0, 1, 2, 3].map(() => grassTuft(rand, tuftKind)) : null;

  const chunks = [];
  for (let c0 = 0; c0 < count; c0 += CHUNK) {
    const mb = new MeshBuilder();
    const c1 = Math.min(count, c0 + CHUNK);

    for (let i = c0; i < c1; i += STEP) {
      const a = at(i);
      const b = at(i + STEP);
      const band = Math.floor(i / 6) % 2;

      // Road surface: asphalt with a faint sheen and the detail texture.
      mb.material(wet ? 0.65 : 0.12, 1);
      mb.quad(P(a, -1), P(a, 1), P(b, 1), P(b, -1), band ? road : roadAlt);

      // Kerbs (rumble strips).
      const kc = Math.floor(i / 4) % 2 ? rumbleA : rumbleB;
      mb.material(0.2, 0.45);
      mb.quad(P(a, -1.12, 0.02), P(a, -1, 0.02), P(b, -1, 0.02), P(b, -1.12, 0.02), kc);
      mb.quad(P(a, 1, 0.02), P(a, 1.12, 0.02), P(b, 1.12, 0.02), P(b, 1, 0.02), kc);

      // Lane markings: solid edge lines, dashed lane dividers.
      mb.material(0.15, 0.6);
      for (const x of [-0.95, 0.93]) mb.quad(P(a, x, 0.03), P(a, x + 0.02, 0.03), P(b, x + 0.02, 0.03), P(b, x, 0.03), edgeGlow ? C.edge : lane, edgeGlow ? 0.95 : 0);
      if (Math.floor(i / 4) % 3 === 0) {
        for (let l = 1; l < track.lanes; l++) {
          const x = -1 + (2 * l) / track.lanes - 0.009;
          mb.quad(P(a, x, 0.03), P(a, x + 0.018, 0.03), P(b, x + 0.018, 0.03), P(b, x, 0.03), lane);
        }
      }

      // Start / finish chequer.
      if (i < 6) {
        for (let k = 0; k < 10; k++) {
          const x0 = -1 + k * 0.2;
          const dark = (k + Math.floor(i / 2)) % 2;
          mb.quad(P(a, x0, 0.035), P(a, x0 + 0.2, 0.035), P(b, x0 + 0.2, 0.035), P(b, x0, 0.035), dark ? [0.1, 0.11, 0.2] : [1, 1, 1]);
        }
      }

      if (a.bridge) {
        // Deck sides and underside.
        mb.material(0.05, 0.9);
        mb.quad(P(a, -1.12, 0.02), P(b, -1.12, 0.02), P(b, -1.12, -1.3), P(a, -1.12, -1.3), deck);
        mb.quad(P(a, 1.12, 0.02), P(a, 1.12, -1.3), P(b, 1.12, -1.3), P(b, 1.12, 0.02), deck);
        mb.quad(P(a, -1.12, -1.3), P(b, -1.12, -1.3), P(b, 1.12, -1.3), P(a, 1.12, -1.3), [deck[0] * 0.72, deck[1] * 0.72, deck[2] * 0.75]);
        if (i % 36 === 0) {
          const bottom = (track.def.waterLevel ?? 0) - 6;
          for (const x of [-0.7, 0.7]) {
            const top = P(a, x, -1.3);
            const hgt = top[1] - bottom;
            mb.box(top[0], bottom + hgt / 2, top[2], 0.9, hgt / 2, 0.9, deck);
          }
        }
      } else if (a.elevated) {
        addDeck(mb, P, a, b, i, C);
        if (i % 40 === 0 && clearBelow(track, a)) addPillar(mb, a, terrain.sampler.height(a.pos[0], a.pos[2]) - 1, RW, C);
        if (a.tunnel) addTunnel(mb, tunnelType, P, a, b, i, C);
      } else if (a.tunnel) {
        addTunnel(mb, tunnelType, P, a, b, i, C);
      } else {
        // Verges sloping down to the terrain so no gaps show.
        mb.material(0, 1);
        for (const side of [-1, 1]) {
          if (openAt(i, side)) continue; // a shortcut joins here
          mb.quad(P(a, side * 1.35, -0.12), P(a, side * 1.12, 0.02), P(b, side * 1.12, 0.02), P(b, side * 1.35, -0.12), shoulder);
          mb.quad(P(a, side * 1.35, -2.5), P(a, side * 1.35, -0.12), P(b, side * 1.35, -0.12), P(b, side * 1.35, -2.5), grass);
        }
        // Grass tufts scattered along the verges.
        for (const side of tufts ? [-1, 1] : []) {
          if (rand() < 0.35 || a.nearRoute === side) continue;
          const off = side * (1.4 + rand() * 1.4);
          const xm = off * RW;
          const wx = a.pos[0] + a.flatR[0] * xm;
          const wz = a.pos[2] + a.flatR[2] * xm;
          mat4.identity(m);
          mat4.translate(m, m, wx, terrain.sampler.height(wx, wz) - 0.02, wz);
          mat4.rotateY(m, m, rand() * Math.PI * 2);
          mb.append(tufts[Math.floor(rand() * tufts.length)], m);
        }
      }

      // Guard rails (bridges get railings in the same place).
      if (a.rail && !a.tunnel) {
        for (const side of [-1, 1]) {
          if (openAt(i, side) || openAt(i + STEP, side)) continue;
          const e = (seg, out, h) => P(seg, side * (1.14 + out / RW), h);
          RAILS[railType](mb, e, a, b, i, C);
        }
      }
    }

    // Tunnel rock hulls + portals for this chunk.
    for (let i = c0; i < c1; i += 6) {
      const a = at(i);
      const b = at(i + 6);
      if (!a.tunnel && !b.tunnel) continue;
      if (!HILL_TUNNELS.has(tunnelType)) {
        if (tunnelType === 'glass') continue;
        if (a.tunnel && b.tunnel) addTunnelBlock(mb, tunnelType, F, RW, a, b, i, C);
        if (a.tunnel && !at(i - 6).tunnel) addBlockPortal(mb, tunnelType, F, RW, a, -1, C);
        if (a.tunnel && !b.tunnel) addBlockPortal(mb, tunnelType, F, RW, a, 1, C);
        continue;
      }
      const A = tunnelHull(a, F, RW);
      const B = tunnelHull(b, F, RW);
      // Faceted hill: grassy where the surface faces up, rock on steep sides.
      mb.material(0.03, 1);
      for (let k = 0; k < A.length - 1; k++) {
        const n = faceNormal(A[k], B[k], B[k + 1]);
        const up = n ? Math.abs(n[1]) : 0;
        const vary = 0.9 + ((k * 13 + i) % 5) * 0.035;
        const c = up > 0.72 ? grass : up > 0.5 ? mixRgb(grass, rockC, 0.5) : rockC;
        mb.quad(A[k], B[k], B[k + 1], A[k + 1], [c[0] * vary, c[1] * vary, c[2] * vary]);
      }
      const prev = at(i - 6);
      if (a.tunnel && !prev.tunnel) addPortal(mb, a, F, RW, rockC, -1);
      if (a.tunnel && !b.tunnel) addPortal(mb, b, F, RW, rockC, 1);
    }

    // Jump ramps and boost pads in this chunk.
    for (const r of track.ramps || []) {
      if (r.seg < c0 || r.seg >= c1) continue;
      addRamp(mb, r, at, P);
    }
    for (const b of track.boosts || []) {
      if (b.seg < c0 || b.seg >= c1) continue;
      addBoostPad(mb, b, at, P);
    }

    if (style.bulbs) {
      for (let i = Math.ceil(c0 / bulbGap) * bulbGap; i < c1; i += bulbGap) {
        const s = at(i);
        if (!s.tunnel && !s.bridge && !s.elevated && !s.fork && !s.nearRoute && !s.gantry && i > 8) addBulbs(mb, s, F, RW, bulbs, i / bulbGap);
      }
    }
    for (const q of track.patches || []) if (q.seg >= c0 && q.seg < c1) addPatch(mb, q, at, P, C);
    for (const z of track.zones || []) if (z.kind === 'lowgrav') addZone(mb, z, c0, c1, track.segmentLength, at, P);

    // Start gantry (worlds bring their own model).
    for (let i = c0; i < c1; i++) {
      const s = segs[i];
      if (!s.gantry || track.def.world) continue;
      const postH = 6.6;
      mb.material(0.35, 0);
      for (const side of [-1, 1]) {
        const p = F(s, side * 1.28 * RW, 0);
        for (let k = 0; k < 11; k++) {
          mb.box(p[0], p[1] + k * 0.6 + 0.3, p[2], 0.35, 0.3, 0.35, k % 2 ? [0.1, 0.11, 0.2] : [1, 1, 1]);
        }
      }
      const L = F(s, -1.28 * RW, postH - 0.9);
      const Rr = F(s, 1.28 * RW, postH - 0.9);
      const L2 = F(s, -1.28 * RW, postH + 0.3);
      const R2 = F(s, 1.28 * RW, postH + 0.3);
      mb.quad(L, Rr, R2, L2, col('rumbleB'));
      const back = s.T.map((v) => -v * 0.5);
      const off = (p) => [p[0] - back[0], p[1], p[2] - back[2]];
      mb.quad(off(L), off(L2), off(R2), off(Rr), col('rumbleB'));
      mb.quad(L2, R2, off(R2), off(L2), [0.95, 0.82, 0.25]);
      // Chequer strip on the face toward the start.
      for (let k = 0; k < 24; k++) {
        const t0 = k / 24;
        const t1 = (k + 1) / 24;
        const lerpP = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
        const yl = (p, dy) => [p[0] + back[0] * 0.04, p[1] + dy, p[2] + back[2] * 0.04];
        const ya = lerpP(L, Rr, t0);
        const yb = lerpP(L, Rr, t1);
        mb.quad(yl(ya, 0.08), yl(yb, 0.08), yl(yb, 0.5), yl(ya, 0.5), k % 2 ? [1, 1, 1] : [0.1, 0.11, 0.2]);
      }
    }

    // Scenery objects.
    for (let i = c0; i < c1; i++) {
      const s = segs[i];
      for (const o of s.sprites) {
        if (o.kind === 'gantryPost' || o.kind === 'prop') continue;
        const xm = o.offset * RW;
        const wx = s.pos[0] + s.flatR[0] * xm;
        const wz = s.pos[2] + s.flatR[2] * xm;
        const onRoadSide = Math.abs(o.offset) < 1.6;
        const y = onRoadSide ? Math.min(s.pos[1] - 0.1, terrain.sampler.height(wx, wz)) : terrain.sampler.height(wx, wz);
        // Local +z faces the oncoming driver; +x = road right.
        const back = [-s.T[0], 0, -s.T[2]];
        const bl = Math.hypot(back[0], back[2]) || 1;
        back[0] /= bl;
        back[2] /= bl;
        mat4.fromBasis(m, s.flatR, [0, 1, 0], back, [wx, onRoadSide ? s.pos[1] - 0.05 : y, wz]);
        let yaw = o.yaw;
        if (FACES_ROAD.has(o.kind)) yaw += o.offset > 0 ? -Math.PI / 2 : Math.PI / 2;
        if (o.kind === 'chevronL' || o.kind === 'chevronR' || o.kind === 'billboard') yaw = o.yaw || 0;
        mat4.rotateY(m, m, yaw);
        if (o.scale !== 1) mat4.scale(m, m, o.scale);
        mb.append(modelFor(o.kind), m);
        if (o.kind === 'windmill') {
          const hub = mat4.create();
          mat4.translate(hub, m, 0, 10.5, 2.0);
          animated.push({ kind: 'windmill', matrix: hub, speed: 0.6 + rand() * 0.4 });
        }
      }
    }

    chunks.push({ builder: mb, from: c0, to: c1 });
  }
  for (const r of track.routes) {
    for (let c0 = 0; c0 < r.n; c0 += CHUNK) {
      const mb = new MeshBuilder();
      addRoute(mb, r, c0, Math.min(r.n, c0 + CHUNK), track, terrain, C, railType);
      chunks.push({ builder: mb, from: r.i0 + c0, to: r.i0 + c0 + CHUNK, route: r.id });
    }
  }
  return { chunks, animated };
}

/** No other road runs where a pillar would stand. */
function clearBelow(track, s) {
  for (const road of track.everyRoad()) {
    for (let k = 0; k < road.segs.length; k += 4) {
      const o = road.segs[k];
      if (o === s || Math.abs(o.pos[1] - s.pos[1]) < 3) continue;
      if (Math.hypot(o.pos[0] - s.pos[0], o.pos[2] - s.pos[2]) < road.halfWidthM + 3) return false;
    }
  }
  return true;
}

function addRamp(mb, r, at, P) {
  const n = r.segEnd - r.seg;
  const yellow = [1, 0.8, 0.15];
  const orange = [1, 0.55, 0.1];
  const dark = [0.16, 0.17, 0.2];
  mb.material(0.3, 0.4);
  // Barrel ramps slope across their width; the mega ramp is purple.
  const H = (frac, x) => frac * r.height * rampLift(r, x) + 0.04;
  const [c1, c2] = r.trick === 'barrel' ? [[0.2, 0.8, 1], [1, 1, 1]] : r.trick === 'mega' ? [[0.62, 0.35, 1], [1, 0.8, 0.15]] : [yellow, orange];
  for (let k = 0; k < n; k++) {
    const a = at(r.seg + k);
    const b = at(r.seg + k + 1);
    const f0 = k / n;
    const f1 = (k + 1) / n;
    // Striped running surface.
    const stripes = 4;
    for (let q = 0; q < stripes; q++) {
      const x0 = r.xa + ((r.xb - r.xa) * q) / stripes;
      const x1 = r.xa + ((r.xb - r.xa) * (q + 1)) / stripes;
      const col = (q + k) % 2 ? c1 : c2;
      mb.quad(P(a, x0, H(f0, x0)), P(a, x1, H(f0, x1)), P(b, x1, H(f1, x1)), P(b, x0, H(f1, x0)), col);
    }
    // Sides.
    mb.quad(P(a, r.xa, 0), P(b, r.xa, 0), P(b, r.xa, H(f1, r.xa)), P(a, r.xa, H(f0, r.xa)), dark);
    mb.quad(P(a, r.xb, 0), P(a, r.xb, H(f0, r.xb)), P(b, r.xb, H(f1, r.xb)), P(b, r.xb, 0), dark);
  }
  // Back face with hazard chevrons.
  const e = at(r.segEnd);
  const cols = 6;
  for (let q = 0; q < cols; q++) {
    const x0 = r.xa + ((r.xb - r.xa) * q) / cols;
    const x1 = r.xa + ((r.xb - r.xa) * (q + 1)) / cols;
    mb.quad(P(e, x0, 0), P(e, x1, 0), P(e, x1, H(1, x1)), P(e, x0, H(1, x0)), q % 2 ? dark : yellow);
  }
}

function addBoostPad(mb, b, at, P) {
  const n = b.segEnd - b.seg;
  // Point u (0..1) along the pad.
  const Q = (u, x, h) => {
    const k = Math.min(n - 1e-6, u * n);
    const i = Math.floor(k);
    const p = P(at(b.seg + i), x, h);
    const q = P(at(b.seg + i + 1), x, h);
    return p.map((v, j) => v + (q[j] - v) * (k - i));
  };
  mb.material(0.6, 0);
  // Dark plate in a glowing frame.
  const w = b.xb - b.xa;
  for (let k = 0; k < n; k++) {
    const u0 = k / n;
    const u1 = (k + 1) / n;
    mb.quad(Q(u0, b.xa, 0.045), Q(u0, b.xb, 0.045), Q(u1, b.xb, 0.045), Q(u1, b.xa, 0.045), [0.03, 0.1, 0.24], 0.3);
    for (const x of [b.xa, b.xb - w * 0.05]) mb.quad(Q(u0, x, 0.055), Q(u0, x + w * 0.05, 0.055), Q(u1, x + w * 0.05, 0.055), Q(u1, x, 0.055), [0.1, 0.62, 1], 0.95);
  }
  // Forward-pointing chevrons, brighter toward the front.
  const hw = (w / 2) * 0.74;
  for (let i = 0; i < 4; i++) {
    const u = 0.04 + i * 0.235;
    const c = [0.1 + i * 0.22, 0.62 + i * 0.1, 1];
    for (const s of [-1, 1]) {
      mb.quad(Q(u, b.x + s * hw, 0.06), Q(u + 0.13, b.x, 0.06), Q(u + 0.24, b.x, 0.06), Q(u + 0.11, b.x + s * hw, 0.06), c, 1);
    }
  }
}

const HULL_N = 13;

/** Outline of the hill a tunnel runs through, in the segment's flat frame. */
function tunnelHull(s, F, RW) {
  const r = mulberry32(s.index * 7 + 3);
  const pts = [F(s, -(RW + 1.5), -3)];
  const half = RW + 18;
  for (let k = 1; k < HULL_N - 1; k++) {
    const t = (k - 1) / (HULL_N - 3); // 0..1 across the hill
    const x = -half + 2 * half * t;
    const dome = Math.sin(t * Math.PI);
    const y = -1 + Math.pow(dome, 0.7) * 17 + r() * 3.5 * dome;
    pts.push(F(s, x + (r() - 0.5) * 2, y));
  }
  pts.push(F(s, RW + 1.5, -3));
  return pts;
}

function addPortal(mb, s, F, RW, rockC, dir) {
  // Stone face joining the hill outline to the tunnel opening.
  const stone = [rockC[0] * 1.02, rockC[1] * 1.0, rockC[2] * 0.98];
  const o = (p) => [p[0] + s.T[0] * dir * 0.05, p[1], p[2] + s.T[2] * dir * 0.05];
  const outer = tunnelHull(s, F, RW).map(o);
  // Matching opening outline: up the left wall, over the arch, down the right.
  const w = 1.22 * RW;
  const path = [
    [-w, -0.3],
    [-w, 5.6],
    [-0.55 * RW, 7.2],
    [0.55 * RW, 7.2],
    [w, 5.6],
    [w, -0.3],
  ];
  const lens = [];
  let total = 0;
  for (let k = 0; k < path.length - 1; k++) {
    const d = Math.hypot(path[k + 1][0] - path[k][0], path[k + 1][1] - path[k][1]);
    lens.push(d);
    total += d;
  }
  const along = (t) => {
    let d = t * total;
    for (let k = 0; k < lens.length; k++) {
      if (d <= lens[k] || k === lens.length - 1) {
        const u = Math.min(1, d / lens[k]);
        return [path[k][0] + (path[k + 1][0] - path[k][0]) * u, path[k][1] + (path[k + 1][1] - path[k][1]) * u];
      }
      d -= lens[k];
    }
    return path[path.length - 1];
  };
  const inner = outer.map((_, k) => {
    const [x, y] = along(k / (outer.length - 1));
    return o(F(s, x, y));
  });
  mb.material(0.05, 1);
  for (let k = 0; k < outer.length - 1; k++) mb.quad(outer[k], outer[k + 1], inner[k + 1], inner[k], stone);
  // Yellow/black hazard band over the arch.
  const a0 = o(F(s, -0.55 * RW, 7.25));
  const a1 = o(F(s, 0.55 * RW, 7.25));
  mb.material(0.2, 0);
  for (let k = 0; k < 8; k++) {
    const p0 = [a0[0] + (a1[0] - a0[0]) * (k / 8), a0[1], a0[2] + (a1[2] - a0[2]) * (k / 8)];
    const p1 = [a0[0] + (a1[0] - a0[0]) * ((k + 1) / 8), a0[1], a0[2] + (a1[2] - a0[2]) * ((k + 1) / 8)];
    const lift = (p, h) => [p[0] + s.T[0] * dir * 0.03, p[1] + h, p[2] + s.T[2] * dir * 0.03];
    mb.quad(lift(p0, 0), lift(p1, 0), lift(p1, 0.7), lift(p0, 0.7), k % 2 ? [0.1, 0.1, 0.12] : [1, 0.82, 0.2]);
  }
}

function mixRgb(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
