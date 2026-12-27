// Turns a vehicle definition into packed meshes and drawing anchors: the
// Blender-built vehicles (GLB, painted here from the player's colours) and
// wheels for every vehicle. No WebGL calls, so tests can check the geometry.

import { MeshBuilder } from '../gl/meshBuilder.js';
import { GPU_STRIDE, packVertices } from '../gl/gl.js';
import { packMesh, mergePacked, fixedMaterial } from '../gl/packGlb.js';
import { meshBounds } from '../gl/glb.js';
import { hexToRgb } from '../gl/math.js';
import { buildCarBody, buildWheel, wheelSize } from './carModel.js';
import { FINISHES, kitPart } from '../data/looks.js';

export const WHEELS_URL = 'assets/models/wheels.glb';
export const PARTS_URL = 'assets/models/accessories.glb';
/** Factory wheels of the code-built vehicles. */
const RIM_TO_WHEEL = { spokes: 'five', star: 'star', disc: 'dish', steel: 'steelie' };
/** Paint flags in the vertex data: wrapped panels, other paint, neon strips. */
const FLAG = { wrap: 1, paint: 0.5, neon: 0.25 };

/** Colour and surface of every material slot for a paint job. */
export function slotSurfaces(paint) {
  const c = (hex) => hexToRgb(hex);
  const paintJob = (hex, flag = FLAG.paint) => ({ rgb: c(hex), spec: 0.9, metal: 0.28, flag });
  const table = {
    body: paintJob(paint.body, FLAG.wrap),
    accent: paintJob(paint.accent),
    stripe: paintJob(paint.stripe),
    rim: { rgb: c(paint.rim), spec: 0.75, metal: 0.7 },
    trim: { rgb: [0.075, 0.08, 0.09], spec: 0.28, metal: 0 },
    dark: { rgb: [0.03, 0.032, 0.038], spec: 0.06, metal: 0 },
    glass: { rgb: c(paint.glass || '#1b2636').map((v) => v * 0.45), spec: 1, metal: 0 },
    chrome: { rgb: [0.86, 0.88, 0.92], spec: 0.9, metal: 1 },
    metal: { rgb: [0.42, 0.44, 0.48], spec: 0.5, metal: 0.8 },
    rubber: { rgb: c(paint.tread || '#131418'), spec: 0.05, metal: 0 },
    wall: { rgb: c(paint.wall || '#131418'), spec: 0.12, metal: 0 },
    light: { rgb: c(paint.lamp || '#fffaf0'), spec: 0.8, metal: 0, emissive: 0.85 },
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
    if (b[o + 19] > 0) {
      // Flashing lamps keep their group, the rest are plain lights.
      if (b[o + 21] === 26 || b[o + 21] === 38) b[o + 23] = b[o + 21];
      continue;
    }
    if (spec === 217) {
      // Paint: panels in the body colour (detail = 1) also take the wrap.
      b[o + 22] = 64;
      b[o + 23] = b[o + 21] === 255 ? 255 : 128;
    } else if (spec === 255 && b[o + 16] > 150 && b[o + 17] > 150) b[o + 22] = 235; // chrome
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

/** What the renderer needs to light and wrap the vehicle each frame. */
function glowAnchors({ paint, wrap }, hoverGlow = null) {
  const neon = paint.neon || hoverGlow;
  return {
    neon: neon ? hexToRgb(neon) : null,
    neonMode: paint.neonMode || 'solid',
    lamp: hexToRgb(paint.lamp || '#fffaf0'),
    finish: FINISHES[paint.finish] || FINISHES.gloss,
    ride: paint.ride || 0,
    wrapBox: wrap ? [wrap.front, wrap.length, wrap.height, wrap.half] : null,
  };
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
    mudBox: [m.front, m.rear - m.front, m.height, m.half],
    length: m.rear - m.front,
    height: m.height + ride,
    ...glowAnchors(def, m.hover ? def.paint.glow : null),
  };
}

/**
 * CPU-side meshes for a Blender-built vehicle.
 * @param data    parsed vehicle GLB, or null while it loads
 * @param wheels  parsed wheels.glb, or null
 * @param parts   parsed accessories.glb, or null
 */
export function buildFleetCar(def, data, wheels, parts = null) {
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
  return { ready: true, body, bodyFar, brake: brakeMesh(near, ride), extras: boltOns(def, anchors, parts), bounds, anchors, wheelKinds: ws.kinds, wheelUse: ws.use };
}

/**
 * Bolt-on parts and where they go: [{name, xf}] with xf for packMesh. The
 * parts are modelled around their fixing point (see accessories.py).
 */
export function boltOnPlacements(def) {
  const at = def.mounts;
  const out = [];
  if (!at || !def.kit) return out;
  const ride = def.paint.ride || 0;
  const half = at.box[3];
  const bike = def.meta?.bike || def.model?.bike;
  const put = (slot, xf) => {
    const name = kitPart(slot, def.kit[slot]);
    if (name) for (const x of [xf].flat()) out.push({ slot, name, xf: { ...x, scale: x.scale || [1, 1, 1], pos: [x.pos[0], x.pos[1] + ride, x.pos[2]] } });
  };
  const size = Math.min(1.25, Math.max(0.8, half / 0.95));
  if (at.deck) {
    const [y, z, w, tilt] = at.deck;
    const k = Math.min(1.35, Math.max(0.7, w * 1.1));
    const flat = def.kit.spoiler === 'lip' || def.kit.spoiler === 'ducktail';
    put('spoiler', { scale: [w, k, k], pos: [0, y - 0.005, z], tilt: flat ? tilt : 0 });
  }
  if (at.hood) {
    const [y, z, tilt, k] = at.hood;
    const s = Math.min(1.1, Math.max(0.6, k));
    put('hood', { scale: [s, s, s], pos: [0, y - 0.01, z], tilt });
  }
  if (at.nose) {
    const [y, z] = at.nose;
    if (def.kit.face === 'lashes' && at.lamp) put('face', { spread: at.lamp[0] - 0.57, pos: [0, at.lamp[1], at.lamp[2] + 0.02] });
    else put('face', { scale: [bike ? 0.6 : size, bike ? 0.6 : size, size], pos: [0, y, z] });
  }
  if (at.chin) put('splitter', { scale: [at.chin[2] / 0.92, 1, 1], pos: [0, Math.max(0.27, at.chin[0]), at.chin[1]] });
  if (at.sill) {
    const [x, y, z0, z1] = at.sill;
    const right = { scale: [1, 1, z1 - z0], pos: [x, y, (z0 + z1) / 2] };
    put('sides', [right, { ...right, mirror: true, pos: [-x, y, right.pos[2]] }]);
  }
  if (at.aerial) put('aerial', { scale: [size, size, size], pos: at.aerial });
  if (at.pipes) {
    const k = at.pipes.length > 2 ? 0.75 : 1;
    put('exhaust', at.pipes.map((p) => ({ scale: [k, k, k], pos: p })));
  }
  if (at.roof) {
    const k = bike ? 0.55 : size;
    put('topper', { scale: [k, k, k], pos: [0, at.roof[0] - 0.01, at.roof[1]] });
  }
  return out;
}

/** Bolt-on parts and neon strips, joined into one mesh. */
function boltOns(def, anchors, parts) {
  const list = [];
  const surface = slotSurfaces(def.paint);
  for (const { slot, name, xf } of parts ? boltOnPlacements(def) : []) {
    const mesh = parts.meshes[name];
    if (!mesh) continue;
    list.push(packMesh(mesh, surface, xf));
    if (slot === 'topper') anchors.height = Math.max(anchors.height, xf.pos[1] + meshBounds(mesh).hi[1] * xf.scale[1]);
  }
  if (def.paint.neon && anchors.wheels.length >= 4) {
    const zs = anchors.wheels.map((w) => w[2]);
    const r = anchors.wheelR[0];
    const z0 = Math.min(...zs) + r * 1.2;
    const z1 = Math.max(...zs) - r * 1.2;
    if (z1 > z0) {
      const mb = new MeshBuilder();
      const y = (def.mounts?.sill ? def.mounts.sill[1] - 0.07 : 0.15) + anchors.ride;
      for (const side of [-1, 1]) mb.box(side * anchors.halfWidth * 0.62, y, (z0 + z1) / 2, 0.03, 0.012, (z1 - z0) / 2, [1, 1, 1], 1);
      const strip = { vertices: packVertices(mb.array(), mb.vertexCount), indices: null };
      const b = new Uint8Array(strip.vertices);
      for (let o = 23; o < b.length; o += GPU_STRIDE) b[o] = FLAG.neon * 255;
      list.push(strip);
    }
  }
  return list.length ? mergePacked(list) : null;
}

/** CPU-side meshes for a code-built vehicle (the original roster). */
export function buildOriginalCar(def, wheels, parts = null) {
  const { model, paint } = def;
  const built = buildCarBody(model, paint);
  const a = built.anchors;
  const pack = (mb) => ({ vertices: packVertices(mb.array(), mb.vertexCount), indices: null });
  const body = pack(built.body);
  dressOriginal(body.vertices);
  const style = paint.rimStyle && paint.rimStyle !== 'stock' ? paint.rimStyle : null;
  const list = model.wheels.positions.map(([x, z], i) => {
    const s = wheelSize(model.wheels, i);
    return { x, y: s.radius, z, r: s.radius, w: s.width, style: style || (model.bike ? 'mesh' : model.wheels.tread === 'offroad' ? 'beadlock' : RIM_TO_WHEEL[model.wheels.rimStyle] || 'five') };
  });
  let kinds;
  let use;
  if (wheels) ({ kinds, use } = wheelSet(list, wheels, paint));
  else {
    // Until the wheel file arrives: simple wheels built in code.
    const w = pack(buildWheel(model, paint));
    kinds = [{ near: w, far: w, radius: model.wheels.radius }];
    use = list.map(() => 0);
  }
  const anchors = { ...a, wheelR: list.map((q) => q.r), steer: a.steer.map((s) => (s ? 1 : 0)), hover: 0, mudBox: [a.frontZ, a.rearZ - a.frontZ, a.height - (paint.ride || 0), a.halfWidth], ...glowAnchors(def) };
  const b = built.body.bounds();
  const arm = built.arm && pack(built.arm);
  if (arm) dressOriginal(arm.vertices);
  return { ready: true, body, bodyFar: null, arm, brake: pack(built.brake), extras: boltOns(def, anchors, parts), bounds: b, anchors, wheelKinds: kinds, wheelUse: use };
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
