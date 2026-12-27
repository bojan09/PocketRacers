// Career events. Each is a race on a track with rules: mode, laps, AI
// difficulty, allowed vehicle families and how many stars unlock it. If the
// player's selected vehicle isn't allowed, they drive an owned one that is,
// or the event's loaner, so no event is ever blocked by the garage.

import { VEHICLES, VEHICLE_BY_ID, UPGRADES, UPGRADE_MAX, makeVehicle } from './vehicles.js';
import { familyHandling, kinOf } from './vehicleFamilies.js';
import { mulberry32 } from '../core/util.js';
import { randomLook } from './looks.js';
import { trialTimes } from './modes.js';

export const EVENTS = [
  { id: 'rookie', track: 'sunny-valley', name: 'Rookie Race', mode: 'race', laps: 3, difficulty: 'easy', families: null, need: 0, loaner: 'zippy', blurb: 'Your first race. Finish in the top 3!' },
  { id: 'trial', track: 'sunny-valley', name: 'Valley Time Trial', mode: 'timetrial', laps: 2, difficulty: 'normal', families: null, need: 0, loaner: 'zippy', blurb: 'Just you and the clock. Beat the medal times.', medals: [60, 66, 74] },
  { id: 'candy', track: 'candy-land', name: 'Sweet Sprint', mode: 'race', laps: 2, difficulty: 'easy', families: null, need: 1, loaner: 'pip', blurb: 'Lollipops, gumdrops and a chocolate river!' },
  { id: 'islands', track: 'tropical-coast', name: 'Island Hop', mode: 'race', laps: 2, difficulty: 'easy', families: null, need: 2, loaner: 'pip', blurb: 'Palm trees, bridges and big jumps by the sea.' },
  { id: 'mud', track: 'desert-canyon', name: 'Dust Devil Cup', mode: 'race', laps: 2, difficulty: 'normal', families: ['jeep', 'suv', 'pickup', 'monster'], need: 3, loaner: 'trailhound', blurb: 'Off-roaders only, through the canyon at sunset.' },
  { id: 'dino', track: 'dino-valley', name: 'Dino Dash', mode: 'race', laps: 2, difficulty: 'normal', families: null, need: 4, loaner: 'trailhound', blurb: 'Ferns, bones and a bridge over the lava!' },
  { id: 'knockout', track: 'tropical-coast', name: 'Beach Knockout', mode: 'elimination', laps: 5, difficulty: 'normal', families: null, need: 5, loaner: 'zippy', blurb: 'Every lap, the last car is out. Stay ahead!' },
  { id: 'frosty', track: 'snowy-peaks', name: 'Frosty Time Trial', mode: 'timetrial', laps: 2, difficulty: 'normal', families: null, need: 6, loaner: 'trailhound', blurb: 'Slippery snow and hairpins. Beat the clock!', medals: [72, 79, 88] },
  { id: 'autumn', track: 'autumn-woods', name: 'Falling Leaves Race', mode: 'race', laps: 2, difficulty: 'normal', families: null, need: 7, loaner: 'trailhound', blurb: 'Orange forests, a covered bridge and pumpkins.' },
  { id: 'monster', track: 'snowy-peaks', name: 'Monster Mash', mode: 'race', laps: 2, difficulty: 'normal', families: ['monster', 'pickup'], need: 8, loaner: 'basher', blurb: 'Big wheels, big jumps, lots of snow.' },
  { id: 'moon', track: 'moon-base', name: 'Moon Hop', mode: 'race', laps: 2, difficulty: 'normal', families: null, need: 9, loaner: 'zippy', blurb: 'Low gravity! Every jump floats over the craters.' },
  { id: 'speed', track: 'night-city', name: 'Speed Kings', mode: 'race', laps: 2, difficulty: 'hard', families: ['race', 'sports', 'muscle'], need: 10, loaner: 'thunder', blurb: 'The fastest cars, racing through the city at night.' },
  { id: 'bigrig', track: 'desert-canyon', name: 'Big Rig Rumble', mode: 'race', laps: 2, difficulty: 'normal', families: ['truck'], need: 12, loaner: 'nordhaul', blurb: 'Trucks only. Heavy, slow to turn, and very loud.' },
  { id: 'canyon', track: 'desert-canyon', name: 'Canyon Run', mode: 'race', laps: 3, difficulty: 'hard', families: null, need: 14, loaner: 'bolt', blurb: 'Long, fast sweepers. Use your nitro!' },
  { id: 'neon', track: 'night-city', name: 'Neon Knockout', mode: 'elimination', laps: 5, difficulty: 'hard', families: null, need: 17, loaner: 'comet', blurb: 'Knockout under the city lights.' },
  { id: 'champ', track: 'snowy-peaks', name: 'Grand Championship', mode: 'race', laps: 3, difficulty: 'hard', families: null, need: 21, loaner: 'bolt', blurb: 'The big one. Beat everyone!' },
];
export const EVENT_BY_ID = Object.fromEntries(EVENTS.map((e) => [e.id, e]));
export const MAX_STARS = EVENTS.length * 3;

/** How far along the career an event is: drives pay and the rivals' cars. */
export const tierOf = (event) => event.tier ?? event.need;

// Credits paid for 3, 2 and 1 stars (scaled up for later events). Quick races
// can be driven again and again, so they pay less.
export function rewards(event) {
  const k = (1 + tierOf(event) / 10) * (event.quick ? 0.45 : 1);
  return [1500, 900, 500].map((v) => Math.round((v * k) / 50) * 50);
}

const NAMES = ['Rocket Rosa', 'Turbo Tom', 'Zoom Zara', 'Dash Dani', 'Blaze Billie', 'Max Motor', 'Sunny Sam', 'Lightning Lu', 'Captain Kit', 'Nova Noor', 'Speedy Sid', 'Whizz Wren'];

export function allowed(event, vehicleId) {
  return !event.families || event.families.includes(kinOf(VEHICLE_BY_ID[vehicleId]?.family));
}

/** Which vehicle the player drives in this event. */
export function vehicleFor(event, garage) {
  if (event.forceLoaner) return { id: event.loaner, loaner: true };
  if (allowed(event, garage.selected)) return { id: garage.selected, loaner: false };
  const owned = VEHICLES.find((v) => garage.owns(v.id) && allowed(event, v.id));
  if (owned) return { id: owned.id, loaner: false };
  return { id: event.loaner, loaner: true };
}

/**
 * AI opponents: allowed vehicles close in pace to the player's, each in its
 * own random look, with friendly names. Deterministic per event + attempt seed.
 */
export function pickOpponents(event, playerCar, count = 5, seed = 1) {
  const rand = mulberry32(seed * 104729 + event.id.length * 31);
  const pool = VEHICLES.filter((v) => allowed(event, v.id)).map((v) => ({ v, top: familyHandling(v.family, v.tweak).maxSpeed }));
  pool.sort((a, b) => Math.abs(a.top - playerCar.handling.maxSpeed) - Math.abs(b.top - playerCar.handling.maxSpeed));
  const near = pool.slice(0, Math.max(3, Math.ceil(pool.length * 0.6)));
  const names = NAMES.slice().sort(() => rand() - 0.5);
  const pick = (a) => a[Math.floor(rand() * a.length)];
  return Array.from({ length: count }, (_, i) => {
    const { v } = pick(near);
    // Later events bring upgraded rivals, keeping pace with an upgraded player.
    const lvl = Math.min(UPGRADE_MAX, Math.round(tierOf(event) / 4));
    const up = Object.fromEntries(UPGRADES.map((k) => [k, lvl]));
    return { car: makeVehicle(v.id, randomLook(v, rand, { calm: true }), up), name: names[i % names.length] };
  });
}

/** The world's rival, in their own car, tuned for the event. */
export function rivalFor(event, rival) {
  const lvl = Math.min(UPGRADE_MAX, Math.round(tierOf(event) / 5));
  const rand = mulberry32(rival.name.length * 7919);
  const id = rival.loan || rival.car;
  return { car: makeVehicle(id, randomLook(VEHICLE_BY_ID[id], rand, { calm: true }), Object.fromEntries(UPGRADES.map((k) => [k, lvl]))), name: rival.name };
}

/** Stars earned: by place in races, by medal in time trials and challenges. */
export function starsFor(event, results) {
  if (results.challenge) return results.medal;
  if (event.mode === 'rival') return results.place === 1 ? 3 : 0;
  if (event.mode === 'timetrial') {
    const m = medalTimes(event, results.car);
    return results.time <= m[0] ? 3 : results.time <= m[1] ? 2 : results.time <= m[2] ? 1 : 0;
  }
  return results.eliminated ? 0 : Math.max(0, 4 - results.place);
}

/** Medal times scaled to the vehicle's pace (a truck isn't expected to beat a race car). */
export function medalTimes(event, car) {
  if (!event.medals) return trialTimes(event.track, event.laps, car);
  const k = Math.pow(13000 / car.handling.maxSpeed, 0.85);
  return event.medals.map((t) => Math.round(t * k));
}
