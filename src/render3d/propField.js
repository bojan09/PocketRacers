// Scenery of the worlds: hundreds of Blender-built props from one model pack,
// drawn with instancing. Each kind has a detailed and a simple version; every
// frame the visible ones are sorted into those two lists, so a street full of
// buildings costs a couple of draw calls per kind.

import { uploadPacked, deleteMesh, bindLitMesh, bindPositions } from '../gl/gl.js';
import { packMesh, fixedMaterial } from '../gl/packGlb.js';
import { meshBounds } from '../gl/glb.js';
import { mat4 } from '../gl/math.js';

const FLOATS = 8; // position, scale, cos yaw, sin yaw, tint, phase
const STRIDE = FLOATS * 4;

export class PropField {
  /** @param r  the Renderer3D it draws for */
  constructor(r) {
    this.r = r;
    this.gl = r.gl;
    this.kinds = [];
    this.meshes = {};
    this.pack = null;
    this.buffer = null;
    this.data = null;
    this.ready = Promise.resolve(false);
    this.serial = 0;
    this.stats = { drawn: 0, calls: 0, tris: 0 };
  }

  /** Load a world's pack and lay out its scenery. */
  setTrack(track, sampler) {
    this.dispose();
    const { pack } = track.def;
    if (!pack) return;
    const serial = ++this.serial;
    this.ready = this.r.models.load(pack).then((data) => {
      if (serial !== this.serial) return false; // another map since
      if (!data) return false;
      this.pack = data;
      this.layOut(track, sampler);
      return true;
    });
  }

  dispose() {
    this.serial++;
    for (const m of Object.values(this.meshes)) deleteMesh(this.gl, m);
    if (this.buffer) this.gl.deleteBuffer(this.buffer);
    this.meshes = {};
    this.kinds = [];
    this.pack = null;
    this.buffer = null;
    this.ready = Promise.resolve(false);
  }

  /**
   * GPU mesh of a prop by name, uploaded on first use; null while loading.
   * @param part  'solid' leaves out glowing parts, 'glow' is only those
   */
  mesh(name, part = '') {
    const key = name + part;
    if (key in this.meshes) return this.meshes[key];
    if (!this.pack) return null;
    const src = this.pack.meshes[name];
    if (!src) return (this.meshes[key] = null);
    const surface = part ? (m) => (m.slice(7).includes('+') === (part === 'glow') ? fixedMaterial(m) : null) : fixedMaterial;
    const q = packMesh(src, surface);
    const b = (src.bounds ||= meshBounds(src));
    return (this.meshes[key] = q.indices.length ? uploadPacked(this.gl, q.vertices, q.indices, b) : null);
  }

  layOut(track, sampler) {
    const water = track.def.waterLevel ?? -1e9;
    const by = new Map();
    const sizes = track.def.propSizes || {};
    for (const o of track.decor) {
      if (!this.pack.meshes[o.p]) continue;
      let { y } = o;
      if (y === null) {
        // Sit on the lowest ground under the footprint, so nothing floats.
        const w = Math.min(9, (sizes[o.p] || 1) * o.s * 0.6);
        const h = (dx, dz) => sampler.height(o.x + dx, o.z + dz);
        const mid = h(0, 0);
        y = Math.max(mid - 3, Math.min(mid, h(w, 0), h(-w, 0), h(0, w), h(0, -w)));
        if (o.float) {
          if (mid > water - 0.6) continue;
          y = water;
        } else if (mid < water - 0.2) {
          if (!o.keep) continue; // under water
          y = water - 0.3;
        }
        y += o.dy;
      }
      if (!by.has(o.p)) by.set(o.p, []);
      by.get(o.p).push([o.x, y, o.z, o.s, Math.cos(o.yaw), Math.sin(o.yaw), 1 + o.tint, o.phase * 6.283]);
    }
    let total = 0;
    for (const [name, list] of by) {
      const near = this.mesh(name);
      const far = this.mesh(`${name}_far`) || near;
      total += list.length;
      const all = new Float32Array(list.length * FLOATS);
      list.forEach((v, i) => all.set(v, i * FLOATS));
      this.kinds.push({ name, near, far, n: list.length, all, cy: near.center[1], radius: near.radius, nearN: 0, farN: 0, nearAt: 0, farAt: 0 });
    }
    // Small things last: they are the ones hidden behind the rest.
    this.kinds.sort((a, b) => b.radius - a.radius);
    this.data = new Float32Array(Math.max(1, total) * FLOATS);
    this.buffer = this.gl.createBuffer();
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.buffer);
    this.gl.bufferData(this.gl.ARRAY_BUFFER, this.data.byteLength, this.gl.DYNAMIC_DRAW);
  }

  /** Pick what is in view this frame and send it to the GPU. */
  gather(fogFar) {
    const { r, data } = this;
    if (!this.kinds.length) return;
    const e = r.eye;
    const q = r.quality.props;
    let at = 0;
    for (const k of this.kinds) {
      // Small props disappear sooner; nobody sees a crate 300 m away.
      const reach = Math.min(fogFar, (50 + k.radius * 46) * q);
      const lod = (14 + k.radius * 3.6) * q;
      const lod2 = lod * lod;
      const { all } = k;
      k.nearAt = at;
      k.nearN = 0;
      const far = [];
      for (let i = 0; i < k.n; i++) {
        const o = i * FLOATS;
        const s = all[o + 3];
        const x = all[o];
        const y = all[o + 1];
        const z = all[o + 2];
        if (!r.inView(x, y + k.cy * s, z, k.radius * s, reach * Math.max(1, s))) continue;
        const dx = x - e[0];
        const dz = z - e[2];
        if (k.far !== k.near && dx * dx + dz * dz > lod2 * s * s) {
          far.push(o);
          continue;
        }
        for (let j = 0; j < FLOATS; j++) data[at++] = all[o + j];
        k.nearN++;
      }
      k.farAt = at;
      k.farN = far.length;
      for (const o of far) for (let j = 0; j < FLOATS; j++) data[at++] = all[o + j];
    }
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW); // fresh storage: no waiting on the last frame
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, at));
  }

  bindInstances(at) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.vertexAttribPointer(4, 4, gl.FLOAT, false, STRIDE, at * 4);
    gl.vertexAttribPointer(5, 4, gl.FLOAT, false, STRIDE, at * 4 + 16);
  }

  draw() {
    const { r, gl, stats } = this;
    stats.drawn = stats.calls = stats.tris = 0;
    if (!this.kinds.length) return;
    const inst = r.inst && r.propProg;
    if (inst) r.useLit(r.propProg);
    const frost = r.env.frost || 0; // snow lying on everything
    if (frost) gl.uniform1f(r.cur.uniforms.uFrost, frost);
    for (const k of this.kinds) {
      for (const [mesh, at, n] of [
        [k.near, k.nearAt, k.nearN],
        [k.far, k.farAt, k.farN],
      ]) {
        if (!n || !mesh) continue;
        stats.drawn += n;
        stats.tris += (mesh.count / 3) * n;
        if (inst) {
          bindLitMesh(gl, mesh);
          this.bindInstances(at);
          r.inst.draw(mesh, n);
          stats.calls++;
        } else {
          for (let i = 0; i < n; i++) {
            r.drawLit(mesh, this.matrix(this.data, at + i * FLOATS));
            stats.calls++;
          }
        }
      }
    }
    if (frost) gl.uniform1f(r.cur.uniforms.uFrost, 0);
    if (inst) r.useLit(r.lit);
  }

  matrix(d, o) {
    const m = (this.m ||= mat4.create64());
    const s = d[o + 3];
    const c = d[o + 4] * s;
    const n = d[o + 5] * s;
    m.fill(0);
    m[0] = c;
    m[2] = -n;
    m[5] = s;
    m[8] = n;
    m[10] = c;
    m[12] = d[o];
    m[13] = d[o + 1];
    m[14] = d[o + 2];
    m[15] = 1;
    return m;
  }

  /** Shadow pass: simple versions of what stands near the car. */
  drawShadows(c, reach) {
    const { r, gl } = this;
    if (!this.kinds.length || !r.depthInst) return;
    const data = (this.shadowData ||= new Float32Array(160 * FLOATS));
    if (!this.shadowBuffer) {
      this.shadowBuffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.shadowBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    }
    const runs = [];
    let at = 0;
    for (const k of this.kinds) {
      const start = at;
      for (let i = 0; i < k.n && at < data.length; i++) {
        const o = i * FLOATS;
        const s = k.all[o + 3];
        const lim = reach + k.radius * s;
        const dx = k.all[o] - c[0];
        const dz = k.all[o + 2] - c[2];
        if (dx * dx + dz * dz > lim * lim) continue;
        for (let j = 0; j < FLOATS; j++) data[at++] = k.all[o + j];
      }
      if (at > start) runs.push([k.radius < 4 ? k.near : k.far, start, (at - start) / FLOATS]);
    }
    if (!at) return;
    gl.useProgram(r.depthInst.program);
    r.useAttribMask(0b110001);
    gl.uniformMatrix4fv(r.depthInst.uniforms.uLightVP, false, r.lightVP);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.shadowBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, at));
    for (const [mesh, start, n] of runs) {
      bindPositions(gl, mesh);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.shadowBuffer);
      gl.vertexAttribPointer(4, 4, gl.FLOAT, false, STRIDE, start * 4);
      gl.vertexAttribPointer(5, 4, gl.FLOAT, false, STRIDE, start * 4 + 16);
      r.inst.draw(mesh, n);
    }
  }
}
