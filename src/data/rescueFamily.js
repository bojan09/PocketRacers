// Vehicles that help: a police car, an ambulance, a tow truck and a digger.
// (The fire engine is a truck, see truckCargo in vehicleFamilies.js.)
// Same model format as vehicleFamilies.js. Lamps painted with the materials
// 'sirenA' and 'sirenB' flash in turn while the siren runs.

const RED = [1, 0.12, 0.14];
const BLUE = [0.12, 0.38, 1];
const AMBER = [1, 0.58, 0.08];
const WHITE = [0.95, 0.97, 1];

const wheels4 = (x, zf, zr, radius, width, extra = {}) => ({
  radius,
  width,
  positions: [
    [-x, zf],
    [x, zf],
    [-x, zr],
    [x, zr],
  ],
  ...extra,
});

/** Roof lights: one half flashes, then the other. */
function siren(y, z, hw, a, b, h = 0.07) {
  return [
    { box: [0, y, z, hw + 0.03, 0.025, 0.15], paint: 'dark' },
    { box: [-hw * 0.56, y + h, z, hw * 0.42, h, 0.12], paint: a, mat: 'sirenA', emissive: 1, top: 0.86 },
    { box: [hw * 0.56, y + h, z, hw * 0.42, h, 0.12], paint: b, mat: 'sirenB', emissive: 1, top: 0.86 },
    { box: [0, y + h * 0.8, z, hw * 0.12, h * 0.7, 0.1], paint: WHITE, top: 0.9 },
  ];
}

/** A round lamp on the roof. */
const beacon = (x, y, z, mat, r = 0.11) => [
  { cyl: [x, y + 0.02, z, r + 0.03, 0.03, 'y'], paint: 'dark' },
  { cyl: [x, y + 0.13, z, r, 0.09, 'y'], paint: AMBER, topR: r * 0.7, mat, emissive: 1 },
];

/** Yellow and black slanted-looking warning blocks across a bar. */
function hazardBar(y, z, hw, h, d, n = 8) {
  const w = hw / n;
  return Array.from({ length: n }, (_, i) => ({ box: [-hw + w * (2 * i + 1), y, z, w, h, d], paint: i % 2 ? [0.07, 0.07, 0.08] : [1, 0.8, 0.12], mat: 'paint' }));
}

/** Four-door saloon with a push bar and red and blue roof lights. */
function patrolCar() {
  return {
    body: [
      [-2.36, 0.74, 0.36, 0.68, 3.5],
      [-2.26, 0.9, 0.31, 0.82, 5],
      [-1.5, 0.95, 0.29, 0.94, 6],
      [-0.9, 0.96, 0.29, 0.99, 6],
      [0.9, 0.96, 0.29, 1.01, 6],
      [1.8, 0.95, 0.31, 1.0, 6],
      [2.2, 0.9, 0.36, 0.97, 5],
      [2.3, 0.8, 0.42, 0.9, 4],
    ],
    cabin: [
      [-1.05, 0.84, 0.8, 0.96, 0.99],
      [-0.45, 0.84, 0.68, 0.99, 1.53],
      [0.3, 0.85, 0.7, 1.0, 1.57],
      [0.42, 0.85, 0.7, 1.0, 1.57],
      [1.05, 0.84, 0.68, 1.0, 1.52],
      [1.68, 0.82, 0.74, 0.99, 1.03],
    ],
    bPillar: 2,
    stripeHalf: 0.2,
    parts: [
      ...siren(1.61, -0.02, 0.56, RED, BLUE, 0.075),
      // Push bar and a searchlight by the mirror.
      { box: [0.34, 0.62, -2.44, 0.035, 0.2, 0.05], paint: 'dark', mirror: true },
      { box: [0, 0.72, -2.46, 0.5, 0.035, 0.035], paint: 'dark' },
      { box: [0, 0.52, -2.46, 0.5, 0.035, 0.035], paint: 'dark' },
      { cyl: [-0.86, 1.12, -0.82, 0.075, 0.06, 'z'], paint: 'chrome', cap: 'light' },
      { cyl: [0.35, 1.45, 1.55, 0.008, 0.42, 'y'], paint: 'dark', sides: 6 },
    ],
    trailY: 0.6,
    height: 1.75,
    wheels: wheels4(0.85, -1.45, 1.4, 0.36, 0.28, { rimStyle: 'disc' }),
  };
}

/** Ambulance: a van's nose in front of a tall white box. */
function ambulance() {
  const box = { z0: -0.62, z1: 2.62, y0: 0.62, y1: 2.42, hw: 1.06 };
  const zc = (box.z0 + box.z1) / 2;
  const hz = (box.z1 - box.z0) / 2;
  const yc = (box.y0 + box.y1) / 2;
  const hy = (box.y1 - box.y0) / 2;
  return {
    body: [
      [-2.62, 0.82, 0.42, 0.86, 3.5],
      [-2.52, 0.96, 0.36, 1.0, 5],
      [-1.95, 1.0, 0.34, 1.14, 6],
      [-0.6, 1.01, 0.34, 1.2, 7],
      [2.55, 1.01, 0.36, 1.0, 7],
      [2.64, 0.97, 0.4, 0.96, 5],
    ],
    cabin: [
      [-2.0, 0.92, 0.86, 1.1, 1.15],
      [-1.4, 0.93, 0.82, 1.15, 1.98],
      [-0.9, 0.94, 0.84, 1.17, 2.06],
      [-0.8, 0.94, 0.84, 1.17, 2.06],
      [-0.5, 0.94, 0.84, 1.17, 2.06],
    ],
    cabinShape: [0.4, 0.32],
    cabinStrips: ['wind', 'side', 'solid', 'solid'],
    mirrors: 'truck',
    stripeHalf: 0.3,
    parts: [
      { box: [0, yc, zc, box.hw, hy, hz], paint: 'body', mat: 'wrap' },
      // Coloured band, windows, shut lines and the step at the back.
      { box: [0, 1.02, zc, box.hw + 0.008, 0.13, hz + 0.004], paint: 'accent' },
      { box: [box.hw + 0.004, 1.98, 0.02, 0.008, 0.24, 0.34], paint: 'glass', mat: 'glass', mirror: true },
      { box: [0.45, 1.86, box.z1 + 0.004, 0.3, 0.28, 0.008], paint: 'glass', mat: 'glass', mirror: true },
      { box: [0, yc, box.z1 + 0.006, 0.012, hy - 0.08, 0.004], paint: 'dark' },
      { box: [0.1, 1.42, box.z1 + 0.02, 0.02, 0.14, 0.015], paint: 'chrome', mirror: true },
      { box: [0, 0.44, 2.72, 0.86, 0.05, 0.12], paint: 'trim' },
      // Lights: over the windscreen and on the four corners of the box.
      ...siren(2.09, -1.05, 0.66, RED, RED, 0.08),
      { box: [box.hw - 0.12, box.y1 + 0.05, box.z0 + 0.14, 0.11, 0.055, 0.13], paint: BLUE, mat: 'sirenB', emissive: 1, top: 0.85, mirror: true },
      { box: [box.hw - 0.12, box.y1 + 0.05, box.z1 - 0.14, 0.11, 0.055, 0.13], paint: RED, mat: 'sirenA', emissive: 1, top: 0.85, mirror: true },
    ],
    trailY: 0.7,
    height: 2.55,
    wheels: wheels4(0.9, -1.75, 1.6, 0.4, 0.3, { rimStyle: 'steel' }),
  };
}

/** Tow truck: short cab, flat back with a crane, winch and hook. */
function towTruck() {
  return {
    body: [
      [-2.6, 0.86, 0.5, 0.96, 4],
      [-2.5, 0.98, 0.45, 1.1, 6],
      [-1.6, 1.01, 0.45, 1.15, 7],
      [-0.2, 1.02, 0.45, 1.17, 7],
      [2.3, 1.02, 0.47, 1.0, 7],
      [2.45, 0.98, 0.5, 0.96, 6],
    ],
    cabin: [
      [-1.35, 0.92, 0.86, 1.13, 1.17],
      [-0.9, 0.92, 0.8, 1.16, 1.86],
      [-0.2, 0.93, 0.81, 1.17, 1.9],
      [-0.08, 0.93, 0.81, 1.17, 1.9],
      [0.2, 0.93, 0.81, 1.17, 1.88],
      [0.3, 0.92, 0.82, 1.17, 1.8],
    ],
    cabinShape: [0.42, 0.34],
    cabinStrips: ['wind', 'side', 'solid', 'side', 'rear'],
    stripeHalf: 0.24,
    lights: { ry: 0.92, rearBar: false },
    parts: [
      { box: [0, 0.55, -2.58, 0.94, 0.09, 0.07], paint: 'chrome' },
      ...siren(1.93, -0.45, 0.6, AMBER, AMBER, 0.08),
      // Deck with tool boxes along the sides.
      { box: [0, 1.06, 1.4, 1.0, 0.05, 0.98], paint: 'dark' },
      { box: [0.82, 1.2, 1.32, 0.2, 0.14, 0.9], paint: 'accent', mirror: true },
      ...[0.75, 1.35, 1.95].map((z) => ({ box: [1.024, 1.2, z, 0.006, 0.09, 0.24], paint: 'chrome', mirror: true })),
      ...hazardBar(0.72, 2.46, 0.94, 0.11, 0.05),
      // The crane: two legs, a boom, winch, rope and hook.
      { limb: [0.42, 1.05, 0.62, 0.12, 2.02, 1.18, 0.07], paint: 'accent', mirror: true },
      { limb: [0.42, 1.05, 1.86, 0.12, 1.92, 1.3, 0.06], paint: 'accent', mirror: true },
      { limb: [0, 1.32, 0.66, 0, 2.62, 2.72, 0.105], paint: 'accent' },
      { cyl: [0, 1.3, 1.1, 0.15, 0.3, 'x'], paint: 'dark' },
      { cyl: [0, 2.62, 2.72, 0.13, 0.05, 'x'], paint: 'chrome' },
      { limb: [0, 2.6, 2.8, 0, 1.52, 2.8, 0.018], paint: 'dark' },
      { sphere: [0, 1.5, 2.8, 0.085, 0.085, 0.085], paint: [0.9, 0.16, 0.18] },
      { limb: [0, 1.46, 2.8, 0, 1.26, 2.76, 0.032], paint: 'chrome' },
      { limb: [0, 1.26, 2.76, 0, 1.2, 2.86, 0.032], paint: 'chrome' },
      { limb: [0, 1.2, 2.86, 0, 1.28, 2.95, 0.032], paint: 'chrome' },
    ],
    trailY: 0.85,
    height: 2.7,
    wheels: wheels4(0.9, -1.7, 1.5, 0.43, 0.32, { rimStyle: 'steel' }),
  };
}

/** Digger (wheel loader): big wheels, a glass cab and a bucket that lifts. */
function digger() {
  const teeth = [-0.9, -0.54, -0.18, 0.18, 0.54, 0.9].map((x) => ({ box: [x, 0.02, -2.16, 0.07, 0.035, 0.14], paint: 'chrome', top: 0.6 }));
  return {
    body: [
      [-1.5, 0.5, 0.75, 1.15, 4],
      [-1.35, 0.6, 0.68, 1.25, 5],
      [-0.4, 0.66, 0.62, 1.34, 6],
      [0.5, 0.72, 0.62, 1.42, 6],
      [1.0, 0.78, 0.66, 1.62, 6],
      [2.2, 0.78, 0.7, 1.58, 6],
      [2.36, 0.68, 0.78, 1.46, 5],
    ],
    cabin: [
      [-0.62, 0.62, 0.58, 1.32, 1.36],
      [-0.5, 0.66, 0.62, 1.34, 2.62],
      [0.72, 0.68, 0.64, 1.4, 2.66],
      [0.84, 0.66, 0.62, 1.4, 2.58],
    ],
    cabinShape: [0.18, 0.14],
    cabinStrips: ['wind', 'side', 'rear'],
    mirrors: false,
    stripeHalf: 0.2,
    arches: false,
    grille: false,
    rearKit: false,
    lights: { fy: 1.12, fz: -1.44, fx: 0.36, fw: 0.08, ry: 1.2, rz: 2.32, rx: 0.5, rearBar: false },
    exhausts: [[0.46, 2.42, 1.55]],
    parts: [
      { box: [0, 2.7, 0.1, 0.72, 0.055, 0.82], paint: 'body', mat: 'paint' },
      ...beacon(0.42, 2.76, 0.55, 'sirenA'),
      ...beacon(-0.42, 2.76, 0.55, 'sirenB'),
      { cyl: [0.46, 1.98, 1.55, 0.055, 0.42, 'y'], paint: 'chrome', cap: 'dark' },
      ...[0, 1, 2, 3].map((k) => ({ box: [0, 0.98 + k * 0.13, 2.365, 0.5, 0.025, 0.01], paint: 'dark' })),
      ...hazardBar(0.74, 2.4, 0.74, 0.07, 0.06, 6),
      // Steps up to the cab and mudguards over the back wheels.
      { box: [0.84, 0.72, 0.1, 0.12, 0.03, 0.26], paint: 'dark', mirror: true },
      { box: [0.92, 1.5, 1.42, 0.24, 0.04, 0.6], paint: 'dark', mirror: true },
      // Posts that carry the arms.
      { box: [0.46, 1.42, -0.86, 0.07, 0.24, 0.14], paint: 'accent', mirror: true },
    ],
    // The bucket on its arms, drawn on its own so that it can lift.
    arm: {
      pivot: [1.58, -0.86],
      front: -3.1,
      parts: [
        { limb: [0.46, 0, 0, 0.46, -0.32, -0.85, 0.085], paint: 'accent', mirror: true },
        { limb: [0.46, -0.32, -0.85, 0.46, -1.0, -1.46, 0.08], paint: 'accent', mirror: true },
        { limb: [0.46, -0.52, -0.1, 0.46, -0.5, -0.82, 0.045], paint: 'chrome', mirror: true },
        // Bucket: back, floor, sides and teeth.
        ...[
          { box: [0, 0.38, -1.42, 1.14, 0.38, 0.05], paint: 'body', mat: 'paint' },
          { box: [0, 0.03, -1.78, 1.14, 0.035, 0.38], paint: 'body', mat: 'paint' },
          { prism: [1.12, 0.03, [[0, -2.1], [0, -1.4], [0.76, -1.4], [0.7, -1.66]]], paint: 'body', mat: 'paint' },
          { prism: [-1.12, 0.03, [[0, -2.1], [0, -1.4], [0.76, -1.4], [0.7, -1.66]]], paint: 'body', mat: 'paint' },
          { box: [0, 0.77, -1.44, 1.15, 0.03, 0.07], paint: 'dark' },
          ...teeth,
        ].map((p) => drop(p, -1.42)),
      ],
    },
    trailY: 1.2,
    height: 2.95,
    wheels: wheels4(0.92, -0.95, 1.42, 0.62, 0.46, { rimStyle: 'steel', tread: 'offroad', maxSteer: 0.3 }),
  };
}

/** The same part, `dy` higher. */
function drop(p, dy) {
  if (p.box) return { ...p, box: p.box.map((v, i) => (i === 1 ? v + dy : v)) };
  return { ...p, prism: [p.prism[0], p.prism[1], p.prism[2].map(([y, z]) => [y + dy, z])] };
}

const BUILD = { police: patrolCar, ambulance, tow: towTruck, digger };

export const RESCUE_FAMILY = {
  label: 'Rescue',
  engine: 'v6',
  camera: 1.12,
  handling: { maxSpeed: 11600, accel: 5200, grip: 9.5, steerSpeed: 2.2, centrifugal: 0.28, offroadTop: 0.62, tough: 0.4 },
  build: (o = {}) => BUILD[o.kind || 'police'](),
};
