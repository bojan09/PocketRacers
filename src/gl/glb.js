// Reader for the game's GLB files (made with Blender, see assets/blender).
// Handles the subset the exporter writes: one buffer, triangles, quantised
// or float positions and normals, baked ambient occlusion in COLOR_0 and one
// primitive per material. Pure: also used by tools and tests in Node.

const TYPES = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const SIZES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const NORM = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 };

/** Read an accessor into a Float32Array (normalised integers become -1..1). */
function floats(doc, bin, index) {
  const a = doc.accessors[index];
  const v = doc.bufferViews[a.bufferView];
  const T = TYPES[a.componentType];
  const n = SIZES[a.type];
  const stride = (v.byteStride || n * T.BYTES_PER_ELEMENT) / T.BYTES_PER_ELEMENT;
  const src = new T(bin.buffer, bin.byteOffset + (v.byteOffset || 0) + (a.byteOffset || 0), stride * (a.count - 1) + n);
  const k = a.normalized ? 1 / NORM[a.componentType] : 1;
  const out = new Float32Array(a.count * n);
  for (let i = 0; i < a.count; i++) for (let j = 0; j < n; j++) out[i * n + j] = src[i * stride + j] * k;
  return out;
}

function indices(doc, bin, index) {
  const a = doc.accessors[index];
  const v = doc.bufferViews[a.bufferView];
  const T = TYPES[a.componentType];
  return new T(bin.buffer, bin.byteOffset + (v.byteOffset || 0) + (a.byteOffset || 0), a.count);
}

/**
 * Parse a GLB file.
 * @param {ArrayBuffer} buffer
 * @returns {{meshes: Object<string, Mesh>, materials: object[]}} where a Mesh
 * is {pos, nor, ao, count, prims: [{mat, idx}]}; positions are in metres.
 */
export function parseGlb(buffer) {
  const head = new DataView(buffer);
  if (head.byteLength < 20 || head.getUint32(0, true) !== 0x46546c67) throw new Error('Not a GLB file');
  const jsonLen = head.getUint32(12, true);
  const doc = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, jsonLen)));
  const bin = new Uint8Array(buffer, 20 + jsonLen + 8);
  const meshes = {};
  for (const node of doc.nodes) {
    if (node.mesh === undefined) continue;
    const mesh = doc.meshes[node.mesh];
    const at = mesh.primitives[0].attributes;
    const pos = floats(doc, bin, at.POSITION);
    const nor = floats(doc, bin, at.NORMAL);
    const col = at.COLOR_0 === undefined ? null : floats(doc, bin, at.COLOR_0);
    const count = pos.length / 3;
    const t = node.translation || [0, 0, 0];
    const s = node.scale || [1, 1, 1];
    for (let i = 0; i < pos.length; i++) pos[i] = pos[i] * s[i % 3] + t[i % 3];
    const ao = new Float32Array(count);
    for (let i = 0; i < count; i++) ao[i] = col ? col[i * 4] : 1;
    meshes[node.name] = {
      pos,
      nor,
      ao,
      count,
      prims: mesh.primitives.map((p) => ({ mat: doc.materials[p.material].name, idx: indices(doc, bin, p.indices) })),
    };
  }
  return { meshes, materials: doc.materials };
}

/** Bounding sphere of a parsed mesh. */
export function meshBounds(m) {
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < m.pos.length; i++) {
    const k = i % 3;
    if (m.pos[i] < lo[k]) lo[k] = m.pos[i];
    if (m.pos[i] > hi[k]) hi[k] = m.pos[i];
  }
  const center = [0, 1, 2].map((k) => (lo[k] + hi[k]) / 2);
  let r = 0;
  for (let i = 0; i < m.pos.length; i += 3) r = Math.max(r, Math.hypot(m.pos[i] - center[0], m.pos[i + 1] - center[1], m.pos[i + 2] - center[2]));
  return { center, radius: r, lo, hi };
}
