// Championships: a few races in a row against the same field, points for
// every place, one trophy at the end.

export const CUP_POINTS = [10, 8, 6, 5, 4, 3];

export const CUPS = [
  { id: 'sunshine', name: 'Sunshine Cup', level: 1, difficulty: 'easy', pay: 3000, tier: 1, rounds: [['sunny-valley', 2], ['tropical-paradise-1', 1], ['candy-land', 2], ['tropical-coast', 2]] },
  { id: 'dust', name: 'Dust Cup', level: 3, difficulty: 'normal', pay: 4500, tier: 5, rounds: [['desert-canyon', 2], ['desert-outlaws-1', 2], ['dino-valley', 2], ['desert-outlaws-2', 2]] },
  { id: 'night', name: 'Night Cup', level: 6, difficulty: 'normal', pay: 6000, tier: 8, rounds: [['night-city', 2], ['neon-tokyo-1', 2], ['neon-tokyo-2', 2], ['neon-tokyo-3', 2]] },
  { id: 'winter', name: 'Winter Cup', level: 10, difficulty: 'normal', pay: 8000, tier: 11, rounds: [['snowy-peaks', 2], ['alpine-legends-1', 2], ['arctic-rush-1', 2], ['arctic-rush-2', 2]] },
  { id: 'pro', name: 'Pro Cup', level: 13, difficulty: 'hard', pay: 10000, tier: 14, prize: 'voltaic', rounds: [['industrial-mayhem-1', 2], ['retro-arcade-2', 2], ['alpine-legends-3', 2], ['neon-tokyo-3', 2]] },
  { id: 'endurance', name: 'Endurance Cup', level: 16, difficulty: 'hard', pay: 14000, tier: 17, prize: 'midnight-longtail', rounds: [['desert-outlaws-3', 4], ['volcanic-inferno-1', 4], ['tropical-paradise-3', 4]] },
  { id: 'elite', name: 'Elite Cup', level: 21, difficulty: 'expert', pay: 20000, tier: 20, prize: 'zero-hour', rounds: [['volcanic-inferno-3', 2], ['cyber-metropolis-2', 2], ['lunar-speedway-1', 2], ['retro-arcade-3', 2], ['lunar-speedway-3', 3]] },
];
export const CUP_BY_ID = Object.fromEntries(CUPS.map((c) => [c.id, c]));

/** The event of one round. */
export function cupEvent(cup, round) {
  const [track, laps] = cup.rounds[round];
  return { id: `cup:${cup.id}:${round}`, cup: cup.id, round, track, mode: 'race', name: cup.name, laps, difficulty: cup.difficulty, families: null, need: 0, tier: cup.tier, blurb: null };
}

/** Add one round's finishing order to the totals. `order` = names by place. */
export function addPoints(points, order) {
  const next = { ...points };
  order.forEach((name, i) => (next[name] = (next[name] || 0) + (CUP_POINTS[i] ?? 0)));
  return next;
}

/** Names sorted by points; equal points: the player's rivals go first. */
export function table(points) {
  return Object.entries(points)
    .map(([name, pts]) => ({ name, pts }))
    .sort((a, b) => b.pts - a.pts || (a.name === 'You') - (b.name === 'You'));
}
