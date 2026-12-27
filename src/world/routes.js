// Shortcuts: side roads that leave the main track, take their own (shorter)
// line across the map and join it again further on.
//
// A route covers a range of the main track's segments one for one, so the
// distance along the lap (z) means the same thing on both; only the ground
// covered per segment differs. Position on a route is still (z, x), with x
// measured in the route's own half-widths.
//
// Authored as { from, to, side, width, kind }: the lap fractions where it
// leaves and rejoins, which side of the road it is on, its half-width in
// metres and its look. The curve between the two ends is worked out here.

import { clamp } from '../core/util.js';

const norm3 = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Gap (m) between the two roads up to which a car can still switch. */
const OPEN_GAP = 1.2;

export function buildRoutes(def, segments, segM, curveScale) {
  const RW = def.roadHalfWidth / 240;
  const count = segments.length;
  return (def.routes || []).map((r, id) => {
    const i0 = Math.round(r.from * count);
    const i1 = Math.round(r.to * count);
    const n = i1 - i0;
    const bw = r.width ?? 4.8;
    const side = r.side;
    const ox = side * (RW + bw + 0.15);
    const A = segments[i0];
    const B = segments[i1 % count];
    const end = (s) => [s.pos[0] + s.flatR[0] * ox, s.pos[1], s.pos[2] + s.flatR[2] * ox];
    const P0 = end(A);
    const P3 = end(B);
    const chord = Math.hypot(P3[0] - P0[0], P3[1] - P0[1], P3[2] - P0[2]);
    const [h0, h1] = r.handles || [0.42, 0.42];
    const P1 = [0, 1, 2].map((k) => P0[k] + A.T[k] * chord * h0);
    const P2 = [0, 1, 2].map((k) => P3[k] - B.T[k] * chord * h1);
    const bez = (t) => {
      const u = 1 - t;
      const w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
      const p = [0, 1, 2].map((k) => w[0] * P0[k] + w[1] * P1[k] + w[2] * P2[k] + w[3] * P3[k]);
      if (r.rise) p[1] += r.rise * Math.sin(Math.PI * t) ** 2;
      return p;
    };
    // Even arc-length samples, one per main-track segment.
    const N = 400;
    const pts = Array.from({ length: N + 1 }, (_, i) => bez(i / N));
    const cum = [0];
    for (let i = 1; i <= N; i++) cum.push(cum[i - 1] + Math.hypot(...[0, 1, 2].map((k) => pts[i][k] - pts[i - 1][k])));
    const lengthM = cum[N];
    const pos = [];
    let j = 0;
    for (let i = 0; i <= n; i++) {
      const s = (i / n) * lengthM;
      while (j < N - 1 && cum[j + 1] < s) j++;
      const t = clamp((s - cum[j]) / (cum[j + 1] - cum[j] || 1), 0, 1);
      pos.push([0, 1, 2].map((k) => pts[j][k] + (pts[j + 1][k] - pts[j][k]) * t));
    }
    const step = lengthM / n;
    const at = (i) => pos[clamp(i, 0, n)];
    const T = pos.map((_, i) => (i === 0 ? A.T : i === n ? B.T : norm3([0, 1, 2].map((k) => at(i + 1)[k] - at(i - 1)[k]))));
    const heading = T.map((t) => Math.atan2(t[0], -t[2]));
    const segs = pos.map((p, i) => {
      let d = heading[Math.min(n, i + 3)] - heading[Math.max(0, i - 3)];
      if (d > Math.PI) d -= Math.PI * 2;
      else if (d < -Math.PI) d += Math.PI * 2;
      const K = d / ((Math.min(n, i + 3) - Math.max(0, i - 3)) * step);
      const flatR = norm3(cross(T[i], [0, 1, 0]));
      const m = segments[(i0 + i) % count];
      return {
        index: i,
        route: id + 1,
        main: m,
        curve: clamp(K * curveScale, -9, 9),
        slope: T[i][1] / (Math.hypot(T[i][0], T[i][2]) || 1),
        bank: 0,
        bankAssist: 0.2,
        rail: true,
        bridge: false,
        tunnel: false,
        pos: p,
        T: T[i],
        R: flatR,
        U: norm3(cross(flatR, T[i])),
        flatR,
        sprites: [],
        // Where this road's centre is, sideways from the main road's (m).
        off: (p[0] - m.pos[0]) * m.R[0] + (p[1] - m.pos[1]) * m.R[1] + (p[2] - m.pos[2]) * m.R[2],
      };
    });
    // Open ends: where the roads still touch and a car can change over.
    const gap = (s) => Math.hypot(s.pos[0] - s.main.pos[0], s.pos[2] - s.main.pos[2]) - RW - bw;
    let open0 = 0;
    while (open0 < n / 2 && gap(segs[open0]) < OPEN_GAP) open0++;
    let open1 = n;
    while (open1 > n / 2 && gap(segs[open1]) < OPEN_GAP) open1--;
    // The middle can run through a hill.
    if (r.tunnel) {
      const a = Math.round(n * r.tunnel[0]);
      const b = Math.round(n * r.tunnel[1]);
      for (let i = a; i < b; i++) segs[i].tunnel = true;
    }
    return { id: id + 1, i0, i1, n, side, halfWidthM: bw, k: RW / bw, segs, lengthM, mainM: n * segM, stepM: step, open0, open1, kind: r.kind || 'dirt', gate: r.gate || null, secret: !!r.secret, name: r.name || null };
  });
}

/** Adds route-aware lookups to a track (tracks without routes keep x and z as they are). */
export function installRoutes(track, routes) {
  const { segments, count, segmentLength: SL, roadHalfWidthM: RW } = track;
  track.routes = routes;
  const mainFrame = track.frame;

  /** Position on route r in segments from its start (may be outside 0..n). */
  const along = (r, z) => {
    let d = z / SL - r.i0;
    if (d > count / 2) d -= count;
    else if (d < -count / 2) d += count;
    return d;
  };

  /** Segment under a car: the route's own while it is on one. */
  track.segAt = (z, route) => {
    if (route) {
      const r = routes[route - 1];
      const u = along(r, z);
      if (u >= 0 && u <= r.n) return r.segs[Math.min(r.n, Math.floor(u))];
    }
    return track.findSegment(z);
  };

  /** Lateral position on the main road of (z, x) on a route. */
  track.toMain = (z, x, route) => {
    if (!route) return x;
    const r = routes[route - 1];
    const s = r.segs[clamp(Math.floor(along(r, z)), 0, r.n)];
    return (s.off + x * r.halfWidthM) / RW;
  };

  track.frame = (z, x, out, route = 0) => {
    if (!route) return mainFrame(z, x, out);
    const r = routes[route - 1];
    const u = along(r, z);
    if (u < 0 || u >= r.n) return mainFrame(z, track.toMain(z, x, route), out);
    const i = Math.floor(u);
    const t = u - i;
    const a = r.segs[i];
    const b = r.segs[i + 1];
    for (let k = 0; k < 3; k++) {
      out.T[k] = a.T[k] + (b.T[k] - a.T[k]) * t;
      out.R[k] = a.R[k] + (b.R[k] - a.R[k]) * t;
      out.U[k] = a.U[k] + (b.U[k] - a.U[k]) * t;
      out.pos[k] = a.pos[k] + (b.pos[k] - a.pos[k]) * t + out.R[k] * x * r.halfWidthM;
    }
    return out;
  };

  /**
   * The route a car at (z, x) belongs on now. Cars change over while the two
   * roads run side by side, by driving across the line between them.
   * Returns null when nothing changes, else { route, x } in the new road's
   * own coordinates.
   */
  track.switchRoute = (z, x, route) => {
    if (route) {
      const r = routes[route - 1];
      const u = along(r, z);
      const inside = u >= 0 && u <= r.n;
      const xm = track.toMain(z, x, route);
      // Past either end, or back over the line where the roads touch.
      if (!inside || ((u <= r.open0 || u >= r.open1) && xm * r.side < 1)) return { route: 0, x: xm };
      return null;
    }
    for (const r of routes) {
      const u = along(r, z);
      if (u < 0 || u > r.n || (u > r.open0 && u < r.open1)) continue;
      if (x * r.side <= 1.03) continue;
      const s = r.segs[Math.floor(u)];
      return { route: r.id, x: (x * RW - s.off) / r.halfWidthM };
    }
    return null;
  };

  /** Is this edge open here because a shortcut joins? */
  track.openSide = (z, x, route) => {
    for (const r of routes) {
      if (route && r.id !== route) continue;
      const u = along(r, z);
      if (u < 0 || u > r.n || (u > r.open0 && u < r.open1)) continue;
      if (Math.sign(x) === (route ? -r.side : r.side)) return true;
    }
    return false;
  };

  /** Ground covered per unit of z on a route, compared with the main road. */
  track.routeGain = (route) => (route ? routes[route - 1].mainM / routes[route - 1].lengthM : 1);
  track.everyRoad = () => [{ segs: segments, halfWidthM: RW }, ...routes.map((r) => ({ segs: r.segs, halfWidthM: r.halfWidthM, route: r }))];
  return track;
}
