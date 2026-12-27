// The player's long-term record: experience and level, cups and feats won,
// hidden tokens found, favourites. Credits live in progress.js, career stars
// in career.js. Saved per profile, versioned and validated on load.

const KEY = 'pocketracers.player';

/** Experience needed to reach a level (level 1 = 0). */
export const xpForLevel = (level) => Math.round((180 * Math.pow(level - 1, 1.55)) / 10) * 10;
export const MAX_LEVEL = 60;

export function levelFor(xp) {
  let l = 1;
  while (l < MAX_LEVEL && xp >= xpForLevel(l + 1)) l++;
  return l;
}

const num = (v, max = 1e9) => (Number.isFinite(v) && v >= 0 ? Math.min(max, Math.floor(v)) : 0);
const strings = (a, max = 400) => (Array.isArray(a) ? [...new Set(a.filter((x) => typeof x === 'string' && x.length < 60))].slice(0, max) : []);
const numbers = (o, max) => (o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.entries(o).filter(([k, v]) => k.length < 80 && Number.isFinite(v) && v >= 0).map(([k, v]) => [k, num(v, max)])) : {});

export class Player {
  constructor(storage = globalThis.localStorage) {
    this.storage = storage;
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
    this.xp = num(raw.xp);
    this.cups = numbers(raw.cups, 3); // championship id -> best medal (3 = gold)
    this.feats = numbers(raw.feats, 1);
    this.tokens = numbers(raw.tokens, 255); // track id -> bit per hidden token
    this.stats = numbers(raw.stats); // lifetime counters
    this.favourites = strings(raw.favourites);
    this.seen = strings(raw.seen); // vehicles looked at since they unlocked
    this.dirty = false;
  }

  get level() {
    return levelFor(this.xp);
  }

  /** Progress through the current level, 0..1. */
  get levelProgress() {
    const l = this.level;
    if (l >= MAX_LEVEL) return 1;
    const a = xpForLevel(l);
    return (this.xp - a) / (xpForLevel(l + 1) - a);
  }

  /** Earn experience; returns the levels gained. */
  addXp(n) {
    const before = this.level;
    this.xp += num(n);
    this.dirty = true;
    return this.level - before;
  }

  /** Lifetime counter: add n (or keep the best with `max`). */
  count(key, n = 1) {
    this.stats[key] = num((this.stats[key] || 0) + n);
    this.dirty = true;
    return this.stats[key];
  }

  best(key, v) {
    if (!(v > (this.stats[key] || 0))) return false;
    this.stats[key] = num(v);
    this.dirty = true;
    return true;
  }

  toggleFavourite(id) {
    const i = this.favourites.indexOf(id);
    if (i >= 0) this.favourites.splice(i, 1);
    else this.favourites.push(id);
    this.dirty = true;
    this.save();
    return i < 0;
  }

  isFavourite(id) {
    return this.favourites.includes(id);
  }

  save() {
    if (!this.dirty) return;
    const { xp, cups, feats, tokens, stats, favourites, seen } = this;
    try {
      this.storage?.setItem(KEY, JSON.stringify({ v: 1, xp, cups, feats, tokens, stats, favourites, seen }));
      this.dirty = false;
    } catch {
      /* full or blocked: keep in memory */
    }
    this.onChange?.();
  }
}
