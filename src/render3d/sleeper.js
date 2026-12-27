// What a sleeping vehicle wears: a nightcap on the roof and eyelids over the
// headlights.

import { MeshBuilder } from '../gl/meshBuilder.js';

const BLUE = [0.2, 0.36, 0.86];
const PALE = [0.8, 0.88, 1];
const WHITE = [0.97, 0.97, 1];
const LASH = [0.05, 0.05, 0.08];

/** A striped nightcap about one unit tall, flopping over to the right. */
export function nightcap() {
  const mb = new MeshBuilder();
  mb.material(0.04, 0.5);
  const N = 18;
  const ROWS = 12;
  const rings = [];
  // Up from the band, then over and down to the pompom.
  const spine = (t) => [0.95 * t * t, 0.08 + 1.5 * t - 1.12 * t * t * t, 0.12 * t];
  for (let i = 0; i <= ROWS; i++) {
    const t = i / ROWS;
    const c = spine(t);
    const d = spine(Math.min(1, t + 0.01)).map((v, k) => v - spine(Math.max(0, t - 0.01))[k]);
    const l = Math.hypot(...d);
    const [ux, uy] = [d[0] / l, d[1] / l];
    const r = 0.5 * Math.pow(1 - t, 0.75) + 0.05;
    // Rings stand across the spine: one axis in the bend's plane, one along z.
    rings.push(
      Array.from({ length: N }, (_, j) => {
        const a = (-j / N) * Math.PI * 2;
        const [p, q] = [Math.cos(a) * r, Math.sin(a) * r];
        return [c[0] + uy * p, c[1] - ux * p, c[2] + q];
      }),
    );
  }
  mb.grid(rings, (i) => (i % 4 < 2 ? BLUE : PALE), { wrapJ: true });
  // The woolly band, and the pompom.
  for (let j = 0; j < N; j++) {
    const a = (j / N) * Math.PI * 2;
    mb.sphere(Math.cos(a) * 0.5, 0.07, Math.sin(a) * 0.5, 0.13, 0.12, 0.13, WHITE, { segs: 7, rings: 5 });
  }
  const end = spine(1);
  mb.sphere(end[0] + 0.04, end[1] - 0.08, end[2], 0.19, 0.19, 0.19, WHITE, { segs: 12, rings: 9 });
  return mb;
}

/** One closed eye, one unit wide, facing -z, in the vehicle's colour. */
export function eyelid(colour) {
  const mb = new MeshBuilder();
  mb.material(0.5, 0);
  mb.sphere(0, 0, 0, 0.5, 0.34, 0.13, colour, { segs: 20, rings: 12 });
  // The lashes: a curved line with three little strokes.
  mb.material(0, 0);
  const at = (a, out = 0) => {
    const x = Math.sin(a) * 0.42;
    const y = 0.04 - Math.cos(a) * 0.17;
    const z = -0.13 * Math.sqrt(Math.max(0, 1 - (x / 0.5) ** 2 - (y / 0.34) ** 2)) - 0.03;
    return [x * (1 + out * 0.32), y - out * 0.17, z - out * 0.03];
  };
  const tube = (p, q, r) => {
    const n = 6;
    for (let k = 0; k < n; k++) mb.sphere(p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n, p[2] + ((q[2] - p[2]) * k) / n, r, r, r, LASH, { segs: 6, rings: 4 });
  };
  for (let k = -5; k < 5; k++) tube(at(k * 0.24), at((k + 1) * 0.24), 0.045);
  for (const a of [-0.95, 0, 0.95]) tube(at(a), at(a, 1), 0.035);
  return mb;
}
