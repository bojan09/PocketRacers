// The ten worlds. Each has its own model pack, look, weather, music and three
// road layouts, and opens at a player level (a layout further needs one more
// level each).
//
// World fields: palette + env as in data/tracks; `look` adds renderer extras
// (mist, wind, glow on wet roads); `style` picks tunnel, rail, edge and
// skyline shapes; `storm` passes over now and then; `smash` are the pack's
// knock-over things; `decor` places scenery (see world/layoutFeatures.js).
// Layout `routes`: [from, to, side, bend, surface, name, secret].

import { LAYOUTS } from './layouts.js';
import { PACK_SIZES } from './packMeta.js';
import { neonTokyo, industrialMayhem, cyberMetropolis, retroArcade } from './city.js';
import { tropicalParadise, desertOutlaws, arcticRush, alpineLegends, volcanicInferno, lunarSpeedway } from './wild.js';

export const WORLDS = [tropicalParadise, desertOutlaws, neonTokyo, alpineLegends, arcticRush, industrialMayhem, retroArcade, volcanicInferno, cyberMetropolis, lunarSpeedway];
export const WORLD_BY_ID = Object.fromEntries(WORLDS.map((w) => [w.id, w]));

function makeTrack(w, k) {
  const L = w.layouts[k];
  const id = `${w.id}-${k + 1}`;
  return {
    id,
    world: w.id,
    layout: k,
    name: L.name,
    level: w.level + k,
    pack: `assets/models/worlds/${w.id}.glb`,
    seed: 1000 + WORLDS.indexOf(w) * 100 + k * 17,
    segmentLength: 200,
    roadHalfWidth: 2000,
    lanes: 3,
    trafficCount: w.traffic,
    gantryAt: 4,
    laps: L.laps,
    waterLevel: w.waterLevel,
    env: { ...w.env, storm: w.storm },
    style: w.style,
    look: w.look || {},
    palette: w.palette,
    points: LAYOUTS[id],
    routes: L.routes.map(([from, to, side, bend, kind, name, secret]) => ({ from, to, side, handles: [bend, bend], width: 4.8, kind, name, secret: !!secret, gate: secret ? w.gate : null })),
    ramps: L.ramps,
    hazards: L.hazards,
    patches: L.patches,
    zones: L.zones,
    boosts: L.boosts,
    starRows: L.starRows,
    roadSmash: L.roadSmash,
    smash: w.smash,
    propSizes: Object.fromEntries(Object.entries(PACK_SIZES[w.id]).map(([p, s]) => [p, s[0]])),
    decor: [...(L.decor || []), ...w.decor],
    scenery: [],
  };
}

export const WORLD_TRACKS = WORLDS.flatMap((w) => w.layouts.map((_, k) => makeTrack(w, k)));
export const WORLD_TRACK_BY_ID = Object.fromEntries(WORLD_TRACKS.map((t) => [t.id, t]));
export const tracksOf = (world) => WORLD_TRACKS.filter((t) => t.world === world);

/** Worlds and layouts that open at exactly this level. */
export function opensAt(level) {
  return WORLD_TRACKS.filter((t) => t.level === level);
}
