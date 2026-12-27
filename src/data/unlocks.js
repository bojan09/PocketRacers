// How vehicles are earned. Most are bought with credits, some once the
// player has the level or the career stars; the special ones are prizes for
// championships, feats and finding a world's hidden tokens.

import { TOKENS_PER_TRACK } from '../world/layoutFeatures.js';

/** Championship prizes (the cups themselves are in data/championships.js). */
export const CUP_NAMES = { pro: 'Pro Cup', elite: 'Elite Cup', endurance: 'Endurance Cup' };

/** Feats: one-off goals that each win a vehicle. `have(stats, ctx)` / `need`. */
export const FEATS = {
  'rival-king': { name: 'Rival King', text: 'Beat all ten world rivals', need: 10, have: (s) => s.rivals || 0 },
  'drift-king': { name: 'Drift King', text: 'Win gold in 6 drift challenges', need: 6, have: (s) => s.driftGolds || 0 },
  'stunt-king': { name: 'Stunt King', text: 'Win gold in 6 stunt challenges', need: 6, have: (s) => s.stuntGolds || 0 },
  'speed-demon': { name: 'Speed Demon', text: 'Win 10 hard races', need: 10, have: (s) => s.hardWins || 0 },
  explorer: { name: 'Explorer', text: 'Take 30 different shortcuts', need: 30, have: (s) => s.shortcuts || 0 },
  collector: { name: 'Collector', text: 'Own 80 vehicles', need: 80, have: (s, ctx) => ctx.owned || 0 },
  regular: { name: 'Regular', text: 'Finish 20 daily challenges', need: 20, have: (s) => s.dailies || 0 },
};

export const WORLD_PRIZES = {
  'neon-tokyo': 'Neon Tokyo', 'desert-outlaws': 'Desert Outlaws', 'arctic-rush': 'Arctic Rush', 'tropical-paradise': 'Tropical Paradise', 'industrial-mayhem': 'Industrial Mayhem',
  'cyber-metropolis': 'Cyberpunk Metropolis', 'alpine-legends': 'Alpine Legends', 'volcanic-inferno': 'Volcanic Inferno', 'retro-arcade': 'Retro Arcade City', 'lunar-speedway': 'Lunar Speedway',
};
export const TOKENS_PER_WORLD = TOKENS_PER_TRACK * 3;

/** Hidden tokens found in a world. */
export function tokensFound(player, world) {
  let n = 0;
  for (let k = 1; k <= 3; k++) for (let m = player.tokens[`${world}-${k}`] || 0; m; m >>= 1) n += m & 1;
  return n;
}

/** Is this vehicle a prize (never sold)? */
export const isPrize = (v) => !!(v.unlock?.cup || v.unlock?.feat || v.unlock?.world);

/**
 * What stands between the player and a vehicle.
 * @param ctx {points, level, stars, player, owned}
 * @returns {{ok, price, prize, text, have, need, icon}}
 */
export function unlockState(v, ctx) {
  const u = v.unlock || { price: v.price };
  const goal = (icon, text, have, need) => ({ ok: have >= need, prize: true, price: 0, icon, text, have: Math.min(have, need), need });
  if (u.cup) return goal('trophy', `Win gold in the ${CUP_NAMES[u.cup]}`, ctx.player.cups[u.cup] || 0, 3);
  if (u.feat) {
    const f = FEATS[u.feat];
    return goal('medal', f.text, f.have(ctx.player.stats, ctx), f.need);
  }
  if (u.world) return goal('tokens', `Find every hidden token in ${WORLD_PRIZES[u.world]}`, tokensFound(ctx.player, u.world), TOKENS_PER_WORLD);
  const base = { prize: false, price: v.price };
  if (u.level && ctx.level < u.level) return { ...base, ok: false, icon: 'user', text: `Reach level ${u.level}`, have: ctx.level, need: u.level };
  if (u.stars && ctx.stars < u.stars) return { ...base, ok: false, icon: 'star', text: `Earn ${u.stars} career stars`, have: ctx.stars, need: u.stars };
  if (ctx.points < v.price) return { ...base, ok: false, icon: 'lock', text: `${(v.price - ctx.points).toLocaleString('en')} more credits`, have: ctx.points, need: v.price };
  return { ...base, ok: true, icon: 'lock', text: 'Ready to unlock', have: 1, need: 1 };
}

/** Vehicles just won: prizes whose goal is met but which aren't owned yet. */
export function newPrizes(vehicles, garage, ctx) {
  return vehicles.filter((v) => isPrize(v) && !garage.owns(v.id) && unlockState(v, ctx).ok);
}
