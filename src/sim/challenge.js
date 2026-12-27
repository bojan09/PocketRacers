// Challenges: runs scored against goals instead of rivals (drift, stunts,
// traffic, checkpoints, survival, takedowns). Same life cycle and interface
// as a Race, so the game loop, HUD and results treat both alike.

import { AIDriver } from './ai.js';
import { Race } from './race.js';
import { MODES, goalsFor, isChallenge, medalFor } from '../data/modes.js';
import { clamp } from '../core/util.js';

const GATE_M = 190; // metres between checkpoint gates
const START_TIME = 13; // seconds on the clock at the first gate run
const LIVES = 3;
const GRACE = 1.6; // seconds without damage after losing a shield
const SLOW = 0.4; // share of top speed that counts as too slow in Survival
const SURVIVAL_CAP = 180; // seconds: nobody has to play for ever

export class Challenge extends Race {
  constructor(session, opts) {
    super(session, opts);
    this.rules = MODES[opts.mode];
    this.goals = goalsFor(opts.mode, this.difficulty, session.track.def.id);
    this.laps = Infinity;
    /** What the HUD shows. */
    this.status = { score: 0, left: this.rules.time ?? null, medal: 0, lives: opts.mode === 'survival' ? LIVES : null, unit: this.rules.unit };
    this.harmSeen = 0;
    this.grace = 0;
    this.slow = 0;
    this.gates = 0;
    this.starsSeen = 0;
    this.spawned = 0;
    if (opts.mode === 'checkpoint') {
      this.status.left = START_TIME;
      this.spacing = GATE_M / session.track.metresPerUnit;
      // The clock is set by how fast the car could go.
      this.pace = session.car.handling.maxSpeed;
    }
  }

  /** Where the next checkpoint gate stands, or null. */
  get gateZ() {
    return this.mode === 'checkpoint' && this.phase !== 'finished' ? ((this.gates + 1) * this.spacing) % this.session.track.length : null;
  }

  step(dt, input) {
    super.step(dt, input);
    if (this.phase === 'racing') this.score(dt);
  }

  // Race's own finish rules don't apply here; only keep the running order.
  update() {
    this.sortOrder();
  }

  score(dt) {
    const S = this.session;
    const st = this.status;
    const f = S.fun.stats;
    const p = S.player;
    if (this.mode === 'drift') st.score = f.driftPoints;
    else if (this.mode === 'stunt') st.score = f.trickPoints;
    else if (this.mode === 'traffic') st.score = f.passed + f.nearMiss;
    else if (this.mode === 'smash') {
      st.score = f.takedowns * 3 + f.smashups;
      p.nitroFuel = Math.min(1, p.nitroFuel + 0.07 * dt);
    } else if (this.mode === 'checkpoint') this.checkpoints();
    else if (this.mode === 'survival') this.survive(dt);
    const medal = medalFor(st.score, this.goals);
    if (medal > st.medal) S.emit({ type: 'goal', medal });
    st.medal = medal;
    if (st.left !== null) {
      const before = st.left;
      st.left = Math.max(0, st.left - dt);
      if (st.left < 5 && Math.ceil(st.left) < Math.ceil(before) && st.left > 0) S.emit({ type: 'tick', n: Math.ceil(st.left) });
      // A jump that has already begun may finish.
      if (st.left <= 0 && !(this.mode === 'stunt' && p.airborne)) this.finishRun();
    }
  }

  checkpoints() {
    const S = this.session;
    if (AIDriver.progress(S.player, S.track.length) < (this.gates + 1) * this.spacing) return;
    this.gates++;
    this.status.score = this.gates;
    // Every gate gives a little less than the last.
    const add = this.spacing / (this.pace * (0.74 + 0.026 * this.gates));
    this.status.left += add;
    S.emit({ type: 'checkpoint', n: this.gates, add });
  }

  survive(dt) {
    const S = this.session;
    const st = this.status;
    const p = S.player;
    st.score = Math.floor(this.clock);
    this.grace -= dt;
    if (S.harm > this.harmSeen) {
      this.harmSeen = S.harm;
      this.hurt('hit');
    }
    // Hiding from the traffic by crawling doesn't work.
    this.slow = this.clock > 5 && p.speed < S.car.handling.maxSpeed * SLOW ? this.slow + dt : 0;
    if (this.slow > 3) {
      this.slow = 0;
      this.hurt('slow');
    }
    // Ten stars mend a shield.
    if (S.fun.stats.stars - this.starsSeen >= 10) {
      this.starsSeen = S.fun.stats.stars;
      if (st.lives < LIVES) {
        st.lives++;
        S.emit({ type: 'shield', lives: st.lives, up: true });
      }
    }
    // The road keeps filling up.
    if (this.clock > (this.spawned + 1) * 9 && S.traffic.length && S.traffic.length < 44) {
      this.spawned++;
      const from = S.traffic[Math.floor(S.rand() * S.traffic.length)];
      const z = (p.z + S.track.length * (0.4 + 0.2 * S.rand())) % S.track.length;
      S.traffic.push({ ...from, id: S.traffic.length, paint: S.traffic.length, z, prevZ: z, wreck: 0, ghost: 0, ahead: 0, laneTimer: 1 });
    }
    if (st.lives <= 0 || this.clock >= SURVIVAL_CAP) this.finishRun();
  }

  hurt(why) {
    if (this.grace > 0) return;
    this.grace = GRACE;
    this.status.lives--;
    this.session.emit({ type: 'shield', lives: this.status.lives, up: false, why });
  }

  finishRun() {
    const S = this.session;
    const st = this.status;
    this.phase = 'finished';
    this.results = {
      challenge: true,
      place: null,
      eliminated: false,
      score: Math.round(st.score),
      medal: medalFor(st.score, this.goals),
      goals: this.goals,
      time: this.clock,
      bestLap: S.player.bestLap,
      total: 1,
      standings: [],
    };
    S.body.result = { place: 1, time: this.clock, eliminated: false, bestLap: S.player.bestLap };
    S.emit({ type: 'finish', place: 4 - Math.max(1, this.results.medal), challenge: true });
  }

  position() {
    return 1;
  }

  /** 0..1 toward the next medal (for the HUD bar). */
  get toNext() {
    const g = [...this.goals].reverse();
    const next = g.find((v) => this.status.score < v);
    return next ? clamp(this.status.score / next, 0, 1) : 1;
  }
}

/** A world layout for stunts: more ramps, no moving obstacles in the way. */
export function stuntVariant(def) {
  if (!def.world) return def;
  const kinds = ['jump', 'barrel', 'small', 'mega'];
  const more = [0.08, 0.22, 0.36, 0.5, 0.64, 0.78, 0.9].map((t, i) => ({ t, x: [0, 0.34, -0.34][i % 3], kind: kinds[i % 4] }));
  return { ...def, ramps: [...def.ramps, ...more], hazards: [] };
}

/** A calm version of a layout for the first drive: nothing in the way. */
export function lessonVariant(def) {
  return { ...def, env: { ...def.env, storm: null }, routes: [], ramps: [], hazards: [], patches: [], roadSmash: 0, trafficCount: 0 };
}

/** Set up any mode on a session. Traffic is set first: it is placed on reset. */
export function createRun(session, opts) {
  session.trafficCount = opts.traffic ?? MODES[opts.mode].traffic ?? 0;
  return isChallenge(opts.mode) ? new Challenge(session, opts) : new Race(session, opts);
}
