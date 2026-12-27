// Draws what a rescue job adds to the road (sim/rescue.js): fires and the
// water that puts them out, hurt animals, rocks, the crane's rope. The cars
// are ordinary racers. Local space of the models: metres, origin on the
// ground, +z facing the oncoming driver.

import { MeshBuilder } from '../gl/meshBuilder.js';
import { uploadMesh, deleteMesh } from '../gl/gl.js';
import { mat4, hexToRgb, transformPoint } from '../gl/math.js';
import { mulberry32 } from '../core/util.js';
import { ANIMAL_MODELS } from './animals.js';

const C = hexToRgb;
const FIRE_GLOW = { r: 1, g: 0.45, b: 0.12 };
const ROCKS = 9;
const FIRE_SIZE = 1.65; // larger than life: it is what the child looks at

/** Scale a matrix by a different amount along each of its own axes. */
function stretch(m, x, y, z) {
  for (let i = 0; i < 4; i++) {
    m[i] *= x;
    m[4 + i] *= y;
    m[8 + i] *= z;
  }
}

/** A solid of revolution around y from [[radius, y], ...], optionally glowing. */
function lathe(m, profile, colour, emissive = 0, segs = 12) {
  const P = profile.map(([r, y]) => Array.from({ length: segs }, (_, j) => [Math.cos((j / segs) * Math.PI * 2) * r, y, Math.sin((j / segs) * Math.PI * 2) * r]));
  m.grid(P, typeof colour === 'function' ? colour : () => colour, { wrapJ: true, emissiveFn: emissive ? () => emissive : null });
}

/** One tongue of cartoon flame, a metre tall. */
function flame(outer, inner) {
  const m = new MeshBuilder();
  m.material(0, 0);
  lathe(m, [[0, -0.02], [0.24, 0.06], [0.33, 0.22], [0.29, 0.42], [0.17, 0.66], [0.07, 0.86], [0, 1]], outer, 1);
  lathe(m, [[0, 0.02], [0.17, 0.08], [0.23, 0.2], [0.18, 0.38], [0.08, 0.56], [0, 0.68]].map(([r, y]) => [r * 1.52, y * 0.62 - 0.03]), inner, 1);
  return m;
}

const BUILD = {
  flameA: () => flame(C('#ff6a1a'), C('#ffd23f')),
  flameB: () => flame(C('#ff9a1f'), C('#fff0a0')),
  hay() {
    const m = new MeshBuilder();
    const bale = (x, y, z) => {
      m.material(0.05, 0.9);
      m.cylinder(x, y, z, 0.72, 0.62, 18, 'x', C('#d9a93f'), C('#ecc966'));
      m.material(0.1, 0);
      for (const o of [-0.3, 0.3]) m.cylinder(x + o, y, z, 0.735, 0.03, 18, 'x', C('#a87c26'), C('#a87c26'));
    };
    bale(-0.68, 0.72, 0);
    bale(0.68, 0.72, 0.05);
    bale(0, 1.92, 0.02);
    return m;
  },
  shed() {
    const m = new MeshBuilder();
    m.material(0.05, 0.7);
    m.box(0, 0.95, 0, 1.25, 0.95, 1.05, C('#c98f56'));
    for (let k = -4; k <= 4; k++) m.box(k * 0.28, 0.95, 1.06, 0.012, 0.93, 0.01, C('#8d5f34'));
    m.material(0.1, 0.2);
    // Pitched roof, door with a heart-shaped-ish window, flower box.
    const [a, b, c, d] = [[-1.45, 1.85, 1.25], [0, 2.75, 1.25], [0, 2.75, -1.25], [-1.45, 1.85, -1.25]];
    const flip = (p) => [-p[0], p[1], p[2]];
    m.quad(a, b, c, d, C('#d64545'));
    m.quad(flip(b), flip(a), flip(d), flip(c), C('#b93838'));
    m.tri([-1.25, 1.85, 1.06], [1.25, 1.85, 1.06], [0, 2.66, 1.06], C('#c98f56'));
    m.tri([1.25, 1.85, -1.06], [-1.25, 1.85, -1.06], [0, 2.66, -1.06], C('#c98f56'));
    m.box(0, 0.75, 1.08, 0.42, 0.75, 0.03, C('#5b7fd1'));
    m.box(0, 1.02, 1.12, 0.18, 0.18, 0.02, C('#fff0b8'));
    m.sphere(0.28, 0.68, 1.13, 0.045, 0.045, 0.045, C('#ffd23f'));
    return m;
  },
  grill() {
    const m = new MeshBuilder();
    m.material(0.6, 0);
    for (let k = 0; k < 3; k++) {
      const t = (k / 3) * Math.PI * 2 + 0.5;
      m.cylinder(Math.cos(t) * 0.42, 0.45, Math.sin(t) * 0.42, 0.045, 0.48, 8, 'y', C('#9aa5b1'));
    }
    m.sphere(0, 1.08, 0, 0.78, 0.46, 0.78, C('#d62f3f'), { segs: 18, rings: 10 });
    m.cylinder(0, 1.14, 0, 0.82, 0.05, 20, 'y', C('#30343d'), C('#1b1d24'));
    // Sausages.
    for (const [x, z] of [[-0.3, 0.1], [0.05, -0.2], [0.3, 0.2]]) m.sphere(x, 1.24, z, 0.09, 0.08, 0.26, C('#b9502c'));
    m.box(-0.95, 0.95, 0, 0.22, 0.03, 0.3, C('#b07a45'));
    return m;
  },
  heart() {
    const m = new MeshBuilder();
    m.material(0.7, 0);
    const red = C('#ff3b5c');
    // Outline of a heart, puffed up towards the middle.
    const at = (t, k) => {
      const x = Math.sin(t) ** 3 * 0.5 * k;
      const y = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 0.031 * k + 0.02;
      return [x, y];
    };
    const rings = [[0.001, 0.2], [0.45, 0.185], [0.78, 0.125], [1, 0]];
    for (const side of [1, -1]) {
      const P = rings.map(([k, z]) => Array.from({ length: 28 }, (_, j) => [...at((j / 28) * Math.PI * 2 * side, k), z * side]));
      m.grid(P, () => red, { wrapJ: true, emissiveFn: () => 0.25 });
    }
    return m;
  },
  /** Two crossed plasters, for the top of a sitting animal's head. */
  plaster() {
    const m = new MeshBuilder();
    m.material(0.1, 0);
    const put = (dir) => {
      for (let k = -4; k <= 4; k++) m.box(k * 0.045 * dir, k * 0.04, -Math.abs(k) * 0.008, 0.045, 0.05, 0.02, k > -2 && k < 2 ? C('#fff3e0') : C('#f0b27a'));
    };
    put(1);
    put(-1);
    return m;
  },
  rock() {
    const m = new MeshBuilder();
    m.material(0.1, 0.6);
    m.blob(0, 0.35, 0, 0.62, 0.5, 0.56, C('#9a958c'), mulberry32(5), 0.45);
    return m;
  },
  rope() {
    const m = new MeshBuilder();
    m.material(0.3, 0);
    m.cylinder(0, 0, -0.5, 0.045, 0.5, 8, 'z', C('#23262d'));
    return m;
  },
  /** The workshop: a big garage door frame over the road with a spanner. */
  workshop() {
    const m = new MeshBuilder();
    m.material(0.4, 0);
    const blue = C('#2b6fd6');
    const white = C('#f4f6fa');
    for (const s of [-1, 1]) {
      m.box(s * 9.6, 2.7, 0, 0.7, 2.7, 0.8, white);
      for (const y of [0.6, 2.0, 3.4, 4.8]) m.box(s * 9.6, y, 0, 0.72, 0.35, 0.82, blue);
    }
    m.box(0, 6.1, 0, 10.4, 0.85, 0.9, blue);
    m.box(0, 7.0, 0, 10.6, 0.1, 1.1, white);
    // Spanner and nut on the sign, both sides.
    const y = C('#ffd23f');
    for (const s of [-1, 1]) {
      const z = 0.93 * s;
      m.box(0, 6.1, z, 1.5, 0.16, 0.05, y);
      m.cylinder(-1.7, 6.1, z, 0.48, 0.06, 6, 'z', y, y);
      m.cylinder(-1.95, 6.1, z + 0.02 * s, 0.26, 0.06, 4, 'z', blue, blue);
      m.cylinder(1.7, 6.1, z, 0.48, 0.06, 14, 'z', y, y);
      m.cylinder(1.7, 6.1, z + 0.02 * s, 0.2, 0.06, 14, 'z', blue, blue);
    }
    return m;
  },
};

/** Where the rocks of a pile lie: [x, y, z, size, turn]. */
const PILE = (() => {
  const r = mulberry32(21);
  const spots = [[-1.7, 0, 0.2], [-0.6, 0, 0.5], [0.6, 0, 0.35], [1.8, 0, 0.1], [-1.1, 0, -0.7], [1.0, 0, -0.8], [-0.7, 0.68, 0], [0.55, 0.7, -0.1], [0, 1.35, 0]];
  return spots.map(([x, y, z]) => [x, y, z, 1.25 + r() * 0.35, r() * 6]).reverse(); // the top one goes first
})();
/** Where the flames of a fire stand: [x, y, z, height]. */
const FLAMES = {
  hay: [[-0.8, 1.2, 0.2, 1.7], [0.75, 1.2, 0.3, 1.5], [0, 2.3, 0.1, 2.3], [-0.3, 1.0, 0.7, 1.3], [0.4, 1.5, 0.6, 1.4]],
  shed: [[-0.6, 2.2, 0.1, 1.9], [0.55, 2.2, 0.1, 1.7], [0, 2.5, 0, 2.4], [-1.05, 0.7, 1.0, 1.4], [0.95, 0.5, 1.1, 1.3]],
  grill: [[-0.25, 1.15, 0.1, 1.6], [0.28, 1.15, 0, 1.4], [0, 1.2, -0.1, 2.2], [0.05, 1.1, 0.35, 1.2]],
};

export class RescueScene {
  constructor(r) {
    this.r = r;
    this.meshes = {};
    this.m = mat4.create();
    this.p = [0, 0, 0];
    this.fires = []; // glowing spots for the light pools
  }

  mesh(name) {
    return (this.meshes[name] ||= uploadMesh(this.r.gl, (BUILD[name] || ANIMAL_MODELS[name])()));
  }

  dispose() {
    for (const m of Object.values(this.meshes)) deleteMesh(this.r.gl, m);
    this.meshes = {};
  }

  /** Matrix of something standing at a job, at (x, y, z) metres from its middle. */
  place(fr, x = 0, y = 0, z = 0) {
    const m = this.m;
    mat4.fromBasis(m, fr.R, fr.U, [-fr.T[0], -fr.T[1], -fr.T[2]], fr.pos);
    return mat4.translate(m, m, x, y, z);
  }

  /** @param f  the player's frame  @param carM  and its matrix */
  draw(run, session, fogFar, dt, carM) {
    const { r } = this;
    this.fires.length = 0;
    r.player.siren = run.phase === 'racing';
    r.player.lift = 0;
    for (const s of run.spots) {
      if (run.job === 'chase' || run.job === 'tow') continue;
      const fr = r.track.frame(s.z, s.x, r.frame2);
      if (!r.near(fr.pos, fogFar)) continue;
      // How much of the work is left here.
      const left = s.done ? 0 : s === run.spot ? run.view.left : 1;
      const since = s.done ? run.clock - s.doneAt : -1;
      if (run.job === 'fire') this.fire(run, s, fr, left, since, dt, carM);
      else if (run.job === 'care') this.care(run, s, fr, left, since, dt, carM);
      else this.dig(run, s, fr, left, since, dt);
      if (!s.done && run.view.at === 'drive') this.pointer(fr, run.job === 'fire' ? 10.5 : 6);
    }
    if (run.job === 'tow') this.tow(run, session, dt, carM);
    if (run.gateZ !== null) {
      const fr = r.track.frame(run.gateZ, 0, r.frame2);
      if (r.near(fr.pos, fogFar)) r.drawLit(this.mesh('workshop'), this.place(fr));
    }
  }

  /** The arrow that shows where to go. */
  pointer(fr, height = 6) {
    const { r } = this;
    const m = this.m;
    mat4.identity(m);
    mat4.translate(m, m, fr.pos[0], fr.pos[1] + height + Math.sin(r.time * 4) * 0.4, fr.pos[2]);
    mat4.rotateY(m, m, r.time * 2);
    mat4.scale(m, m, 2.4);
    r.drawLit(r.arrow(), m);
  }

  fire(run, s, fr, left, since, dt, carM) {
    const { r } = this;
    const P = r.particles;
    const kind = FLAMES[s.whom] ? s.whom : 'hay';
    const [x, y, z] = fr.pos;
    // Sooty while it burns, clean again afterwards.
    const U = r.lit.uniforms;
    const soot = 0.62 + 0.38 * (since >= 0 ? Math.min(1, since / 1.2) : 0);
    r.gl.uniform3f(U.uTint, soot, soot, soot);
    r.drawLit(this.mesh(kind), mat4.scale(this.m, this.place(fr), FIRE_SIZE));
    r.gl.uniform3f(U.uTint, 1, 1, 1);
    r.addShadow(fr, 3, 2.5, 0.45);
    if (left > 0) {
      const size = 0.45 + 0.55 * left;
      FLAMES[kind].forEach(([fx, fy, fz, tallest], k) => {
        const t = r.time * (6 + k * 0.7) + k * 2.1;
        const h = tallest * FIRE_SIZE;
        const tall = h * size * (1 + Math.sin(t) * 0.16 + Math.sin(t * 2.3) * 0.08);
        const m = this.place(fr, fx * FIRE_SIZE, fy * FIRE_SIZE, fz * FIRE_SIZE);
        mat4.rotateZ(m, m, Math.sin(t * 0.8) * 0.13);
        stretch(m, h * size * 0.95, tall, h * size * 0.95);
        r.drawLit(this.mesh(k % 2 ? 'flameB' : 'flameA'), m);
      });
      if (r.rand() < dt * 16 * left) P.spawn('smog', x + (r.rand() - 0.5) * 1.5, y + 5 + r.rand(), z + (r.rand() - 0.5) * 1.5, (r.rand() - 0.5) * 0.8, 2.6 + r.rand(), (r.rand() - 0.5) * 0.8, 1, 2, 0.8);
      if (r.rand() < dt * 14 * left) P.spawn('spark', x + (r.rand() - 0.5) * 1.6, y + 3, z + (r.rand() - 0.5) * 1.6, (r.rand() - 0.5) * 2, 4 + r.rand() * 3, (r.rand() - 0.5) * 2, 0.07, 0.8);
      this.fires.push({ fr: { pos: fr.pos.slice(), R: fr.R.slice(), T: fr.T.slice() }, k: left });
    } else if (since < 2.5 && r.rand() < dt * 30) P.spawn('steam', x + (r.rand() - 0.5) * 2, y + 1.2 + r.rand() * 1.4, z + (r.rand() - 0.5) * 2, 0, 1.6 + r.rand(), 0, 0.5, 1.3, 0.6);
    if (s === run.spot && run.working > 0) this.spray(fr, dt, carM);
  }

  /** Water from the cannon on the roof, in an arc onto the fire. */
  spray(fr, dt, carM) {
    const { r } = this;
    const A = r.player.anchors;
    const from = transformPoint(this.p, carM, [0, A.height + 0.15, A.frontZ + 0.9]);
    const fly = 0.62;
    const n = (this.owed = (this.owed || 0) + dt * 190) | 0;
    this.owed -= n;
    for (let k = 0; k < n; k++) {
      const j = () => (r.rand() - 0.5) * 1.6;
      // Air drag is 1/s and gravity 9 for these drops (see particles.js).
      const v = (a, b) => (b - a) / (1 - Math.exp(-fly));
      const up = v(from[1], fr.pos[1] + 3 + j()) + 9 * (fly / (1 - Math.exp(-fly)) - 1);
      r.particles.spawn('splash', from[0], from[1], from[2], v(from[0], fr.pos[0] + j()), up, v(from[2], fr.pos[2] + j()), 0.16 + r.rand() * 0.14, fly * (0.9 + r.rand() * 0.25), 0.5, r.rand() < 0.5 ? [0.5, 0.8, 1] : [0.85, 0.95, 1]);
    }
    if (r.rand() < dt * 40) r.particles.spawn('steam', fr.pos[0] + (r.rand() - 0.5) * 2, fr.pos[1] + 3, fr.pos[2] + (r.rand() - 0.5) * 2, 0, 2.2, 0, 0.5, 0.9, 0.9);
  }

  care(run, s, fr, left, since, dt, carM) {
    const { r } = this;
    const P = r.particles;
    const HOP = 1.15;
    if (since > HOP) return; // on board
    const m = this.m;
    const at = fr.pos.slice();
    let y = 0;
    let k = 1.75;
    if (since >= 0) {
      // Well again: a hop, over the bonnet and in through the roof.
      const u = since / HOP;
      const A = r.player.anchors;
      const to = transformPoint(this.p, carM, [0, A.height * 0.7, A.length * 0.2]);
      for (let i = 0; i < 3; i++) at[i] += (to[i] - at[i]) * u * u * (3 - 2 * u);
      y = Math.sin(Math.PI * Math.min(1, u * 1.02)) * 3.4;
      k *= 1 - 0.75 * Math.max(0, u - 0.55) / 0.45;
      if (r.rand() < dt * 40) P.spawn('sparkle', at[0], at[1] + y + 1, at[2], (r.rand() - 0.5) * 2, 1, (r.rand() - 0.5) * 2, 0.13, 0.5);
    }
    const sad = left;
    mat4.fromBasis(m, fr.R, fr.U, [-fr.T[0], -fr.T[1], -fr.T[2]], at);
    mat4.translate(m, m, 0, y, 0);
    mat4.rotateY(m, m, -Math.sign(s.x) * 0.45 + (since >= 0 ? since * 7 : 0));
    mat4.rotateZ(m, m, sad * (0.2 + Math.sin(r.time * 2.4) * 0.05));
    stretch(m, k, k * (1 - 0.06 * sad + Math.sin(r.time * 3) * 0.02), k);
    const shine = 1 + 1.6 * r.dark;
    if (r.dark) r.gl.uniform3f(r.lit.uniforms.uTint, shine, shine, shine);
    r.drawLit(this.mesh(s.whom || 'bunny'), m);
    if (sad > 0.35) {
      mat4.translate(m, m, 0.17, 1.38, 0.33);
      mat4.rotateX(m, m, -0.5);
      r.drawLit(this.mesh('plaster'), m);
    }
    r.gl.uniform3f(r.lit.uniforms.uTint, 1, 1, 1);
    r.addShadow(fr, 1, 1, 0.4);
    if (since >= 0) return;
    // A heart that fills up with every press.
    if (run.view.at === 'work' && s === run.spot) {
      const beat = 1 + Math.sin(r.time * 7) * 0.06 + (run.working > 0 ? 0.12 : 0);
      const big = (0.55 + (1 - left) * 1.15) * beat;
      mat4.identity(m);
      mat4.translate(m, m, at[0], at[1] + 3.9 + big * 0.3, at[2]);
      mat4.rotateY(m, m, Math.atan2(r.eye[0] - at[0], r.eye[2] - at[2]) + Math.sin(r.time * 2) * 0.25);
      mat4.scale(m, m, big * 1.5);
      r.drawLit(this.mesh('heart'), m);
      if (run.working > 0 && r.rand() < dt * 22) P.spawn('sparkle', at[0] + (r.rand() - 0.5) * 2.4, at[1] + 1 + r.rand() * 2, at[2] + (r.rand() - 0.5) * 2.4, 0, 1.6, 0, 0.16, 0.7, 0, [1, 0.45, 0.6]);
    }
  }

  dig(run, s, fr, left, since, dt) {
    const { r } = this;
    const gone = (1 - left) * ROCKS;
    for (let k = 0; k < ROCKS; k++) {
      const [x, y, z, size, turn] = PILE[k];
      const flown = gone - k; // > 0: thrown aside
      const t = flown <= 0 ? 0 : since >= 0 ? Math.max(flown * 0.5, since * 1.6) : flown;
      if (t > 1.3) continue;
      const side = k % 2 ? 1 : -1;
      const m = this.place(fr, x + side * t * 9, y + (t > 0 ? 7 * t - 6 * t * t : 0), z - t * 2);
      mat4.rotateY(m, m, turn);
      if (t > 0) mat4.rotateZ(m, m, -side * t * 5);
      mat4.scale(m, m, size);
      r.drawLit(this.mesh('rock'), m);
    }
    if (left > 0) r.addShadow(fr, 2.6 * Math.max(0.5, left), 1.7 * Math.max(0.5, left), 0.45);
    if (s !== run.spot) return;
    // The bucket goes down into the pile and up again.
    if (run.view.at === 'work') {
      const go = (this.swing = (this.swing || 0) + dt * (run.working > 0 ? 7 : 0));
      r.player.lift = 0.34 - Math.cos(go) * 0.34;
      if (run.working > 0 && r.rand() < dt * 45) r.particles.spawn('dust', fr.pos[0] + (r.rand() - 0.5) * 3, fr.pos[1] + 0.4 + r.rand(), fr.pos[2] + (r.rand() - 0.5) * 2, (r.rand() - 0.5) * 5, 1.5 + r.rand() * 2.5, (r.rand() - 0.5) * 5, 0.35, 0.8, 0.9, [0.68, 0.63, 0.55]);
    } else if (run.view.at === 'ok') r.player.lift = Math.min(0.9, 0.3 + since * 0.8);
    else r.player.lift = 0.22;
  }

  tow(run, session, dt, carM) {
    const { r } = this;
    const s = run.spot;
    const fr = r.track.frame(s.car.p.z, s.car.p.x, r.frame2);
    const v = run.view.at;
    // Smoke from under its bonnet until it is mended.
    if ((v === 'drive' || v === 'work' || run.towed) && r.near(fr.pos, 160) && r.rand() < dt * 16) {
      const h = 1 + s.car.p.air;
      r.particles.spawn('smog', fr.pos[0] + fr.T[0] * 1.5 + (r.rand() - 0.5) * 0.6, fr.pos[1] + h, fr.pos[2] + fr.T[2] * 1.5 + (r.rand() - 0.5) * 0.6, 0, 1.8 + r.rand(), 0, 0.4, 1.5, 0.6);
    }
    if (v === 'drive') this.pointer(fr);
    // The rope, from the tip of the crane to the car.
    const since = run.clock - s.doneAt;
    if (v !== 'work' && !(run.towed && since < 1.5)) return;
    const from = transformPoint(this.p, carM, [0, 2.6, 2.75]);
    const to = [fr.pos[0] + fr.U[0] * (1.45 + s.car.p.air), fr.pos[1] + fr.U[1] * (1.45 + s.car.p.air), fr.pos[2] + fr.U[2] * (1.45 + s.car.p.air)];
    const d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
    const len = Math.hypot(...d) || 1;
    const F = d.map((q) => q / len);
    const flat = Math.hypot(F[0], F[2]) || 1;
    const R = [-F[2] / flat, 0, F[0] / flat];
    const U = [R[1] * F[2] - R[2] * F[1], R[2] * F[0] - R[0] * F[2], R[0] * F[1] - R[1] * F[0]];
    mat4.fromBasis(this.m, R, U, [-F[0], -F[1], -F[2]], from);
    stretch(this.m, 1, 1, len);
    r.drawLit(this.mesh('rope'), this.m);
  }

  /** Light pools under the fires. */
  glows(out, time) {
    for (const { fr, k } of this.fires) {
      const s = 5.5 * (0.6 + 0.4 * k) * (1 + Math.sin(time * 11) * 0.06);
      out.push({ x: fr.pos[0], y: fr.pos[1] + 0.07, z: fr.pos[2], rx: [fr.R[0] * s, fr.R[1] * s, fr.R[2] * s], rz: [fr.T[0] * s, fr.T[1] * s, fr.T[2] * s], ...FIRE_GLOW, a: 0.6 * k });
    }
  }
}
