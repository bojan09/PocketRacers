// Ghosts: a time trial is recorded ten times a second and played back as a
// see-through car next to the next attempt. A run is a flat list of whole
// numbers, small enough to keep one per track.

import { loopDelta, wrap } from '../core/util.js';

export const GHOST_STEP = 0.1; // seconds between samples
const FIELDS = 5; // z / 8, x * 1000, route, air * 100, spin * 100
const MAX = 3600 * FIELDS; // six minutes

export class GhostRecorder {
  constructor() {
    this.data = [];
    this.next = 0;
  }

  sample(clock, p) {
    if (clock < this.next || this.data.length >= MAX) return;
    this.next += GHOST_STEP;
    this.data.push(Math.round(p.z / 8), Math.round(p.x * 1000), p.route, Math.round(p.air * 100), Math.round(p.spin * 100));
  }
}

/** A usable recording, or null. */
export function checkGhost(g) {
  if (!g || typeof g !== 'object' || !Array.isArray(g.data) || g.data.length < FIELDS * 20 || g.data.length > MAX || g.data.length % FIELDS) return null;
  if (!g.data.every((v) => Number.isInteger(v) && Math.abs(v) < 1e7) || typeof g.car !== 'string' || !(g.time > 0)) return null;
  return g;
}

export class GhostPlayer {
  /** @param track the built track the ghost was recorded on */
  constructor(ghost, track) {
    this.data = ghost.data;
    this.track = track;
    this.count = ghost.data.length / FIELDS;
    /** Same fields as a car's state, for the renderer. */
    this.p = { z: 0, prevZ: 0, x: 0, prevX: 0, route: 0, air: 0, prevAir: 0, spin: 0, roll: 0, rampRoll: 0, latVel: 0, steer: 0, speed: 0, airborne: false, rampPitch: 0, vy: 0 };
    this.done = false;
  }

  /** Move to `clock` seconds after GO. */
  seek(clock) {
    const p = this.p;
    const L = this.track.length;
    const k = Math.max(0, clock) / GHOST_STEP;
    const i = Math.min(this.count - 2, Math.floor(k));
    this.done = k > this.count - 1;
    const u = Math.min(1, k - i);
    const D = this.data;
    const a = i * FIELDS;
    const b = a + FIELDS;
    const route = D[u < 0.5 ? a + 2 : b + 2];
    if (route > this.track.routes.length) return;
    const dz = loopDelta(D[a] * 8, D[b] * 8, L);
    p.z = p.prevZ = wrap(D[a] * 8 + dz * u, L);
    p.speed = dz / GHOST_STEP;
    // Sideways positions only mix on the same road.
    const same = D[a + 2] === D[b + 2];
    p.x = p.prevX = (same ? D[a + 1] + (D[b + 1] - D[a + 1]) * u : D[u < 0.5 ? a + 1 : b + 1]) / 1000;
    p.route = route;
    p.air = p.prevAir = (D[a + 3] + (D[b + 3] - D[a + 3]) * u) / 100;
    p.spin = (D[a + 4] + (D[b + 4] - D[a + 4]) * u) / 100;
    p.airborne = p.air > 0.02;
  }
}
