// The first drive: steering, nitro, a drift and a takedown, learnt by doing
// them, in about a minute. Same life cycle as a Race, so the game loop treats
// both alike. Nobody can fail or get stuck: every step ends by itself.

import { newCarState } from './session.js';
import { approach, clamp, loopDelta, wrap } from '../core/util.js';

export const LESSON_TRACK = 'tropical-paradise-1';
export const STEPS = ['steer', 'nitro', 'drift', 'takedown'];

const LIMIT = { steer: 12, nitro: 12, drift: 26, takedown: 26 }; // seconds
const PRAISE = 1.1; // seconds between steps
const STEER_FOR = 0.25; // seconds of steering each way
const NITRO_FOR = 1.1;
const DRIFT_FOR = 0.45;
const BEND = 0.8; // curvature a drift needs (see DrivingSession.steerDrift)
const SLOW_FOR = 1.1; // seconds (slowed down) to react in a bend
const RIVAL_PACE = 0.52; // share of the player's top speed
const RIVAL_AT = 85; // metres ahead

/** The car to take down: ambles along and drifts into the player's line. */
class Dawdler {
  constructor(session, body) {
    Object.assign(this, { session, body, x: 0, on: false });
    this.out = { steer: 0, analog: true, throttle: 0, brake: 0, nitro: false };
  }

  onLand() {}

  input(dt) {
    const { session: S, body, out } = this;
    if (!this.on) return Object.assign(out, { steer: 0, throttle: 0, brake: 0 });
    const p = body.p;
    const h = body.car.handling;
    this.x = approach(this.x, clamp(S.player.x, -0.6, 0.6), 0.45 * dt);
    const seg = S.track.segAt(p.z, 0);
    const sp = p.speed / h.maxSpeed;
    const push = (seg.curve * sp * Math.abs(sp) * h.centrifugal * (1 - (seg.bankAssist || 0))) / h.steerSpeed;
    out.steer = clamp((this.x - p.x) * 2.6 - (p.latVel - push * h.steerSpeed) * 0.25 + push, -1, 1);
    const pace = S.car.handling.maxSpeed * RIVAL_PACE;
    out.throttle = p.speed < pace ? 1 : 0;
    out.brake = p.speed > pace * 1.15 ? 0.6 : 0;
    return out;
  }
}

export class Lesson {
  /** @param rival  the car to take down (from makeVehicle) */
  constructor(session, { rival }) {
    this.session = session;
    this.mode = 'lesson';
    this.laps = Infinity;
    this.phase = 'racing';
    this.clock = 0;
    this.results = null;
    const S = session;
    S.gravityScale = 1;
    S.trafficCount = 0;
    S.reset();
    S.fun.bonus = {};
    // Rolling from the first moment.
    S.player.speed = S.car.handling.maxSpeed * 0.4;
    const [r] = S.setRacers([{ car: rival, name: '', z: S.track.length / 2, x: 0 }]);
    r.ai = this.dawdler = new Dawdler(S, r);
    this.rival = r;
    this.entrants = [S.body, r];
    this.done = []; // steps the player really managed
    /** What the prompt shows. `now`: act this moment. `dir`: way of the bend. */
    this.view = { step: STEPS[0], i: 0, now: true, dir: 0, praise: 0, ok: false, left: false, right: false };
    this.slow = false; // the game slows down while true
    this.begin(0);
  }

  step(dt, input) {
    this.clock += dt;
    this.session.step(dt, input);
    if (this.phase !== 'racing') return;
    if (this.view.praise > 0) this.pause(dt);
    else this.check(dt, input);
  }

  begin(i) {
    const v = this.view;
    Object.assign(v, { step: STEPS[i], i, now: STEPS[i] !== 'drift', dir: 0, praise: 0 });
    this.time = 0;
    this.held = 0;
    this.turned = { left: 0, right: 0 };
    this.slowLeft = SLOW_FOR;
    this.session.player.nitroFuel = 1;
    if (v.step === 'takedown') this.sendRival();
  }

  /** Put the rival back on the road, a little way ahead. */
  sendRival() {
    const S = this.session;
    const p = S.player;
    const z = wrap(p.z + RIVAL_AT / S.track.metresPerUnit, S.track.length);
    const x = clamp(p.x, -0.4, 0.4);
    Object.assign(this.rival.p, newCarState(z, x), { speed: S.car.handling.maxSpeed * RIVAL_PACE, lap: p.lap });
    this.rival.marked = true; // the arrow over it
    this.dawdler.x = x;
    this.dawdler.on = true;
  }

  succeed(ok = true) {
    const v = this.view;
    if (ok) this.done.push(v.step);
    v.ok = ok;
    v.praise = PRAISE;
    this.slow = false;
    this.session.emit({ type: 'lesson', step: v.step, ok });
  }

  /** Has the player done what this step asks? */
  check(dt, input) {
    const S = this.session;
    const p = S.player;
    const v = this.view;
    this.time += dt;
    if (v.step === 'steer') {
      if (p.steer < -0.35) this.turned.left += dt;
      if (p.steer > 0.35) this.turned.right += dt;
      v.left = this.turned.left >= STEER_FOR;
      v.right = this.turned.right >= STEER_FOR;
      if (v.left && v.right) return this.succeed();
    } else if (v.step === 'nitro') {
      p.nitroFuel = Math.max(p.nitroFuel, 0.35); // the button always works here
      if (p.nitro && input.nitro) this.held += dt;
      if (this.held >= NITRO_FOR) return this.succeed();
    } else if (v.step === 'drift') {
      const seg = S.track.segAt(p.z, p.route);
      const soon = S.track.segAt(p.z + p.speed * 0.35, p.route);
      const bend = Math.abs(seg.curve) > BEND && Math.sign(soon.curve) === Math.sign(seg.curve) && Math.abs(soon.curve) > BEND;
      v.now = bend || p.drift !== 0;
      v.dir = p.drift || Math.sign(bend ? seg.curve : soon.curve);
      if (v.now) {
        // Braking too long must not end the attempt.
        p.speed = Math.max(p.speed, S.car.handling.maxSpeed * 0.56);
        if (p.drift) this.held += dt;
        else this.slowLeft -= dt;
      } else this.slowLeft = Math.min(SLOW_FOR, this.slowLeft + dt * 0.5);
      this.slow = v.now && !p.drift && this.slowLeft > 0;
      if (this.held >= DRIFT_FOR) return this.succeed();
    } else {
      p.nitroFuel = Math.min(1, Math.max(p.nitroFuel, 0.35) + 0.1 * dt);
      const r = this.rival.p;
      const ahead = loopDelta(p.z, r.z, S.track.length) * S.track.metresPerUnit;
      if (r.wreck > 0) return this.succeed();
      if (ahead < -12 || ahead > RIVAL_AT * 2.5) this.sendRival();
    }
    if (this.time > LIMIT[v.step]) this.succeed(false);
  }

  /** A moment to enjoy it, then the next step (or the end). */
  pause(dt) {
    const v = this.view;
    v.praise -= dt;
    if (v.praise > 0) return;
    if (v.i + 1 < STEPS.length) this.begin(v.i + 1);
    else {
      this.phase = 'finished';
      this.results = { lesson: true, time: this.clock, done: this.done.slice(), standings: [], total: 1, place: 1 };
      this.session.body.result = { place: 1, time: this.clock };
      this.session.emit({ type: 'finish', place: 1, lesson: true });
    }
  }

  position() {
    return 1;
  }
}
