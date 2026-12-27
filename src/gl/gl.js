// Thin WebGL helpers: context creation, shader programs and GPU meshes.
// Shaders are GLSL ES 1.00 so they run on WebGL 1 and WebGL 2.

import { FLOATS_PER_VERTEX } from './meshBuilder.js';

export function createContext(canvas, { antialias = true } = {}) {
  const attrs = { antialias, alpha: false, depth: true, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false };
  const gl = canvas.getContext('webgl2', attrs) || canvas.getContext('webgl', attrs) || canvas.getContext('experimental-webgl', attrs);
  return gl || null;
}

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s);
    gl.deleteShader(s);
    throw new Error(`Shader compile failed: ${log}`);
  }
  return s;
}

export function createProgram(gl, vsSrc, fsSrc, attribNames) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fsSrc));
  attribNames.forEach((name, i) => gl.bindAttribLocation(p, i, name));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`Program link failed: ${gl.getProgramInfoLog(p)}`);
  const uniforms = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const info = gl.getActiveUniform(p, i);
    const name = info.name.replace(/\[0\]$/, '');
    uniforms[name] = gl.getUniformLocation(p, info.name);
  }
  return { program: p, uniforms, attribCount: attribNames.length };
}

// GPU vertex layout (24 bytes): position (3 floats), normal (3 signed bytes)
// + ambient occlusion, colour + emissive (4 bytes), material (4 bytes:
// specular, surface detail, metal, paint flag / wind sway).
export const GPU_STRIDE = 24;

/**
 * Pack float vertex data into the compact GPU layout: half the memory and
 * bandwidth of the CPU-side layout, with no visible difference.
 */
export function packVertices(src, count) {
  const out = new ArrayBuffer(count * GPU_STRIDE);
  const f = new Float32Array(out);
  const i8 = new Int8Array(out);
  const u8 = new Uint8Array(out);
  const b = (v) => (v <= 0 ? 0 : v >= 1 ? 255 : (v * 255 + 0.5) | 0);
  for (let i = 0, k = 0; i < count; i++, k += FLOATS_PER_VERTEX) {
    const w = i * 6;
    const o = i * GPU_STRIDE;
    f[w] = src[k];
    f[w + 1] = src[k + 1];
    f[w + 2] = src[k + 2];
    i8[o + 12] = Math.round(src[k + 3] * 127);
    i8[o + 13] = Math.round(src[k + 4] * 127);
    i8[o + 14] = Math.round(src[k + 5] * 127);
    i8[o + 15] = 127;
    u8[o + 16] = b(src[k + 6]);
    u8[o + 17] = b(src[k + 7]);
    u8[o + 18] = b(src[k + 8]);
    u8[o + 19] = b(src[k + 9]);
    u8[o + 20] = b(src[k + 10]);
    u8[o + 21] = b(src[k + 11]);
  }
  return out;
}

/** Upload a MeshBuilder to a static GPU buffer. */
export function uploadMesh(gl, builder) {
  const b = builder.vertexCount ? builder.bounds() : { center: [0, 0, 0], radius: 0 };
  return uploadPacked(gl, packVertices(builder.array(), builder.vertexCount), null, b);
}

/**
 * Upload packed vertices, optionally indexed (Uint16Array).
 * @returns {{buffer, index, count, center, radius, bytes}}
 */
export function uploadPacked(gl, vertices, indices, bounds) {
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  let index = null;
  if (indices) {
    index = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  }
  return {
    buffer,
    index,
    count: indices ? indices.length : vertices.byteLength / GPU_STRIDE,
    center: bounds.center,
    radius: bounds.radius,
    bytes: vertices.byteLength + (indices ? indices.byteLength : 0),
  };
}

export function deleteMesh(gl, mesh) {
  if (mesh?.buffer) gl.deleteBuffer(mesh.buffer);
  if (mesh?.index) gl.deleteBuffer(mesh.index);
}

/** Bind the standard lit-mesh vertex layout (attributes 0..3). */
export function bindLitMesh(gl, mesh) {
  gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, GPU_STRIDE, 0);
  gl.vertexAttribPointer(1, 4, gl.BYTE, true, GPU_STRIDE, 12);
  gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, GPU_STRIDE, 16);
  gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, GPU_STRIDE, 20);
}

/** Bind only positions of a lit mesh (shadow pass). */
export function bindPositions(gl, mesh) {
  gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, GPU_STRIDE, 0);
}

/** Issue the draw call for a bound mesh. */
export function drawMesh(gl, mesh) {
  if (mesh.index) {
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.index);
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
  } else gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
}

/**
 * Instanced drawing: built into WebGL 2, an extension on WebGL 1. Returns
 * null when neither is available (callers fall back to one draw each).
 */
export function instancing(gl) {
  if (typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext) {
    return {
      divisor: (i, n) => gl.vertexAttribDivisor(i, n),
      draw(mesh, n) {
        if (mesh.index) {
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.index);
          gl.drawElementsInstanced(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0, n);
        } else gl.drawArraysInstanced(gl.TRIANGLES, 0, mesh.count, n);
      },
    };
  }
  const ext = gl.getExtension('ANGLE_instanced_arrays');
  if (!ext) return null;
  return {
    divisor: (i, n) => ext.vertexAttribDivisorANGLE(i, n),
    draw(mesh, n) {
      if (mesh.index) {
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.index);
        ext.drawElementsInstancedANGLE(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0, n);
      } else ext.drawArraysInstancedANGLE(gl.TRIANGLES, 0, mesh.count, n);
    },
  };
}

const HIGHP = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`;

// The lit shader comes in variants selected with #defines:
//   INSTANCED  per-instance position/yaw/scale (world props)
//   CAR        car paint: finishes, clear coat, wrap texture and neon
//   LOW        weak devices: one detail lookup, no shadow filtering
export const LIT_VS = `
attribute vec3 aPos;
attribute vec4 aNormal;
attribute vec4 aColor;
attribute vec4 aMat;
#ifdef INSTANCED
attribute vec4 aInst; // position, scale
attribute vec4 aInst2; // cos yaw, sin yaw, tint, phase
uniform vec4 uWind; // direction x/z, strength, time
#else
uniform mat4 uModel;
#endif
uniform mat4 uViewProj;
uniform mat4 uLightVP;
uniform vec3 uCamPos;
uniform vec3 uSunDirV;
varying vec3 vNormal;
varying vec4 vColor;
varying vec4 vMat;
varying vec3 vRel;
varying vec3 vWorld;
varying vec4 vShadow;
#ifdef CAR
varying vec3 vLocal;
varying vec3 vLocalN;
#endif
void main() {
#ifdef INSTANCED
  vec3 p = aPos * aInst.w;
  float sway = aMat.w * uWind.z;
  float ph = uWind.w * 1.7 + aInst2.w;
  p.xz += uWind.xy * sway * (0.55 + 0.45 * sin(ph) + 0.25 * sin(ph * 2.7 + aPos.y));
  vec4 w = vec4(p.x * aInst2.x + p.z * aInst2.y, p.y, p.z * aInst2.x - p.x * aInst2.y, 1.0);
  w.xyz += aInst.xyz;
  vNormal = vec3(aNormal.x * aInst2.x + aNormal.z * aInst2.y, aNormal.y, aNormal.z * aInst2.x - aNormal.x * aInst2.y);
  vColor = vec4(aColor.rgb * mix(aInst2.z, 1.0, aColor.a), aColor.a);
#else
  vec4 w = uModel * vec4(aPos, 1.0);
  vNormal = (uModel * vec4(aNormal.xyz, 0.0)).xyz;
  vColor = aColor;
#endif
#ifdef CAR
  vLocal = aPos;
  vLocalN = aNormal.xyz;
#endif
  vMat = vec4(aMat.xyz, aNormal.w);
#ifdef CAR
  vMat.y = aMat.w; // cars: paint flag instead of ground detail
#endif
  vWorld = w.xyz;
  // Camera-relative position interpolates exactly; distance is taken per
  // pixel so fog stays correct across large triangles (water, terrain).
  vRel = w.xyz - uCamPos;
  // Normal-offset shadow lookup avoids self-shadowing acne. The offset is
  // flipped toward the sun so it works whichever way a face is wound.
  vec3 nn = normalize(vNormal);
  nn *= sign(dot(nn, uSunDirV) + 1e-4);
  vShadow = uLightVP * vec4(w.xyz + nn * 0.13, 1.0);
  gl_Position = uViewProj * w;
}`;

export const LIT_FS = `${HIGHP}
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSkyAmb;
uniform vec3 uGroundAmb;
uniform vec3 uFogColor;
uniform vec4 uFog; // near, far, ground-fog density, ground-fog height
uniform vec3 uTint;
uniform vec3 uSkyTop;
uniform vec3 uSkyHorizon;
uniform vec3 uGroundRefl;
uniform vec3 uGlowRefl;
uniform sampler2D uDetail;
uniform sampler2D uShadowMap;
uniform float uShadowOn;
uniform float uShadowTexel;
uniform float uShadowSoft;
uniform float uWater;
uniform float uTime;
uniform float uWet;
uniform float uFrost; // snow on whatever faces up
uniform vec4 uGrid; // glowing ground grid: colour, cell size (0 = off)
varying vec3 vNormal;
varying vec4 vColor;
varying vec4 vMat;
varying vec3 vRel;
varying vec3 vWorld;
varying vec4 vShadow;
#ifdef CAR
varying vec3 vLocal;
varying vec3 vLocalN;
uniform sampler2D uWrap; // patterns and stickers, see render3d/wrap.js
uniform vec4 uWrapBox; // nose z, length, height, half width
uniform vec2 uWrapOn; // wrap present, ride height
uniform vec4 uFinish; // gloss, metal, colour shift, inner glow
uniform vec3 uNeon;
uniform vec2 uSiren; // how bright the two groups of flashing lamps are
uniform sampler2D uMudMap; // where mud sticks first, how much is left (see render3d/mud.js)
uniform vec3 uMud; // level, spread over the body by the map, rubbed off by hand
#endif

vec3 skyColour(vec3 d) {
  if (d.y < 0.0) return mix(uSkyHorizon, uGroundRefl, clamp(-d.y * 3.0, 0.0, 1.0));
  return mix(uSkyHorizon, uSkyTop, pow(d.y, 0.5));
}

float pcf(vec2 uv, float z) {
  // Bilinear-weighted 2x2 comparison: smooth one-texel penumbra.
  float size = 1.0 / uShadowTexel;
  vec2 st = uv * size - 0.5;
  vec2 f = fract(st);
  vec2 base = (floor(st) + 0.5) * uShadowTexel;
  float s00 = step(z, texture2D(uShadowMap, base).r);
  float s10 = step(z, texture2D(uShadowMap, base + vec2(uShadowTexel, 0.0)).r);
  float s01 = step(z, texture2D(uShadowMap, base + vec2(0.0, uShadowTexel)).r);
  float s11 = step(z, texture2D(uShadowMap, base + vec2(uShadowTexel, uShadowTexel)).r);
  return mix(mix(s00, s10, f.x), mix(s01, s11, f.x), f.y);
}

float shadowAt(vec4 sp, float ndl) {
  vec3 p = sp.xyz / sp.w * 0.5 + 0.5;
  if (p.x <= 0.0 || p.x >= 1.0 || p.y <= 0.0 || p.y >= 1.0 || p.z >= 1.0) return 1.0;
  float z = p.z - (0.0003 + 0.0012 * (1.0 - ndl));
  float s;
  if (uShadowSoft > 0.5) {
    // Wider tent filter: four bilinear lookups offset by half a texel.
    float o = uShadowTexel * 0.75;
    s = 0.25 * (pcf(p.xy + vec2(-o, -o), z) + pcf(p.xy + vec2(o, -o), z) + pcf(p.xy + vec2(-o, o), z) + pcf(p.xy + vec2(o, o), z));
  } else {
    s = pcf(p.xy, z);
  }
  // Fade out toward the edge of the shadow map.
  float edge = smoothstep(0.0, 0.12, min(min(p.x, 1.0 - p.x), min(p.y, 1.0 - p.y)));
  return mix(1.0, s, edge);
}

#ifdef CAR
// The wrap is projected from the sides and from above (unfolding over the
// nose and tail), blending where the body curves from one to the other.
void wrapUv(vec3 p, vec3 n, out vec2 top, out vec2 side) {
  float L = uWrapBox.y;
  float H = uWrapBox.z;
  float h = clamp((p.y - uWrapOn.y) / H, 0.0, 1.0);
  float u = p.z - uWrapBox.x;
  float fold = smoothstep(0.35, 0.9, abs(n.z)) * sign(n.z) * (1.0 - h) * H;
  top = vec2((u + fold + H) / (L + 2.0 * H), 0.81 + 0.186 * clamp(p.x / uWrapBox.w, -1.0, 1.0));
  side = vec2(u / L, (p.x > 0.0 ? 0.616 : 0.306) - 0.302 * h);
}
vec4 wrapAt(vec3 p, vec3 n) {
  vec2 top;
  vec2 side;
  wrapUv(p, n, top, side);
  return mix(texture2D(uWrap, top), texture2D(uWrap, side), smoothstep(0.52, 0.64, abs(n.x)));
}
vec2 mudAt(vec3 p, vec3 n) {
  vec2 top;
  vec2 side;
  wrapUv(p, n, top, side);
  return mix(texture2D(uMudMap, top).ra, texture2D(uMudMap, side).ra, smoothstep(0.52, 0.64, abs(n.x)));
}
#endif

void main() {
  vec3 n = normalize(gl_FrontFacing ? vNormal : -vNormal);
  if (uWater > 0.5) {
    n = normalize(vec3(
      sin(vWorld.x * 0.37 + uTime * 1.3) * 0.05 + sin(vWorld.z * 0.9 - uTime * 1.7) * 0.03,
      1.0,
      cos(vWorld.z * 0.31 + uTime * 1.1) * 0.05 + cos(vWorld.x * 0.8 + uTime * 1.9) * 0.03));
  }
  vec3 V = normalize(-vRel);
  float ao = vMat.w;
  float ndl = max(dot(n, uSunDir), 0.0);
  float sh = uShadowOn > 0.5 && ndl > 0.0 ? shadowAt(vShadow, ndl) : 1.0;
  float diff = ndl * sh * (0.55 + 0.45 * ao);
  vec3 amb = mix(uGroundAmb, uSkyAmb, n.y * 0.5 + 0.5) * ao;
  float spec = vMat.x;
  float metal = vMat.z;
  vec3 base = vColor.rgb * uTint;
#ifdef CAR
  float inner = 0.0;
  if (uWrapOn.x > 0.5) {
    vec4 w = wrapAt(vLocal, normalize(vLocalN)) * step(0.9, vMat.y);
    base = base * (1.0 - w.a) + w.rgb * uTint;
  }
  if (vMat.y > 0.3) { // painted panels
    spec = uFinish.x;
    metal = uFinish.y;
    inner = uFinish.w;
    if (uFinish.z > 0.0) { // colour that turns with the viewing angle
      float turn = 1.0 - max(dot(n, V), 0.0);
      base = mix(base, base.brg * 0.8 + 0.12, smoothstep(0.1, 0.75, turn) * uFinish.z);
    }
  }
  if (uMud.x > 0.0) {
    float mud = uMud.x * 0.6;
    float thick = 0.4;
    if (uMud.y > 0.5) {
      vec2 m = mudAt(vLocal, normalize(vLocalN));
      float from = 1.0 - uMud.x * 0.86;
      mud = smoothstep(from - 0.03, from + 0.03, m.x) * mix(1.0, m.y, uMud.z);
      thick = smoothstep(from, from + 0.35, m.x);
    }
    base = mix(base, mix(vec3(0.42, 0.27, 0.14), vec3(0.23, 0.13, 0.06), thick), mud * 0.96);
    spec *= 1.0 - 0.85 * mud;
    metal *= 1.0 - mud;
    inner *= 1.0 - mud;
  }
#else
  float d1 = texture2D(uDetail, vWorld.xz * 0.29).r;
#ifdef LOW
  float detail = mix(1.0, 0.74 + 0.52 * d1, vMat.y);
#else
  float d2 = texture2D(uDetail, vWorld.xz * 0.023).g;
  float detail = mix(1.0, (0.74 + 0.52 * d1) * (0.84 + 0.32 * d2), vMat.y);
  // Wet ground: puddles gather in the low patches and mirror the sky.
  if (uWet > 0.0 && n.y > 0.8) {
    float puddle = smoothstep(0.62, 0.35, d2) * uWet;
    spec = max(spec, 0.25 * uWet + 0.75 * puddle);
    base *= 1.0 - 0.35 * uWet;
    detail = mix(detail, 1.0, puddle * 0.7);
  }
#endif
  base *= detail;
  base = mix(base, vec3(0.9, 0.94, 1.0), uFrost * smoothstep(0.25, 0.65, n.y));
#endif
#ifdef CAR
  amb *= 1.3; // bounce light off the road keeps car sides from going flat
#endif
  vec3 col = base * (amb + uSunColor * diff) * (1.0 - 0.5 * metal);
  if (spec > 0.0) {
    float ndv = max(dot(n, V), 0.0);
    vec3 R = reflect(-V, n);
    vec3 env = skyColour(R) + uGlowRefl * smoothstep(0.35, 0.0, abs(R.y - 0.08));
#ifdef CAR
    // A soft bright band along the horizon draws the body's curves.
    env += (uSkyHorizon * 0.5 + uSunColor * 0.25) * smoothstep(0.3, 0.0, abs(R.y - 0.2));
#endif
    float lit = (0.55 + 0.45 * sh) * (0.35 + 0.65 * ao);
    // Metal mirrors its surroundings in its own colour.
    col += base * env * metal * (0.75 + 0.5 * R.y) * lit * 1.5;
    float fres = 0.05 + 0.95 * pow(1.0 - ndv, 4.0);
    col = mix(col, env * lit, fres * spec);
    vec3 H = normalize(uSunDir + V);
    float ndh = max(dot(n, H), 0.0);
    col += uSunColor * pow(ndh, 90.0) * spec * 1.6 * sh;
#ifdef CAR
    // Broad sheen of metallic paint under the clear coat.
    col += base * uSunColor * pow(ndh, 14.0) * metal * 0.7 * sh;
#endif
  }
#ifdef CAR
  col += base * inner;
  // Neon strips take their colour from the car (it may pulse).
  float glow = vColor.a;
  if (vMat.y > 0.05 && vMat.y < 0.2) glow *= vMat.y < 0.125 ? uSiren.x : uSiren.y;
  col = mix(col, (vMat.y > 0.2 && vMat.y < 0.3 ? uNeon : vColor.rgb) * 1.25, glow);
#else
  vec3 lit = vColor.rgb * 1.25;
  if (uWater > 1.5) {
    // Lava: dark crust drifting over bright cracks.
    float c = texture2D(uDetail, vWorld.xz * 0.021 + uTime * vec2(0.004, 0.0025)).g;
    float c2 = texture2D(uDetail, vWorld.xz * 0.055 - uTime * vec2(0.003, 0.005)).g;
    float hot = smoothstep(0.1, 0.0, abs(c - 0.5)) + 0.7 * smoothstep(0.09, 0.0, abs(c2 - 0.52));
    lit = mix(vec3(0.24, 0.05, 0.03), vec3(1.0, 0.42, 0.06), clamp(hot, 0.0, 1.0)) + vec3(0.6, 0.45, 0.1) * max(0.0, hot - 0.9);
  }
  col = mix(col, lit, vColor.a);
  if (uGrid.w > 0.0) {
    vec2 g = abs(fract(vWorld.xz / uGrid.w - 0.5) - 0.5) * uGrid.w;
    float w = 0.05 + length(vRel) * 0.0016;
    col += uGrid.rgb * (smoothstep(w * 2.0, w * 0.6, min(g.x, g.y)) + 0.18 * exp(-min(g.x, g.y) * 1.6));
  }
#endif
  float dist = length(vRel);
  float f = clamp((dist - uFog.x) / (uFog.y - uFog.x), 0.0, 1.0);
  f = f * f * (3.0 - 2.0 * f);
#ifndef LOW
  // Low-lying mist: thicker near the ground, clear above.
  if (uFog.z > 0.0) f = max(f, (1.0 - exp(-dist * uFog.z)) * clamp(1.0 - (vWorld.y - uFog.w) * 0.12, 0.0, 1.0));
#endif
  vec3 fogC = uFogColor + uSunColor * 0.22 * pow(max(dot(vRel / max(dist, 0.001), uSunDir), 0.0), 6.0);
  col = mix(col, fogC, f * (1.0 - 0.35 * vColor.a));
  // Gentle filmic shoulder keeps highlights from clipping.
  col = col * (1.0 + col * 0.08) / (1.0 + col * 0.35);
  gl_FragColor = vec4(col * 1.12, 1.0);
}`;

/** Prefix shader source with variant #defines. */
export const withDefines = (src, defs) => defs.map((d) => `#define ${d}\n`).join('') + src;

export const DEPTH_VS = `
attribute vec3 aPos;
uniform mat4 uLightVP;
#ifdef INSTANCED
attribute vec4 aInst;
attribute vec4 aInst2;
void main() {
  vec3 p = aPos * aInst.w;
  gl_Position = uLightVP * vec4(vec3(p.x * aInst2.x + p.z * aInst2.y, p.y, p.z * aInst2.x - p.x * aInst2.y) + aInst.xyz, 1.0);
}
#else
uniform mat4 uModel;
void main() { gl_Position = uLightVP * uModel * vec4(aPos, 1.0); }
#endif`;

export const DEPTH_FS = `
precision mediump float;
void main() { gl_FragColor = vec4(1.0); }`;

// Full-screen sky: gradient, sun disc and glow from the view ray.
export const SKY_VS = `
attribute vec3 aPos;
varying vec2 vNdc;
void main() {
  vNdc = aPos.xy;
  gl_Position = vec4(aPos.xy, 1.0, 1.0);
}`;

export const SKY_FS = `${HIGHP}
uniform mat4 uInvViewProj;
uniform vec3 uSkyTop;
uniform vec3 uSkyHorizon;
uniform vec3 uFogColor;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uStars;
uniform float uMode; // see SKY_MODES in render3d/environment.js
uniform float uTime;
varying vec2 vNdc;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main() {
  vec4 a = uInvViewProj * vec4(vNdc, -1.0, 1.0);
  vec4 b = uInvViewProj * vec4(vNdc, 1.0, 1.0);
  vec3 d = normalize(b.xyz / b.w - a.xyz / a.w);
  float h = d.y;
  vec3 col = h < 0.0 ? uFogColor : mix(uSkyHorizon, uSkyTop, pow(clamp(h, 0.0, 1.0), 0.55));
  col = mix(uFogColor, col, smoothstep(-0.02, 0.12, h));
  float s = max(dot(d, uSunDir), 0.0);
  bool retro = uMode > 2.5 && uMode < 3.5;
  if (!retro) col += uSunColor * (pow(s, 900.0) * 3.0 + pow(s, 48.0) * 0.35 + pow(s, 6.0) * 0.12);
  if (uStars > 0.0) {
    // Night: a sparse field of twinkle-free stars fixed to the sky.
    vec3 cell = floor(d * 260.0);
    float r = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
    float star = step(0.9965, r) * smoothstep(0.04, 0.3, h);
    col += vec3(star * uStars * (0.6 + 0.4 * fract(r * 97.0)));
  }
  if (uMode > 0.5 && h > -0.02) {
    if (uMode < 1.5) {
      // City: light pollution over the roofs, lit clouds drifting above.
      float n = noise(d.xz / (h + 0.25) * 2.2 + uTime * 0.01);
      col += uSkyHorizon * (0.55 * exp(-h * 7.0) + 0.35 * n * exp(-h * 3.0));
    } else if (uMode < 2.5) {
      // Northern lights: folded curtains that wander slowly.
      vec2 p = d.xz / (h + 0.22);
      float w = p.x * 1.5 + sin(p.y * 1.3 + uTime * 0.11) * 1.1 + noise(p * 1.3 + uTime * 0.04) * 1.8;
      float curtain = pow(0.5 + 0.5 * sin(w), 7.0) + 0.5 * pow(0.5 + 0.5 * sin(w * 1.7 + 2.0), 9.0);
      float ray = 0.65 + 0.35 * noise(vec2(w * 9.0, uTime * 0.25));
      float k = curtain * ray * smoothstep(0.03, 0.22, h) * smoothstep(1.0, 0.35, h);
      col += mix(vec3(0.12, 0.95, 0.55), vec3(0.45, 0.3, 0.95), smoothstep(0.2, 0.65, h)) * k * 0.62;
    } else if (retro) {
      // Striped sunset disc.
      float r = acos(clamp(dot(d, uSunDir), -1.0, 1.0)) / 0.27;
      float v = (d.y - uSunDir.y) / 0.27;
      float gap = step(0.0, v + 0.12) + step(0.16 + 0.34 * clamp(-v, 0.0, 1.0), fract(v * 5.5));
      float disc = smoothstep(1.0, 0.985, r) * min(1.0, gap);
      col += vec3(1.0, 0.25, 0.6) * 0.28 * exp(-max(r - 1.0, 0.0) * 2.2);
      col = mix(col, mix(vec3(1.0, 0.18, 0.55), vec3(1.0, 0.86, 0.3), clamp(v * 0.5 + 0.5, 0.0, 1.0)), disc);
    } else if (uMode < 4.5) {
      // The Earth, lit from the sun's side.
      vec3 e = normalize(vec3(-0.5, 0.36, -0.78));
      vec3 ex = normalize(cross(vec3(0.0, 1.0, 0.0), e));
      vec3 ey = cross(e, ex);
      vec2 q = vec2(dot(d, ex), dot(d, ey)) / 0.17;
      float rr = dot(q, q);
      if (rr < 1.0 && dot(d, e) > 0.0) {
        vec3 n = q.x * ex + q.y * ey - sqrt(1.0 - rr) * e;
        vec2 g = vec2(atan(q.x, sqrt(1.0 - rr)) + uTime * 0.004, asin(clamp(q.y, -1.0, 1.0)));
        float land = smoothstep(0.52, 0.6, noise(g * 2.4 + 3.0) * 0.65 + noise(g * 6.0) * 0.35);
        float cloud = smoothstep(0.5, 0.78, noise(g * vec2(3.0, 6.0) + 9.0) * 0.6 + noise(g * 11.0) * 0.4);
        vec3 c = mix(vec3(0.06, 0.25, 0.62), vec3(0.2, 0.42, 0.18), land);
        c = mix(c, vec3(1.0), cloud * 0.85);
        c += vec3(0.25, 0.5, 1.0) * pow(rr, 4.0) * 0.6;
        col = c * (0.06 + 1.1 * max(dot(n, uSunDir), 0.0));
      } else {
        col += vec3(0.2, 0.45, 1.0) * 0.5 * exp(-(sqrt(rr) - 1.0) * 9.0) * step(0.0, dot(d, e));
        // The Milky Way.
        float band = exp(-pow(dot(d, normalize(vec3(0.6, 0.5, 0.45))) * 4.5, 2.0));
        col += vec3(0.28, 0.27, 0.36) * band * (0.35 + 0.65 * noise(d.xy * 7.0 + d.z * 5.0)) * 0.6 * uStars;
      }
    } else if (uMode > 5.5) {
      // An enormous moon behind thin cloud, hung lower than the light it gives.
      vec3 e = normalize(uSunDir * vec3(1.0, 0.6, 1.0));
      vec3 ex = normalize(cross(vec3(0.0, 1.0, 0.0), e));
      vec2 q = vec2(dot(d, ex), dot(d, cross(e, ex))) / 0.17;
      float rr = dot(q, q);
      float front = step(0.0, dot(d, e));
      vec2 t = vec2(q.x * 0.8 + q.y * 0.6, q.y * 0.8 - q.x * 0.6); // turned, so no grid shows
      float n = noise(q * 1.7 + 4.0) * 0.5 + noise(t * 2.9 + 1.5) * 0.35 + noise(q.yx * 5.3) * 0.15;
      vec3 disc = vec3(1.0, 0.78, 0.46) * (0.66 + 0.42 * smoothstep(0.32, 0.62, n)) * (1.0 - 0.3 * rr);
      col = mix(col, disc, smoothstep(1.0, 0.96, rr) * front);
      col += vec3(0.95, 0.42, 0.2) * 0.42 * exp(-max(sqrt(rr) - 1.0, 0.0) * 2.6) * step(1.0, rr) * front;
      float haze = noise(vec2(d.x * 3.0 + uTime * 0.012, h * 16.0));
      col = mix(col, uSkyHorizon * 0.7, smoothstep(0.5, 0.85, haze) * smoothstep(0.5, 0.06, h) * 0.7);
    } else {
      // Smoke: dark banks, lit from below.
      vec2 p = d.xz / (h + 0.18);
      float n = noise(p * 1.1 + uTime * 0.012) * 0.6 + noise(p * 2.9 - uTime * 0.02) * 0.4;
      float bank = smoothstep(0.35, 0.75, n) * smoothstep(0.0, 0.2, h);
      col = mix(col, mix(uSkyHorizon * 0.55, uSkyTop * 0.75, smoothstep(0.0, 0.5, h)), bank * 0.8);
      col += uSkyHorizon * smoothstep(0.55, 0.3, n) * exp(-h * 5.0) * 0.35;
    }
  }
  gl_FragColor = vec4(col, 1.0);
}`;

/** Tileable procedural detail texture: R = fine grain, G = large patches. */
/**
 * Mipmapped texture from a canvas with see-through parts (vehicle wraps).
 */
export function createWrapTexture(gl, canvas) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  return tex;
}

export function createDetailTexture(gl, size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const lattice = (period, seed) => {
    const v = new Float32Array(period * period);
    let x = seed;
    for (let i = 0; i < v.length; i++) {
      x = (x * 1664525 + 1013904223) >>> 0;
      v[i] = x / 4294967296;
    }
    return (u, w) => {
      const fx = (u * period) / size;
      const fy = (w * period) / size;
      const x0 = Math.floor(fx);
      const y0 = Math.floor(fy);
      const tx = fx - x0;
      const ty = fy - y0;
      const sx = tx * tx * (3 - 2 * tx);
      const sy = ty * ty * (3 - 2 * ty);
      const at = (i, j) => v[(((j % period) + period) % period) * period + (((i % period) + period) % period)];
      const a = at(x0, y0);
      const b = at(x0 + 1, y0);
      const cc = at(x0, y0 + 1);
      const d = at(x0 + 1, y0 + 1);
      return a + (b - a) * sx + (cc - a) * sy + (a - b - cc + d) * sx * sy;
    };
  };
  const fine = [lattice(16, 1), lattice(32, 2), lattice(64, 3), lattice(128, 4)];
  const macro = [lattice(4, 7), lattice(8, 8)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const f = fine[0](x, y) * 0.4 + fine[1](x, y) * 0.3 + fine[2](x, y) * 0.2 + fine[3](x, y) * 0.1;
      const m = macro[0](x, y) * 0.65 + macro[1](x, y) * 0.35;
      const i = (y * size + x) * 4;
      img.data[i] = Math.round(f * 255);
      img.data[i + 1] = Math.round(m * 255);
      img.data[i + 2] = 128;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  return tex;
}

/**
 * Directional-light shadow map. Uses a depth texture (WebGL 2, or WebGL 1
 * with WEBGL_depth_texture). Returns null when unsupported.
 */
export function createShadowMap(gl, size) {
  const isGL2 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
  if (!isGL2 && !gl.getExtension('WEBGL_depth_texture')) return null;
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  if (isGL2) gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, size, size, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT, size, size, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0);
  // WebGL 1 framebuffers need a colour attachment on some drivers.
  let colour = null;
  if (!isGL2) {
    colour = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, colour);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA4, size, size);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, colour);
  } else {
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
  }
  const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if (!ok) return null;
  return { tex, fb, size };
}

// Billboarded particles / blob shadows: position, rgba colour, uv.
export const FX_VS = `
attribute vec3 aPos;
attribute vec4 aColor;
attribute vec2 aUv;
uniform mat4 uViewProj;
varying vec4 vColor;
varying vec2 vUv;
void main() {
  vColor = aColor;
  vUv = aUv;
  gl_Position = uViewProj * vec4(aPos, 1.0);
}`;

export const FX_FS = `
precision mediump float;
uniform sampler2D uTex;
varying vec4 vColor;
varying vec2 vUv;
void main() {
  float a = texture2D(uTex, vUv).a;
  gl_FragColor = vec4(vColor.rgb, vColor.a * a);
}`;

/** Soft round sprite texture generated in code. */
export function createSoftTexture(gl, size = 64) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, size, size);
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return tex;
}
