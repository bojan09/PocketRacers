// Daily and weekly challenges and the event of the day. Everything follows
// from the date, so they work offline and are the same on every device.

import { mulberry32 } from '../core/util.js';
import { TRACKS } from './tracks/index.js';
import { WORLD_TRACKS } from './worlds/index.js';
import { VEHICLES } from './vehicles.js';

// Goals by player level: starter, regular, veteran.
export const GOALS = [
  { stat: 'takedowns', icon: 'burst', n: [3, 6, 10], text: (n) => `Take down ${n} rivals` },
  { stat: 'smashups', icon: 'traffic', n: [6, 12, 20], text: (n) => `Smash ${n} traffic cars with nitro` },
  { stat: 'driftTime', icon: 'drift', n: [15, 30, 60], text: (n) => `Drift for ${n} seconds` },
  { stat: 'starsPicked', icon: 'star', n: [25, 45, 70], text: (n) => `Grab ${n} stars` },
  { stat: 'nearMisses', icon: 'eye', n: [6, 12, 20], text: (n) => `Make ${n} close calls` },
  { stat: 'jumps', icon: 'ramp', n: [6, 10, 16], text: (n) => `Land ${n} jumps` },
  { stat: 'tricks', icon: 'spin', n: [3, 6, 10], text: (n) => `Land ${n} spins or rolls` },
  { stat: 'races', icon: 'flag', n: [2, 3, 5], text: (n) => `Finish ${n} races` },
  { stat: 'wins', icon: 'trophy', n: [1, 2, 3], text: (n) => `Win ${n} race${n > 1 ? 's' : ''}` },
  { stat: 'medals', icon: 'medal', n: [1, 2, 4], text: (n) => `Earn ${n} medal${n > 1 ? 's' : ''} in challenges` },
  { stat: 'km', icon: 'road', n: [5, 9, 15], text: (n) => `Drive ${n} km` },
  { stat: 'propsSmashed', icon: 'crate', n: [8, 15, 25], text: (n) => `Knock over ${n} obstacles` },
  { stat: 'shortcutRuns', icon: 'route', n: [1, 3, 5], text: (n) => `Take ${n} shortcut${n > 1 ? 's' : ''}` },
  { stat: 'supers', icon: 'bolt', n: [1, 2, 4], text: (n) => `Fire Super Nitro ${n} time${n > 1 ? 's' : ''}` },
];
export const GOAL_BY_STAT = Object.fromEntries(GOALS.map((g) => [g.stat, g]));
const WEEKLY_TIMES = 5; // a weekly goal is this many daily ones

const pad = (n) => String(n).padStart(2, '0');
/** Local calendar day, e.g. '2026-12-27'. */
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** The Monday of that week. */
export function weekKey(d = new Date()) {
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
  return dayKey(m);
}
/** Milliseconds until the next local midnight. */
export const untilTomorrow = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) - d;

export function seedOf(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

const tierOf = (level) => (level < 5 ? 0 : level < 15 ? 1 : 2);

/** `count` different goals for a date key. */
export function pickGoals(key, level, count = 3, weekly = false) {
  const rand = mulberry32(seedOf(key + (weekly ? 'week' : 'day')));
  const pool = GOALS.slice();
  const tier = tierOf(level);
  return Array.from({ length: count }, () => {
    const g = pool.splice(Math.floor(rand() * pool.length), 1)[0];
    return { stat: g.stat, n: g.n[tier] * (weekly ? WEEKLY_TIMES : 1) };
  });
}
export const goalText = (g) => GOAL_BY_STAT[g.stat].text(g.n);
export const goalPay = (level, weekly) => (weekly ? { credits: 3000 + 150 * Math.min(level, 30), xp: 350 } : { credits: 600 + 50 * Math.min(level, 30), xp: 100 });

const TWISTS = [
  { name: 'Endless Nitro', mods: { nitro: true } },
  { name: 'Low Gravity', mods: { gravity: 0.45 } },
  { name: 'Brawl', bonus: 'brawl' },
  { name: 'Gold Rush', bonus: 'gold' },
  { name: 'Drift Bonus', bonus: 'drift' },
];

/**
 * The event of the day: any track (locked worlds too), a loaned car that is
 * hard to get, and a twist. At weekends it pays double.
 */
export function eventOfTheDay(date = new Date()) {
  const key = dayKey(date);
  const rand = mulberry32(seedOf(`${key}event`));
  const pick = (a) => a[Math.floor(rand() * a.length)];
  const tracks = [...WORLD_TRACKS, ...WORLD_TRACKS, ...TRACKS];
  const track = pick(tracks);
  const mode = pick(['race', 'race', 'smash', 'drift', 'elimination', 'checkpoint', track.world ? 'stunt' : 'race']);
  const cars = VEHICLES.filter((v) => v.rarity === 'rare' || v.rarity === 'epic' || v.rarity === 'legendary');
  const twist = pick(mode === 'drift' ? TWISTS.filter((t) => t.name !== 'Low Gravity') : TWISTS);
  const weekend = date.getDay() === 0 || date.getDay() === 6;
  return { id: `day:${key}`, day: key, weekend, track: track.id, mode, name: twist.name, laps: mode === 'elimination' ? 4 : 2, difficulty: 'normal', families: null, need: 0, tier: weekend ? 12 : 6, loaner: pick(cars).id, forceLoaner: true, mods: twist.mods || null, bonus: twist.bonus || null, blurb: null };
}
