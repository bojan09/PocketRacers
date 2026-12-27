// Runs inside the game page (see tools/thumbs.mjs): photographs vehicles and
// bolt-on parts with the game's own renderer, on a see-through background.

import { mat4, vec3 } from '/src/gl/math.js';
import { uploadPacked, deleteMesh } from '/src/gl/gl.js';
import { packMesh } from '/src/gl/packGlb.js';
import { slotSurfaces, WHEELS_URL, PARTS_URL } from '/src/render3d/carMeshes.js';

const normalize = (v) => vec3.normalize([0, 0, 0], v);
const LIGHT = {
  sun: [1.15, 1.1, 1.02],
  skySun: [0, 0, 0],
  skyAmb: [0.44, 0.46, 0.52],
  groundAmb: [0.26, 0.26, 0.28],
  groundRefl: [0.16, 0.17, 0.2],
  sunDir: normalize([0.45, 0.8, 0.45]),
  fog: [0.1, 0.1, 0.12],
  skyTop: [0.5, 0.54, 0.62],
  skyHorizon: [0.34, 0.37, 0.44],
};
const SS = 4; // supersampling

/** One see-through photo: `draw` paints, `box` = [lo, hi] frames it. */
function shoot(r, w, h, box, yaw, pitch, draw) {
  const gl = r.gl;
  const W = w * SS;
  const H = h * SS;
  r.canvas.width = W;
  r.canvas.height = H;
  const [lo, hi] = box;
  const mid = lo.map((v, i) => (v + hi[i]) / 2);
  const size = Math.hypot(...hi.map((v, i) => v - lo[i]));
  const d = size * 3.2;
  const eye = [mid[0] + Math.sin(yaw) * Math.cos(pitch) * d, mid[1] + Math.sin(pitch) * d, mid[2] + Math.cos(yaw) * Math.cos(pitch) * d];
  mat4.perspective(r.proj, 0.5, W / H, d * 0.3, d * 3);
  mat4.lookAt(r.view, eye, mid, [0, 1, 0]);
  mat4.multiply(r.viewProj, r.proj, r.view);
  // Zoom and centre on the projected box.
  let [x0, x1, y0, y1] = [9, -9, 9, -9];
  for (let i = 0; i < 8; i++) {
    const p = [i & 1 ? hi[0] : lo[0], i & 2 ? hi[1] : lo[1], i & 4 ? hi[2] : lo[2], 1];
    const q = [0, 1, 3].map((k) => p.reduce((s, v, j) => s + v * r.viewProj[j * 4 + k], 0));
    x0 = Math.min(x0, q[0] / q[2]);
    x1 = Math.max(x1, q[0] / q[2]);
    y0 = Math.min(y0, q[1] / q[2]);
    y1 = Math.max(y1, q[1] / q[2]);
  }
  const s = 1.94 / Math.max(x1 - x0, y1 - y0);
  r.proj[0] *= s;
  r.proj[5] *= s;
  r.proj[8] = (s * (x0 + x1)) / 2;
  r.proj[9] = (s * (y0 + y1)) / 2;
  mat4.multiply(r.viewProj, r.proj, r.view);
  r.updatePlanes();
  r.origin.fill(0);
  for (let i = 0; i < 3; i++) r.eye[i] = eye[i];
  const shot = (bg) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    gl.clearColor(bg, bg, bg, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.BLEND);
    r.shadowsOn = false;
    r.beginLit(eye, null, LIGHT);
    r.setFog(9e4, 9e5);
    draw();
    const px = new Uint8Array(W * H * 4);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return px;
  };
  const a = shot(0);
  const b = shot(1);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(W, H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const o = ((H - 1 - y) * W + x) * 4;
      const al = Math.max(0, Math.min(255, 255 - (b[i + 1] - a[i + 1])));
      for (let k = 0; k < 3; k++) img.data[o + k] = al ? Math.min(255, (a[i + k] * 255) / al) : 0;
      img.data[o + 3] = al;
    }
  ctx.putImageData(img, 0, 0);
  return c;
}

const sheet = (n, cols, w, h) => {
  const c = document.createElement('canvas');
  c.width = cols * w;
  c.height = Math.ceil(n / cols) * h;
  const x = c.getContext('2d');
  x.imageSmoothingQuality = 'high';
  return {
    c,
    put(i, img) {
      // Two halvings keep small details crisp.
      const m = document.createElement('canvas');
      m.width = w * 2;
      m.height = h * 2;
      const mx = m.getContext('2d');
      mx.imageSmoothingQuality = 'high';
      mx.drawImage(img, 0, 0, m.width, m.height);
      x.drawImage(m, (i % cols) * w, Math.floor(i / cols) * h, w, h);
    },
    url: () => c.toDataURL('image/webp', 0.84),
  };
};

export async function photographVehicles(G, ids, cols, w, h) {
  const r = G.renderer;
  G.loop.stop?.();
  r.drawOverlay = () => {};
  const out = sheet(ids.length, cols, w, h);
  for (let i = 0; i < ids.length; i++) {
    const def = G.makeVehicle(ids[i], {}, {});
    await r.preloadVehicles([def]);
    r.setVehicle(def);
    await r.player.loading;
    const A = r.player.anchors;
    const M = r.player;
    const b = M.body.bounds || {};
    const lo = [-A.halfWidth, 0, -A.length / 2];
    const hi = [A.halfWidth, A.height, A.length / 2];
    if (b.lo) for (let k = 0; k < 3; k++) (lo[k] = b.lo[k]), (hi[k] = b.hi[k]);
    lo[1] = Math.min(0, lo[1]);
    const pd = r.carDraws[0];
    pd.meshes = M;
    mat4.identity(pd.m);
    r.playerSprings.reset();
    r.springBody(pd.body, pd.m, r.playerSprings, A);
    Object.assign(pd, { droop: 0, far: false, spin: 0, steer: Math.min(0.3, A.maxSteer), brake: false });
    r.carDrawCount = 1;
    const boxes = [[...lo], [...hi]];
    // Front of the vehicle is -z; look at its front left corner.
    out.put(i, shoot(r, w, h, boxes, Math.PI - 0.72, 0.24, () => r.drawCars()));
  }
  return out.url();
}

export async function photographParts(G, items, cols, w, h) {
  const r = G.renderer;
  const [wheels, parts] = await Promise.all([r.models.load(WHEELS_URL), r.models.load(PARTS_URL)]);
  const out = sheet(items.length, cols, w, h);
  const paint = { body: '#ffb52e', accent: '#ff4557', stripe: '#f2f5fa', rim: '#d3dae6', wall: '#1c1f26', tread: '#1c1f26', glow: '#7ce7ff' };
  const lift = (name) => {
    const m = slotSurfaces(paint)(name);
    // Dark materials need a little light to read as pictures.
    return Math.max(...m.rgb) < 0.12 ? { ...m, rgb: m.rgb.map((v) => v * 1.7 + 0.035) } : m;
  };
  for (let i = 0; i < items.length; i++) {
    const { model, wheel } = items[i];
    const mesh = (wheel ? wheels : parts).meshes[model];
    if (!mesh) throw new Error(`no model ${model}`);
    const p = packMesh(mesh, lift, wheel ? { scale: [0.72, 1, 1] } : null);
    const up = uploadPacked(r.gl, p.vertices, p.indices, { center: [0, 0, 0], radius: 5 });
    const v = new Float32Array(p.vertices);
    const lo = [9, 9, 9];
    const hi = [-9, -9, -9];
    for (let k = 0; k < v.length; k += 6) for (let j = 0; j < 3; j++) (lo[j] = Math.min(lo[j], v[k + j])), (hi[j] = Math.max(hi[j], v[k + j]));
    const id = mat4.identity(mat4.create());
    const [yaw, pitch] = wheel ? [Math.PI / 2 - 0.35, 0.1] : items[i].view || [Math.PI - 0.75, 0.4];
    out.put(i, shoot(r, w, h, [lo, hi], yaw, pitch, () => r.drawLit(up, id)));
    deleteMesh(r.gl, up);
  }
  return out.url();
}
