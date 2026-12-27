// Small jobs for rescue vehicles, for very young children: put out fires,
// carry hurt animals, tow broken cars, clear rocks, catch runaway cars.
// Three of the same kind along the road, a minute or two in all. The vehicle
// drives and stops by itself; the child steers and presses one button, and
// even that is optional: nobody can fail or get stuck.
// Same life cycle as a Race, so the game loop treats both alike.

import { approach, clamp, loopDelta, wrap } from '../core/util.js';

export const JOBS = ['fire', 'care', 'tow', 'dig', 'chase'];
export const PER_RUN = 3;

const PACE = { fire: 0.72, care: 0.72, tow: 0.72, dig: 0.78, chase: 0.86 }; // share of the top speed
const FIRST_AT = 210; // metres to the first job
const NEXT_AT = 230; // metres from one to the next
const TOW_FOR = 150; // metres to the workshop
const SLOW_AT = 11; // m/s^2, stopping for a job
/** Where a job is: across the road (half-widths), and how far ahead of the vehicle's nose it stops. */
const PLACE = {
  fire: { x: 1.28, gap: 5, lane: 0.05 },
  care: { x: 0.74, gap: 3.2, lane: 0.12 },
  tow: { x: 0.3, gap: 3.4, lane: 0.3 },
  dig: { x: 0, gap: 1.6, lane: 0 },
};
const TAP = 0.09; // work done by one press
const HOLD = 0.2; // and by a second of holding
const ALONE = 4; // seconds until it goes by itself
const ALONE_RATE = 0.28;
const PRAISE = { fire: 2, care: 2.4, tow: 1.9, dig: 1.5, chase: 2.7 }; // seconds before moving on
const RUN_FROM = 80; // metres ahead a runaway starts
const RUN_PACE = 0.62; // its speed, share of the player's
const CAUGHT_AT = 4.5; // metres between the bumpers

export class Rescue {
  /**
   * @param o.job   one of JOBS
   * @param o.cars  the three broken or runaway cars (makeVehicle), for 'tow' and 'chase'
   * @param o.whom  what needs help at each stop (an animal, a kind of fire)
   */
  constructor(session, { job, cars = [], whom = [] }) {
    this.session = session;
    this.mode = 'rescue';
    this.job = job;
    this.laps = Infinity;
    this.phase = 'racing';
    this.clock = 0;
    this.results = null;
    const S = session;
    S.gravityScale = 1;
    S.trafficCount = 0;
    S.reset();
    S.fun.bonus = {};
    S.player.speed = S.car.handling.maxSpeed * 0.3;
    this.entrants = [S.body];
    /** Metres to sim units, along the road. */
    this.unit = 1 / S.track.metresPerUnit;
    this.nose = S.car.lengthWorld / 2;
    /** What the screen shows. at: 'drive', 'work', 'ok' or 'tow'. left: work to do (1..0). */
    this.view = { job, at: 'drive', i: 0, n: PER_RUN, left: 1 };
    this.spots = [];
    this.working = 0; // seconds the water still runs, the bucket still digs ...
    this.presses = 0;
    this.gateZ = null; // the workshop, while towing
    this.next = null;
    this.whom = whom;
    if (job === 'chase' || job === 'tow') this.cars = this.park(cars);
    this.call();
  }

  /** Cars that this run moves itself (see `held` in DrivingSession). */
  park(cars) {
    const S = this.session;
    const list = S.setRacers(cars.slice(0, PER_RUN).map((car, i) => ({ car, name: '', z: wrap((0.5 + i * 0.02) * S.track.length, S.track.length), x: 3 })));
    for (const r of list) Object.assign(r, { held: true, hidden: true });
    return list;
  }

  emit(at, extra = {}) {
    this.session.emit({ type: 'job', job: this.job, at, i: this.view.i, ...extra });
  }

  /** Somebody needs help: put the next job on the road. */
  call() {
    const v = this.view;
    Object.assign(v, { at: 'drive', left: 1 });
    this.told = false;
    this.time = 0;
    const S = this.session;
    const p = S.player;
    const L = S.track.length;
    const spot = { i: v.i, whom: this.whom[v.i], done: false, doneAt: 0, side: 1 };
    if (this.job === 'chase') {
      const r = this.cars[v.i];
      r.hidden = false;
      r.marked = true;
      this.setCar(r, wrap(p.z + RUN_FROM * this.unit, L), clamp(p.x, -0.5, 0.5));
      Object.assign(spot, { car: r, z: r.p.z, x: r.p.x });
    } else {
      const q = PLACE[this.job];
      const z = this.goodPlace(p.z + (v.i ? NEXT_AT : FIRST_AT) * this.unit);
      const half = this.job === 'tow' ? this.cars[v.i].car.lengthWorld / 2 : 0;
      Object.assign(spot, { z, x: q.x, stop: wrap(z - half - q.gap * this.unit - this.nose, L), lane: q.lane });
      if (this.job === 'tow') {
        const r = this.cars[v.i];
        r.hidden = false;
        this.setCar(r, z, q.x);
        spot.car = r;
      }
      this.clearRoad(z);
    }
    this.spots.push(spot);
    this.spot = spot;
  }

  /** The straightest, flattest open road near z. */
  goodPlace(z) {
    const T = this.session.track;
    const L = T.length;
    let best = Infinity;
    let at = z;
    for (let d = -40; d <= 60; d += 4) {
      const q = wrap(z + d * this.unit, L);
      let cost = Math.abs(d) * 0.01;
      for (let k = -20; k <= 8; k += 4) {
        const s = T.segAt(wrap(q + k * this.unit, L), 0);
        cost += Math.abs(s.curve) * 0.2 + Math.abs(s.slope) * 3 + (s.tunnel ? 4 : 0) + (s.rail ? 1.5 : 0) + (s.bridge ? 2 : 0);
      }
      if (cost < best) [best, at] = [cost, q];
    }
    return at;
  }

  /** Nothing else to bump into or look at around a job. */
  clearRoad(z) {
    const S = this.session;
    const near = (o) => Math.abs(loopDelta(z, o.z, S.track.length)) < 24 * this.unit;
    for (const k of ['props', 'cones', 'animals', 'stars']) S.fun[k] = S.fun[k].filter((o) => !near(o));
  }

  setCar(r, z, x) {
    const p = r.p;
    Object.assign(p, { z, x, prevZ: z, prevX: x, speed: 0, steer: 0, latVel: 0, air: 0, prevAir: 0, rampPitch: 0 });
  }

  step(dt, input) {
    this.clock += dt;
    this.time += dt;
    if (this.working > 0) this.working -= dt;
    const S = this.session;
    const p = S.player;
    const v = this.view;
    const still = v.at === 'work' || v.at === 'ok' || this.phase !== 'racing';
    if (this.phase === 'racing' && !this.told && this.time > (v.i ? 0.2 : 0.9)) {
      this.told = true;
      this.emit('call');
    }
    const cmd = (this.cmd ||= { steer: 0, analog: true, throttle: 0, brake: 0, nitro: false });
    Object.assign(cmd, input);
    if (still) Object.assign(cmd, { steer: 0, analog: true, throttle: 0, brake: 0, nitro: false });
    else {
      // It drives by itself; the brake slows it to a walk, never to a stop.
      const slow = input.brake && p.speed < S.car.handling.maxSpeed * 0.2;
      cmd.throttle = input.brake && !slow ? 0 : 1;
      if (slow) cmd.brake = 0;
      if (this.job !== 'chase') cmd.nitro = false;
      else p.nitroFuel = Math.max(p.nitroFuel, 0.3);
      if (!cmd.nitro) p.speed = Math.min(p.speed, S.car.handling.maxSpeed * PACE[this.job]);
      if (this.spot?.stop !== undefined && v.at === 'drive') this.approachStop(dt);
    }
    S.step(dt, cmd);
    if (still) {
      // Standing at a job; behind a caught runaway both roll to a stop.
      p.speed = this.job === 'chase' && this.phase === 'racing' ? Math.min(p.speed, this.spot.car.p.speed) : 0;
      p.latVel = 0;
      if (this.stopZ !== undefined && v.at === 'work') p.z = p.prevZ = this.stopZ;
    }
    if (this.job === 'chase') this.chase(dt);
    if (this.towed) this.pull(dt);
    this.moveCars(dt);
    if (this.phase !== 'racing') return;
    if (v.at === 'work') this.work(dt, input);
    else if (v.at === 'ok' && (this.wait -= dt) <= 0) this.moveOn();
    else if (v.at === 'tow' && loopDelta(p.z, this.gateZ, S.track.length) < 0) this.dropOff();
  }

  /** Slow down, line up and stop at the job. */
  approachStop(dt) {
    const S = this.session;
    const p = S.player;
    const { spot } = this;
    const d = loopDelta(p.z, spot.stop, S.track.length) * S.track.metresPerUnit; // metres to go
    if (d < 70) {
      const to = approach(p.x, spot.lane, (0.25 + 0.5 * (1 - d / 70)) * dt);
      p.x = to;
    }
    p.speed = Math.min(p.speed, Math.max(1.2, Math.sqrt(2 * SLOW_AT * Math.max(0, d))) * this.unit);
    if (d > 0.12) return;
    p.speed = 0;
    this.stopZ = p.z;
    this.idle = 0;
    this.pressed = false;
    this.view.at = 'work';
    this.emit('act');
  }

  /** The big button: every press helps, holding helps too, and so does waiting. */
  work(dt, input) {
    const v = this.view;
    let did = 0;
    if (input.nitro) {
      if (!this.pressed) {
        did += TAP;
        this.presses++;
        this.emit('press', { left: v.left });
      }
      did += HOLD * dt;
      this.idle = 0;
    } else this.idle += dt;
    this.pressed = !!input.nitro;
    if (this.idle > ALONE) {
      did += ALONE_RATE * dt;
      if ((this.helpIn = (this.helpIn || 0) - dt) <= 0) {
        this.helpIn = 0.5;
        this.emit('press', { left: v.left });
      }
    }
    if (did) this.working = Math.max(this.working, 0.4);
    v.left = Math.max(0, v.left - did);
    if (v.left > 0) return;
    this.finishSpot();
  }

  finishSpot() {
    const { spot, view: v } = this;
    spot.done = true;
    spot.doneAt = this.clock;
    v.at = 'ok';
    v.left = 0;
    this.wait = PRAISE[this.job];
    this.emit('ok');
    if (this.job === 'tow') this.towed = spot.car;
  }

  /** Off to the workshop, the next job or home. */
  moveOn() {
    const S = this.session;
    const v = this.view;
    if (this.towed) {
      v.at = 'tow';
      this.gateZ = this.goodPlace(S.player.z + TOW_FOR * this.unit);
      return;
    }
    if (v.i + 1 < PER_RUN) {
      v.i++;
      this.call();
      return;
    }
    v.i = PER_RUN;
    this.phase = 'finished';
    this.results = { rescue: true, job: this.job, time: this.clock, presses: this.presses, standings: [], total: 1, place: 1 };
    S.body.result = { place: 1, time: this.clock };
    S.emit({ type: 'finish', place: 1, rescue: true });
  }

  // ------------------------------------------------------------- broken cars

  /**
   * A hooked car: the crane swings it over the truck, then it rolls along
   * behind on its back wheels.
   */
  pull(dt) {
    const S = this.session;
    const p = S.player;
    const T = S.track;
    const { towed: r } = this;
    const t = this.clock - this.spot.doneAt;
    const behind = this.nose + r.car.lengthWorld / 2 + 0.7 * this.unit;
    const u = clamp(t / 1.5, 0, 1);
    const e = u * u * (3 - 2 * u);
    const from = loopDelta(p.z, this.spot.z, T.length);
    const to = wrap(p.z + from + (-behind - from) * e, T.length);
    const q = r.p;
    q.prevZ = q.z;
    q.prevX = q.x;
    q.prevAir = q.air;
    q.z = to;
    // Behind the truck it follows its path a little late.
    q.x = u < 1 ? this.spot.x + (p.x - this.spot.x) * e : q.x + (p.x - q.x) * Math.min(1, dt * 5);
    q.air = u < 1 ? this.lifted + Math.sin(Math.PI * u) * 4.2 * (1 - 0.1 * u) - this.lifted * u + 0.22 * e : 0.22;
    q.rampPitch = 0.16 * e;
    q.spin = u < 1 ? 0 : q.spin * 0.9;
    q.speed = p.speed;
  }

  /** At the workshop the car is as good as new, and drives off. */
  dropOff() {
    const S = this.session;
    const r = this.towed;
    Object.assign(r.p, { air: 0, prevAir: 0, rampPitch: 0 });
    r.leaving = 0;
    this.towed = null;
    this.gateZ = null;
    this.view.at = 'ok';
    this.wait = 1.4;
    this.emit('fixed', { z: r.p.z, x: r.p.x });
    S.fun.combo = 1;
  }

  /** The cars in the scene: waiting on the crane, or driving off. */
  moveCars(dt) {
    const S = this.session;
    const L = S.track.length;
    if (this.job === 'tow' && this.view.at === 'work') {
      // Winched up a little with every press, swaying.
      const q = this.spot.car.p;
      const up = (1 - this.view.left) * 1.5;
      q.prevAir = q.air;
      q.air = approach(q.air, up, 2.2 * dt);
      q.rampPitch = Math.sin(this.clock * 3) * 0.05 * Math.min(1, q.air);
      this.lifted = q.air;
    }
    for (const r of this.cars || []) {
      if (!(r.leaving >= 0)) continue;
      r.leaving += dt;
      const q = r.p;
      q.prevZ = q.z;
      q.prevX = q.x;
      // Out to the side, past the truck, and gone.
      q.speed = Math.min(S.car.handling.maxSpeed * 1.05, q.speed + 5200 * dt);
      const x = q.x;
      q.x = approach(q.x, r.leaving < 3.5 ? -0.72 : 0, 0.9 * dt);
      q.latVel = (q.x - x) / dt;
      q.z = wrap(q.z + q.speed * dt, L);
      if (r.leaving > 9) {
        r.hidden = true;
        r.leaving = -1;
      }
    }
  }

  // --------------------------------------------------------------- runaways

  chase(dt) {
    const S = this.session;
    const p = S.player;
    const T = S.track;
    const v = this.view;
    for (const s of this.spots) {
      const r = s.car;
      const q = r.p;
      const gap = loopDelta(p.z, q.z, T.length) * T.metresPerUnit;
      q.prevZ = q.z;
      q.prevX = q.x;
      const x = q.x;
      if (!s.done) {
        // Weaves from side to side, a little slower the longer it lasts.
        const pace = S.car.handling.maxSpeed * RUN_PACE * Math.max(0.12, 1 - this.time * 0.018);
        const want = gap > 130 ? Math.min(pace, p.speed * 0.6) : pace;
        q.speed = approach(q.speed || pace, want, 6000 * dt);
        q.x = clamp(Math.sin(this.time * 1.25 + s.i) * 0.5, x - 0.9 * dt, x + 0.9 * dt);
        if (this.phase === 'racing' && v.at === 'drive' && gap * this.unit < this.nose + r.car.lengthWorld / 2 + CAUGHT_AT * this.unit) this.caught(s);
      } else {
        // Caught: pulls over and stops, out of the way.
        q.speed = approach(q.speed, 0, 5200 * dt);
        q.x = approach(x, s.side * 0.72, 0.9 * dt);
        // Two little hops: that was fun!
        const t = this.clock - s.doneAt - 1.1;
        q.prevAir = q.air;
        q.air = t > 0 && t < 0.9 ? Math.abs(Math.sin((t / 0.45) * Math.PI)) * 0.55 : 0;
      }
      q.latVel = (q.x - x) / dt;
      q.steer = clamp(q.latVel * 0.6, -1, 1);
      q.z = wrap(q.z + q.speed * dt, T.length);
      if (s.done && Math.abs(gap) > 200) r.hidden = true;
    }
  }

  caught(s) {
    s.side = s.car.p.x >= this.session.player.x ? 1 : -1;
    s.car.marked = false;
    this.finishSpot();
  }

  position() {
    return 1;
  }
}
