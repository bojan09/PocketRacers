// WebGL 3D renderer: chase camera behind the car, low-poly world built from
// the track, flat-shaded vertex-coloured meshes with sun + sky lighting and
// distance fog. Static geometry is merged into chunks and distance/frustum
// culled; per-frame work is uniform updates, a handful of car draws and one
// dynamic particle buffer.

import {
  createContext,
  createProgram,
  uploadMesh,
  deleteMesh,
  uploadPacked,
  bindLitMesh,
  bindPositions,
  drawMesh,
  instancing,
  withDefines,
  createSoftTexture,
  createDetailTexture,
  createWrapTexture,
  createShadowMap,
  LIT_VS,
  LIT_FS,
  DEPTH_VS,
  DEPTH_FS,
  SKY_VS,
  SKY_FS,
  FX_VS,
  FX_FS,
} from '../gl/gl.js';
import { mat4, hexToRgb, transformPoint } from '../gl/math.js';
import { clamp, lerp, mulberry32, wrap } from '../core/util.js';
import { makeFrame } from '../world/track3d.js';
import { buildTerrain } from './terrain.js';
import { buildTrackChunks } from './trackMesh.js';
import { buildMountains, buildSkyline, buildCloudPuffs, SKY_MODES } from './environment.js';
import { PropField } from './propField.js';
import { hazardPose, stormAt } from '../world/hazards.js';
import { buildFleetCar, buildOriginalCar, Suspension, WHEELS_URL, PARTS_URL } from './carMeshes.js';
import { paintWrap } from './wrap.js';
import { kitPart } from '../data/looks.js';
import { ModelStore } from './modelStore.js';
import { windmillSails, starModel, MODEL_BUILDERS } from './models.js';
import { MeshBuilder } from '../gl/meshBuilder.js';
import { MudMap, SIZE as MUD_SIZE, hitShape } from './mud.js';
import { RescueScene } from './rescueScene.js';
import { duskOf } from './dusk.js';
import { nightcap, eyelid } from './sleeper.js';
import { ANIMAL_MODELS } from './animals.js';
import { ANIMALS } from '../data/animals.js';
import { nitroColour } from '../data/vehicles.js';
import { PROP_MODELS } from './props.js';
import { propKindsOf } from '../data/props.js';
import { installWorldRendering, buildArch } from './worldRenderer.js';
import { ROAD_HALF } from '../world/openWorld.js';
import { Particles, Weather, FX_FLOATS, RIBBON_SAMPLES } from './particles.js';

// Draw scale of the hidden animals (small ones are drawn bigger).
const ANIMAL_SIZE = { lizard: 2.2, turtle: 1.9, crab: 1.8, duck: 1.7 };
const FIREWORK_COLOURS = [
  [1, 0.3, 0.4],
  [1, 0.85, 0.25],
  [0.3, 0.8, 1],
  [0.65, 0.45, 1],
  [0.35, 1, 0.55],
];
const TRAIL_LIFE = 0.5; // seconds a nitro trail sample stays visible
const GOLD = [1, 0.82, 0.25];
const BLACK = [0, 0, 0];
const CREAM = [1, 1, 0.94];
const NO_WRAP = [0, 1, 1, 1];
const CLEAN = [0, 0, 0];
/** Where to look for the vehicle around a finger, in shares of the picture. */
const NEARBY = [[0, 0], [0, 0.05], [0, -0.05], [0.03, 0], [-0.03, 0], [0, 0.1], [0, -0.1], [0.06, 0], [-0.06, 0]];
const SIREN_OFF = [0.35, 0.35];
const RED = [1, 0.12, 0.14];
const BLUE = [0.12, 0.38, 1];
const AMBER = [1, 0.55, 0.08];
/** Colours of a siren's left and right lamps. */
const SIREN_GLOW = { police: [RED, BLUE], ambulance: [RED, BLUE], fire: [BLUE, BLUE], amber: [AMBER, AMBER] };
const NO_GRID = [0, 0, 0, 0];
// Pack props that stand in for hazards of another name.
const HAZARD_MODELS = { lavaspout: 'vent' };
// What a storm fills the air with, and how thick it gets.
const STORMS = { sand: { drops: 'sand', haze: 0.62 }, snow: { drops: 'blizzard', haze: 0.55 }, ash: { drops: 'ashfall', haze: 0.45 }, rain: { drops: 'downpour', haze: 0.3 } };

/** Colour of the rainbow at time t (one turn every three seconds). */
/** Cars that just came back blink for a moment. */
const blinkOff = (t) => (t * 12) % 1 < 0.42;

function rainbow(out, t) {
  for (let i = 0; i < 3; i++) {
    const k = (((t / 3 + (3 - i) / 3) % 1) + 1) % 1;
    out[i] = Math.min(1, Math.max(0, Math.abs(k * 6 - 3) - 1)) * 0.9 + 0.1;
  }
  return out;
}
const CALM = [1, 0, 0.12];

const QUALITY = {
  high: { dprCap: 2, fogScale: 1, particles: 1, clouds: true, shadow: 2048, shadowRange: 36, shadowSoft: 1, carLod: 30, props: 1, wrap: [1024, 512] },
  medium: { dprCap: 1.5, fogScale: 0.85, particles: 0.6, clouds: true, shadow: 1024, shadowRange: 30, shadowSoft: 0, carLod: 18, props: 0.8, wrap: [512, 512] },
  low: { dprCap: 1, fogScale: 0.65, particles: 0.3, clouds: false, shadow: 0, shadowRange: 0, carLod: 7, props: 0.55, wrap: [512, 256], simple: true },
};
const DEG = Math.PI / 180;

/** Half width of the arch model, in metres. */
const ARCH_HALF = ROAD_HALF + 1.6;

/** Marker over a rival: a slim four-sided arrow pointing down. */
function markerArrow() {
  const mb = new MeshBuilder().material(0.3, 0.2);
  const c = [1, 0.27, 0.34];
  const w = 0.42;
  const tip = [0, -0.75, 0];
  const top = [
    [-w, 0, -w],
    [w, 0, -w],
    [w, 0, w],
    [-w, 0, w],
  ];
  for (let i = 0; i < 4; i++) mb.tri(top[(i + 1) % 4], top[i], tip, c, 0.9);
  mb.quad(top[0], top[1], top[2], top[3], c, 0.9);
  return mb;
}

export class Renderer3D {
  constructor(canvas, overlay, track, carDef, traffic) {
    this.canvas = canvas;
    this.overlay = overlay;
    this.octx = overlay.getContext('2d');
    this.track = track;
    this.carDef = carDef;
    this.quality = QUALITY.high;
    this.reduceEffects = false;
    this.dusk = 0; // bedtime: 0 = day, 1 = night
    this.asleep = false; // the vehicle in the showroom
    const gl = createContext(canvas, { antialias: true });
    if (!gl) throw new Error('WebGL is not available');
    this.gl = gl;
    this.rand = mulberry32(5);
    this.time = 0;

    this.inst = instancing(gl);
    this.programs = {};
    this.selectPrograms();
    this.depth = createProgram(gl, DEPTH_VS, DEPTH_FS, ['aPos']);
    if (this.inst) {
      this.depthInst = createProgram(gl, withDefines(DEPTH_VS, ['INSTANCED']), DEPTH_FS, ['aPos', , , , 'aInst', 'aInst2']); // eslint-disable-line no-sparse-arrays
      this.inst.divisor(4, 1);
      this.inst.divisor(5, 1);
    }
    this.models = new ModelStore();
    this.planes = new Float32Array(16);
    this.sky = createProgram(gl, SKY_VS, SKY_FS, ['aPos']);
    this.fx = createProgram(gl, FX_VS, FX_FS, ['aPos', 'aColor', 'aUv']);
    this.softTex = createSoftTexture(gl);
    this.detailTex = createDetailTexture(gl);
    this.shadowMaps = {};
    this.enabledAttribs = 0;
    this.skyTri = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.skyTri);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), gl.STATIC_DRAW);

    this.field = new PropField(this);
    this.setTrack(track);

    // --- Cars ---------------------------------------------------------------
    this.player = null;
    this.playerSprings = new Suspension();
    this.wheelsReady = this.models.load(WHEELS_URL, { pin: true });
    this.setVehicle(carDef);
    this.trafficDefs = traffic; // vehicle definitions of the everyday cars
    this.trafficMeshes = [];

    // --- FX -----------------------------------------------------------------
    this.particles = new Particles();
    this.fxBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.fxBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.particles.alphaData.byteLength, gl.DYNAMIC_DRAW);
    this.shadows = [];
    this.trail = Array.from({ length: RIBBON_SAMPLES }, () => ({ x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, t: -1 }));
    this.trailCount = 0;
    this.ribbonBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ribbonBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.particles.ribbonData.byteLength, gl.DYNAMIC_DRAW);

    // --- Scratch ------------------------------------------------------------
    this.view = mat4.create();
    this.proj = mat4.create();
    this.viewProj = mat4.create();
    this.model = mat4.create64();
    this.tmp = mat4.create64();
    // Drawing origin: world positions are made relative to it (in double
    // precision) before WebGL sees them. 0 on tracks; follows the car in
    // the open worlds so far-away places don't shimmer.
    this.origin = this.particles.origin;
    this.uploadM = new Float32Array(16);
    this.invViewProj = mat4.create();
    this.lightView = mat4.create();
    this.lightProj = mat4.create();
    this.lightVP = mat4.create();
    this.shadowCenter = [0, 0, 0];
    this.carDraws = Array.from({ length: 40 }, () => ({ meshes: null, m: mat4.create64(), body: mat4.create64(), spin: 0, steer: 0, brake: false, droop: 0, far: false }));
    this.carDrawCount = 0;
    this.wheelM = mat4.create64();
    this.frame = makeFrame();
    this.frame2 = makeFrame();
    this.eye = [0, 5, 10];
    this.target = [0, 0, 0];
    this.camDir = null;
    this.camRight = [1, 0, 0];
    this.camUp = [0, 1, 0];
    this.camFwd = [0, 0, -1];
    this.wheelSpin = 0;
    this.shake = 0;
    this.flash = 0;
    this.nitroFx = 0;
    this.sirenUntil = 0;
    this.superFx = 0;
    this.overlayDirty = false;
    this.p3 = [0, 0, 0];

    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.lost = true;
    });
    canvas.addEventListener('webglcontextrestored', () => location.reload());

    this.resize();
  }

  setQuality(name) {
    this.quality = QUALITY[name] || QUALITY.high;
    this.selectPrograms();
    this.particles.quality = this.quality.particles;
    this.setWeather();
    this.resize();
  }

  /** Shader programs for the current quality (weak devices get simpler ones). */
  selectPrograms() {
    const gl = this.gl;
    const low = !!this.quality.simple;
    const key = low ? 'low' : 'full';
    if (!this.programs[key]) {
      const defs = low ? ['LOW'] : [];
      const names = ['aPos', 'aNormal', 'aColor', 'aMat'];
      const make = (extra, attribs) => createProgram(gl, withDefines(LIT_VS, [...defs, ...extra]), withDefines(LIT_FS, [...defs, ...extra]), attribs);
      this.programs[key] = {
        lit: make([], names),
        car: make(['CAR'], names),
        prop: this.inst ? make(['INSTANCED'], [...names, 'aInst', 'aInst2']) : null,
      };
    }
    Object.assign(this, { lit: this.programs[key].lit, carProg: this.programs[key].car, propProg: this.programs[key].prop });
  }

  /** Build (or rebuild for another map) all static world geometry. */
  setTrack(track) {
    const gl = this.gl;
    this.track = track;
    const env = track.def.env || {};
    this.env = env;
    const pal = track.palette;
    this.pal = {
      fog: hexToRgb(pal.fog),
      sun: hexToRgb(pal.sunColor).map((c) => c * 0.98),
      skyAmb: hexToRgb(pal.skyAmbient).map((c) => c * 0.6),
      groundAmb: hexToRgb(pal.groundAmbient).map((c) => c * 0.5),
      skyTop: hexToRgb(pal.skyTop),
      skyHorizon: hexToRgb(pal.skyHorizon),
      groundRefl: hexToRgb(pal.grass).map((c) => c * 0.45),
      sunDir: normalize(pal.sunDir),
      fogNear: pal.fogNear,
      fogFar: pal.fogFar,
      stars: env.night ? 1 : env.stars || 0,
      mode: SKY_MODES[env.sky] || 0,
    };
    const { look = {}, style = {} } = track.def;
    if (look.mist) this.pal.mist = look.mist;
    if (look.wet) this.pal.wet = look.wet;
    if (look.wind) this.pal.wind = look.wind;
    if (look.glowRefl) this.pal.glowRefl = hexToRgb(look.glowRefl);
    this.grid = style.grid ? [...hexToRgb(style.grid), 16] : NO_GRID;
    this.stormPal = env.storm ? { ...this.pal } : null;
    this.dustCol = null;

    // --- World geometry ---------------------------------------------------
    const t0 = performance.now();
    this.disposeWorld();
    this.terrain = buildTerrain(track);
    this.terrainTiles = this.terrain.tiles.map((b) => uploadMesh(gl, b));
    this.water = uploadMesh(gl, this.terrain.water);
    const { chunks, animated } = buildTrackChunks(track, this.terrain);
    this.chunks = chunks.map((c) => uploadMesh(gl, c.builder));
    this.animated = animated;
    this.sails = uploadMesh(gl, windmillSails());
    this.starMesh = uploadMesh(gl, starModel());
    this.coneMesh = uploadMesh(gl, MODEL_BUILDERS.cone());
    this.propMeshes = {};
    for (const k of propKindsOf(track.def)) this.propMeshes[k] = uploadMesh(gl, PROP_MODELS[k]());
    this.animalMeshes = {};
    for (const a of ANIMALS) if (a.map === track.def.id) this.animalMeshes[a.id] = uploadMesh(gl, ANIMAL_MODELS[a.id]());
    const b = this.terrain.bounds;
    const center = [(b.minX + b.maxX) / 2, 0, (b.minZ + b.maxZ) / 2];
    const ring = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) * 0.5;
    this.mountains = uploadMesh(gl, env.mountains === false ? new MeshBuilder() : style.skyline ? buildSkyline(style.skyline, pal, center, ring + 160, style.edge) : buildMountains(pal, center, ring + 520));
    this.field.setTrack(track, this.terrain.sampler);
    this.cloudPuffs = env.clouds === false ? [] : buildCloudPuffs(center);
    if (env.cloudTint) {
      const t = hexToRgb(env.cloudTint);
      for (const p of this.cloudPuffs) {
        p.r *= t[0];
        p.g *= t[1];
        p.b *= t[2];
      }
    }
    this.buildMs = performance.now() - t0;

    // Night: street lamps throw light pools on the road.
    this.lamps = [];
    if (env.night) {
      for (const sg of track.segments) {
        for (const o of sg.sprites) {
          if (o.kind !== 'lamp') continue;
          const x = Math.sign(o.offset) * (Math.abs(o.offset) - 0.25);
          const p = [sg.pos[0] + sg.R[0] * x * track.roadHalfWidthM, sg.pos[1] + 0.06, sg.pos[2] + sg.R[2] * x * track.roadHalfWidthM];
          this.lamps.push({ p, R: sg.R, T: sg.T });
        }
      }
    }
    if (style.lamps) {
      const tint = hexToRgb(style.lampTint || '#ffcc73');
      for (const o of track.decor) {
        if (!style.lamps.includes(o.p)) continue;
        const sg = track.segments[o.seg];
        const x = o.side * track.roadHalfWidthM * 0.8;
        this.lamps.push({ p: [sg.pos[0] + sg.R[0] * x, sg.pos[1] + sg.R[1] * x + 0.06, sg.pos[2] + sg.R[2] * x], R: sg.R, T: sg.T, c: tint });
      }
    }
    if (env.night) {
      // Tunnel ceilings light the road below them.
      const c = hexToRgb(pal.tunnelLight);
      track.segments.forEach((sg, i) => {
        if (sg.tunnel && i % 16 === 0) this.lamps.push({ p: [sg.pos[0], sg.pos[1] + 0.06, sg.pos[2]], R: sg.R, T: sg.T, c });
      });
    }
    this.setWeather();
    this.trailCount = 0;
    this.fireworks = [];
    this.particles?.clear();
    this.camDir = null;
  }

  /** Falling and drifting things for the current map and quality. */
  setWeather() {
    const { env } = this;
    if (!env) return;
    const density = this.quality.particles + 0.2;
    this.weather = env.weather && env.weather !== 'none' ? new Weather(env.weather, density) : null;
    this.stormFx = env.storm ? new Weather(STORMS[env.storm.kind].drops, density) : null;
  }

  /** Resolves when the map's model pack is ready to draw (or can't be had). */
  get worldReady() {
    return this.field.ready;
  }

  disposeWorld() {
    const gl = this.gl;
    if (!this.chunks) return;
    for (const m of [...this.chunks, ...this.terrainTiles, this.water, this.mountains, this.sails, this.starMesh, this.coneMesh, ...Object.values(this.animalMeshes), ...Object.values(this.propMeshes)]) deleteMesh(gl, m);
  }

  /**
   * GPU meshes for a vehicle (and the trailer it tows, if any). Blender-built
   * vehicles load their model file on demand: the returned object is usable
   * at once and fills in when the file arrives.
   * @param big  give its wrap the sharper texture (the player's own car)
   */
  vehicleMeshes(def, big = false) {
    const wheels = this.models.peek(WHEELS_URL);
    const m = { spin: 0, springs: new Suspension() };
    const bolted = Object.entries(def.kit || {}).some(([slot, choice]) => kitPart(slot, choice));
    const build = (w) => {
      const parts = bolted ? this.models.peek(PARTS_URL) : null;
      if (def.glb) return buildFleetCar(def, this.models.peek(def.glb), w, parts);
      return buildOriginalCar(def, w, parts);
    };
    m.own = big;
    this.fillVehicle(m, build(wheels));
    if (def.wrap) m.wrap = this.paintWrap(def.wrap, big);
    const waits = [];
    if (!wheels) waits.push(this.wheelsReady);
    if (bolted && !this.models.peek(PARTS_URL)) waits.push(this.models.load(PARTS_URL, { pin: true }));
    if (def.glb && !m.ready) waits.push(this.models.load(def.glb));
    if (waits.length) {
      m.loading = Promise.all(waits).then(() => {
        if (m.freed) return;
        this.emptyVehicle(m);
        this.fillVehicle(m, build(this.models.peek(WHEELS_URL)));
        this.onVehicleReady?.(m);
      });
    }
    const tow = def.model?.tow;
    if (tow) {
      const t = this.vehicleMeshes({ model: tow.trailer, paint: { ...def.paint, neon: null } });
      t.hitch = tow.hitch;
      // Distance from the hitch to the middle of the trailer's axles.
      t.L = tow.trailer.wheels.positions.reduce((q, w) => q + w[1], 0) / tow.trailer.wheels.positions.length;
      t.length = t.anchors.length;
      t.hist = [];
      m.trailer = t;
    }
    return m;
  }

  /** Patterns and stickers of one vehicle as a texture. */
  paintWrap(spec, big) {
    const size = this.quality.wrap[big ? 0 : 1];
    const c = (this.wrapCanvas ||= document.createElement('canvas'));
    c.width = c.height = size;
    paintWrap(c.getContext('2d'), spec, size);
    this.gl.activeTexture(this.gl.TEXTURE0);
    return createWrapTexture(this.gl, c);
  }

  /** Upload a vehicle's CPU meshes into `m`. */
  fillVehicle(m, cpu) {
    const gl = this.gl;
    m.anchors = cpu.anchors;
    m.ready = cpu.ready;
    m.parts = [];
    m.wheelUse = cpu.wheelUse;
    if (!cpu.ready) return;
    const up = (q, bounds) => {
      if (!q || !q.vertices.byteLength) return null;
      const mesh = uploadPacked(gl, q.vertices, q.indices, bounds);
      m.parts.push(mesh);
      return mesh;
    };
    m.body = up(cpu.body, cpu.bounds);
    if (m.own) m.shape = cpu.body; // for the car wash
    m.bodyFar = up(cpu.bodyFar, cpu.bounds) || m.body;
    m.brake = up(cpu.brake, cpu.bounds);
    m.extras = up(cpu.extras, cpu.bounds);
    m.arm = up(cpu.arm, cpu.bounds);
    m.wheelKinds = cpu.wheelKinds.map((k) => {
      const b = { center: [0, 0, 0], radius: k.radius };
      const near = up(k.near, b);
      return { near, far: k.far === k.near ? near : up(k.far, b) };
    });
  }

  emptyVehicle(m) {
    for (const p of m.parts || []) deleteMesh(this.gl, p);
    m.parts = [];
    m.ready = false;
  }

  freeVehicleMeshes(m) {
    if (!m) return;
    m.freed = true;
    this.emptyVehicle(m);
    if (m.wrap) this.gl.deleteTexture(m.wrap);
    m.wrap = null;
    if (m.trailer) this.freeVehicleMeshes(m.trailer);
  }

  /** Fetch the model files of vehicles about to appear (loading screens). */
  preloadVehicles(defs) {
    if (defs.some((d) => Object.entries(d?.kit || {}).some(([k, c]) => kitPart(k, c)))) this.models.load(PARTS_URL, { pin: true });
    return Promise.all([this.wheelsReady, ...defs.filter((d) => d?.glb).map((d) => this.models.load(d.glb))]);
  }

  /** Everyday traffic: built the first time a session has any. */
  trafficMesh(i) {
    const k = i % this.trafficDefs.length;
    return (this.trafficMeshes[k] ||= this.vehicleMeshes(this.trafficDefs[k]));
  }

  /**
   * Trailer pose: the hitch is fixed to the tow vehicle and the trailer's
   * axle follows the path the hitch has travelled, so it swings through
   * corners and can never jack-knife.
   */
  towMatrix(t, carM, out, fresh = false) {
    const h = transformPoint(this.towH || (this.towH = [0, 0, 0]), carM, [0, t.hitch[0], t.hitch[1]]);
    const hist = t.hist;
    if (fresh) hist.length = 0;
    const last = hist[0];
    const gap = last ? Math.hypot(h[0] - last[0], h[1] - last[1], h[2] - last[2]) : 0;
    if (gap > 6) hist.length = 0; // restart or rescue: don't drag across the map
    if (!hist.length || gap > 0.12) {
      hist.unshift([h[0], h[1], h[2]]);
      if (hist.length > 200) hist.pop();
    }
    let need = t.L;
    let prev = h;
    let axle = null;
    for (const q of hist) {
      const d = Math.hypot(q[0] - prev[0], q[1] - prev[1], q[2] - prev[2]);
      if (d > 1e-4 && d >= need) {
        const k = need / d;
        axle = [prev[0] + (q[0] - prev[0]) * k, prev[1] + (q[1] - prev[1]) * k, prev[2] + (q[2] - prev[2]) * k];
        break;
      }
      need -= d;
      prev = q;
    }
    if (!axle) {
      // Not enough path yet: straight out behind the vehicle.
      const bl = Math.hypot(carM[8], carM[9], carM[10]) || 1;
      axle = [prev[0] + (carM[8] / bl) * need, prev[1] + (carM[9] / bl) * need, prev[2] + (carM[10] / bl) * need];
    }
    const fwd = norm3([h[0] - axle[0], h[1] - axle[1], h[2] - axle[2]]);
    const up0 = norm3([carM[4], carM[5], carM[6]]);
    const right = norm3(cross3(fwd, up0));
    const up = cross3(right, fwd);
    const y = t.hitch[0];
    mat4.fromBasis(out, right, up, [-fwd[0], -fwd[1], -fwd[2]], [h[0] - up[0] * y, h[1] - up[1] * y, h[2] - up[2] * y]);
    return out;
  }

  /** Queue a vehicle's trailer behind draw `d` (racers and the player). */
  queueTrailer(meshes, d) {
    const t = meshes.trailer;
    if (!t || this.carDrawCount >= this.carDraws.length) return;
    const td = this.carDraws[this.carDrawCount++];
    td.meshes = t;
    this.towMatrix(t, d.m, td.m);
    td.body.set(td.m);
    td.droop = 0;
    td.far = d.far;
    td.spin = d.spin;
    td.steer = 0;
    td.brake = d.brake;
    if (!this.shadowsOn) {
      const sf = this.trailerShadowFrame || (this.trailerShadowFrame = makeFrame());
      sf.R = [td.m[0], td.m[1], td.m[2]];
      sf.U = [td.m[4], td.m[5], td.m[6]];
      sf.T = [-td.m[8], -td.m[9], -td.m[10]];
      transformPoint(sf.pos, td.m, [0, 0, t.L]);
      this.addShadow(sf, t.anchors.halfWidth * 1.2, t.length * 0.55, 0.45);
    }
  }

  /** Meshes for AI racers (rebuilt per race). */
  setRacers(racers) {
    for (const m of this.racerMeshes || []) this.freeVehicleMeshes(m);
    this.racerMeshes = racers.map((r) => this.vehicleMeshes(r.car));
  }

  /** The see-through car of a time trial (null: none). */
  setGhost(def) {
    this.freeVehicleMeshes(this.ghostCar);
    this.ghostCar = def ? this.vehicleMeshes(def) : null;
  }

  /**
   * What the current run adds to the track.
   * @param race   the Race or Challenge, or null
   * @param ghost  the ghost's position (GhostPlayer.p), or undefined
   */
  setRun(race, ghost) {
    this.run = race;
    this.ghostP = ghost;
  }

  /**
   * While a rescue vehicle works the camera steps aside and looks at the job;
   * with a car on the hook it hangs further back.
   */
  jobView(run, f, dt) {
    const at = run?.view.at;
    const busy = run && run.job !== 'chase' && run.phase === 'racing' && (at === 'work' || (at === 'ok' && !run.towed));
    const ease = (v, to, k) => v + (to - v) * (1 - Math.exp(-dt * k));
    this.jobCam = run ? ease(this.jobCam || 0, busy ? 1 : 0, busy ? 2.4 : 1.6) : 0;
    this.towCam = run ? ease(this.towCam || 0, run.towed ? 1 : 0, 1.6) : 0;
    const { eye, target: tgt } = this;
    if (this.towCam > 0.002) {
      const back = 6.2 * this.towCam;
      eye[0] -= this.camDir[0] * back;
      eye[2] -= this.camDir[2] * back;
      eye[1] += 1.5 * this.towCam;
    }
    const k = this.jobCam;
    if (k < 0.002) return;
    if (busy || !this.jobAt) {
      const s = run.spot;
      this.track.frame(s.z, s.x, this.frame2);
      this.jobAt = this.frame2.pos.slice();
      this.jobSide = s.x > 0.05 ? 1 : -1;
    }
    // The crane is at the back of the tow truck: look over it from behind.
    const tow = run.job === 'tow';
    const side = (tow ? -6.5 : -5) * this.jobSide * k;
    const on = (tow ? -2 : 4.4) * k;
    for (let i = 0; i < 3; i++) {
      eye[i] += f.R[i] * side + f.T[i] * on;
      tgt[i] += (this.jobAt[i] - tgt[i]) * 0.72 * k;
    }
    eye[1] += (tow ? 2 : 1.1) * k;
    tgt[1] += 1.6 * k;
  }

  /** The arrow over whatever the player should go for. */
  arrow() {
    return (this.arrowMesh ||= uploadMesh(this.gl, markerArrow()));
  }

  /** The next checkpoint gate, and an arrow over the car with the bounty. */
  drawRunMarks(session, fogFar) {
    const { run } = this;
    if (!run) return;
    const T = this.track;
    const m = this.tmp;
    const fr = this.frame2;
    const z = run.mode === 'rescue' ? null : run.gateZ;
    if (z !== null && z !== undefined) {
      this.gateArch ||= uploadMesh(this.gl, buildArch(false));
      T.frame(z, 0, fr);
      if (this.near(fr.pos, fogFar)) {
        const w = (T.roadHalfWidthM + 0.4) / ARCH_HALF;
        mat4.fromBasis(m, fr.R, fr.U, [-fr.T[0], -fr.T[1], -fr.T[2]], fr.pos);
        mat4.translate(m, m, 0, Math.abs(Math.sin(this.time * 3)) * 0.25, 0);
        mat4.scale(m, m, w, 1, 1);
        this.drawLit(this.gateArch, m);
      }
    }
    const target = session.racers.find((r) => r.bounty || r.marked);
    if (target && !(target.p.ghost > 0)) {
      T.frame(target.p.z, target.p.x, fr, target.p.route);
      if (this.near(fr.pos, 200)) {
        const big = run.mode === 'rescue' ? 2.2 : 1;
        const h = 1.5 + 1.6 * big + target.p.air + Math.sin(this.time * 5) * 0.2;
        mat4.identity(m);
        mat4.translate(m, m, fr.pos[0] + fr.U[0] * h, fr.pos[1] + fr.U[1] * h, fr.pos[2] + fr.U[2] * h);
        mat4.rotateY(m, m, this.time * 2.4);
        mat4.scale(m, m, big);
        this.drawLit(this.arrow(), m);
      }
    }
  }

  /** The ghost: depth first, then its nearest surfaces blended over the scene. */
  drawGhost(fogFar) {
    const { ghostCar: M, ghostP: p } = this;
    if (!M?.ready || !p) return;
    const gl = this.gl;
    const d = (this.ghostDraw ||= { m: mat4.create(), body: mat4.create(), droop: 0, brake: false });
    const fr = this.frame2;
    this.racerMatrix(p, 1, M.anchors, d.m, fr);
    if (!this.near(fr.pos, fogFar)) return;
    d.meshes = M;
    d.body.set(d.m);
    d.far = this.farAway(fr.pos);
    d.spin = p.z * this.track.metresPerUnit;
    d.steer = 0;
    // Clearer when far away, faint when it would block the view.
    const c = this.eye;
    const near = Math.hypot(fr.pos[0] - c[0], fr.pos[1] - c[1], fr.pos[2] - c[2]);
    const a = clamp((near - 3) / 14, 0.12, 0.5);
    this.useLit(this.carProg);
    gl.colorMask(false, false, false, false);
    this.drawCar(d);
    gl.colorMask(true, true, true, true);
    gl.enable(gl.BLEND);
    gl.blendColor(0, 0, 0, a);
    gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);
    this.drawCar(d);
    gl.disable(gl.BLEND);
    this.useLit(this.lit);
  }

  /** World matrix for a racer body (air, ramp pitch, spin and roll). */
  racerMatrix(p, alpha, anchors, out, f) {
    const T = this.track;
    const pz = this.lerpZ(p.prevZ, p.z, alpha);
    const px = lerp(p.prevX, p.x, alpha);
    T.frame(pz, px, f, p.route);
    this.groundCar(f, px);
    const air = lerp(p.prevAir ?? p.air, p.air, alpha);
    if (air > 0) for (let k = 0; k < 3; k++) f.pos[k] += f.U[k] * air;
    mat4.fromBasis(out, f.R, f.U, [-f.T[0], -f.T[1], -f.T[2]], f.pos);
    const speedM = p.speed * T.metresPerUnit;
    let pitch = 0;
    if (p.airborne) pitch = clamp(Math.atan2(p.vy, Math.max(5, Math.abs(speedM))) * 0.6, -0.3, 0.35);
    else if (p.rampPitch) pitch = p.rampPitch;
    mat4.rotateY(out, out, -p.latVel * 0.08);
    if (anchors.bike && !p.airborne) mat4.rotateZ(out, out, -clamp(p.steer * 0.55 * Math.min(1, (Math.abs(p.speed) * T.metresPerUnit) / 12), -0.55, 0.55));
    mat4.rotateX(out, out, pitch);
    const roll = p.roll + p.rampRoll;
    // Shoved by Super Nitro: a quick wobble.
    const kt = (this.simTime ?? 0) - (p.knockTime ?? -10);
    const wobble = kt < 0.7 ? Math.sin(kt * 18) * 0.25 * (1 - kt / 0.7) * (p.knockDir || 1) : 0;
    if (p.spin || roll || wobble) {
      const cy = anchors.height * 0.45;
      mat4.translate(out, out, 0, cy, 0);
      mat4.rotateY(out, out, -p.spin + wobble);
      mat4.rotateZ(out, out, -roll);
      mat4.translate(out, out, 0, -cy, 0);
    }
    return air;
  }

  /** Build (or rebuild after a garage change) the player's vehicle meshes. */
  setVehicle(def) {
    this.freeVehicleMeshes(this.player);
    this.carDef = def;
    this.nitroCol = def.paint ? nitroColour(def.paint) : [0.4, 0.8, 1];
    this.smokeCol = def.paint?.smoke?.[0] === '#' ? hexToRgb(def.paint.smoke) : null;
    this.player = this.vehicleMeshes(def, true);
    this.playerSprings.reset();
  }

  /** A tumbling car trails smoke, and sparks when it scrapes along the road. */
  wreckSmoke(f, s, dt) {
    const P = this.particles;
    const r = this.rand;
    const v = s.speed * this.track.metresPerUnit;
    if (r() < dt * 26) P.spawn('smoke', f.pos[0], f.pos[1] + 0.8, f.pos[2], f.T[0] * v * 0.4, 1.4 + r(), f.T[2] * v * 0.4, 0.6 + r() * 0.5, 1);
    if (s.air < 0.15 && v > 4) {
      for (let k = r() * dt * 90; k > 0.35; k--) P.spawn('spark', f.pos[0] + (r() - 0.5) * 1.6, f.pos[1] + 0.15, f.pos[2] + (r() - 0.5) * 1.6, f.T[0] * v * 0.7 + (r() - 0.5) * 5, 1 + r() * 3, f.T[2] * v * 0.7 + (r() - 0.5) * 5, 0.07, 0.35);
    }
  }

  /** Get the vehicle on the turntable ready to be washed. */
  startWash() {
    this.mud ||= new MudMap();
    this.mud.reset();
    this.mudLeft = 1;
    this.washing = null;
  }

  /**
   * Rub the vehicle on the turntable at a point of the picture (0..1).
   * @returns {[x, y, z]|null} the place in the world, or null beside the vehicle
   */
  rub(sx, sy) {
    const M = this.player;
    if (!M.shape || !this.mud) return null;
    const box = M.anchors.mudBox;
    if (this.washing !== M.shape) {
      this.washing = M.shape;
      this.mud.setBody(M.shape, [...box, M.anchors.ride]);
    }
    const V = this.view;
    const body = this.carDraws[0].body;
    const local = (v, w) => [0, 1, 2].map((i) => body[i * 4] * (v[0] - w * body[12]) + body[i * 4 + 1] * (v[1] - w * body[13]) + body[i * 4 + 2] * (v[2] - w * body[14]));
    const eye = local(this.eye, 1);
    // A little off the vehicle still counts: small fingers, big gestures.
    for (const [ox, oy] of NEARBY) {
      const x = ((sx + ox) * 2 - 1 + this.proj[8]) / this.proj[0];
      const y = (1 - (sy + oy) * 2 + this.proj[9]) / this.proj[5];
      const d = local([0, 1, 2].map((i) => V[i * 4] * x + V[i * 4 + 1] * y - V[i * 4 + 2]), 0);
      const p = hitShape(M.shape, eye, d);
      if (!p) continue;
      this.mud.rub(p, Math.max(0.36, box[1] * 0.105));
      return transformPoint([0, 0, 0], body, p);
    }
    return null;
  }

  /** Bubbles where the sponge is. */
  foam(at, dt) {
    for (let k = this.rand() * dt * 160; k > 0.4; k--) {
      const j = () => (this.rand() - 0.5) * 0.55;
      this.particles.spawn('foam', at[0] + j(), at[1] + j() * 0.7, at[2] + j(), j() * 1.5, 0.7 + j(), j() * 1.5, 0.05 + this.rand() * 0.09, 0.5 + this.rand() * 0.8, 0.02, this.rand() < 0.3 ? [0.78, 0.93, 1] : null);
    }
  }

  /** Water from above, at `k` (0 nose .. 1 tail) of the vehicle on the turntable. */
  shower(k, dt) {
    const A = this.player.anchors;
    const [front, length, height, half] = A.mudBox;
    for (let n = dt * 260 + this.rand(); n > 1; n--) {
      const p = transformPoint(this.p3, this.carDraws[0].body, [(this.rand() - 0.5) * 2.2 * half, height + 0.9 + this.rand() * 0.3, front + length * Math.min(1, k + (this.rand() - 0.5) * 0.12)]);
      this.particles.spawn('splash', p[0], p[1], p[2], (this.rand() - 0.5) * 0.6, -3 - this.rand() * 2, (this.rand() - 0.5) * 0.6, 0.06 + this.rand() * 0.07, 0.5, 0.1, [0.75, 0.9, 1]);
      if (this.rand() < 0.25) this.particles.spawn('sparkle', p[0], p[1] - 0.8 - this.rand() * height, p[2], 0, 0.6, 0, 0.1, 0.8, 0, [1, 1, 1]);
    }
  }

  /** The body on its springs: lean, squat and bounce over the wheels. */
  springBody(out, m, springs, anchors) {
    out.set(m);
    const y = springs.heave + (anchors.hover ? Math.sin(this.time * 2.1) * 0.035 : 0);
    if (y) mat4.translate(out, out, 0, y, 0);
    if (springs.roll) mat4.rotateZ(out, out, springs.roll);
    if (springs.pitch) mat4.rotateX(out, out, springs.pitch);
    return out;
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, this.quality.dprCap);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.dpr = dpr;
    this.W = Math.round(w * dpr);
    this.H = Math.round(h * dpr);
    this.canvas.width = this.W;
    this.canvas.height = this.H;
    this.overlay.width = Math.round(w * Math.min(dpr, 1.5));
    this.overlay.height = Math.round(h * Math.min(dpr, 1.5));
    this.portrait = h > w;
  }

  onEvent(e, session) {
    const p = session.player;
    const f = this.frame2;
    const r = this.rand;
    if (e.type === 'takedown') {
      // Sparks, bits of bodywork and a burst of smoke where it happened.
      this.track.frame(e.z, e.x, f, e.route);
      const v = p.speed * this.track.metresPerUnit * 0.6;
      const [x, y, z] = [f.pos[0], f.pos[1] + 0.7, f.pos[2]];
      const n = e.racer ? 1 : 0.6;
      for (let i = 0; i < 34 * n; i++) this.particles.spawn('spark', x, y, z, f.T[0] * v + (r() - 0.5) * 18, 2 + r() * 9, f.T[2] * v + (r() - 0.5) * 18, 0.1, 0.4 + r() * 0.5);
      for (let i = 0; i < 14 * n; i++) this.particles.spawn('debris', x, y, z, f.T[0] * v + (r() - 0.5) * 12, 4 + r() * 7, f.T[2] * v + (r() - 0.5) * 12, 0.16 + r() * 0.18, 1.3);
      for (let i = 0; i < 16 * n; i++) this.particles.spawn('smoke', x + (r() - 0.5) * 2, y, z + (r() - 0.5) * 2, f.T[0] * v * 0.5, 1 + r() * 2, f.T[2] * v * 0.5, 0.7 + r() * 0.5, 0.9);
      this.flash = Math.max(this.flash, e.racer ? 0.3 : 0.12);
      if (!this.reduceEffects) this.shake = Math.max(this.shake, e.racer ? 0.5 : 0.25);
      this.playerSprings.hit(0.5);
      return;
    }
    if (e.type === 'job' && (e.at === 'ok' || e.at === 'fixed')) {
      const s = this.run?.spot;
      if (s) this.track.frame(e.z ?? s.car?.p.z ?? s.z, e.x ?? s.car?.p.x ?? s.x, f);
      this.confetti(f.pos, f.pos[1] + 2.4, 45);
      return;
    }
    if (e.type === 'land') {
      this.track.frame(p.z, p.x, f, p.route);
      const n = Math.round(10 + 20 * e.strength);
      for (let i = 0; i < n; i++) {
        const a = r() * Math.PI * 2;
        this.particles.spawn('dust', f.pos[0] + Math.cos(a) * 1.2, f.pos[1] + 0.1, f.pos[2] + Math.sin(a) * 1.6, Math.cos(a) * 4, 1 + r() * 2, Math.sin(a) * 4, 0.3 + r() * 0.2, 0.7, 0.8, [0.75, 0.72, 0.62]);
      }
      if (!this.reduceEffects) this.shake = Math.max(this.shake, 0.18 * e.strength);
      this.playerSprings.hit(0.4 + e.strength);
      return;
    }
    if (e.type === 'score') {
      this.track.frame(p.z, p.x, f, p.route);
      const y = f.pos[1] + 1 + p.air;
      if (e.kind === 'star') {
        for (let i = 0; i < 14; i++) this.particles.spawn('sparkle', f.pos[0], y, f.pos[2], (r() - 0.5) * 6, r() * 4, (r() - 0.5) * 6, 0.12, 0.5);
      }
      if (e.kind === 'prop') {
        for (let i = 0; i < 12; i++) this.particles.spawn('dust', f.pos[0] + f.T[0] * 2, f.pos[1] + 0.4, f.pos[2] + f.T[2] * 2, (r() - 0.5) * 6, 1 + r() * 3, (r() - 0.5) * 6, 0.25 + r() * 0.2, 0.6, 0.8, [0.72, 0.6, 0.45]);
        if (!this.reduceEffects) this.shake = Math.max(this.shake, 0.12);
      }
      if (e.combo >= 4 || e.kind === 'jump') this.confetti(f.pos, y, e.combo >= 5 ? 40 : 22);
      return;
    }
    if (e.type === 'animal' && e.first) {
      const a = session.fun.animals.find((x) => x.id === e.id);
      if (a) {
        this.track.frame(a.z, a.x, f);
        this.confetti(f.pos, f.pos[1] + 2, 50);
      }
      return;
    }
    if (e.type === 'finish' && e.place <= 3) {
      this.launchFireworks(session, e.place === 1 ? 9 : 5);
      this.track.frame(p.z, p.x, f, p.route);
      this.confetti(f.pos, f.pos[1] + 2.5, 80);
      return;
    }
    if (e.type === 'lap' && e.best && e.lap > 1) {
      this.track.frame(p.z, p.x, f, p.route);
      this.confetti(f.pos, f.pos[1] + 2, 60);
      return;
    }
    if (e.type === 'boost') {
      this.flash = Math.max(this.flash, 0.12);
      return;
    }
    if (e.type === 'super') {
      // Golden shockwave ring around the car.
      this.track.frame(p.z, p.x, f, p.route);
      this.flash = Math.max(this.flash, 0.4);
      if (!this.reduceEffects) this.shake = Math.max(this.shake, 0.3);
      for (let i = 0; i < 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        this.particles.spawn('sparkle', f.pos[0], f.pos[1] + 0.6, f.pos[2], Math.cos(a) * 26, 1 + r() * 2, Math.sin(a) * 26, 0.22, 0.55, 0, i % 3 ? this.nitroCol : GOLD);
      }
      this.confetti(f.pos, f.pos[1] + 1.5, 30);
      return;
    }
    if (e.type === 'hit' || e.type === 'bump') {
      const s = clamp(e.strength, 0.15, 1);
      if (!this.reduceEffects) this.shake = Math.max(this.shake, 0.35 * s);
      this.flash = 0.3 * s;
      // Burst of sparks/stars at the front of the car.
      const f = this.frame;
      this.track.frame(session.player.z, session.player.x, f, session.player.route);
      for (let i = 0; i < 18; i++) {
        const r = this.rand;
        this.particles.spawn(
          i % 2 ? 'star' : 'spark',
          f.pos[0] + f.T[0] * 2,
          f.pos[1] + 0.8,
          f.pos[2] + f.T[2] * 2,
          (r() - 0.5) * 8,
          2 + r() * 5,
          (r() - 0.5) * 8,
          0.08 + r() * 0.1,
          0.4 + r() * 0.3,
        );
      }
    }
  }

  /** Queue firework bursts in the sky ahead of the player. */
  launchFireworks(session, n) {
    const p = session.player;
    const f = makeFrame();
    for (let i = 0; i < n; i++) {
      this.track.frame(p.z + (40 + this.rand() * 20) / this.track.metresPerUnit, (this.rand() - 0.5) * 3, f, p.route);
      this.fireworks.push({
        at: this.time + 0.15 + i * 0.32 + this.rand() * 0.15,
        pos: [f.pos[0], f.pos[1] + 7 + this.rand() * 5, f.pos[2]],
        colour: FIREWORK_COLOURS[i % FIREWORK_COLOURS.length],
      });
    }
  }

  /** Burst any fireworks that are due. */
  stepFireworks() {
    for (let i = this.fireworks.length - 1; i >= 0; i--) {
      const fw = this.fireworks[i];
      if (fw.at > this.time) continue;
      this.fireworks.splice(i, 1);
      const r = this.rand;
      const [x, y, z] = fw.pos;
      for (let k = 0; k < 70; k++) {
        // Even spread over a sphere.
        const u = r() * 2 - 1;
        const a = r() * Math.PI * 2;
        const s = Math.sqrt(1 - u * u);
        const v = 13 + r() * 4;
        this.particles.spawn('firework', x, y, z, Math.cos(a) * s * v, u * v + 1.5, Math.sin(a) * s * v, 0.7, 1.1 + r() * 0.5, 0, k % 5 ? fw.colour : [1, 1, 1]);
      }
      this.flash = Math.max(this.flash, 0.08);
      this.onFirework?.();
    }
  }

  confetti(pos, y, n) {
    const r = this.rand;
    const colours = [
      [1, 0.3, 0.37],
      [1, 0.82, 0.25],
      [0.18, 0.77, 0.71],
      [0.3, 0.55, 1],
      [0.62, 0.4, 1],
    ];
    for (let i = 0; i < n; i++) {
      this.particles.spawn('confetti', pos[0] + (r() - 0.5) * 3, y + r() * 1.5, pos[2] + (r() - 0.5) * 3, (r() - 0.5) * 7, 3 + r() * 5, (r() - 0.5) * 7, 0.09 + r() * 0.05, 1.4 + r() * 0.6, 0, colours[i % colours.length]);
    }
  }

  /** Interpolated (z, x) for a sim body with prevZ/prevX. */
  lerpZ(prev, cur, alpha) {
    const L = this.track.length;
    let d = cur - prev;
    if (d > L / 2) d -= L;
    else if (d < -L / 2) d += L;
    return wrap(prev + d * alpha, L);
  }

  render(session, alpha, dt) {
    if (this.lost) return;
    this.origin.fill(0); // tracks are small: draw in world coordinates
    const gl = this.gl;
    const T = this.track;
    const p = session.player;
    const h = session.car.handling;
    const mpu = T.metresPerUnit;
    this.time += dt;
    const fx = !this.reduceEffects;

    const rescue = this.run?.mode === 'rescue' ? this.run : null;
    if (rescue) this.rescue ||= new RescueScene(this);
    this.player.siren = this.time < this.sirenUntil || rescue?.phase === 'racing';

    // --- Player transform ----------------------------------------------
    const pz = this.lerpZ(p.prevZ, p.z, alpha);
    const px = lerp(p.prevX, p.x, alpha);
    const f = T.frame(pz, px, this.frame, p.route);
    this.groundCar(f, px);
    // Ground point (for the contact shadow) before lifting into the air.
    const gp = this.groundPos || (this.groundPos = [0, 0, 0]);
    gp[0] = f.pos[0];
    gp[1] = f.pos[1];
    gp[2] = f.pos[2];
    const air = lerp(p.prevAir ?? p.air, p.air, alpha);
    if (air > 0) for (let k = 0; k < 3; k++) f.pos[k] += f.U[k] * air;
    this.playerAir = air;
    const speedM = p.speed * mpu;
    const sp = p.speed / h.maxSpeed;
    const seg = T.segAt(pz, p.route);
    const latM = (p.latVel - seg.curve * sp * Math.abs(sp) * h.centrifugal * (1 - (seg.bankAssist || 0))) * T.roadHalfWidthM;
    const slip = clamp(Math.atan2(latM, Math.max(4, Math.abs(speedM))), -0.45, 0.45) * Math.sign(p.speed || 1) + p.steer * 0.05 + p.driftAngle;
    let pitch = 0;
    if (p.airborne) pitch = clamp(Math.atan2(p.vy, Math.max(5, Math.abs(speedM))) * 0.6, -0.3, 0.35);
    else if (p.rampPitch) pitch = p.rampPitch;
    const carM = this.model;
    mat4.fromBasis(carM, f.R, f.U, [-f.T[0], -f.T[1], -f.T[2]], f.pos);
    mat4.rotateY(carM, carM, -slip);
    const pan = this.player.anchors;
    if (pan.bike) {
      // Motorbikes lean into turns (more at speed) and pop a wheelie on nitro.
      const target = p.airborne ? 0 : -clamp(p.steer * 0.62 * Math.min(1, Math.abs(sp) * 1.6) + slip * 0.6, -0.6, 0.6);
      this.bikeLean = (this.bikeLean || 0) + (target - (this.bikeLean || 0)) * Math.min(1, dt * 7);
      mat4.rotateZ(carM, carM, this.bikeLean);
      mat4.rotateX(carM, carM, pitch);
      const wheelie = p.airborne ? 0 : this.nitroFx * 0.3;
      if (wheelie > 0.001) {
        const rz = pan.rearWheels[0][2];
        mat4.translate(carM, carM, 0, 0, rz);
        mat4.rotateX(carM, carM, wheelie);
        mat4.translate(carM, carM, 0, 0, -rz);
      }
    } else if (pitch) mat4.rotateX(carM, carM, pitch);
    // Air tricks: spin (yaw) and barrel roll about the middle of the body.
    const roll = p.roll + p.rampRoll;
    if (p.spin || roll) {
      const cy = this.player.anchors.height * 0.45;
      mat4.translate(carM, carM, 0, cy, 0);
      mat4.rotateY(carM, carM, -p.spin);
      mat4.rotateZ(carM, carM, -roll);
      mat4.translate(carM, carM, 0, -cy, 0);
    }
    this.wheelSpin += speedM * dt; // metres rolled
    const soft = clamp(pan.height * 0.75, 0.7, 2);
    this.playerSprings.step(dt, speedM, pan.bike ? 0 : p.steer * Math.min(1, Math.abs(sp) * 1.4) + (p.sliding ? Math.sign(p.steer) * 0.4 : 0), p.offroad ? 1 : 0.06, p.airborne, this.rand, soft);

    // --- Camera --------------------------------------------------------
    const flatT = normalize([f.T[0], 0, f.T[2]]);
    if (!this.camDir) this.camDir = flatT.slice();
    const k = 1 - Math.exp(-dt * 4.5);
    this.camDir[0] += (flatT[0] - this.camDir[0]) * k;
    this.camDir[2] += (flatT[2] - this.camDir[2]) * k;
    const cd = normalize(this.camDir);
    this.camDir = cd;
    this.nitroFx += ((p.nitro ? 1 : 0) - this.nitroFx) * Math.min(1, dt * 5);
    const portrait = this.portrait;
    // Bigger vehicles pull the camera back and up.
    const cs = this.carDef.camera || 1;
    const dist = (portrait ? 7.8 : 6.4) * cs + this.nitroFx * 0.8;
    // Tall vehicles (trucks, monster trucks) need the eye above their roof
    // so the road ahead stays visible.
    const tall = Math.max(0, this.player.anchors.height - 1.3);
    const height = Math.max((portrait ? 3.9 : 2.45) * (0.4 + 0.6 * cs), this.player.anchors.height + (portrait ? 2.2 : 1.3));
    const eye = this.eye;
    eye[0] = f.pos[0] - cd[0] * dist;
    // Let the car rise in frame a little when it jumps.
    eye[1] = f.pos[1] - air * 0.35 + height + Math.max(0, -f.T[1]) * dist * 0.5;
    eye[2] = f.pos[2] - cd[2] * dist;
    const ground = this.terrain.sampler.height(eye[0], eye[2]);
    if (!seg.tunnel && eye[1] < ground + 1.2) eye[1] = ground + 1.2;
    const tgt = this.target;
    // Portrait looks further down so the horizon sits high and the car
    // clears the touch controls.
    const ahead = portrait ? 2 : 4;
    tgt[0] = f.pos[0] + cd[0] * ahead;
    tgt[1] = f.pos[1] + (portrait ? 0.35 : 1.15) + tall * 0.75 + f.T[1] * ahead;
    tgt[2] = f.pos[2] + cd[2] * ahead;
    this.jobView(rescue, f, dt);
    if (this.shake > 0.01) {
      const s = this.shake;
      eye[0] += (this.rand() - 0.5) * s;
      eye[1] += (this.rand() - 0.5) * s;
      this.shake *= Math.pow(0.015, dt);
    }
    if (fx && Math.abs(sp) > 0.7) eye[1] += (this.rand() - 0.5) * 0.02 * Math.abs(sp);

    // Development hook: a fixed camera for inspection screenshots.
    if (this.debugCamera) {
      eye.splice(0, 3, ...this.debugCamera.eye);
      tgt.splice(0, 3, ...this.debugCamera.target);
    }
    const aspect = this.W / this.H;
    let vfov = portrait ? 2 * Math.atan(Math.tan(33 * DEG) / aspect) : 58 * DEG;
    this.superFx += ((p.super ? 1 : 0) - this.superFx) * Math.min(1, dt * 4);
    vfov = Math.min(vfov, 96 * DEG) + (this.nitroFx + this.superFx * 0.6) * (fx ? 9 : 4) * DEG;
    mat4.perspective(this.proj, vfov, aspect, 0.3, 4500);
    mat4.lookAt(this.view, eye, tgt, [0, 1, 0]);
    mat4.multiply(this.viewProj, this.proj, this.view);
    this.updatePlanes();
    const v = this.view;
    this.camRight[0] = v[0];
    this.camRight[1] = v[4];
    this.camRight[2] = v[8];
    this.camUp[0] = v[1];
    this.camUp[1] = v[5];
    this.camUp[2] = v[9];
    this.camFwd[0] = -v[2];
    this.camFwd[1] = -v[6];
    this.camFwd[2] = -v[10];

    // --- Gather cars ------------------------------------------------------
    const pal = duskOf(this.stormNow(session.time), this.dusk, (this.duskPal ||= {}));
    const fogFar = pal.fogFar * this.quality.fogScale;
    const inTunnel = seg.tunnel;
    this.shadows.length = 0;
    this.carDrawCount = 0;
    for (const c of session.traffic) {
      const cz = this.lerpZ(c.prevZ, c.z, alpha);
      const tf = T.frame(cz, c.x, this.frame2);
      if (!this.near(tf.pos, fogFar)) continue;
      if (c.ghost > 0 && blinkOff(session.time)) continue;
      const d = this.carDraws[this.carDrawCount++];
      d.meshes = this.trafficMesh(c.paint);
      mat4.fromBasis(d.m, tf.R, tf.U, [-tf.T[0], -tf.T[1], -tf.T[2]], tf.pos);
      // Bumped by Super Nitro: hop and spin a full turn, then carry on.
      const kt = session.time - (c.knockTime ?? -10);
      if (kt < 0.9) {
        const u = kt / 0.9;
        mat4.translate(d.m, d.m, 0, Math.sin(Math.PI * u) * 0.7, 0);
        mat4.rotateY(d.m, d.m, (c.knockDir || 1) * Math.PI * 2 * (1 - (1 - u) * (1 - u)));
      }
      if (c.wreck > 0) {
        mat4.translate(d.m, d.m, 0, c.air + 0.65, 0);
        mat4.rotateY(d.m, d.m, -c.spin);
        mat4.rotateZ(d.m, d.m, -c.roll);
        mat4.translate(d.m, d.m, 0, -0.65, 0);
        this.wreckSmoke(tf, c, dt);
      }
      d.body.set(d.m);
      d.spin = this.time * c.speed * mpu;
      d.droop = 0;
      d.far = this.farAway(tf.pos);
      d.steer = 0;
      d.brake = false;
      if (!this.shadowsOn) this.addShadow(tf, 1.3, 2.8);
    }
    this.simTime = session.time;
    session.racers.forEach((r, i) => {
      const meshes = this.racerMeshes?.[i];
      if (!meshes || this.carDrawCount >= this.carDraws.length - 1) return;
      const rf = this.frame2;
      const d = this.carDraws[this.carDrawCount];
      const rair = this.racerMatrix(r.p, alpha, meshes.anchors, d.m, rf);
      if (!this.near(rf.pos, fogFar)) return;
      if (r.hidden || (r.p.ghost > 0 && blinkOff(session.time))) return;
      if (this.eyeInside(rf, meshes.anchors)) return;
      if (r.p.wreck > 0) this.wreckSmoke(rf, r.p, dt);
      this.carDrawCount++;
      const rs = r.p.speed * mpu;
      meshes.spin += rs * dt;
      meshes.springs.step(dt, rs, meshes.anchors.bike ? 0 : r.p.steer * Math.min(1, rs / 25), r.p.offroad ? 1 : 0.06, r.p.airborne, this.rand, clamp(meshes.anchors.height * 0.75, 0.7, 2));
      this.springBody(d.body, d.m, meshes.springs, meshes.anchors);
      d.droop = r.p.airborne ? 0.05 : 0;
      d.far = this.farAway(rf.pos);
      d.meshes = meshes;
      d.spin = meshes.spin;
      d.steer = r.p.steer * meshes.anchors.maxSteer;
      d.brake = r.p.braking;
      this.queueTrailer(meshes, d);
      if (!this.shadowsOn || rair > 0) {
        const lift = rf.pos;
        for (let k = 0; k < 3; k++) lift[k] -= rf.U[k] * rair;
        this.addShadow(rf, meshes.anchors.halfWidth * 1.2, meshes.anchors.length * 0.55, (this.shadowsOn ? 0.3 : 0.55) / (1 + rair * 0.6));
      }
      // Nitro flames for AI too.
      if (r.p.nitro && this.near(rf.pos, 120)) {
        for (const e of meshes.anchors.exhausts) {
          transformPoint(this.p3, d.m, e);
          this.particles.spawn('flameCore', this.p3[0], this.p3[1], this.p3[2], rf.T[0] * r.p.speed * mpu, 0, rf.T[2] * r.p.speed * mpu, 0.22, Math.max(0.07, dt * 1.5), 0);
        }
      }
    });
    const pa = this.player.anchors;
    const pd = this.carDraws[this.carDrawCount++];
    pd.meshes = this.player;
    pd.m.set(carM);
    this.springBody(pd.body, carM, this.playerSprings, pa);
    pd.droop = p.airborne ? 0.05 : 0;
    pd.far = false;
    pd.spin = this.wheelSpin;
    pd.steer = p.steer * this.player.anchors.maxSteer;
    pd.brake = p.braking || p.speed < -10;
    this.queueTrailer(this.player, pd);
    // A soft contact shadow under every car, darker when real shadows are off.
    const shadowFade = 1 / (1 + air * 0.6);
    const sf = this.shadowFrame || (this.shadowFrame = makeFrame());
    sf.R = f.R;
    sf.T = f.T;
    sf.U = f.U;
    sf.pos = gp;
    this.addShadow(sf, pa.halfWidth * 1.25, pa.length * 0.58, (this.shadowsOn ? 0.3 : 0.55) * shadowFade);

    // --- Shadow pass -------------------------------------------------------
    this.shadowsOn = false;
    const sm = this.quality.shadow && !this.reduceShadows ? this.getShadowMap(this.quality.shadow) : null;
    if (sm) {
      this.renderShadowMap(sm, f.pos, cd);
      this.shadowsOn = true;
    }

    // --- Main pass ---------------------------------------------------------
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.W, this.H);
    const { fog } = pal;
    gl.clearColor(fog[0], fog[1], fog[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.BLEND);

    this.field.gather(fogFar);
    this.drawSky(pal);
    this.beginLit(eye, sm, pal);
    const U = this.lit.uniforms;

    // Distant mountains use a long fog so they read as haze.
    gl.uniform4f(U.uFog, 700 * (1 - pal.storm), 3800 - 3000 * pal.storm, 0, 0);
    gl.uniform1f(U.uShadowOn, 0);
    mat4.identity(this.tmp);
    this.drawLit(this.mountains, this.tmp);
    gl.uniform1f(U.uShadowOn, this.shadowsOn ? 1 : 0);

    this.setFog(pal.fogNear * this.quality.fogScale, fogFar);
    if (this.grid[3]) gl.uniform4fv(U.uGrid, this.grid);
    for (const m of this.terrainTiles) if (this.visible(m, fogFar)) this.drawLit(m, this.tmp);
    if (this.grid[3]) gl.uniform4fv(U.uGrid, NO_GRID);
    gl.uniform1f(U.uWater, this.env.lava ? 2 : this.env.ice ? 0 : 1);
    this.drawLit(this.water, this.tmp);
    gl.uniform1f(U.uWater, 0);
    for (const m of this.chunks) if (this.visible(m, fogFar)) this.drawLit(m, this.tmp);

    for (const a of this.animated) {
      mat4.rotateZ(this.tmp, a.matrix, this.time * a.speed);
      this.drawLit(this.sails, this.tmp);
    }
    this.field.draw();
    this.drawCars();
    this.drawPickups(session, fogFar);
    if (this.field.pack) this.drawWorldThings(session, fogFar, dt);
    this.drawAnimals(session, fogFar);
    this.drawRunMarks(session, fogFar);
    if (rescue) this.rescue.draw(rescue, session, fogFar, dt, carM);
    this.drawGhost(fogFar);

    // --- Particles, clouds & contact shadows ---------------------------------
    this.emitPlayerFx(session, f, carM, speedM, sp, dt, inTunnel);
    this.stepFireworks();
    this.particles.update(dt);
    const falling = (this.falling ||= []);
    falling.length = 0;
    if (!inTunnel) {
      if (this.stormFx && pal.storm > 0.02) {
        this.stormFx.strength = pal.storm;
        falling.push(this.stormFx);
      }
      if (this.weather) falling.push(this.weather);
      for (const w of falling) w.update(dt, eye);
    }
    this.particles.build(this.camRight, this.camUp, this.shadows, this.quality.clouds ? this.cloudBillboards() : null, falling, this.collectGlows(session, f));
    this.drawFx();

    this.drawOverlay(dt);
  }

  /** This frame's palette: a passing storm thickens and tints the haze. */
  stormNow(time) {
    const { pal, stormPal: out, env } = this;
    const k = out ? stormAt(env.storm, time) : 0;
    pal.storm = 0;
    if (!k) return pal;
    const { haze } = STORMS[env.storm.kind];
    out.storm = k;
    out.fogNear = pal.fogNear * (1 - 0.85 * k * haze);
    out.fogFar = pal.fogFar * (1 - k * haze);
    out.sun = pal.sun.map((c) => c * (1 - 0.4 * k));
    out.skyTop = pal.skyTop.map((c, i) => c + (pal.fog[i] - c) * 0.7 * k);
    out.skyHorizon = pal.skyHorizon.map((c, i) => c + (pal.fog[i] - c) * 0.9 * k);
    return out;
  }

  /**
   * The start gate, hazards and hidden tokens of a world: single props that
   * move, so each gets its own matrix.
   */
  drawWorldThings(session, fogFar, dt) {
    const T = this.track;
    const F = this.field;
    const fr = this.frame2;
    const m = this.tmp;
    const up = [0, 1, 0];
    const gate = F.mesh('gate');
    if (gate) {
      const s = T.segments[T.def.gantryAt ?? 4];
      if (this.near(s.pos, fogFar)) {
        const l = Math.hypot(s.T[0], s.T[2]) || 1;
        mat4.fromBasis(m, s.flatR, up, [-s.T[0] / l, 0, -s.T[2] / l], s.pos);
        this.drawLit(gate, m);
      }
    }
    const reach = Math.min(fogFar, 260);
    const now = session.time;
    const r = this.rand;
    for (const h of T.hazards) {
      const q = hazardPose(h, now);
      T.frame(h.z, q.x, fr);
      if (!this.near(fr.pos, reach)) continue;
      const name = HAZARD_MODELS[h.model] || h.model;
      const pulsing = q.power < 1 || h.kind === 'gate' || h.kind === 'zap';
      const solid = F.mesh(name, pulsing ? 'solid' : '');
      if (Math.abs(q.x) > 1.1) this.groundCar(fr, q.x);
      mat4.fromBasis(m, fr.R, fr.U, [-fr.T[0], -fr.T[1], -fr.T[2]], fr.pos);
      mat4.translate(m, m, 0, q.y, 0);
      if (q.yaw) mat4.rotateY(m, m, q.yaw);
      if (q.roll) {
        const c = h.kind === 'crane' ? 11 : solid ? solid.center[1] : 1;
        mat4.translate(m, m, 0, c, 0);
        mat4.rotateZ(m, m, q.roll);
        mat4.translate(m, m, 0, -c, 0);
      }
      if (h.kind === 'bounce') mat4.scale(m, m, 1 + Math.sin(this.time * 6) * 0.03);
      if (solid) this.drawLit(solid, m);
      if (pulsing && (q.power > 0 || (q.warn && Math.sin(this.time * 40) > 0))) {
        const beams = F.mesh(name, 'glow');
        if (beams) this.drawLit(beams, m);
      }
      if (q.on || q.warn) this.hazardFx(h, q, fr, dt, r);
      if (!this.shadowsOn && Math.abs(q.x) < 1.6 && !q.power) this.addShadow(fr, 1.6, 1.6, 0.45);
    }
    const token = F.mesh('token');
    if (token) {
      for (const t of session.fun.tokens) {
        if (t.taken) continue;
        T.frame(t.z, t.x, fr, t.route || 0);
        if (!this.near(fr.pos, reach)) continue;
        const h = t.h + Math.sin(this.time * 2.4 + t.x * 9) * 0.15;
        mat4.identity(m);
        mat4.translate(m, m, fr.pos[0] + fr.U[0] * h, fr.pos[1] + fr.U[1] * h, fr.pos[2] + fr.U[2] * h);
        mat4.rotateY(m, m, this.time * 1.9);
        this.drawLit(token, m);
        if (r() < 14 * dt) this.particles.spawn('sparkle', fr.pos[0] + (r() - 0.5) * 2, fr.pos[1] + h + (r() - 0.5) * 2, fr.pos[2] + (r() - 0.5) * 2, 0, 0.8, 0, 0.13, 0.7);
      }
    }
  }

  /** Steam, lava and dust from hazards. */
  hazardFx(h, q, fr, dt, r) {
    if (!this.near(fr.pos, 130)) return;
    const [x, y, z] = fr.pos;
    const n = (rate) => Math.floor(rate * dt * this.particles.quality + r());
    if (h.kind === 'geyser') {
      const k = q.on ? 1 : 0.15;
      for (let i = n(60 * k); i > 0; i--) this.particles.spawn('steam', x + (r() - 0.5), y + 0.3, z + (r() - 0.5), (r() - 0.5) * 2.4, (11 + r() * 5) * k, (r() - 0.5) * 2.4, 0.5, 0.9, 1.9);
      if (q.on) for (let i = n(30); i > 0; i--) this.particles.spawn('splash', x, y + 0.5, z, (r() - 0.5) * 5, 8 + r() * 5, (r() - 0.5) * 5, 0.2, 0.9);
    } else if (h.kind === 'lavaspout') {
      const k = q.on ? 1 : 0.12;
      for (let i = n(70 * k); i > 0; i--) this.particles.spawn('lava', x + (r() - 0.5) * 0.8, y + 0.4, z + (r() - 0.5) * 0.8, (r() - 0.5) * 4, 7 + r() * 6 * k, (r() - 0.5) * 4, 0.3 + r() * 0.25, 1, -0.2);
      if (q.on) for (let i = n(12); i > 0; i--) this.particles.spawn('smog', x, y + 2.5, z, (r() - 0.5) * 2, 3, (r() - 0.5) * 2, 0.7, 1.1, 1.4);
    } else if (h.kind === 'boulder' || h.kind === 'tumbleweed') {
      if (r() < 18 * dt) this.particles.spawn('dust', x, y + 0.2, z, (r() - 0.5) * 2, 1 + r(), (r() - 0.5) * 2, 0.4, 0.7, 1, this.dustColour());
    } else if ((h.kind === 'press' || h.kind === 'icicle') && q.on && q.y < 0.2 && !h.down) {
      h.down = true;
      for (let i = 0; i < 12; i++) {
        const a = r() * 6.28;
        this.particles.spawn('dust', x + Math.cos(a), y + 0.2, z + Math.sin(a), Math.cos(a) * 5, 1 + r(), Math.sin(a) * 5, 0.35, 0.6, 0.9, this.dustColour());
      }
    }
    if (q.y > 1) h.down = false;
  }

  /** Dust takes the colour of the ground. */
  dustColour() {
    return (this.dustCol ||= hexToRgb(this.track.palette.shoulder).map((c) => 0.25 + c * 0.7));
  }

  /** Full-screen sky gradient (with sun unless the palette hides it). */
  drawSky(pal) {
    const gl = this.gl;
    mat4.invert(this.invViewProj, this.viewProj);
    gl.useProgram(this.sky.program);
    this.useAttribs(1);
    const SU = this.sky.uniforms;
    gl.uniformMatrix4fv(SU.uInvViewProj, false, this.invViewProj);
    gl.uniform3fv(SU.uSkyTop, pal.skyTop);
    gl.uniform3fv(SU.uSkyHorizon, pal.skyHorizon);
    gl.uniform3fv(SU.uFogColor, pal.fog);
    gl.uniform3fv(SU.uSunDir, pal.sunDir);
    gl.uniform3fv(SU.uSunColor, pal.skySun || pal.sun);
    gl.uniform1f(SU.uStars, pal.stars || 0);
    gl.uniform1f(SU.uMode, pal.mode || 0);
    gl.uniform1f(SU.uTime, this.time);
    gl.depthMask(false);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.skyTri);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthMask(true);
  }

  /** Start the lit passes: remember this frame's lighting and bind `lit`. */
  beginLit(eye, sm, pal) {
    this.litFrame = { eye, sm, pal, id: (this.litFrame?.id || 0) + 1 };
    this.fogRange = this.fogRange || [100, 400];
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.detailTex);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, sm ? sm.tex : this.detailTex);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this.mudTexture() || this.detailTex);
    gl.activeTexture(gl.TEXTURE0);
    this.useLit(this.lit);
  }

  /** The player's mud as a texture (bound to the active unit), or null while clean. */
  mudTexture() {
    if (!(this.mudLevel > 0)) return null;
    const gl = this.gl;
    this.mud ||= new MudMap();
    if (!this.mudTex) {
      this.mudTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.mudTex);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    }
    if (this.mud.dirty) {
      gl.bindTexture(gl.TEXTURE_2D, this.mudTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE_ALPHA, MUD_SIZE, MUD_SIZE, 0, gl.LUMINANCE_ALPHA, gl.UNSIGNED_BYTE, this.mud.data);
      this.mud.dirty = false;
    }
    return this.mudTex;
  }

  /** Mud on a vehicle: only the player's own (and its trailer) ever has any. */
  mudOf(M) {
    if (!(this.mudLevel > 0)) return CLEAN;
    const u = (this.mudU ||= [0, 0, 0]);
    if (M !== this.player && M !== this.player.trailer) return CLEAN;
    // A trailer can't be reached: it gets clean along with the rest.
    u[0] = M === this.player ? this.mudLevel : this.mudLevel * (this.mudLeft ?? 1);
    u[1] = 1;
    u[2] = M === this.player ? 1 : 0;
    return u;
  }

  /** Distances (m) over which things fade into the haze. */
  setFog(near, far) {
    this.fogRange[0] = near;
    this.fogRange[1] = far;
    this.litFrame.fogId = (this.litFrame.fogId || 0) + 1;
    this.applyFog(this.cur);
  }

  applyFog(prog) {
    const pal = this.litFrame.pal;
    this.gl.uniform4f(prog.uniforms.uFog, this.fogRange[0], this.fogRange[1], pal.mist ? pal.mist[0] : 0, pal.mist ? pal.mist[1] : 0);
    prog.fogId = this.litFrame.fogId;
  }

  /** Switch between the lit shader variants; sets frame uniforms on first use. */
  useLit(prog) {
    const gl = this.gl;
    const U = prog.uniforms;
    const F = this.litFrame;
    gl.useProgram(prog.program);
    this.cur = prog;
    this.useAttribs(prog.attribCount);
    if (prog.frameId === F.id) {
      if (prog.fogId !== F.fogId) this.applyFog(prog);
      return;
    }
    prog.frameId = F.id;
    const { eye, sm, pal } = F;
    gl.uniformMatrix4fv(U.uViewProj, false, this.viewProj);
    gl.uniformMatrix4fv(U.uLightVP, false, this.lightVP);
    gl.uniform3fv(U.uCamPos, eye);
    gl.uniform3fv(U.uSunDir, pal.sunDir);
    gl.uniform3fv(U.uSunDirV, pal.sunDir);
    gl.uniform3fv(U.uSunColor, pal.sun);
    gl.uniform3fv(U.uSkyAmb, pal.skyAmb);
    gl.uniform3fv(U.uGroundAmb, pal.groundAmb);
    gl.uniform3fv(U.uFogColor, pal.fog);
    gl.uniform3fv(U.uSkyTop, pal.skyTop);
    gl.uniform3fv(U.uSkyHorizon, pal.skyHorizon);
    gl.uniform3fv(U.uGroundRefl, pal.groundRefl);
    gl.uniform3fv(U.uGlowRefl, pal.glowRefl || BLACK);
    gl.uniform3f(U.uTint, 1, 1, 1);
    gl.uniform1f(U.uTime, this.time);
    gl.uniform1f(U.uWater, 0);
    if (U.uGrid) gl.uniform4fv(U.uGrid, NO_GRID);
    if (U.uWet) gl.uniform1f(U.uWet, pal.wet || 0);
    if (U.uFrost) gl.uniform1f(U.uFrost, 0);
    gl.uniform1f(U.uShadowOn, this.shadowsOn ? 1 : 0);
    gl.uniform1f(U.uShadowTexel, sm ? 1 / sm.size : 0);
    gl.uniform1f(U.uShadowSoft, this.quality.shadowSoft || 0);
    gl.uniform1i(U.uDetail, 1);
    gl.uniform1i(U.uShadowMap, 2);
    if (U.uMudMap) gl.uniform1i(U.uMudMap, 3);
    if (U.uWind) {
      const w = pal.wind || CALM;
      gl.uniform4f(U.uWind, w[0], w[1], w[2], this.time);
    }
    this.applyFog(prog);
  }

  /** Would this car fill the picture from inside? (A tall one behind on the grid.) */
  eyeInside(frame, anchors) {
    const { pos, T, R } = frame;
    const x = this.eye[0] - pos[0];
    const z = this.eye[2] - pos[2];
    return this.eye[1] - pos[1] < anchors.height + 0.4 && Math.abs(x * T[0] + z * T[2]) < anchors.length / 2 + 0.5 && Math.abs(x * R[0] + z * R[2]) < anchors.halfWidth + 0.4;
  }

  /**
   * Garage showroom: the player's vehicle on a turntable in a studio.
   * @param yaw  turntable angle (radians)
   * @param view {shiftX, shiftY} where the vehicle sits on screen (NDC offset)
   */
  renderGarage(dt, yaw, view = {}) {
    if (this.lost) return;
    this.origin.fill(0);
    const gl = this.gl;
    this.time += dt;
    if (!this.studio) this.studio = this.buildStudio();
    const pal = this.studioLight(this.studio.pal, (this.studioPal ||= {}));
    const a = this.player.anchors;
    const tr = this.player.trailer;
    const size = Math.max(a.length + (tr ? tr.length * 0.9 : 0), a.halfWidth * 2.2, a.height * 1.5);

    // Vehicle on the turntable (centred on its wheelbase; with a trailer,
    // the pair is centred).
    const carM = this.model;
    mat4.identity(carM);
    mat4.rotateY(carM, carM, yaw);
    if (tr) mat4.translate(carM, carM, 0, 0, -(tr.hitch[1] + tr.length) * 0.45);
    this.wheelSpin = 0;

    // Fixed camera, slightly above; the vehicle turns.
    const eye = this.eye;
    const tgt = this.target;
    const d = 2.4 + size * (this.portrait ? 1.1 : 1.2);
    eye[0] = 0;
    eye[1] = a.height * 0.45 + d * 0.3;
    eye[2] = d;
    tgt[0] = 0;
    tgt[1] = a.height * 0.38;
    tgt[2] = 0;
    const aspect = this.W / this.H;
    const vfov = this.portrait ? 2 * Math.atan(Math.tan(30 * DEG) / aspect) * 0.95 : 42 * DEG;
    mat4.perspective(this.proj, vfov, aspect, 0.3, 400);
    this.proj[8] = -(view.shiftX || 0);
    this.proj[9] = -(view.shiftY || 0);
    mat4.lookAt(this.view, eye, tgt, [0, 1, 0]);
    mat4.multiply(this.viewProj, this.proj, this.view);
    this.updatePlanes();
    const v = this.view;
    this.camRight[0] = v[0];
    this.camRight[1] = v[4];
    this.camRight[2] = v[8];
    this.camUp[0] = v[1];
    this.camUp[1] = v[5];
    this.camUp[2] = v[9];

    const pd = this.carDraws[0];
    pd.meshes = this.player;
    pd.m.set(carM);
    this.playerSprings.reset();
    this.springBody(pd.body, carM, this.playerSprings, a);
    if (this.asleep) this.breathe(pd.body, dt);
    pd.droop = 0;
    pd.far = false;
    pd.spin = 0;
    pd.steer = Math.min(0.25, this.player.anchors.maxSteer);
    pd.brake = false;
    this.carDrawCount = 1;
    if (tr) {
      const td = this.carDraws[this.carDrawCount++];
      td.meshes = tr;
      this.towMatrix(tr, carM, td.m, true);
      td.body.set(td.m);
      td.droop = 0;
      td.far = false;
      td.spin = 0;
      td.steer = 0;
      td.brake = false;
    }

    this.shadowsOn = false;
    const sm = this.quality.shadow && !this.reduceShadows ? this.getShadowMap(this.quality.shadow) : null;
    if (sm) {
      this.renderShadowMap(sm, [0, 0, 0], [0, 0, 0], false, Math.max(6, size * 0.9), pal.sunDir);
      this.shadowsOn = true;
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.W, this.H);
    gl.clearColor(pal.fog[0], pal.fog[1], pal.fog[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.BLEND);
    this.drawSky(this.studioLight(this.studio.hall, (this.hallPal ||= {}), true));
    this.beginLit(eye, sm, pal);
    this.setFog(d * 1.05, d * 3.4);
    mat4.identity(this.tmp);
    mat4.scale(this.tmp, this.tmp, (size * 0.62) / 3.6);
    this.drawLit(this.studio.floor, this.tmp);
    mat4.rotateY(this.tmp, this.tmp, yaw);
    this.drawLit(this.studio.table, this.tmp);
    this.drawCars();
    if (this.asleep) this.drawSleeper(pd.body);

    // Soft contact shadow (the only shadow on Low quality).
    this.shadows.length = 0;
    const c = Math.cos(yaw);
    const sn = Math.sin(yaw);
    this.shadows.push({
      x: 0,
      y: 0.02,
      z: 0,
      rx: [c * a.halfWidth * 1.25, 0, -sn * a.halfWidth * 1.25],
      rz: [-sn * a.length * 0.6, 0, -c * a.length * 0.6],
      alpha: this.shadowsOn ? 0.3 : 0.5,
    });
    this.trailCount = 0;
    this.particles.update(dt);
    const nc = this.neonNow(a);
    const glow = nc
      ? [{ x: 0, y: 0.03, z: 0, rx: [c * a.halfWidth * 1.7, 0, -sn * a.halfWidth * 1.7], rz: [-sn * a.length * 0.62, 0, -c * a.length * 0.62], r: nc[0], g: nc[1], b: nc[2], a: 0.85 }]
      : null;
    this.particles.build(this.camRight, this.camUp, this.shadows, null, null, glow);
    this.drawFx();
    this.flash = 0;
    this.nitroFx = 0;
    this.drawOverlay(dt);
  }

  /** The showroom at bedtime: the lights go down and the roof opens to the stars. */
  studioLight(pal, out, sky = false) {
    const k = this.dusk;
    if (!k) return pal;
    Object.assign(out, pal);
    const to = (key, c, w = k) => (out[key] = pal[key].map((v, i) => v + (c[i] - v) * w));
    to('sun', [0.5, 0.56, 0.78]);
    to('skyAmb', [0.2, 0.24, 0.4]);
    to('groundAmb', [0.09, 0.1, 0.16]);
    to('fog', [0.05, 0.07, 0.17]);
    to('skyTop', sky ? [0.014, 0.024, 0.085] : [0.16, 0.2, 0.4]);
    to('skyHorizon', sky ? [0.09, 0.13, 0.32] : [0.1, 0.13, 0.26]);
    if (sky) out.stars = k;
    return out;
  }

  /** A sleeping vehicle breathes slowly; poked, it stirs for a moment. */
  breathe(body, dt) {
    const N = (this.nap ||= { poke: 0 });
    N.poke = Math.max(0, N.poke - dt * 1.1);
    const s = Math.sin(this.time * 1.5);
    mat4.translate(body, body, 0, 0.012 + s * 0.012 + Math.sin(N.poke * Math.PI) * 0.05, 0);
    mat4.rotateZ(body, body, Math.sin(this.time * 1.5 - 0.6) * 0.008 + Math.sin(this.time * 22) * 0.02 * N.poke);
  }

  /** The nightcap and the closed eyes. */
  drawSleeper(body) {
    const { mounts: at, paint, kit } = this.carDef;
    if (!at) return;
    const S = (this.sleepwear ||= { cap: uploadMesh(this.gl, nightcap()) });
    if (S.colour !== paint.body) {
      if (S.lid) deleteMesh(this.gl, S.lid);
      S.lid = uploadMesh(this.gl, eyelid(hexToRgb(paint.body)));
      S.colour = paint.body;
    }
    const m = this.tmp;
    const half = at.box[3];
    const ride = this.player.anchors.ride || 0;
    if (at.roof && !(kit?.topper && kit.topper !== 'none')) {
      const k = clamp(half * 0.66, 0.3, 0.95);
      mat4.translate(m, body, 0, at.roof[0] + ride - 0.03, at.roof[1]);
      mat4.rotateZ(m, m, Math.sin(this.time * 1.5 - 1) * 0.03);
      mat4.scale(m, m, k);
      this.drawLit(S.cap, m);
    }
    if (at.lamp) {
      const k = clamp(half * 0.52, 0.28, 0.74);
      for (const side of [-1, 1]) {
        mat4.translate(m, body, side * at.lamp[0], at.lamp[1] + ride, at.lamp[2] + 0.02);
        mat4.scale(m, m, k);
        this.drawLit(S.lid, m);
      }
    }
  }

  /** Garage stage: a dark hall with a lit turntable. */
  buildStudio() {
    const ring = (mb, r0, r1, y, col, emissive = 0, n = 64) => {
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI * 2;
        const a1 = ((i + 1) / n) * Math.PI * 2;
        mb.quad([Math.cos(a0) * r0, y, Math.sin(a0) * r0], [Math.cos(a0) * r1, y, Math.sin(a0) * r1], [Math.cos(a1) * r1, y, Math.sin(a1) * r1], [Math.cos(a1) * r0, y, Math.sin(a1) * r0], col, emissive);
      }
    };
    const floor = new MeshBuilder().material(0.25, 0.25);
    ring(floor, 0, 200, -0.03, [0.2, 0.215, 0.25]);
    // Painted bay lines running away behind the stage.
    for (let i = -6; i <= 6; i++) {
      if (!i) continue;
      const x = i * 5.2;
      floor.quad([x - 0.05, -0.02, -40], [x + 0.05, -0.02, -40], [x + 0.05, -0.02, 14], [x - 0.05, -0.02, 14], [0.42, 0.44, 0.5]);
    }
    const table = new MeshBuilder().material(0.7, 0.12);
    ring(table, 0, 3.6, 0, [0.115, 0.125, 0.155]);
    ring(table, 3.6, 3.66, 0.002, [1, 0.8, 0.16], 1);
    ring(table, 3.66, 3.8, 0, [0.07, 0.075, 0.09]);
    // Degree marks round the edge.
    for (let i = 0; i < 48; i++) {
      const t = (i / 48) * Math.PI * 2;
      const [c, sn] = [Math.cos(t), Math.sin(t)];
      const r0 = i % 4 ? 3.4 : 3.22;
      const w = 0.012;
      table.quad([c * r0 - sn * w, 0.003, sn * r0 + c * w], [c * 3.52 - sn * w, 0.003, sn * 3.52 + c * w], [c * 3.52 + sn * w, 0.003, sn * 3.52 - c * w], [c * r0 + sn * w, 0.003, sn * r0 - c * w], [0.4, 0.42, 0.48]);
    }
    const light = {
      sun: [1.12, 1.08, 1.0],
      skySun: [0, 0, 0],
      skyAmb: [0.36, 0.38, 0.44],
      groundAmb: [0.17, 0.17, 0.19],
      groundRefl: [0.1, 0.105, 0.125],
      sunDir: normalize([0.42, 0.85, 0.4]),
    };
    const dark = [0.052, 0.058, 0.075];
    return {
      floor: uploadMesh(this.gl, floor),
      table: uploadMesh(this.gl, table),
      // What paint and glass reflect: bright strip lights over a dark hall.
      pal: { ...light, fog: dark, skyTop: [0.42, 0.45, 0.52], skyHorizon: [0.2, 0.215, 0.26] },
      // What is behind the vehicle.
      hall: { ...light, fog: dark, skyTop: [0.035, 0.04, 0.052], skyHorizon: [0.07, 0.078, 0.1] },
    };
  }

  /** Spinning stars and knock-over cones. */
  drawPickups(session, fogFar) {
    const T = this.track;
    const fun = session.fun;
    const fr = this.frame2;
    const m = this.tmp;
    const reach = Math.min(fogFar, 220);
    for (let i = 0; i < fun.stars.length; i++) {
      const st = fun.stars[i];
      if (st.taken) continue;
      T.frame(st.z, st.x, fr, st.route || 0);
      if (!this.near(fr.pos, reach)) continue;
      const bob = Math.sin(this.time * 3 + i) * 0.12;
      mat4.identity(m);
      mat4.translate(m, m, fr.pos[0] + fr.U[0] * (st.h + bob), fr.pos[1] + fr.U[1] * (st.h + bob), fr.pos[2] + fr.U[2] * (st.h + bob));
      mat4.rotateY(m, m, this.time * 2.5 + i * 0.7);
      mat4.scale(m, m, 1.55);
      this.drawLit(this.starMesh, m);
    }
    const now = session.time;
    for (const c of fun.cones) {
      T.frame(c.z, c.x, fr);
      if (!this.near(fr.pos, reach)) continue;
      mat4.fromBasis(m, fr.R, fr.U, [-fr.T[0], -fr.T[1], -fr.T[2]], fr.pos);
      if (c.hitTime >= 0) {
        // Flung forward and sideways, tumbling, then lying on the road.
        const t = Math.min(now - c.hitTime, 0.62);
        const y = Math.max(0, 5.5 * t - 9 * t * t);
        mat4.translate(m, m, c.kickX * t * 0.6, y + (t >= 0.6 ? 0.22 : 0), -c.kickZ * t);
        mat4.rotateX(m, m, -Math.min(Math.PI / 2, t * 9));
        mat4.rotateZ(m, m, c.kickX * t * 1.5);
      }
      mat4.scale(m, m, 1.5);
      this.drawLit(this.coneMesh, m);
    }
    // Smashable props on the verges.
    for (const o of fun.props) {
      const mesh = o.model ? this.field.mesh(o.model) : this.propMeshes[o.kind];
      if (!mesh) continue;
      T.frame(o.z, o.x, fr, o.route || 0);
      if (!this.near(fr.pos, reach)) continue;
      mat4.fromBasis(m, fr.R, fr.U, [-fr.T[0], -fr.T[1], -fr.T[2]], fr.pos);
      if (o.hitTime >= 0) {
        // Flung forward and sideways, tumbling, then lying on the ground.
        const t = Math.min(now - o.hitTime, 0.9);
        const y = Math.max(0, 6.5 * t - 8 * t * t);
        mat4.translate(m, m, o.kickX * t * 0.6, y + (t >= 0.8 ? 0.15 : 0), -o.kickZ * t);
        mat4.rotateX(m, m, -Math.min(Math.PI / 2, t * 7));
        mat4.rotateZ(m, m, o.spin * t * 0.3);
      }
      if (o.yaw) mat4.rotateY(m, m, o.yaw);
      this.drawLit(mesh, m);
    }
  }

  /**
   * Hidden animals: breathe while waiting, hop when greeted or honked at,
   * and sparkle until this player has found them.
   */
  drawAnimals(session, fogFar) {
    const T = this.track;
    const fun = session.fun;
    const fr = this.frame2;
    const m = this.tmp;
    const reach = Math.min(fogFar, 200);
    const now = session.time;
    const gl = this.gl;
    // At night they glow softly so they can still be spotted.
    const shine = 1 + 1.6 * this.dark;
    if (this.dark) gl.uniform3f(this.lit.uniforms.uTint, shine, shine, shine);
    for (let i = 0; i < fun.animals.length; i++) {
      const a = fun.animals[i];
      const mesh = this.animalMeshes[a.id];
      if (!mesh) continue;
      T.frame(a.z, a.x, fr);
      if (!this.near(fr.pos, reach)) continue;
      const t = now - a.hopTime;
      const hop = t >= 0 && t < 0.7 ? Math.sin((t / 0.7) * Math.PI) * 1.4 : 0;
      const breathe = 1 + Math.sin(this.time * 2.2 + i) * 0.025;
      mat4.fromBasis(m, fr.R, fr.U, [-fr.T[0], -fr.T[1], -fr.T[2]], fr.pos);
      mat4.translate(m, m, 0, hop, 0);
      // Turn a little toward the road so they look at passing cars.
      mat4.rotateY(m, m, -Math.sign(a.x) * 0.5);
      const k = ANIMAL_SIZE[a.id] || 1.5;
      mat4.scale(m, m, k, k * breathe, k);
      this.drawLit(mesh, m);
      this.addShadow(fr, 0.9 / (1 + hop * 0.4), 0.9 / (1 + hop * 0.4), 0.4);
      if (!fun.known.has(a.id) && this.rand() < 0.12) {
        const r = this.rand;
        this.particles.spawn('sparkle', fr.pos[0] + (r() - 0.5) * 2.4, fr.pos[1] + 0.4 + r() * 2.6, fr.pos[2] + (r() - 0.5) * 2.4, 0, 0.8, 0, 0.12, 0.7);
      }
    }
    if (this.dark) gl.uniform3f(this.lit.uniforms.uTint, 1, 1, 1);
  }

  getShadowMap(size) {
    if (!(size in this.shadowMaps)) this.shadowMaps[size] = createShadowMap(this.gl, size);
    return this.shadowMaps[size];
  }

  /** Render depth from the sun into the shadow map around the car. */
  renderShadowMap(sm, carPos, camDir, world = true, range = this.quality.shadowRange, sunDir = this.pal.sunDir) {
    const gl = this.gl;
    const S = range;
    const L = sunDir;
    // Fixed light orientation; the box follows the car, snapped to whole
    // texels so shadow edges don't shimmer as it moves.
    mat4.lookAt(this.lightView, [L[0] * 100, L[1] * 100, L[2] * 100], [0, 0, 0], [0, 1, 0]);
    const c = this.shadowCenter;
    const o = this.origin;
    c[0] = carPos[0] - o[0] + camDir[0] * S * 0.62;
    c[1] = carPos[1] - o[1];
    c[2] = carPos[2] - o[2] + camDir[2] * S * 0.62;
    const v = this.lightView;
    const lx = v[0] * c[0] + v[4] * c[1] + v[8] * c[2] + v[12];
    const ly = v[1] * c[0] + v[5] * c[1] + v[9] * c[2] + v[13];
    const lz = v[2] * c[0] + v[6] * c[1] + v[10] * c[2] + v[14];
    const texel = (2 * S) / sm.size;
    const sx = Math.round(lx / texel) * texel;
    const sy = Math.round(ly / texel) * texel;
    mat4.ortho(this.lightProj, sx - S, sx + S, sy - S, sy + S, -lz - 160, -lz + 160);
    mat4.multiply(this.lightVP, this.lightProj, this.lightView);

    gl.bindFramebuffer(gl.FRAMEBUFFER, sm.fb);
    gl.viewport(0, 0, sm.size, sm.size);
    gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.BLEND);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1.5, 3);
    gl.useProgram(this.depth.program);
    this.useAttribs(1);
    const DU = this.depth.uniforms;
    gl.uniformMatrix4fv(DU.uLightVP, false, this.lightVP);
    const reach = S * 1.6;
    const casts = (mesh) => Math.hypot(mesh.center[0] - o[0] - c[0], mesh.center[2] - o[2] - c[2]) - mesh.radius < reach;
    mat4.identity(this.tmp);
    const draw = (mesh, m) => {
      if (!mesh.count) return;
      gl.uniformMatrix4fv(DU.uModel, false, this.relModel(m));
      bindPositions(gl, mesh);
      drawMesh(gl, mesh);
    };
    if (world) {
      for (const m of this.chunks) if (casts(m)) draw(m, this.tmp);
      for (const m of this.terrainTiles) if (casts(m)) draw(m, this.tmp);
      for (const a of this.animated) {
        mat4.rotateZ(this.wheelM, a.matrix, this.time * a.speed);
        draw(this.sails, this.wheelM);
      }
    }
    for (let i = 0; i < this.carDrawCount; i++) {
      const d = this.carDraws[i];
      const M = d.meshes;
      if (!M.ready) continue;
      draw(M.bodyFar, d.body);
      if (M.extras) draw(M.extras, d.body);
      if (M.arm) draw(M.arm, this.armMatrix(d));
      M.anchors.wheels.forEach((a, k) => {
        mat4.translate(this.wheelM, d.m, a[0], a[1] - d.droop, a[2]);
        draw(M.wheelKinds[M.wheelUse[k]].far, this.wheelM);
      });
    }
    if (world) this.field.drawShadows(c, reach);
    gl.disable(gl.POLYGON_OFFSET_FILL);
  }

  /** Enable exactly attributes 0..n-1 (others must not dangle). */
  useAttribs(n) {
    this.useAttribMask((1 << n) - 1);
  }

  useAttribMask(mask) {
    const gl = this.gl;
    const diff = this.enabledAttribs ^ mask;
    for (let i = 0; diff >> i; i++) {
      if (!((diff >> i) & 1)) continue;
      if ((mask >> i) & 1) gl.enableVertexAttribArray(i);
      else gl.disableVertexAttribArray(i);
    }
    this.enabledAttribs = mask;
  }

  /** Underglow colour right now: steady, breathing or cycling the rainbow. */
  neonNow(anchors) {
    const c = anchors.neon;
    if (!c || anchors.neonMode === 'solid') return c;
    const out = (anchors.neonOut ||= [0, 0, 0]);
    if (anchors.neonMode === 'rainbow') return rainbow(out, this.time);
    const k = 0.62 + 0.38 * Math.sin(this.time * 4);
    for (let i = 0; i < 3; i++) out[i] = c[i] * k;
    return out;
  }

  /** Flash the lamps for a while (the player honked). */
  sirenFor(seconds) {
    this.sirenUntil = this.time + seconds;
  }

  /** How bright the two groups of siren lamps are right now. */
  sirenNow() {
    const out = (this.sirenOut ||= [0, 0]);
    const t = (this.time * 2.2) % 1;
    // Each side flashes twice, then it is the other's turn.
    const flash = (u) => (u < 0.5 && (u % 0.25) < 0.16 ? 1 : 0.12);
    out[0] = flash(t);
    out[1] = flash((t + 0.5) % 1);
    return out;
  }

  /** How far the lights are on: 1 on night maps, and coming on at dusk. */
  get dark() {
    return this.env.night ? 1 : clamp(this.dusk * 2.5 - 0.6, 0, 1);
  }

  /** Light pools: neon underglow (any time) plus night headlights and lamps. */
  collectGlows(session, f) {
    const out = this.dark ? this.nightGlows(session, f) : (this.glowList ||= []);
    if (!this.dark) out.length = 0;
    if (this.run?.mode === 'rescue') this.rescue?.glows(out, this.time);
    if (this.player.siren && this.carDef.siren) this.sirenGlows(f, out);
    const fr = this.frame2;
    const neon = (p, anchors) => {
      if (!anchors.neon) return;
      this.track.frame(p.z, p.x, fr, p.route);
      if (!this.near(fr.pos, 120)) return;
      const c = this.neonNow(anchors);
      const k = 0.55 + 0.35 * this.dark;
      out.push({ x: fr.pos[0], y: fr.pos[1] + 0.05, z: fr.pos[2], rx: [fr.R[0] * anchors.halfWidth * 1.7, fr.R[1] * anchors.halfWidth * 1.7, fr.R[2] * anchors.halfWidth * 1.7], rz: [fr.T[0] * anchors.length * 0.62, fr.T[1] * anchors.length * 0.62, fr.T[2] * anchors.length * 0.62], r: c[0], g: c[1], b: c[2], a: k });
    };
    if (!session.player.airborne) neon(session.player, this.player.anchors);
    session.racers.forEach((r, i) => {
      if (this.racerMeshes?.[i] && !r.p.airborne) neon(r.p, this.racerMeshes[i].anchors);
    });
    return out.length ? out : null;
  }

  /** The siren's colours sweep over the road on both sides. */
  sirenGlows(f, out) {
    const lit = this.sirenNow();
    const A = this.player.anchors;
    SIREN_GLOW[this.carDef.siren].forEach((c, i) => {
      if (lit[i] < 0.5) return;
      const x = (i ? 1 : -1) * (A.halfWidth + 1.4);
      const y = 0.07 - (this.playerAir || 0);
      out.push({ x: f.pos[0] + f.R[0] * x + f.U[0] * y, y: f.pos[1] + f.R[1] * x + f.U[1] * y, z: f.pos[2] + f.R[2] * x + f.U[2] * y, rx: [f.R[0] * 2.6, f.R[1] * 2.6, f.R[2] * 2.6], rz: [f.T[0] * 4, f.T[1] * 4, f.T[2] * 4], r: c[0], g: c[1], b: c[2], a: 0.45 + 0.35 * this.dark });
    });
  }

  /** Night light pools: headlights ahead of every car plus nearby street lamps. */
  nightGlows(session, f) {
    const out = (this.glowList ||= []);
    out.length = 0;
    const { dark } = this;
    const beam = (fr, len, width, a, col = CREAM) => {
      out.push({
        // Starts ahead of the bumper, so it never washes over the car itself.
        x: fr.pos[0] + fr.T[0] * (len + 2.5) + fr.U[0] * 0.08,
        y: fr.pos[1] + fr.T[1] * (len + 2.5) + 0.08,
        z: fr.pos[2] + fr.T[2] * (len + 2.5) + fr.U[2] * 0.08,
        rx: [fr.R[0] * width, fr.R[1] * width, fr.R[2] * width],
        rz: [fr.T[0] * len, fr.T[1] * len, fr.T[2] * len],
        r: col[0],
        g: col[1] * 0.94,
        b: col[2] * 0.8,
        a: a * dark,
      });
    };
    const fr = this.frame2;
    const lift = (p) => this.track.frame(p.z, p.x, fr, p.route);
    lift(session.player);
    beam(fr, 11, 3.6, 0.8, this.player.anchors.lamp);
    for (const r of session.racers) {
      lift(r.p);
      if (this.near(fr.pos, 160)) beam(fr, 8, 2.4, 0.7);
    }
    for (const c of session.traffic) {
      this.track.frame(c.z, c.x, fr);
      if (this.near(fr.pos, 140)) beam(fr, 7, 2.2, 0.6);
    }
    for (const L of this.lamps) {
      const dx = L.p[0] - this.eye[0];
      const dz = L.p[2] - this.eye[2];
      if (dx * dx + dz * dz > 180 * 180) continue;
      out.push({ x: L.p[0], y: L.p[1], z: L.p[2], rx: [L.R[0] * 6, 0, L.R[2] * 6], rz: [L.T[0] * 6, 0, L.T[2] * 6], r: L.c ? L.c[0] : 1, g: L.c ? L.c[1] : 0.8, b: L.c ? L.c[2] : 0.45, a: L.c ? 0.55 : 0.75 });
    }
    for (const o of session.fun.props) {
      if (o.kind !== 'lantern' || o.hitTime >= 0) continue;
      this.track.frame(o.z, o.x, fr, o.route || 0);
      if (this.near(fr.pos, 90)) out.push({ x: fr.pos[0], y: fr.pos[1] + 0.06, z: fr.pos[2], rx: [fr.R[0] * 1.9, 0, fr.R[2] * 1.9], rz: [fr.T[0] * 1.9, 0, fr.T[2] * 1.9], r: 1, g: 0.55, b: 0.15, a: 0.7 });
    }
    void f;
    return out;
  }

  cloudBillboards() {
    const drift = (this.time * 2.2) % 600;
    const out = this.cloudPuffs;
    const k = 1 - 0.86 * this.dusk;
    for (const p of out) {
      p.x = p.baseX + drift;
      const c = (p.day ||= [p.r, p.g, p.b]);
      p.r = c[0] * k;
      p.g = c[1] * k;
      p.b = c[2] * (k + 0.06 * this.dusk);
    }
    return out;
  }

  /** Lift the car onto the terrain when it leaves the road. */
  groundCar(f, x) {
    const ax = Math.abs(x);
    if (ax <= 1.12) return;
    const t = clamp((ax - 1.12) / 0.3, 0, 1);
    const g = this.terrain.sampler.height(f.pos[0], f.pos[2]);
    f.pos[1] += (Math.min(g, f.pos[1]) - f.pos[1]) * t;
  }

  /** View frustum side planes (for culling), relative to the drawing origin. */
  updatePlanes() {
    const m = this.viewProj;
    const P = this.planes;
    for (let i = 0; i < 4; i++) {
      const row = i >> 1;
      const sign = i & 1 ? -1 : 1;
      const a = m[3] + sign * m[row];
      const b = m[7] + sign * m[row + 4];
      const c = m[11] + sign * m[row + 8];
      const d = m[15] + sign * m[row + 12];
      const l = Math.hypot(a, b, c) || 1;
      P[i * 4] = a / l;
      P[i * 4 + 1] = b / l;
      P[i * 4 + 2] = c / l;
      P[i * 4 + 3] = d / l;
    }
  }

  /** Is a sphere (world position) inside the view and closer than `far`? */
  inView(x, y, z, r, far) {
    const e = this.eye;
    const dx = x - e[0];
    const dy = y - e[1];
    const dz = z - e[2];
    const lim = far + r;
    if (dx * dx + dy * dy + dz * dz > lim * lim) return false;
    const o = this.origin;
    const P = this.planes;
    x -= o[0];
    y -= o[1];
    z -= o[2];
    for (let i = 0; i < 16; i += 4) if (P[i] * x + P[i + 1] * y + P[i + 2] * z + P[i + 3] < -r) return false;
    return dx * this.camFwd[0] + dy * this.camFwd[1] + dz * this.camFwd[2] > -r;
  }

  visible(mesh, fogFar) {
    const c = mesh.center;
    return this.inView(c[0], c[1], c[2], mesh.radius, fogFar);
  }

  /** Far enough to draw the simpler model. */
  farAway(pos) {
    return !this.near(pos, this.quality.carLod);
  }

  near(pos, fogFar) {
    const dx = pos[0] - this.eye[0];
    const dz = pos[2] - this.eye[2];
    return dx * dx + dz * dz < fogFar * fogFar;
  }

  /** `model` as 32-bit, relative to the drawing origin. */
  relModel(model) {
    const u = this.uploadM;
    u.set(model);
    const o = this.origin;
    u[12] = model[12] - o[0];
    u[13] = model[13] - o[1];
    u[14] = model[14] - o[2];
    return u;
  }

  drawLit(mesh, model) {
    if (!mesh.count) return;
    const gl = this.gl;
    gl.uniformMatrix4fv(this.cur.uniforms.uModel, false, this.relModel(model));
    bindLitMesh(gl, mesh);
    drawMesh(gl, mesh);
  }

  /** All queued vehicles, with the car-paint shader. */
  drawCars() {
    if (!this.carDrawCount) return;
    this.useLit(this.carProg);
    for (let i = 0; i < this.carDrawCount; i++) this.drawCar(this.carDraws[i]);
    this.useLit(this.lit);
  }

  drawCar(d) {
    const M = d.meshes;
    if (!M.ready) return;
    const gl = this.gl;
    const U = this.cur.uniforms;
    const A = M.anchors;
    const wrapped = M.wrap && A.wrapBox;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, wrapped ? M.wrap : this.detailTex);
    gl.uniform1i(U.uWrap, 0);
    gl.uniform4fv(U.uWrapBox, wrapped ? A.wrapBox : A.mudBox || NO_WRAP);
    gl.uniform2f(U.uWrapOn, wrapped ? 1 : 0, A.ride);
    gl.uniform4fv(U.uFinish, A.finish);
    gl.uniform3fv(U.uNeon, this.neonNow(A) || BLACK);
    gl.uniform2fv(U.uSiren, M.siren ? this.sirenNow() : SIREN_OFF);
    const mud = this.mudOf(M);
    gl.uniform3fv(U.uMud, mud);
    this.drawLit(d.far ? M.bodyFar : M.body, d.body);
    if (M.extras) this.drawLit(M.extras, d.body);
    if (d.brake && M.brake) this.drawLit(M.brake, d.body);
    gl.uniform2f(U.uWrapOn, 0, 0);
    if (mud[0] > 0) gl.uniform3f(U.uMud, mud[0] * (this.mudLeft ?? 1), 0, 0); // a thin film
    if (M.arm) this.drawLit(M.arm, this.armMatrix(d));
    const w = this.wheelM;
    for (let i = 0; i < A.wheels.length; i++) {
      const a = A.wheels[i];
      mat4.translate(w, d.m, a[0], a[1] - d.droop, a[2]);
      if (d.steer && A.steer[i]) mat4.rotateY(w, w, -d.steer * A.steer[i]);
      mat4.rotateX(w, w, -(d.spin / A.wheelR[i]) % (Math.PI * 2));
      const k = M.wheelKinds[M.wheelUse[i]];
      this.drawLit(d.far ? k.far : k.near, w);
    }
  }

  /** A digger's bucket on its arms: `lift` radians up from the road. */
  armMatrix(d) {
    const [y, z] = d.meshes.anchors.arm;
    const m = this.wheelM;
    mat4.translate(m, d.body, 0, y, z);
    return mat4.rotateX(m, m, d.meshes.lift || 0);
  }

  addShadow(f, halfW, halfL, alpha = 0.55) {
    const R = f.R;
    const Tt = f.T;
    this.shadows.push({
      x: f.pos[0] + f.U[0] * 0.05,
      y: f.pos[1] + f.U[1] * 0.05,
      z: f.pos[2] + f.U[2] * 0.05,
      rx: [R[0] * halfW, R[1] * halfW, R[2] * halfW],
      rz: [Tt[0] * halfL, Tt[1] * halfL, Tt[2] * halfL],
      alpha,
    });
  }

  emitPlayerFx(session, f, carM, speedM, sp, dt, inTunnel) {
    const p = session.player;
    const q = this.particles.quality * (this.reduceEffects ? 0.5 : 1);
    const r = this.rand;
    const chance = (rate) => r() < rate * dt * q;
    const P = this.p3;
    const anchors = this.player.anchors;
    const vx = f.T[0] * speedM;
    const vy = f.T[1] * speedM;
    const vz = f.T[2] * speedM;
    if (p.boostTime > 0 && chance(40)) {
      for (const w of anchors.wheels) {
        transformPoint(P, carM, [w[0], 0.15, w[2]]);
        this.particles.spawn('boost', P[0], P[1], P[2], vx * 0.6, 0.4, vz * 0.6, 0.18, 0.25, 0.8);
      }
    }
    this.updateTrail(p.nitro, carM, anchors);
    if (p.nitro) {
      // Flames in the car's own colour with a white-hot core.
      if (this.carDef.paint?.flame === 'rainbow') this.nitroCol = rainbow([0, 0, 0], this.time * 1.7);
      const nc = this.nitroCol;
      const hot = p.super ? 0.55 : 0.25;
      const core = [nc[0] + (1 - nc[0]) * 0.75, nc[1] + (1 - nc[1]) * 0.75, nc[2] + (1 - nc[2]) * 0.75];
      const flame = [nc[0] + (1 - nc[0]) * hot, nc[1] + (1 - nc[1]) * hot, nc[2] + (1 - nc[2]) * hot];
      const bx = -f.T[0] * 7;
      const bz = -f.T[2] * 7;
      for (const e of anchors.exhausts) {
        transformPoint(P, carM, e);
        this.particles.spawn('flameCore', P[0], P[1], P[2], vx, vy, vz, p.super ? 0.32 : 0.24, Math.max(0.07, dt * 1.5), 0, core);
        if (chance(p.super ? 120 : 70)) this.particles.spawn('flame', P[0], P[1], P[2], vx + bx + (r() - 0.5), vy + 0.3, vz + bz + (r() - 0.5), p.super ? 0.5 : 0.4, 0.2 + r() * 0.1, 1.6, flame);
      }
      // Sparkles shed along the trail.
      if (chance(p.super ? 90 : 25)) {
        transformPoint(P, carM, [(r() - 0.5) * 1.6, 0.4, anchors.rearZ + 1.5 + r() * 4]);
        this.particles.spawn('sparkle', P[0], P[1], P[2], (r() - 0.5) * 2, 1 + r() * 2, (r() - 0.5) * 2, p.super ? 0.13 : 0.09, 0.5, 0, r() < 0.3 ? [1, 1, 1] : flame);
      }
    }
    const rear = anchors.rearWheels;
    if (p.sliding) {
      for (const w of rear) {
        transformPoint(P, carM, [w[0], 0.1, w[2]]);
        if (chance(p.drift ? 55 : 30)) this.particles.spawn('smoke', P[0], P[1], P[2], vx * 0.35 + (r() - 0.5), 0.6 + r(), vz * 0.35 + (r() - 0.5), p.drift ? 0.5 : 0.35, 1.0, p.drift ? 2.2 : 1.6, this.smokeColour());
      }
    }
    if (p.offroad && Math.abs(sp) > 0.08) {
      for (const w of rear) {
        transformPoint(P, carM, [w[0], 0.1, w[2]]);
        if (chance(40)) this.particles.spawn('dust', P[0], P[1], P[2], vx * 0.3 + (r() - 0.5) * 2, 1.5 + r() * 2.5, vz * 0.3 + (r() - 0.5) * 2, 0.16 + r() * 0.12, 0.6, 0.4);
      }
    }
    if (p.scraping) {
      transformPoint(P, carM, [p.x > 0 ? 1 : -1, 0.45, -0.6]);
      if (chance(90)) this.particles.spawn('spark', P[0], P[1], P[2], vx * 0.5 + (r() - 0.5) * 3, 1 + r() * 2, vz * 0.5 + (r() - 0.5) * 3, 0.05, 0.3);
    }
    // Tunnel lights / bridge splashes etc. come with interactions (Phase 2C).
    void inTunnel;
  }

  /** Tyre smoke in the colour picked in the garage (null = plain). */
  smokeColour() {
    if (this.carDef.paint?.smoke === 'rainbow') return rainbow([0, 0, 0], this.time * 1.7);
    return this.smokeCol;
  }

  /** Record rear-of-car samples while boosting; old ones fade out. */
  updateTrail(active, carM, anchors) {
    const now = this.time;
    const tr = this.trail;
    // Drop expired samples from the tail.
    while (this.trailCount > 0 && now - tr[this.trailCount - 1].t > TRAIL_LIFE) this.trailCount--;
    if (!active) return;
    const last = this.trailCount > 0 ? tr[0] : null;
    if (last && now - last.t < 0.012) return;
    // The car jumped (restart / respawn): don't stretch the ribbon across the map.
    if (last) {
      transformPoint(this.p3, carM, [0, anchors.trailY, anchors.rearZ + 0.15]);
      if (Math.hypot(this.p3[0] - last.x, this.p3[1] - last.y, this.p3[2] - last.z) > 12) this.trailCount = 0;
    }
    // Shift and insert the newest sample at the front.
    const n = Math.min(this.trailCount + 1, tr.length);
    const recycled = tr[n - 1];
    for (let k = n - 1; k > 0; k--) tr[k] = tr[k - 1];
    tr[0] = recycled;
    const P = this.p3;
    transformPoint(P, carM, [0, anchors.trailY, anchors.rearZ + 0.15]);
    recycled.x = P[0];
    recycled.y = P[1];
    recycled.z = P[2];
    const l = Math.hypot(carM[0], carM[1], carM[2]) || 1;
    recycled.rx = carM[0] / l;
    recycled.ry = carM[1] / l;
    recycled.rz = carM[2] / l;
    recycled.t = now;
    this.trailCount = n;
  }

  drawFx() {
    const gl = this.gl;
    const P = this.particles;
    // While boosting, the newest trail point follows the car exactly.
    P.buildRibbon(this.trail.slice(0, this.trailCount), this.time, TRAIL_LIFE, 0.85 + 0.55 * this.superFx, this.nitroCol, this.superFx);
    if (!P.alphaCount && !P.addCount && !P.ribbonCount) return;
    gl.useProgram(this.fx.program);
    this.useAttribs(3);
    gl.uniformMatrix4fv(this.fx.uniforms.uViewProj, false, this.viewProj);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.softTex);
    gl.uniform1i(this.fx.uniforms.uTex, 0);
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.fxBuffer);
    const stride = FX_FLOATS * 4;
    const bindFx = () => {
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, stride, 12);
      gl.vertexAttribPointer(2, 2, gl.FLOAT, false, stride, 28);
    };
    if (P.alphaCount) {
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, P.alphaData.subarray(0, P.alphaCount * FX_FLOATS));
      bindFx();
      gl.drawArrays(gl.TRIANGLES, 0, P.alphaCount);
    }
    if (P.ribbonCount) {
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.ribbonBuffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, P.ribbonData.subarray(0, P.ribbonCount * FX_FLOATS));
      bindFx();
      gl.drawArrays(gl.TRIANGLES, 0, P.ribbonCount);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.fxBuffer);
    }
    if (P.addCount) {
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, P.addData.subarray(0, P.addCount * FX_FLOATS));
      bindFx();
      gl.drawArrays(gl.TRIANGLES, 0, P.addCount);
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }

  drawOverlay(dt) {
    const ctx = this.octx;
    const W = this.overlay.width;
    const H = this.overlay.height;
    const lines = !this.reduceEffects && this.nitroFx > 0.05;
    if (!lines && this.flash <= 0) {
      if (this.overlayDirty) {
        ctx.clearRect(0, 0, W, H);
        this.overlayDirty = false;
      }
      return;
    }
    ctx.clearRect(0, 0, W, H);
    this.overlayDirty = true;
    if (lines) {
      const cx = W / 2;
      const cy = H * 0.45;
      const maxR = Math.hypot(W, H);
      ctx.strokeStyle = `rgba(255,255,255,${0.3 * this.nitroFx})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 28; i++) {
        const a = this.rand() * Math.PI * 2;
        const r0 = maxR * (0.28 + this.rand() * 0.22);
        const r1 = r0 + maxR * (0.08 + this.rand() * 0.18);
        ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      }
      ctx.stroke();
    }
    if (this.flash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${this.flash})`;
      ctx.fillRect(0, 0, W, H);
      this.flash = Math.max(0, this.flash - dt * 2);
    }
  }
}

function norm3(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

function cross3(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function normalize(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

installWorldRendering(Renderer3D);
