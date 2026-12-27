// Every way to play a track: names, icons, one-line rules, and the medal
// goals of the challenges that are not won by place.

import { LAYOUT_META } from './layoutMeta.js';

export const MODES = {
  race: { name: 'Race', icon: 'flag', rule: 'First across the line. Takedowns allowed.', laps: true, field: 5 },
  elimination: { name: 'Knockout', icon: 'skull', rule: 'Every lap, last place is out.', laps: true, field: 5 },
  timetrial: { name: 'Time Trial', icon: 'clock', rule: 'You, the clock and your own ghost.', laps: true, field: 0 },
  rival: { name: 'Rival Battle', icon: 'swords', rule: 'One on one against the world’s fastest.', laps: true, field: 1 },
  smash: { name: 'Takedown Rush', icon: 'burst', rule: 'Ram with nitro. Rivals count three, traffic one.', time: 75, field: 5, traffic: 30, unit: 'wrecks', goals: [32, 20, 10] },
  drift: { name: 'Drift Challenge', icon: 'drift', rule: 'Tap the brake in a bend to slide. Hold it, then chain the next.', time: 75, unit: 'pts', goals: [20000, 11000, 4000] },
  traffic: { name: 'Traffic Rush', icon: 'traffic', rule: 'Weave through. Close calls count double.', time: 75, traffic: 36, unit: 'cars', goals: [44, 32, 20] },
  checkpoint: { name: 'Checkpoint Rush', icon: 'gate', rule: 'Reach each gate before time runs out.', unit: 'gates', goals: [26, 18, 10] },
  survival: { name: 'Survival', icon: 'shield', rule: 'Three shields. Do not hit anything, do not slow down.', traffic: 24, unit: 's', goals: [110, 70, 35] },
  stunt: { name: 'Stunt Challenge', icon: 'ramp', rule: 'Jump, spin and roll for points.', time: 80, unit: 'pts', goals: [26000, 14000, 5000] },
};
export const MODE_IDS = Object.keys(MODES);
/** Modes scored against goals instead of rivals. */
export const isChallenge = (mode) => !!MODES[mode].goals;

export const DIFFICULTIES = { easy: 'Easy', normal: 'Normal', hard: 'Hard', expert: 'Expert' };
const GOAL_SCALE = { kid: 0.5, easy: 0.7, normal: 1, hard: 1.25, expert: 1.45 };

/** Gold, silver and bronze as shares of what a good driver manages. */
const PAR = { drift: { shares: [0.55, 0.3, 0.12], range: [9000, 24000] }, stunt: { shares: [0.42, 0.24, 0.1], range: [9000, 26000] } };

/**
 * Gold, silver and bronze goals of a challenge. Drift and stunt goals follow
 * the track (some have far more bends or ramps); points round to hundreds.
 */
export function goalsFor(mode, difficulty = 'normal', track = null) {
  const k = GOAL_SCALE[difficulty] ?? 1;
  const par = PAR[mode];
  const best = par && LAYOUT_META[track]?.[mode];
  let goals = MODES[mode].goals;
  if (best) {
    const gold = Math.min(par.range[1], Math.max(par.range[0], best * par.shares[0]));
    goals = par.shares.map((s) => (gold * s) / par.shares[0]);
  }
  return goals.map((g) => (g >= 1000 ? Math.round((g * k) / 100) * 100 : Math.max(1, Math.round(g * k))));
}

/** Gold, silver and bronze times for a time trial with this car. */
export function trialTimes(track, laps, car) {
  // A slow car isn't expected to match a fast one.
  const k = Math.pow(13000 / car.handling.maxSpeed, 0.85) * laps * LAYOUT_META[track].lap;
  return [1.07, 1.17, 1.32].map((s) => Math.round(k * s));
}

/** 0 to 3: how many of the goals a score meets. */
export const medalFor = (score, goals) => (score >= goals[0] ? 3 : score >= goals[1] ? 2 : score >= goals[2] ? 1 : 0);

/** One small random twist in some races, announced at the start. */
export const BONUS_EVENTS = {
  bounty: { name: 'Bounty', text: 'Take down the marked rival for a big bonus', icon: 'target' },
  gold: { name: 'Gold Rush', text: 'Stars are worth triple', icon: 'star', bonus: { star: 3 } },
  drift: { name: 'Drift Bonus', text: 'Drift points doubled', icon: 'drift', bonus: { drift: 2 } },
  air: { name: 'Air Show', text: 'Jumps and tricks doubled', icon: 'ramp', bonus: { jump: 2, trick: 2 } },
  brawl: { name: 'Brawl', text: 'Takedowns worth double', icon: 'burst', bonus: { takedown: 2, smashup: 2 } },
};
