// Turns a parsed GLB mesh into the packed GPU layout, giving each material
// slot its colour and surface. Kept apart from WebGL so it can be tested.

import { GPU_STRIDE } from './gl.js';
import { hexToRgb } from './math.js';

const u8 = (v) => (v <= 0 ? 0 : v >= 1 ? 255 : (v * 255 + 0.5) | 0);

/**
 * Surface of a material name: {rgb, emissive, spec, detail, metal, flag}.
 * '#rrggbb' names are fixed colours; '*' = glossy, '!' = metal, '+' = glows,
 * '~' = sways in the wind.
 */
export function fixedMaterial(name) {
  const fl = name.slice(7);
  const rgb = hexToRgb(name.slice(0, 7));
  return {
    rgb,
    emissive: fl.includes('+') ? 1 : 0,
    spec: fl.includes('*') ? 0.85 : fl.includes('!') ? 0.6 : 0,
    detail: 0,
    metal: fl.includes('!') ? 0.85 : 0,
    flag: fl.includes('~') ? 1 : 0,
  };
}

/**
 * @param mesh   from parseGlb
 * @param surface(name) -> material, or null to leave that slot out
 * @param xf     optional {scale: [x, y, z], flip, tilt, pos: [x, y, z], mirror,
 *   spread} applied to positions, in that order: `tilt` raises +z, `mirror`
 *   swaps left and right, `spread` moves both halves away from the centre
 * @returns {{vertices: ArrayBuffer, indices: Uint16Array}}
 */
export function packMesh(mesh, surface, xf = null) {
  const vertices = new ArrayBuffer(mesh.count * GPU_STRIDE);
  const f = new Float32Array(vertices);
  const i8 = new Int8Array(vertices);
  const b = new Uint8Array(vertices);
  const { pos, nor, ao } = mesh;
  const s = xf?.scale;
  // Turned half around (left-hand wheels show the same outer face).
  const flip = xf?.flip ? -1 : 1;
  const mirror = xf?.mirror ? -1 : 1;
  const ct = Math.cos(xf?.tilt || 0);
  const st = Math.sin(xf?.tilt || 0);
  const at3 = xf?.pos;
  const spread = xf?.spread || 0;
  for (let i = 0; i < mesh.count; i++) {
    const w = i * 6;
    const o = i * GPU_STRIDE;
    const k = i * 3;
    let nx = nor[k];
    let ny = nor[k + 1];
    let nz = nor[k + 2];
    if (s) {
      f[w] = pos[k] * s[0] * flip;
      f[w + 1] = pos[k + 1] * s[1];
      f[w + 2] = pos[k + 2] * s[2] * flip;
      nx /= s[0];
      ny /= s[1];
      nz /= s[2];
      const l = Math.hypot(nx, ny, nz) || 1;
      nx = (nx / l) * flip;
      ny /= l;
      nz = (nz / l) * flip;
    } else {
      f[w] = pos[k];
      f[w + 1] = pos[k + 1];
      f[w + 2] = pos[k + 2];
    }
    if (at3) {
      const y = f[w + 1];
      const z = f[w + 2];
      f[w] = mirror * (f[w] + Math.sign(f[w]) * spread) + at3[0];
      f[w + 1] = y * ct + z * st + at3[1];
      f[w + 2] = z * ct - y * st + at3[2];
      nx *= mirror;
      const n = ny;
      ny = n * ct + nz * st;
      nz = nz * ct - n * st;
    }
    i8[o + 12] = Math.round(nx * 127);
    i8[o + 13] = Math.round(ny * 127);
    i8[o + 14] = Math.round(nz * 127);
    i8[o + 15] = Math.round(ao[i] * 127);
  }
  const used = [];
  let total = 0;
  for (const p of mesh.prims) {
    const m = surface(p.mat);
    if (!m) continue;
    used.push(p.idx);
    total += p.idx.length;
    const c = [u8(m.rgb[0]), u8(m.rgb[1]), u8(m.rgb[2]), u8(m.emissive || 0), u8(m.spec || 0), u8(m.detail || 0), u8(m.metal || 0), u8(m.flag || 0)];
    for (const v of p.idx) {
      const o = v * GPU_STRIDE + 16;
      for (let j = 0; j < 8; j++) b[o + j] = c[j];
    }
  }
  const indices = new Uint16Array(total);
  let at = 0;
  for (const u of used) {
    indices.set(u, at);
    at += u.length;
  }
  // A mirrored model's triangles would face inwards: turn them round.
  if (mirror < 0) for (let i = 0; i < total; i += 3) [indices[i], indices[i + 1]] = [indices[i + 1], indices[i]];
  return { vertices, indices };
}

/** Join packed meshes ({vertices, indices|null}) into one. */
export function mergePacked(list) {
  const verts = list.reduce((n, m) => n + m.vertices.byteLength, 0);
  const count = (m) => m.vertices.byteLength / GPU_STRIDE;
  const vertices = new Uint8Array(verts);
  const indices = new Uint16Array(list.reduce((n, m) => n + (m.indices ? m.indices.length : count(m)), 0));
  let v = 0;
  let k = 0;
  for (const m of list) {
    vertices.set(new Uint8Array(m.vertices), v * GPU_STRIDE);
    const n = m.indices ? m.indices.length : count(m);
    for (let i = 0; i < n; i++) indices[k + i] = v + (m.indices ? m.indices[i] : i);
    k += n;
    v += count(m);
  }
  return { vertices: vertices.buffer, indices };
}
