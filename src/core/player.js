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

/** A saved championship: {id, round, points: {name: pts}}. */
function cupRun(c) {
  if (!c || typeof c !== 'object' || typeof c.id !== 'string' || !Number.isInteger(c.round) || c.round < 0 || c.round > 9) return null;
  return { id: c.id, round: c.round, points: numbers(c.points, 999) };
}

/** Today's play time and whether the car sleeps, see bedtime.js. */
function rest(r) {
  const ok = r && typeof r === 'object' && typeof r.day === 'string' && /^\d{4}-\d\d-\d\d$/.test(r.day);
  return { day: ok ? r.day : '', played: ok ? num(r.played, 86400) : 0, dusk: ok ? num(r.dusk, 86400) : 0, asleep: ok && r.asleep ? 1 : 0 };
}

const bits = (m) => {
  let n = 0;
  for (; m; m >>= 1) n += m & 1;
  return n;
};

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
    this.routes = numbers(raw.routes, 255); // track id -> bit per shortcut taken
    this.stats = numbers(raw.stats); // lifetime counters
    this.season = numbers(raw.season, 3); // 'winter-2026:lagoon' -> stars
    this.stamps = numbers(raw.stamps, 999); // 'zippy:star' -> count, see data/stamps.js
    this.mud = numbers(raw.mud, 100); // vehicle id -> how dirty it is, in percent
    this.rest = rest(raw.rest);
    this.cupRun = cupRun(raw.cupRun); // the championship being driven, if any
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

  /** Set bit k for a track in `tokens` or `routes`; true if it was new. */
  mark(map, track, k) {
    const old = this[map][track] || 0;
    if (old & (1 << k)) return false;
    this[map][track] = old | (1 << k);
    this.dirty = true;
    return true;
  }

  /** How many tokens or shortcuts are marked, on all tracks. */
  marked(map) {
    return Object.values(this[map]).reduce((n, m) => n + bits(m), 0);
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

  /** Driving makes a vehicle dirtier; washing sets it back. */
  setMud(id, percent) {
    const v = Math.min(100, Math.max(0, percent));
    if (v) this.mud[id] = v;
    else delete this.mud[id];
    this.dirty = true;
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
    const { xp, cups, feats, tokens, routes, stats, season, stamps, mud, rest, cupRun, favourites, seen } = this;
    try {
      this.storage?.setItem(KEY, JSON.stringify({ v: 1, xp, cups, feats, tokens, routes, stats, season, stamps, mud, rest, cupRun, favourites, seen }));
      this.dirty = false;
    } catch {
      /* full or blocked: keep in memory */
    }
    this.onChange?.();
  }
}
