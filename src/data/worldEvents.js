// The events of each world: two races, two challenges that suit the place, a
// decider and a one-on-one against the world's rival. They open one after
// another with stars won in the same world.

import { WORLDS } from './worlds/index.js';

// [layout 1-3, mode, name, laps]
const LISTS = {
  'tropical-paradise': [[1, 'race', 'Sunset Sprint', 2], [2, 'stunt', 'Wave Runner'], [2, 'race', 'Jungle Dash', 2], [1, 'smash', 'Beach Brawl'], [3, 'timetrial', 'Coast Clock', 2]],
  'desert-outlaws': [[1, 'race', 'High Noon', 2], [1, 'smash', 'Wanted'], [2, 'race', 'Canyon Showdown', 2], [2, 'survival', 'Sandstorm'], [3, 'elimination', 'Last One Standing', 4]],
  'neon-tokyo': [[1, 'race', 'Midnight Express', 2], [2, 'drift', 'Neon Slide'], [2, 'race', 'Back Alley Run', 2], [1, 'traffic', 'Rush Hour'], [3, 'timetrial', 'Last Train', 2]],
  'alpine-legends': [[1, 'race', 'Summit Sprint', 2], [2, 'drift', 'Hairpin Masters'], [2, 'race', 'Valley Descent', 2], [3, 'checkpoint', 'Downhill Rush'], [3, 'elimination', 'Avalanche', 4]],
  'arctic-rush': [[1, 'race', 'Ice Breaker', 2], [2, 'drift', 'Frozen Slide'], [2, 'race', 'Glacier Run', 2], [1, 'survival', 'Whiteout'], [3, 'timetrial', 'Polar Clock', 2]],
  'industrial-mayhem': [[1, 'race', 'Night Shift', 2], [1, 'traffic', 'Loading Bay'], [2, 'race', 'Smelter Run', 2], [3, 'smash', 'Scrapyard'], [3, 'elimination', 'Quality Control', 4]],
  'retro-arcade': [[1, 'race', 'Insert Coin', 3], [2, 'stunt', 'High Score'], [2, 'race', 'Level Two', 2], [3, 'checkpoint', 'Extra Time'], [3, 'smash', 'Boss Rush']],
  'volcanic-inferno': [[1, 'race', 'Ring of Fire', 2], [2, 'survival', 'Eruption'], [2, 'race', 'Magma Mile', 2], [1, 'checkpoint', 'Outrun the Lava'], [3, 'elimination', 'To Ashes', 4]],
  'cyber-metropolis': [[1, 'race', 'Skyway Sprint', 2], [2, 'traffic', 'Grid Rush'], [2, 'race', 'Data Stream', 2], [1, 'drift', 'Night Protocol'], [3, 'timetrial', 'Zero Latency', 2]],
  'lunar-speedway': [[1, 'race', 'One Small Step', 2], [2, 'stunt', 'Low Orbit'], [2, 'race', 'Crater Circuit', 2], [3, 'survival', 'Oxygen Low'], [3, 'elimination', 'Dark Side', 4]],
};
const NEED = [0, 0, 2, 4, 6, 9]; // stars in the world to open each event
const LADDER = ['easy', 'normal', 'normal', 'hard'];

export const WORLD_EVENTS = WORLDS.flatMap((w, wi) => {
  const list = [...LISTS[w.id], [3, 'rival', `${w.rival.name}`, 2]];
  return list.map(([layout, mode, name, laps = 1], i) => {
    // Harder worlds later, harder events later within a world.
    const step = Math.min(3, Math.floor(wi / 3) + (i >= 3 ? 1 : 0));
    return {
      id: `${w.id}:${i + 1}`,
      world: w.id,
      track: `${w.id}-${layout}`,
      layout,
      mode,
      name,
      laps,
      difficulty: mode === 'rival' && wi >= 6 ? 'expert' : LADDER[step],
      families: null,
      need: NEED[i],
      tier: 2 + wi * 2.2 + i * 0.4, // drives pay and the rivals' upgrades
      loaner: null,
      blurb: null,
    };
  });
});
export const WORLD_EVENT_BY_ID = Object.fromEntries(WORLD_EVENTS.map((e) => [e.id, e]));
export const eventsOf = (world) => WORLD_EVENTS.filter((e) => e.world === world);
