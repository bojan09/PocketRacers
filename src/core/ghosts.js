// Best-run recordings for time trials, one per track and lap count. They are
// too big for the main save, so they live in IndexedDB (or in memory when it
// is not available); losing one never costs progress.

import { checkGhost } from '../sim/ghost.js';

export class Ghosts {
  /** @param db {get(key), put(key, value)} async key-value store, or null */
  constructor(db, profile = 'guest') {
    this.db = db;
    this.profile = profile;
    this.cache = new Map();
  }

  key(track, laps) {
    return `ghost:${this.profile}:${track}:${laps}`;
  }

  async get(track, laps) {
    const k = this.key(track, laps);
    if (!this.cache.has(k)) {
      let g = null;
      try {
        g = checkGhost(await this.db?.get(k));
      } catch {
        /* no ghost then */
      }
      if (!this.cache.has(k)) this.cache.set(k, g);
    }
    return this.cache.get(k);
  }

  /** Keep a run if it is the fastest. */
  async offer(track, laps, ghost) {
    const old = await this.get(track, laps);
    if (!checkGhost(ghost) || (old && old.time <= ghost.time)) return false;
    const k = this.key(track, laps);
    this.cache.set(k, ghost);
    try {
      await this.db?.put(k, ghost);
    } catch {
      /* kept in memory for this session */
    }
    return true;
  }
}
