// Personal bests per track and mode: best time or score and the best medal.
// Ghost recordings are kept apart (they are large; see ghosts.js).

import { TRACK_BY_ID } from '../data/tracks/index.js';
import { MODES } from '../data/modes.js';

const KEY = 'pocketracers.records';
const num = (v) => (Number.isFinite(v) && v > 0 ? v : 0);

export class Records {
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
    this.runs = {};
    if (raw?.v !== 1 || !raw.runs || typeof raw.runs !== 'object') return;
    for (const [k, r] of Object.entries(raw.runs)) {
      const [track, mode] = k.split('|');
      if (!TRACK_BY_ID[track] || !MODES[mode] || !r || typeof r !== 'object') continue;
      this.runs[k] = { best: num(r.best), lap: num(r.lap), medal: Math.min(3, Math.floor(num(r.medal))), wins: Math.floor(num(r.wins)), plays: Math.floor(num(r.plays)) };
    }
  }

  get(track, mode) {
    return this.runs[`${track}|${mode}`] || null;
  }

  /**
   * Store a finished run.
   * @param r {time?, score?, lap?, medal, won, laps}: times are kept per lap
   *   count, so a longer race never hides a shorter one's best
   * @returns {{best: boolean, lap: boolean, medal: number}} what improved
   */
  add(track, mode, r) {
    const k = `${track}|${mode}`;
    const old = this.runs[k] || { best: 0, lap: 0, medal: 0, wins: 0, plays: 0 };
    const time = r.score === undefined;
    const v = time ? num(r.time / (r.laps || 1)) : num(r.score);
    const better = v > 0 && (!old.best || (time ? v < old.best : v > old.best));
    const lapBetter = num(r.lap) > 0 && (!old.lap || r.lap < old.lap);
    this.runs[k] = {
      best: better ? Math.round(v * 1000) / 1000 : old.best,
      lap: lapBetter ? Math.round(r.lap * 1000) / 1000 : old.lap,
      medal: Math.max(old.medal, r.medal || 0),
      wins: old.wins + (r.won ? 1 : 0),
      plays: old.plays + 1,
    };
    this.save();
    return { best: better && old.best > 0, lap: lapBetter && old.lap > 0, first: !old.plays, medal: Math.max(0, (r.medal || 0) - old.medal) };
  }

  /** Tracks with a gold medal in a mode. */
  golds(mode) {
    return Object.entries(this.runs).filter(([k, r]) => r.medal === 3 && k.endsWith(`|${mode}`)).length;
  }

  save() {
    try {
      this.storage?.setItem(KEY, JSON.stringify({ v: 1, runs: this.runs }));
    } catch {
      /* full or blocked: keep in memory */
    }
  }
}
