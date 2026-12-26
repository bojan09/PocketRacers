// Turns a vehicle definition into packed meshes and drawing anchors: the
// Blender-built vehicles (GLB, painted here from the player's colours) and
// wheels for every vehicle. No WebGL calls, so tests can check the geometry.

import { MeshBuilder } from '../gl/meshBuilder.js';
import { GPU_STRIDE, packVertices } from '../gl/gl.js';
import { packMesh, fixedMaterial } from '../gl/packGlb.js';
import { meshBounds } from '../gl/glb.js';
import { hexToRgb } from '../gl/math.js';
import { buildCarBody, buildWheel, addPart, wheelSize } from './carModel.js';
import { topperParts } from '../data/kits.js';

export const WHEELS_URL = 'assets/models/wheels.glb';
/** Blender wheel used for each of the older rim styles. */
const RIM_TO_WHEEL = { spokes: 'five', star: 'star', disc: 'dish', steel: 'steelie' };
const LIVERY_ID = { clean: 0, racing: 1, tri: 2, side: 3, twotone: 4, lower: 5, split: 6 };

/** Colour and surface of every material slot for a paint job. */
export function slotSurfaces(paint) {
  const c = (hex) => hexToRgb(hex);
  const paintJob = (hex, flag = 0) => ({ rgb: c(hex), spec: 0.9, metal: 0.28, flag });
  const table = {
    body: paintJob(paint.body, 1),
    accent: paintJob(paint.accent),
    stripe: paintJob(paint.stripe),
    rim: { rgb: c(paint.rim), spec: 0.75, metal: 0.7 },
    trim: { rgb: [0.075, 0.08, 0.09], spec: 0.28, metal: 0 },
    dark: { rgb: [0.03, 0.032, 0.038], spec: 0.06, metal: 0 },
    glass: { rgb: c(paint.glass || '#1b2636').map((v) => v * 0.45), spec: 1, metal: 0 },
    chrome: { rgb: [0.86, 0.88, 0.92], spec: 0.9, metal: 1 },
    metal: { rgb: [0.42, 0.44, 0.48], spec: 0.5, metal: 0.8 },
    rubber: { rgb: [0.075, 0.078, 0.086], spec: 0.05, metal: 0 },
    light: { rgb: [1, 0.98, 0.9], spec: 0.8, metal: 0, emissive: 0.85 },
    lamp: { rgb: [0.62, 0.04, 0.06], spec: 0.85, metal: 0, emissive: 0.3 },
    amber: { rgb: [1, 0.55, 0.1], spec: 0.7, metal: 0, emissive: 0.4 },
    glow: { rgb: c(paint.glow || '#7ce7ff'), spec: 0.2, metal: 0, emissive: 1 },
    leather: { rgb: [0.42, 0.24, 0.14], spec: 0.12, metal: 0 },
    gold: { rgb: [0.95, 0.72, 0.3], spec: 0.7, metal: 0.95 },
    copper: { rgb: [0.85, 0.48, 0.28], spec: 0.6, metal: 0.9 },
  };
  return (name) => table[name] || (name[0] === '#' ? fixedMaterial(name) : table.trim);
}

/** Brake-light glow: the tail-light faces, lifted off the body and lit up. */
function brakeMesh(mesh, ride) {
  const on = (n) => (n === 'lamp' ? { rgb: [1, 0.16, 0.2], emissive: 1 } : null);
  const { vertices, indices } = packMesh(mesh, on);
  // Keep only the vertices in use.
  const used = new Map();
  const idx = new Uint16Array(indices.length);
  indices.forEach((v, i) => {
    if (!used.has(v)) used.set(v, used.size);
    idx[i] = used.get(v);
  });
  const src = new Uint8Array(vertices);
  const out = new ArrayBuffer(used.size * GPU_STRIDE);
  const dst = new Uint8Array(out);
  const f = new Float32Array(out);
  for (const [v, k] of used) {
    dst.set(src.subarray(v * GPU_STRIDE, (v + 1) * GPU_STRIDE), k * GPU_STRIDE);
    for (let j = 0; j < 3; j++) f[k * 6 + j] += mesh.nor[v * 3 + j] * 0.006 + (j === 1 ? ride : 0);
  }
  return { vertices: out, indices: idx };
}

function lift(vertices, dy) {
  if (!dy) return;
  const f = new Float32Array(vertices);
  for (let i = 1; i < f.length; i += 6) f[i] += dy;
}

/** Packed car material tweaks for the code-built bodies: metallic paint, chrome. */
function dressOriginal(vertices) {
  const b = new Uint8Array(vertices);
  for (let o = 0; o < b.length; o += GPU_STRIDE) {
    const spec = b[o + 20];
    if (b[o + 19] > 0) continue;
    if (spec === 217) b[o + 22] = 64; // 0.85: paint
    else if (spec === 255 && b[o + 16] > 150 && b[o + 17] > 150) b[o + 22] = 235; // chrome
    b[o + 21] = 0;
  }
}

/** Wheels: [{x, y, z, r, w, steer, style}] -> shared meshes and placements. */
function wheelSet(list, wheelData, paint) {
  const kinds = new Map();
  const out = [];
  const surface = slotSurfaces(paint);
  for (const q of list) {
    const flip = q.x < 0;
    const key = `${q.style}|${q.r}|${q.w}|${flip}`;
    if (!kinds.has(key)) {
      const near = wheelData.meshes[q.style] || wheelData.meshes.five;
      const far = wheelData.meshes[`${q.style}_far`] || near;
      const xf = { scale: [q.w, q.r, q.r], flip };
      kinds.set(key, { near: packMesh(near, surface, xf), far: packMesh(far, surface, xf), radius: Math.hypot(q.r, q.w) });
    }
    out.push([...kinds.keys()].indexOf(key));
  }
  return { kinds: [...kinds.values()], use: out };
}

/** Everything needed before the model file arrives: size, wheels, exhausts. */
function fleetAnchors(def) {
  const m = def.meta;
  const ride = def.paint.ride || 0;
  const lowest = Math.min(...m.wheels.map((w) => w[2]));
  return {
    wheels: m.wheels.map((w) => [w[0], w[1], w[2]]),
    wheelR: m.wheels.map((w) => w[3]),
    steer: m.wheels.map((w) => (w[5] ? (w[2] > 0 && w[2] !== lowest ? -1 : 1) : 0)),
    maxSteer: m.maxSteer,
    rearWheels: m.wheels.length ? m.wheels.filter((w) => w[2] > 0).map((w) => [w[0], w[1], w[2]]) : [[-0.5, 0.2, m.rear - 0.5], [0.5, 0.2, m.rear - 0.5]],
    exhausts: m.exhausts.map((e) => [e[0], e[1] + ride, e[2]]),
    trailY: Math.min(0.9, m.exhausts[0][1]) + ride,
    rearZ: m.rear,
    frontZ: m.front,
    bike: !!m.bike,
    hover: m.hover || 0,
    halfWidth: m.half,
    length: m.rear - m.front,
    height: m.height + ride,
    neon: def.neon ? hexToRgb(def.neon) : m.hover ? hexToRgb(def.paint.glow) : null,
    livery: [LIVERY_ID[def.paint.livery] || 0, m.half, m.height * 0.52 + ride, (m.rear - m.front) / 2],
    accent: hexToRgb(def.paint.accent),
    stripe: hexToRgb(def.paint.stripe),
  };
}

/**
 * CPU-side meshes for a Blender-built vehicle.
 * @param data    parsed vehicle GLB, or null while it loads
 * @param wheels  parsed wheels.glb, or null
 */
export function buildFleetCar(def, data, wheels) {
  const anchors = fleetAnchors(def);
  if (!data || !wheels) return { ready: false, anchors, wheelKinds: [], wheelUse: [] };
  const surface = slotSurfaces(def.paint);
  const ride = def.paint.ride || 0;
  const { near, far } = data.meshes;
  const bounds = meshBounds(near);
  bounds.center[1] += ride;
  const body = packMesh(near, surface);
  const bodyFar = packMesh(far, surface);
  lift(body.vertices, ride);
  lift(bodyFar.vertices, ride);
  const style = def.paint.rimStyle;
  const list = def.meta.wheels.map((w) => ({ x: w[0], y: w[1], z: w[2], r: w[3], w: w[4], style: style && style !== 'stock' ? style : def.meta.styles[w[6]] }));
  const ws = wheelSet(list, wheels, def.paint);
  return { ready: true, body, bodyFar, brake: brakeMesh(near, ride), extras: extraParts(def, anchors), bounds, anchors, wheelKinds: ws.kinds, wheelUse: ws.use };
}

/** Roof topper and neon strips, built in code on top of the model. */
function extraParts(def, anchors) {
  const mb = new MeshBuilder();
  const parts = [];
  if (def.topper && def.topper !== 'none') {
    const [y, z] = def.meta.roof;
    const k = 1.8 * Math.min(1.25, Math.max(0.8, def.meta.half / 0.95));
    parts.push(...topperParts(def.topper, { y: y + (def.paint.ride || 0) - 0.01, z, k }));
    anchors.height = Math.max(anchors.height, y + k * 0.62);
  }
  if (def.neon && anchors.wheels.length >= 4) {
    const zs = anchors.wheels.map((w) => w[2]);
    const r = anchors.wheelR[0];
    const z0 = Math.min(...zs) + r * 1.2;
    const z1 = Math.max(...zs) - r * 1.2;
    if (z1 > z0) parts.push({ box: [anchors.halfWidth * 0.62, 0.15 + (def.paint.ride || 0), (z0 + z1) / 2, 0.03, 0.012, (z1 - z0) / 2], paint: anchors.neon, emissive: 1, mat: 'light', mirror: true });
  }
  if (!parts.length) return null;
  for (const p of parts) addPart(mb, p, {});
  return { vertices: packVertices(mb.array(), mb.vertexCount), indices: null };
}

/** CPU-side meshes for a code-built vehicle (the original roster). */
export function buildOriginalCar(model, paint, wheels) {
  const built = buildCarBody(model, paint);
  const a = built.anchors;
  const pack = (mb) => ({ vertices: packVertices(mb.array(), mb.vertexCount), indices: null });
  const body = pack(built.body);
  dressOriginal(body.vertices);
  const list = model.wheels.positions.map(([x, z], i) => {
    const s = wheelSize(model.wheels, i);
    return { x, y: s.radius, z, r: s.radius, w: s.width, style: model.wheels.tread === 'offroad' ? 'beadlock' : RIM_TO_WHEEL[paint.rimStyle || model.wheels.rimStyle || 'spokes'] || 'five' };
  });
  if (model.bike) for (const q of list) q.style = 'mesh';
  let kinds;
  let use;
  if (wheels) ({ kinds, use } = wheelSet(list, wheels, paint));
  else {
    // Until the wheel file arrives: simple wheels built in code.
    const w = pack(buildWheel(model, paint));
    kinds = [{ near: w, far: w, radius: model.wheels.radius }];
    use = list.map(() => 0);
  }
  const anchors = { ...a, wheelR: list.map((q) => q.r), steer: a.steer.map((s) => (s ? 1 : 0)), hover: 0, livery: null };
  const b = built.body.bounds();
  return { ready: true, body, bodyFar: null, brake: pack(built.brake), extras: null, bounds: b, anchors, wheelKinds: kinds, wheelUse: use };
}

/**
 * Suspension: the body leans, squats and dives on its springs while the
 * wheels stay on the road. Purely visual.
 */
export class Suspension {
  constructor() {
    this.reset();
  }

  reset() {
    this.pitch = this.roll = this.heave = 0;
    this.vp = this.vr = this.vh = 0;
    this.speed = null;
  }

  /**
   * @param speedM  forward speed (m/s)
   * @param lat     sideways load, + = pushed to the right
   * @param rough   0..1 how bumpy the surface is
   * @param rand    random source
   * @param soft    vehicle softness (tall, heavy vehicles move more)
   */
  step(dt, speedM, lat, rough, airborne, rand, soft = 1) {
    if (!(dt > 0)) return;
    dt = Math.min(dt, 1 / 30);
    if (this.speed === null) this.speed = speedM;
    const acc = Math.max(-40, Math.min(40, (speedM - this.speed) / dt));
    this.speed = speedM;
    const tp = airborne ? 0 : Math.max(-0.05, Math.min(0.035, acc * 0.0022)) * soft;
    const tr = airborne ? 0 : Math.max(-0.07, Math.min(0.07, lat * 0.035)) * soft;
    const bump = airborne ? 0 : (rand() - 0.5) * rough * Math.min(1, Math.abs(speedM) / 12);
    const k = 170;
    const d = 15;
    this.vp += ((tp - this.pitch) * k - this.vp * d) * dt + bump * 0.6;
    this.vr += ((tr - this.roll) * k - this.vr * d) * dt + (rand() - 0.5) * rough * 0.5;
    this.vh += (-this.heave * 210 - this.vh * 13) * dt + bump * 1.3;
    this.pitch += this.vp * dt;
    this.roll += this.vr * dt;
    this.heave = Math.max(-0.09, Math.min(0.09, this.heave + this.vh * dt));
  }

  /** Landing: compress the springs. */
  hit(strength) {
    this.vh -= 2.2 * strength;
    this.vp += 0.5 * strength;
  }
}
