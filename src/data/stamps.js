// Every vehicle has three stamps to earn, by just driving it: pick up stars,
// finish, and one thing that suits it (trucks knock things over, buses honk).
// They are meant for children who can't read yet, so they are pictures, they
// are small, they add up over many drives and there is no way to fail them.
// With all three the vehicle may be painted gold.
// A player's record is {'zippy:star': 12, ...}.

import { VEHICLE_BY_ID, VEHICLES } from './vehicles.js';

/** A race brings a small child some 10 to 45 stars and 4 to 25 knocks. */
export const GOALS = {
  star: { icon: 'star', need: 30, text: 'Pick up 30 stars' },
  crash: { icon: 'burst', need: 15, text: 'Knock 15 things over' },
  jump: { icon: 'jump', need: 3, text: 'Jump 3 times' },
  honk: { icon: 'horn', need: 10, text: 'Honk 10 times' },
  nitro: { icon: 'bolt', need: 10, text: 'Press nitro 10 times' },
  flag: { icon: 'flag', need: 2, text: 'Reach the finish twice' },
};

const SPECIAL = {
  crash: ['monster', 'rig', 'muscle', 'musclecar', 'offroad', 'pickup', 'suv'],
  jump: ['jeep', 'rally', 'bike', 'hatch', 'sports', 'drift'],
  honk: ['rescue', 'bus', 'truck', 'tractor', 'city', 'vintage', 'classic', 'oddball'],
  nitro: ['race', 'supercar', 'hypercar', 'concept', 'experimental'],
};
const OF_FAMILY = Object.fromEntries(Object.entries(SPECIAL).flatMap(([kind, families]) => families.map((f) => [f, kind])));

/** The three goals of a vehicle, in the order they are shown. */
export const goalKinds = (v) => ['star', OF_FAMILY[v.family], 'flag'];

const BY_EVENT = new Map(Object.entries({ takedown: 'crash', honk: 'honk', nitro: 'nitro', finish: 'flag', flagFinish: 'flag' }));
const BY_SCORE = new Map(Object.entries({ star: 'star', smash: 'crash', prop: 'crash', jump: 'jump', trick: 'jump' }));

/** Which goal a gameplay event counts toward, or null. */
export const goalKind = (e) => (e.type === 'score' ? BY_SCORE.get(e.kind) : BY_EVENT.get(e.type)) || null;

const vehicle = (id) => (Object.hasOwn(VEHICLE_BY_ID, id) ? VEHICLE_BY_ID[id] : null);

/** The three stamps of a vehicle: [{kind, icon, text, have, need, done}]. */
export function stampsOf(record, id) {
  return goalKinds(vehicle(id)).map((kind) => {
    const g = GOALS[kind];
    const have = Math.min(g.need, record[`${id}:${kind}`] || 0);
    return { kind, ...g, have, done: have >= g.need };
  });
}

/** Count one more; null when it changes nothing. */
export function addTo(record, id, kind) {
  const v = vehicle(id);
  if (!v || !goalKinds(v).includes(kind)) return null;
  const key = `${id}:${kind}`;
  const { need } = GOALS[kind];
  const have = (record[key] || 0) + 1;
  if (have > need) return null;
  record[key] = have;
  return { kind, have, need, done: have === need, gold: have === need && isGold(record, id) };
}

export const isGold = (record, id) => stampsOf(record, id).every((b) => b.done);
export const goldCount = (record) => VEHICLES.filter((v) => isGold(record, v.id)).length;
