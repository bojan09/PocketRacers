// AI racing driver. Produces the same input a player would (steer,
// throttle, brake, nitro) from what it can "see": the curvature ahead, the
// cars around it, ramps and boost pads. It drives the shared physics, so it
// obeys exactly the same rules as the player. Pure logic, unit-tested.

import { clamp, loopDelta, mulberry32 } from '../core/util.js';
import { HAZARDS, hazardPose } from '../world/hazards.js';

export const DIFFICULTY = {
  // Little Driver races: one step below the event's own level.
  // `refill` is nitro per second: rivals don't collect it on the road, so
  // this stands for the stars and stunts a driver of that level would get.
  kid: { skill: 0.8, corner: 0.72, nitro: 0.2, refill: 0.05 },
  easy: { skill: 0.86, corner: 0.8, nitro: 0.4, refill: 0.05 },
  normal: { skill: 0.93, corner: 0.9, nitro: 0.8, refill: 0.08 },
  hard: { skill: 0.99, corner: 0.98, nitro: 1, refill: 0.17 },
  expert: { skill: 1.03, corner: 1, nitro: 1, refill: 0.26 },
};
/** The next easier AI level (for Little Driver races). */
export const EASIER = { kid: 'kid', easy: 'kid', normal: 'easy', hard: 'normal', expert: 'normal' };
const RUBBER_BAND = 9000; // sim units of gap before catch-up/slow-down kicks in

export class AIDriver {
  /**
   * @param session  DrivingSession
   * @param body     the racer body this AI drives
   * @param o.difficulty  'easy' | 'normal' | 'hard'
   * @param o.seed   personality (preferred lane, jump-happiness)
   */
  constructor(session, body, { difficulty = 'normal', seed = 1 } = {}) {
    this.session = session;
    this.body = body;
    this.level = DIFFICULTY[difficulty] || DIFFICULTY.normal;
    const rand = mulberry32(seed * 7919 + 13);
    this.rand = rand;
    this.lane = (rand() - 0.5) * 0.7; // personal preferred line
    this.jumpy = rand() < 0.6; // goes for ramps
    this.mood = 0.97 + rand() * 0.05; // small per-driver pace spread
    this.cunning = this.level.nitro * (0.25 + rand() * 0.6); // how often it takes shortcuts
    this.plan = 0; // the shortcut it is heading for
    this.pose = { x: 0, y: 0, yaw: 0, roll: 0, on: true, power: 1, warn: false };
    this.out = { steer: 0, analog: true, throttle: 1, brake: 0, nitro: false };
    this.enabled = true;
  }

  onLand() {
    this.body.p.nitroFuel = Math.min(1, this.body.p.nitroFuel + 0.25);
  }

  /** How far around the lap this car is (for rubber-banding). */
  static progress(p, L) {
    const behindLine = !p.halfway && p.z > L * 0.75;
    return (p.lap - 1) * L + (behindLine ? p.z - L : p.z);
  }

  input(dt) {
    const o = this.out;
    if (!this.enabled) {
      o.throttle = 0;
      o.brake = 0;
      o.steer = 0;
      o.nitro = false;
      return o;
    }
    const S = this.session;
    const T = S.track;
    const L = T.length;
    const p = this.body.p;
    const car = this.body.car;
    const h = car.handling;
    p.nitroFuel = Math.min(1, p.nitroFuel + this.level.refill * dt);

    // --- Look ahead along the track -------------------------------------
    const look = Math.max(4000, p.speed * 1.3);
    let maxCurve = 0;
    let turn = 0; // signed curvature weighted towards nearby bends
    for (let d = 0; d <= look; d += T.segmentLength * 4) {
      const s = T.segAt(p.z + d, p.route || (this.plan && d > 1500 ? this.plan : 0));
      const c = s.curve;
      const assist = 1 - (s.bankAssist || 0);
      maxCurve = Math.max(maxCurve, Math.abs(c) * assist);
      turn += c * (1 - d / (look * 1.5));
    }

    // --- Speed: fastest the bend allows, scaled by skill ----------------
    let skill = this.level.skill * this.mood;
    const player = S.player;
    const gap = AIDriver.progress(p, L) - AIDriver.progress(player, L);
    if (gap > RUBBER_BAND) skill *= 0.93; // well ahead: ease off a little
    else if (gap < -RUBBER_BAND) skill *= 1.05; // well behind: try harder
    let target = h.maxSpeed * skill;
    let spMax = 9;
    if (maxCurve > 0.05) {
      // Lateral demand curve * sp^2 * centrifugal must stay within grip.
      spMax = Math.sqrt((h.steerSpeed * this.level.corner * 0.85) / (maxCurve * h.centrifugal));
      target = Math.min(target, spMax * h.maxSpeed);
    }
    o.throttle = p.speed < target ? 1 : 0;
    o.brake = p.speed > target * 1.12 && !p.airborne ? 0.7 : 0;

    if (T.routes.length) this.chooseRoad(p, T);

    // --- Line: preferred lane, inside of bends, ramps, and traffic ------
    let tx = clamp(this.lane - Math.sign(turn) * Math.min(0.45, Math.abs(turn) * 0.08), -0.75, 0.75);
    if (this.jumpy && !p.route) {
      for (const r of T.ramps || []) {
        const ahead = loopDelta(p.z, r.z0, L);
        if (ahead > 0 && ahead < 9000) tx = r.x;
      }
    }
    for (const b of p.route ? [] : T.boosts || []) {
      const ahead = loopDelta(p.z, b.z0, L);
      if (ahead > 0 && ahead < 5000 && Math.abs(b.x - tx) < 0.5) tx = b.x;
    }
    // Avoid whatever is just ahead in our path: pick the roomier side.
    const others = [S.body, ...S.racers.filter((r) => r !== this.body)];
    for (const ob of others) {
      if (ob.p.route !== p.route) continue;
      const ahead = loopDelta(p.z, ob.p.z, L);
      if (ahead <= 0 || ahead > 2600 + Math.max(0, p.speed - ob.p.speed) * 0.6) continue;
      if (Math.abs(ob.p.x - tx) > this.body.carHalf + ob.carHalf + 0.05) continue;
      const left = ob.p.x - (this.body.carHalf + ob.carHalf + 0.1);
      const right = ob.p.x + (this.body.carHalf + ob.carHalf + 0.1);
      tx = Math.abs(left - p.x) < Math.abs(right - p.x) && left > -0.85 ? left : right < 0.85 ? right : left;
    }
    for (const c of p.route ? [] : S.traffic) {
      const ahead = loopDelta(p.z, c.z, L);
      if (ahead > 0 && ahead < 3500 && Math.abs(c.x - tx) < this.body.carHalf + 0.18) tx = c.x > 0 ? c.x - 0.45 : c.x + 0.45;
    }
    if (!p.route) tx = this.dodge(tx, p, T);
    tx = clamp(tx, -0.85, 0.85);
    // Crossing over to a shortcut and back.
    if (p.route) {
      const r = T.routes[p.route - 1];
      const u = p.z / T.segmentLength - r.i0;
      tx = u >= r.open1 ? -r.side * 1.6 : tx * 0.4;
    } else if (this.plan) {
      const r = T.routes[this.plan - 1];
      const u = p.z / T.segmentLength - r.i0;
      if (u >= 0) tx = r.side * 1.5;
      else tx = r.side * 0.8;
    }

    // --- Steering: aim at the line, cancel the bend's outward push ------
    const seg = T.segAt(p.z, p.route);
    const sp = p.speed / h.maxSpeed;
    const push = (seg.curve * sp * Math.abs(sp) * h.centrifugal * (1 - (seg.bankAssist || 0))) / h.steerSpeed;
    o.steer = p.airborne ? 0 : clamp((tx - p.x) * 2.6 - (p.latVel - push * h.steerSpeed) * 0.25 + push, -1, 1);

    // --- Nitro on straights and through bends the car can take that fast --
    this.nitroTimer = (this.nitroTimer ?? 0) - dt;
    if (this.nitroTimer <= 0) {
      this.nitroTimer = 1;
      this.wantsNitro = this.rand() < this.level.nitro;
    }
    // Once lit, it burns until the tank is nearly empty.
    const room = maxCurve < 0.6 || sp * 1.15 < spMax;
    o.nitro = this.wantsNitro && room && sp > 0.6 && p.nitroFuel > (o.nitro ? 0.04 : 0.25) && !p.airborne;
    return o;
  }

  /** Decide, once per approach, whether to take the next shortcut. */
  chooseRoad(p, T) {
    if (p.route) {
      this.plan = 0;
      return;
    }
    const u = p.z / T.segmentLength;
    if (this.plan) {
      const r = T.routes[this.plan - 1];
      if (u > r.i0 + r.open0 || u < r.i0 - 90) this.plan = 0; // missed it
      return;
    }
    for (const r of T.routes) {
      if (u < r.i0 - 75 || u > r.i0 - 55) continue;
      const key = p.lap * 10 + r.id;
      if (this.asked === key) continue;
      this.asked = key;
      if (!r.gate && this.rand() < this.cunning) this.plan = r.id;
    }
  }

  /** Steer round moving obstacles, judged by where they will be on arrival. */
  dodge(tx, p, T) {
    const S = this.session;
    const speed = Math.max(3000, p.speed);
    for (const h of T.hazards) {
      const ahead = loopDelta(p.z, h.z, T.length);
      if (ahead < -400 || ahead > speed * 1.5) continue;
      const K = HAZARDS[h.kind];
      const q = hazardPose(h, S.time + Math.max(0, ahead) / speed, this.pose);
      if (!q.on || K.hit === 'puff') continue;
      const room = this.body.carHalf + K.half[0] / T.roadHalfWidthM + 0.08;
      if (Math.abs(q.x - tx) > room) continue;
      const left = q.x - room;
      const right = q.x + room;
      if (left < -0.9 && right > 0.9) continue;
      tx = left < -0.9 ? right : right > 0.9 ? left : Math.abs(left - p.x) < Math.abs(right - p.x) ? left : right;
    }
    return tx;
  }
}
