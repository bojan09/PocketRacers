// Moving and one-off obstacles of the worlds. Where a hazard is depends only
// on the race clock, so the simulation, the AI drivers and the renderer all
// see the same thing without keeping any state in step.
//
// Each kind: `half` = [half-width m, half-length m, height m] of the solid
// part; `pose(h, t, out)` writes { x (road half-widths), y (m), yaw, on }.
// `on` false means it can be driven through (a raised press, a geyser that
// is resting). `hit` is what happens: 'bump' slows and shoves, 'launch'
// throws the car in the air (points for airtime), 'burn' drains nitro.

const TAU = Math.PI * 2;
const frac = (v) => v - Math.floor(v);
const smooth = (t) => t * t * (3 - 2 * t);

/** 0..1..0 with rests at both ends: things that go over and come back. */
function shuttle(u, rest = 0.12) {
  const half = u < 0.5 ? u * 2 : (1 - u) * 2;
  return smooth(Math.min(1, Math.max(0, (half - rest) / (1 - 2 * rest))));
}

const cycle = (h, t) => frac(t / h.period + h.phase);

const crossing = (reach, faces = true) => (h, t, out) => {
  const u = cycle(h, t);
  const k = shuttle(u);
  out.x = h.side * reach * (1 - 2 * k);
  out.y = 0;
  // Faces the way it is going.
  out.yaw = faces ? (u < 0.5 ? -h.side : h.side) * (Math.PI / 2) : 0;
  out.on = Math.abs(out.x) < 1.15;
  return out;
};

export const HAZARDS = {
  // Vehicles and animals crossing the road.
  tram: { model: 'tram', half: [1.3, 1.3, 3], period: 9, hit: 'bump', maxCurve: 1.6, clear: 24, pose: crossing(1.9) },
  buggy: { model: 'buggy', half: [1.6, 1, 1.4], period: 7, hit: 'bump', pose: crossing(1.5) },
  forklift: { model: 'forklift', half: [1.5, 0.9, 2.2], period: 6.5, hit: 'bump', pose: crossing(1.35) },
  plough: { model: 'plough', half: [2, 1.3, 2.6], period: 9, hit: 'bump', pose: crossing(1.4) },
  drone: { model: 'drone', half: [1.2, 1.2, 2.4], period: 4.4, hit: 'bump', indoor: true, pose: crossing(0.95, false) },
  rover: { model: 'rover', half: [1.5, 1.1, 1.8], period: 8, hit: 'bump', pose: crossing(1.4) },
  ghost: { model: 'ghost', half: [1.1, 1.1, 2.4], period: 4.6, hit: 'bump', indoor: true, pose: crossing(0.9, false) },
  crab: { model: 'crab', half: [1.2, 0.9, 1.2], period: 6, hit: 'bump', pose: crossing(1.25, false) },
  gondola: { model: 'gondola', half: [1.2, 1.2, 9], period: 9, hit: 'bump', clear: 20, pose: (h, t, out) => (crossing(2.2, false)(h, t, out), (out.y = 3.2), (out.on = false), out) },

  // Rolling along: tumbleweeds and boulders.
  tumbleweed: {
    model: 'tumbleweed', half: [0.8, 0.8, 1.5], period: 6, hit: 'puff',
    pose: (h, t, out) => {
      const u = cycle(h, t);
      out.x = h.side * (1.7 - 3.4 * u);
      out.y = Math.abs(Math.sin(u * TAU * 2.5)) * 0.9;
      out.yaw = u * TAU * 2;
      out.roll = -h.side * u * TAU * 3;
      out.on = Math.abs(out.x) < 1.1;
      return out;
    },
  },
  boulder: {
    model: 'boulder', half: [1.5, 1.5, 3], period: 6.5, hit: 'bump', clear: 20,
    pose: (h, t, out) => {
      const u = cycle(h, t);
      const go = Math.min(1, u / 0.72);
      out.x = h.side * (1.9 - 3.8 * go);
      out.y = 0;
      out.yaw = 0;
      out.roll = -h.side * go * TAU * 2.6;
      out.on = u < 0.72 && Math.abs(out.x) < 1.15;
      return out;
    },
  },

  // Hanging loads and hammers that swing across.
  crane: {
    model: 'hook', half: [1.4, 1.4, 3], period: 5.2, hit: 'bump', clear: 20, hang: 11,
    pose: (h, t, out) => {
      const a = Math.sin(cycle(h, t) * TAU);
      out.x = a * 0.95;
      out.y = 0.5 + a * a * 1.1;
      out.yaw = 0;
      out.roll = -a * 0.32;
      out.on = true;
      return out;
    },
  },
  icicle: { model: 'icicle', half: [1.1, 1.1, 3.4], period: 5, hit: 'bump', indoor: true, pose: (h, t, out) => press(h, t, out, 6.5) },

  // Presses, crushers and laser gates: down, then up again. A light warns.
  press: { model: 'press', half: [1.9, 1.5, 3], period: 4.4, hit: 'bump', indoor: true, pose: (h, t, out) => press(h, t, out, 4.6) },
  gate: { model: 'lasergate', half: [2.4, 0.5, 2.4], period: 4, hit: 'burn', indoor: true, pose: (h, t, out) => pulse(h, t, out, 0.5) },
  zap: { model: 'zap', half: [2.2, 0.6, 1.8], period: 3.4, hit: 'burn', pose: (h, t, out) => pulse(h, t, out, 0.45) },

  // Vents that throw a car into the air when they go off.
  geyser: { model: 'geyser', half: [1.7, 1.7, 4], period: 5, hit: 'launch', fx: 'steam', pose: (h, t, out) => pulse(h, t, out, 0.4) },
  lavaspout: { model: 'lavaspout', half: [1.6, 1.6, 4], period: 5.4, hit: 'burn', fx: 'lava', pose: (h, t, out) => pulse(h, t, out, 0.38) },
  bounce: { model: 'bouncer', half: [1.7, 1.7, 1], period: 1, hit: 'launch', pose: (h, t, out) => ((out.x = h.x), (out.y = 0), (out.yaw = 0), (out.on = true), out) },
};

/** Down in the second half of the cycle, with a warning shake before. */
function press(h, t, out, lift) {
  const u = cycle(h, t);
  let up = 1;
  if (u > 0.5 && u < 0.56) up = 1 - (u - 0.5) / 0.06;
  else if (u >= 0.56 && u < 0.82) up = 0;
  else if (u >= 0.82) up = (u - 0.82) / 0.18;
  out.x = h.x;
  out.y = lift * up * up + (u > 0.38 && u < 0.5 ? Math.sin(t * 60) * 0.05 : 0);
  out.yaw = 0;
  out.on = up < 0.45;
  out.warn = u > 0.32 && u < 0.56;
  return out;
}

/** On for `share` of the cycle. */
function pulse(h, t, out, share) {
  const u = cycle(h, t);
  out.x = h.x;
  out.y = 0;
  out.yaw = 0;
  out.on = u < share;
  out.power = out.on ? Math.min(1, u / 0.06, (share - u) / 0.08) : 0;
  out.warn = u > 1 - 0.16;
  return out;
}

const scratch = { x: 0, y: 0, yaw: 0, roll: 0, on: true, power: 1, warn: false };

/** Where a hazard is at race time t. Reuses one object unless given `out`. */
export function hazardPose(h, t, out = scratch) {
  out.roll = 0;
  out.power = 1;
  out.warn = false;
  return HAZARDS[h.kind].pose(h, t, out);
}

// --- Road patches ------------------------------------------------------------
// `grip` and `drag` for an ordinary car; a vehicle's own iceGrip / wetGrip
// (0..1) wins back that share.
export const PATCHES = {
  ice: { grip: 0.3, stat: 'iceGrip', label: 'ICE' },
  water: { grip: 0.55, drag: 0.35, stat: 'wetGrip', splash: true, label: 'WET' },
  oil: { grip: 0.2, stat: null, label: 'OIL' },
  sand: { grip: 0.7, drag: 1.1, stat: 'offroadGrip', dust: true, label: 'SAND' },
  mud: { grip: 0.6, drag: 0.9, stat: 'offroadGrip', dust: true, label: 'MUD' },
  lava: { grip: 0.8, drag: 0.8, burn: 0.3, stat: null, label: 'LAVA' },
  snow: { grip: 0.6, drag: 0.7, stat: 'iceGrip', dust: true, label: 'SNOW' },
};

// --- Storms ---------------------------------------------------------------------
/** Strength (0..1) of a passing storm {every, length, wind} at race time t. */
export function stormAt(storm, t) {
  if (!storm) return 0;
  const u = ((t + storm.every * 0.55) % storm.every) / storm.length;
  if (u > 1) return 0;
  return smooth(Math.min(1, u / 0.25, (1 - u) / 0.25));
}
