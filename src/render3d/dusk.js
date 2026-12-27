// Nightfall at bedtime: any map's daylight fades through a sunset into a
// starry night. Works on the renderer's palettes, so nothing is rebuilt.

const NIGHT = {
  skyTop: [0.016, 0.026, 0.085],
  skyHorizon: [0.085, 0.12, 0.29],
  fog: [0.066, 0.092, 0.21],
  sun: [0.34, 0.41, 0.64], // moonlight
  skyAmb: [0.17, 0.21, 0.38],
  groundAmb: [0.09, 0.1, 0.17],
  groundRefl: [0.05, 0.06, 0.1],
};
const SUNSET = { skyTop: [0.34, 0.24, 0.52], skyHorizon: [1, 0.5, 0.2], fog: [0.98, 0.56, 0.36], sun: [1, 0.62, 0.36] };
const MOON = [0.8, 0.86, 1];

const mix = (a, b, k) => a + (b - a) * k;

/**
 * The palette at dusk level k (0 = day, 1 = night). Maps that are dark
 * already never get brighter.
 * @param out  an object to fill (reused every frame)
 */
export function duskOf(pal, k, out = {}) {
  if (!(k > 0)) return pal;
  Object.assign(out, pal);
  const glow = Math.max(0, 1 - Math.abs(k - 0.4) / 0.4) * 0.85; // red in the west, for a while
  for (const [key, night] of Object.entries(NIGHT)) {
    const from = pal[key];
    if (!from) continue;
    const red = SUNSET[key];
    const lit = Math.min(1, (from[0] + from[1] + from[2]) / 1.5); // no sunset over a dark map
    out[key] = from.map((c, i) => {
      const v = mix(c, Math.min(c, night[i]), k);
      return red ? mix(v, red[i] * lit, glow * lit) : v;
    });
  }
  // The sun's disc turns into the moon.
  out.skySun = (pal.skySun || pal.sun).map((c, i) => mix(c, MOON[i] * 0.8, k));
  out.stars = Math.max(pal.stars || 0, Math.max(0, k * 2 - 1));
  return out;
}
