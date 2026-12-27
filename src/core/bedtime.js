// Bedtime for Little Drivers. After an hour of play in a day the sky goes
// dark, there is time for one last drive, and then the car sleeps until the
// next morning (or until a grown-up wakes it, which gives the full time
// again). Pure logic: main.js tells it what the player is doing, and the
// state is saved with the player: {day, played, dusk, asleep}.

import { dayKey } from '../data/challenges.js';

export const NIGHTFALL = 90; // seconds from the first dusk to a dark sky
/** How long the last drive may take (s); or how long one may dawdle in the menus. */
export const STAY = { menu: 150, roam: 150, race: 360 };
const DAWN = 5; // o'clock: a new day begins

/** The day an evening belongs to: it ends at dawn, not at midnight. */
export const playDay = (ms) => dayKey(new Date(ms - DAWN * 3600e3));

export class Bedtime {
  /**
   * @param o.player  has `rest`, the saved state
   * @param o.limit   () => seconds of play a day, 0 = no bedtime
   * @param o.now     () => ms
   */
  constructor({ player, limit, now = () => Date.now() }) {
    Object.assign(this, { player, limit, now });
    this.over = false; // the last drive has been driven
    this.out = 0; // when it began, in seconds of dusk
  }

  set(rest) {
    Object.assign(this.player.rest, rest);
    this.player.dirty = true;
  }

  /** A new day? True when that wakes a sleeping car. */
  roll() {
    const day = playDay(this.now());
    const r = this.player.rest;
    if (r.day === day) return false;
    const slept = !!r.asleep;
    this.wake();
    return slept;
  }

  /** The full time again. */
  wake() {
    this.set({ day: playDay(this.now()), played: 0, dusk: 0, asleep: 0 });
    this.over = false;
    this.out = 0;
  }

  /**
   * Time goes by.
   * @param doing  'race', 'roam' or 'menu'
   * @returns {'dusk'|'home'|null}  what has just begun
   */
  step(dt, doing) {
    const r = this.player.rest;
    const limit = this.limit();
    if (!limit) {
      if (r.dusk || r.asleep) this.set({ dusk: 0, asleep: 0 });
      return null;
    }
    if (r.asleep) return null;
    r.played += dt;
    if (r.played < limit) {
      r.dusk = 0; // also when a grown-up has just allowed more
      return null;
    }
    const first = !r.dusk;
    r.dusk += dt;
    if (first) {
      this.over = false;
      this.out = 0;
      return 'dusk';
    }
    if (this.over || r.dusk - (doing === 'menu' ? 0 : this.out) < STAY[doing]) return null;
    this.over = true;
    return 'home';
  }

  /** A drive begins. */
  drive() {
    this.over = false;
    this.out = this.player.rest.dusk;
  }

  /** A drive has ended. */
  back() {
    if (this.player.rest.dusk) this.over = true;
  }

  /** Time to sleep, as soon as nothing is being driven? */
  get due() {
    const r = this.player.rest;
    const limit = this.limit();
    if (!limit || r.played < limit) return false;
    return !!r.asleep || (r.dusk > 0 && (this.over || r.dusk >= STAY.menu));
  }

  sleep() {
    if (!this.player.rest.asleep) this.set({ asleep: 1 });
  }

  /** How dark it is, 0..1. */
  get level() {
    const r = this.player.rest;
    return r.asleep ? 1 : Math.min(1, r.dusk / NIGHTFALL);
  }
}
