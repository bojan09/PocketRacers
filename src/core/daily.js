// Daily and weekly challenge progress. Goals are fixed when a day begins and
// each pays once. Turning the clock back never brings an old day back.

import { dayKey, weekKey, pickGoals, goalPay, GOAL_BY_STAT } from '../data/challenges.js';

const KEY = 'pocketracers.daily';
const isDay = (s) => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s);
const num = (v) => (Number.isFinite(v) && v >= 0 ? v : 0);

function goals(list) {
  if (!Array.isArray(list)) return null;
  const ok = list.filter((g) => g && GOAL_BY_STAT[g.stat] && g.n > 0).map((g) => ({ stat: g.stat, n: num(g.n), have: num(g.have), paid: !!g.paid }));
  return ok.length === list.length && ok.length ? ok : null;
}

export class Daily {
  constructor(storage = globalThis.localStorage, now = () => new Date()) {
    this.storage = storage;
    this.now = now;
    /** Called with ({goal, weekly, credits, xp, all}) when a goal is met. */
    this.onDone = null;
    this.level = 1;
    this.load();
  }

  load() {
    let raw = null;
    try {
      raw = JSON.parse(this.storage?.getItem(KEY) || 'null');
    } catch {
      /* unreadable: start fresh */
    }
    if (!raw || raw.v !== 1) raw = {};
    this.day = isDay(raw.day) ? raw.day : '';
    this.week = isDay(raw.week) ? raw.week : '';
    this.daily = goals(raw.daily) || [];
    this.weekly = goals(raw.weekly) || [];
    this.streak = num(raw.streak);
    this.lastDone = isDay(raw.lastDone) ? raw.lastDone : '';
    this.eventDone = isDay(raw.eventDone) ? raw.eventDone : '';
    this.dirty = false;
  }

  /** Begin a new day or week if the date has moved on. Returns true if so. */
  roll(level = this.level) {
    this.level = level;
    const today = dayKey(this.now());
    const week = weekKey(this.now());
    let fresh = false;
    if (today > this.day || !this.daily.length) {
      this.day = today > this.day ? today : this.day;
      this.daily = pickGoals(this.day, level).map((g) => ({ ...g, have: 0, paid: false }));
      fresh = true;
    }
    if (week > this.week || !this.weekly.length) {
      this.week = week > this.week ? week : this.week;
      this.weekly = pickGoals(this.week, level, 3, true).map((g) => ({ ...g, have: 0, paid: false }));
      fresh = true;
    }
    if (fresh) this.dirty = true;
    return fresh;
  }

  /** Something happened: count it toward every goal that watches it. */
  add(stat, n = 1) {
    if (!(n > 0)) return;
    for (const [list, weekly] of [[this.daily, false], [this.weekly, true]]) {
      for (const g of list) {
        if (g.stat !== stat || g.paid) continue;
        g.have = Math.min(g.n, g.have + n);
        this.dirty = true;
        if (g.have < g.n) continue;
        g.paid = true;
        const all = list.every((q) => q.paid);
        if (!weekly) this.keepStreak();
        this.save();
        this.onDone?.({ goal: g, weekly, all, ...goalPay(this.level, weekly) });
      }
    }
  }

  /** Days in a row with at least one goal met. */
  keepStreak() {
    if (this.lastDone === this.day) return;
    const [y, m, d] = this.day.split('-').map(Number);
    this.streak = this.lastDone === dayKey(new Date(y, m - 1, d - 1)) ? this.streak + 1 : 1;
    this.lastDone = this.day;
  }

  get done() {
    return this.daily.filter((g) => g.paid).length;
  }

  /** The event of the day pays its prize once a day. */
  claimEvent(day) {
    if (this.eventDone >= day) return false;
    this.eventDone = day;
    this.dirty = true;
    this.save();
    return true;
  }

  save() {
    if (!this.dirty) return;
    const { day, week, daily, weekly, streak, lastDone, eventDone } = this;
    try {
      this.storage?.setItem(KEY, JSON.stringify({ v: 1, day, week, daily, weekly, streak, lastDone, eventDone }));
      this.dirty = false;
    } catch {
      /* full or blocked: keep in memory */
    }
  }
}
