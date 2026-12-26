// The Blender-built fleet: 100 original vehicles in twelve classes. Each has
// its own 3D model (assets/models/vehicles/<id>.glb, sizes and wheel layout
// in fleetMeta.js), its own handling, engine voice and way to unlock it.
// All names are invented; no real makes, models or badges.

import { FLEET_META } from './fleetMeta.js';

export const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
export const RARITY_COLOURS = { common: '#9fb0c8', uncommon: '#4ade80', rare: '#38bdf8', epic: '#c084fc', legendary: '#fbbf24' };

// Vehicle classes. `kin` is the older family it races with in family-only
// events; `handling` is the class baseline each vehicle is tuned from.
export const FLEET_CLASSES = {
  classic: { label: 'Classic Sports', engine: 'flat6', camera: 1, kin: 'sports', handling: { maxSpeed: 12600, accel: 5400, brake: 13500, grip: 9.5, steerSpeed: 2.35, drift: 1.15 } },
  supercar: { label: 'Supercars', engine: 'v10', camera: 1, kin: 'sports', handling: { maxSpeed: 14000, accel: 6300, brake: 17000, grip: 11.5, steerSpeed: 2.42, offroadTop: 0.38 } },
  hypercar: { label: 'Hypercars', engine: 'v12', camera: 1, kin: 'race', handling: { maxSpeed: 15000, accel: 6900, brake: 18500, grip: 12.5, steerSpeed: 2.45, centrifugal: 0.3, offroadTop: 0.35, offroadGrip: 0.45 } },
  musclecar: { label: 'Muscle', engine: 'v8', camera: 1.02, kin: 'muscle', handling: { maxSpeed: 13300, accel: 6500, brake: 12500, grip: 7.8, steerSpeed: 2.1, centrifugal: 0.33, nitroAccel: 2.05, drift: 1.1 } },
  rally: { label: 'Rally', engine: 'i5', camera: 1, kin: 'jeep', handling: { maxSpeed: 12400, accel: 5900, brake: 15500, grip: 10.5, steerSpeed: 2.5, offroadTop: 0.8, offroadGrip: 0.95, offroadDecel: 5000, jumpBoost: 1.12, iceGrip: 0.55 } },
  drift: { label: 'Drift', engine: 'rotary', camera: 1, kin: 'sports', handling: { maxSpeed: 12900, accel: 6100, brake: 15000, grip: 6.8, steerSpeed: 2.75, centrifugal: 0.3, drift: 1.4 } },
  offroad: { label: 'Off-Road', engine: 'v8truck', camera: 1.15, kin: 'pickup', handling: { maxSpeed: 11300, accel: 5200, brake: 13500, grip: 8.6, steerSpeed: 2.2, centrifugal: 0.3, offroadTop: 0.88, offroadGrip: 0.98, offroadDecel: 4000, jumpBoost: 1.18, iceGrip: 0.45, tough: 0.3 } },
  city: { label: 'City', engine: 'i4', camera: 0.94, kin: 'hatch', handling: { maxSpeed: 11200, accel: 5500, brake: 16000, grip: 12, steerSpeed: 2.72, centrifugal: 0.25 } },
  vintage: { label: 'Vintage Racers', engine: 'v12old', camera: 0.98, kin: 'race', handling: { maxSpeed: 13400, accel: 5700, brake: 11000, grip: 8.4, steerSpeed: 2.3, centrifugal: 0.31, drift: 1.2 } },
  concept: { label: 'Concepts', engine: 'electric', camera: 1.02, kin: 'race', handling: { maxSpeed: 13900, accel: 7100, brake: 17000, grip: 11.8, steerSpeed: 2.5, nitroTop: 1.34 } },
  experimental: { label: 'Experimental', engine: 'turbine', camera: 1.05, kin: 'race', handling: { maxSpeed: 14600, accel: 6000, brake: 14000, grip: 9.8, steerSpeed: 2.2, centrifugal: 0.3 } },
  oddball: { label: 'Oddballs', engine: 'twostroke', camera: 1, kin: 'hatch', handling: { maxSpeed: 11600, accel: 5700, brake: 14500, grip: 10.5, steerSpeed: 2.6, centrifugal: 0.26, tough: 0.2 } },
};
export const FLEET_CLASS_ORDER = Object.keys(FLEET_CLASSES);

// Paint shorthand: body, accent, stripe, rim, optional glow colour.
const P = (body, accent, stripe, rim, glow) => ({ body, accent, stripe, rim, ...(glow && { glow }) });
// Handling shorthand: top speed, acceleration, brakes, grip, steering.
const H = (maxSpeed, accel, brake, grip, steerSpeed, more) => ({ maxSpeed, accel, brake, grip, steerSpeed, ...more });
// Ways to unlock: credits, optionally from a player level or star count.
const buy = (price, level = 0) => ({ price, level });
const stars = (price, n) => ({ price, stars: n });
const cup = (id) => ({ price: 0, cup: id });
const feat = (id) => ({ price: 0, feat: id });
const secret = (world) => ({ price: 0, world });

const [C, U, R, E, L] = RARITIES;

// id, name, rarity, handling, paint, best at, unlock, blurb, engine override
const FLEET_ROWS = {
  classic: [
    ['silverwing', 'Silverwing', R, H(13700, 5700, 13000, 9.6, 2.3), P('#c4ccd6', '#8d1f2d', '#8d1f2d', '#d9dee6'), 'Fast sweepers', stars(11000, 8), 'Gull-wing doors and a straight-six howl.', 'v12old'],
    ['bellaria', 'Bellaria 250', R, H(13400, 5900, 12800, 9.8, 2.38), P('#b3122a', '#f1e6cf', '#f1e6cf', '#e2c98b'), 'Coast roads', stars(12500, 12), 'Long nose, twelve cylinders, zero patience.', 'v12old'],
    ['moonlark', 'Moonlark', C, H(12000, 5000, 12500, 9, 2.32), P('#7fc7c4', '#f4f1e8', '#f4f1e8', '#e9edf2'), 'Cruising', buy(900), 'Tail fins, chrome smiles and a radio that only plays hits.', 'v8'],
    ['sable-six', 'Sable Six', U, H(12800, 5500, 13800, 9.9, 2.42), P('#26313f', '#c4452f', '#d8dde4', '#cfd6df'), 'Balanced', buy(4200, 3), 'A quiet roadster until you pass four thousand revs.', 'v6'],
    ['gullmark', 'Gullmark GT', U, H(12900, 5450, 14200, 10.2, 2.38), P('#33573f', '#d8c48a', '#f1ecd8', '#d5dae2'), 'Twisty roads', buy(4800, 4), 'Green, gold and gone.', 'v6'],
    ['harrier-brake', 'Harrier Brake', C, H(12100, 5200, 14600, 10.4, 2.35, { offroadTop: 0.55 }), P('#6d2436', '#c79a5a', '#e8dcc4', '#c9d0d9'), 'Late braking', buy(1700), 'Room for the dog, the picnic and the trophy.', 'v6'],
    ['dapperling', 'Dapperling', C, H(11300, 5100, 13400, 11.6, 2.7), P('#e6c34a', '#2a2f3a', '#fbf6e6', '#eef1f5'), 'Tight corners', buy(700), 'Tiny, cheerful, and through the gap before you saw it.', 'i4'],
    ['corsair-targa', 'Corsair Open', U, H(13000, 5700, 14400, 10.4, 2.44), P('#e2642d', '#1f242e', '#f3efe6', '#b9c1cc'), 'All-round', buy(5600, 5), 'Lift the roof out and let the flat-six sing.', 'flat6'],
    ['aristo-phaeton', 'Aristo Phaeton', R, H(12700, 5000, 11500, 8.6, 2.15, { tough: 0.4 }), P('#1c2b4a', '#c9a24a', '#e9e2cf', '#d9c48f'), 'Downhill', stars(9500, 6), 'Arrives fashionably early.', 'v12old'],
  ],
  supercar: [
    ['scythe', 'Scythe', R, H(14300, 6400, 17200, 11.7, 2.44), P('#d4e02a', '#15181f', '#15181f', '#2a2e36'), 'High speed', stars(13000, 10), 'Sharp at both ends.', 'v10'],
    ['marquessa', 'Marquessa', U, H(13700, 6150, 16500, 11.2, 2.42), P('#a3132b', '#101319', '#f4f1ea', '#d4dae2'), 'Fast sweepers', buy(7200, 7), 'Elegant right up to the moment she leaves you.', 'v8'],
    ['boxtail', 'Boxtail', U, H(13500, 6050, 16800, 11.9, 2.5), P('#eef1f4', '#e0402e', '#1f5fbf', '#22262e'), 'Corner exits', buy(6800, 6), 'A wedge from the poster on your cousin’s wall.', 'v6'],
    ['solaria', 'Solaria', R, H(14100, 6500, 17000, 11.5, 2.4), P('#ff9d1c', '#1a1d25', '#fff3d6', '#30353f'), 'Sunny straights', stars(13500, 14), 'Paint mixed with actual sunshine. Probably.', 'v10'],
    ['onyx-facet', 'Onyx Facet', R, H(14200, 6700, 17600, 11.4, 2.36), P('#16191f', '#ff4326', '#ff4326', '#20242c'), 'Launches', stars(14500, 18), 'Folded from one very angry sheet of metal.', 'v12'],
    ['tempestra', 'Tempestra', U, H(13800, 6350, 16800, 11, 2.38), P('#2a63d8', '#e8edf4', '#e8edf4', '#cfd6df'), 'Overtaking', buy(7600, 8), 'Weather warning: strong gusts behind this car.', 'v8'],
    ['kaminari', 'Kaminari', U, H(13400, 6250, 17400, 12.4, 2.56), P('#c9162f', '#14171d', '#f5f5f2', '#e9edf2'), 'Technical tracks', buy(7000, 7), 'Named after thunder. Handles like lightning.', 'v6'],
    ['alpenglow', 'Alpenglow', R, H(13900, 6400, 18000, 12.2, 2.52, { iceGrip: 0.35 }), P('#e8557a', '#2b2140', '#ffd9b0', '#dfe4eb'), 'Mountain passes', stars(13800, 16), 'Tuned on hairpins with a view.', 'flat6'],
    ['cobaltine', 'Cobaltine', U, H(14000, 5950, 16200, 10.8, 2.32), P('#1746a8', '#ff8a1f', '#ff8a1f', '#2b303a'), 'Endurance', buy(7900, 9), 'Two stripes of orange and a day’s worth of fuel.', 'v8'],
  ],
  hypercar: [
    ['zero-hour', 'Zero Hour', E, H(15600, 7300, 19000, 13, 2.5), P('#eceff3', '#ff3b30', '#ff3b30', '#14171d', '#ff3b30'), 'Everything', cup('elite'), 'The clock stops when it launches.', 'v12'],
    ['teardrop', 'Teardrop', R, H(15400, 6500, 17500, 12, 2.36), P('#9ad7e8', '#17324d', '#f3fbff', '#cfe0e8'), 'Long straights', stars(17000, 22), 'Air parts politely and closes behind it.', 'v12'],
    ['monsoon', 'Monsoon', R, H(14900, 6900, 18600, 13.4, 2.52, { wetGrip: 0.6, iceGrip: 0.3 }), P('#0f8a7e', '#d8ff3e', '#d8ff3e', '#1a1e26'), 'Wet roads', stars(17500, 26), 'Made for the day everybody else stays home.', 'v10'],
    ['halcyon', 'Halcyon', R, H(15000, 6800, 18800, 12.8, 2.5), P('#f4efe4', '#b98a3c', '#b98a3c', '#c9a863'), 'Smooth driving', stars(18000, 30), 'Calm at any speed. Especially the silly ones.', 'v12'],
    ['colossus-w16', 'Colossus Sixteen', E, H(15900, 7400, 17800, 11.4, 2.22, { tough: 0.2 }), P('#1d2c55', '#0d1016', '#8fb4e8', '#aeb8c6'), 'Top speed', buy(32000, 24), 'Sixteen cylinders, four turbos, one tyre budget.', 'v16'],
    ['nightglass', 'Nightglass', E, H(15300, 7100, 18900, 12.9, 2.54), P('#1a1a2b', '#7d4dff', '#b79bff', '#2b2b40', '#9b6bff'), 'Night races', feat('rival-king'), 'Reflects the city, never the driver.', 'v10'],
    ['strata-lm', 'Strata LM', R, H(15100, 6700, 19200, 13.6, 2.46), P('#f2f4f6', '#1f63c9', '#e8302a', '#22262e'), 'Endurance', stars(18500, 34), 'Built for twenty-four hours. You get three laps.', 'v8'],
    ['voltaic', 'Voltaic', E, H(14700, 8300, 19000, 12.6, 2.48, { nitroTop: 1.3 }), P('#c8ff2e', '#11151c', '#11151c', '#2a2f38', '#c8ff2e'), 'Launches', cup('pro'), 'All of the torque, all of the time.', 'electric'],
    ['razorback', 'Razorback', R, H(15200, 7000, 18000, 12, 2.4), P('#d9541e', '#14171c', '#14171c', '#383d47'), 'Rough tarmac', stars(17800, 28), 'A spine down the middle and a temper at each end.', 'v10'],
  ],
  musclecar: [
    ['ironclad', 'Ironclad', U, H(13400, 6400, 12200, 7.4, 2.02, { tough: 0.45 }), P('#4a4f57', '#c22f2f', '#c22f2f', '#b9c1cc'), 'Contact races', buy(5400, 4), 'Bring a bumper. Bring two.', 'v8'],
    ['coyote-gt', 'Coyote GT', C, H(13000, 6200, 12800, 8, 2.16), P('#1f4f9e', '#f2f4f6', '#f2f4f6', '#cfd6df'), 'Overtaking', buy(2600), 'Howls on the way out of every corner.', 'v8'],
    ['anvil', 'Anvil', U, H(13600, 6700, 12000, 7.2, 1.98, { tough: 0.4 }), P('#17191e', '#d9a520', '#d9a520', '#aab2bd'), 'Straights', buy(6200, 6), 'Subtle as its name.', 'v8'],
    ['dustbowl-ute', 'Dustbowl Ute', C, H(12300, 6000, 12600, 8.2, 2.14, { offroadTop: 0.68, offroadGrip: 0.78 }), P('#b8612c', '#e9dcc0', '#e9dcc0', '#c9d0d9'), 'Dirt shortcuts', buy(2200), 'Half car, half truck, all burnout.', 'v8truck'],
    ['widow-maker', 'Widowmaker', R, H(14200, 7300, 11800, 6.8, 2.0, { nitroAccel: 2.3 }), P('#0f1115', '#a01020', '#a01020', '#7d8693'), 'Drag launches', stars(12500, 14), 'Supercharger first, questions later.', 'v8'],
    ['boulevardier', 'Boulevardier', C, H(12600, 5700, 12400, 7.8, 2.06), P('#7a1f3d', '#f1e8d8', '#f1e8d8', '#e3e7ec'), 'Cruising', buy(1900), 'Six metres of opinion.', 'v8'],
    ['sheriff-four', 'Sheriff Four', U, H(13100, 6300, 14200, 8.6, 2.2, { tough: 0.35 }), P('#15181f', '#f2f4f6', '#f2f4f6', '#8f98a5', '#4f8dff'), 'Traffic', buy(5800, 5), 'Off duty. Still not slowing down.', 'v8'],
    ['ember-wagon', 'Ember Wagon', U, H(12900, 6500, 12900, 8.3, 2.12), P('#d8452a', '#ffb02e', '#ffb02e', '#30343d'), 'Corner exits', buy(5000, 4), 'Seven seats and a flame job.', 'v8'],
  ],
  rally: [
    ['quattrini', 'Quattrini', U, H(12700, 6200, 15800, 10.8, 2.52), P('#f0f2f4', '#e0402e', '#f2b41c', '#e8ecf1'), 'Snow and gravel', buy(6000, 5), 'Boxy arches, four driven wheels, five cylinders.', 'i5'],
    ['gravelstorm', 'Gravelstorm', R, H(13000, 6300, 16200, 11, 2.56), P('#1546b0', '#f3c51d', '#f3c51d', '#f3c51d'), 'Mixed surfaces', stars(12000, 12), 'Leaves the road, wins anyway.', 'i4'],
    ['minnow', 'Minnow Rally', C, H(11500, 5700, 15800, 11.8, 2.78), P('#c4182c', '#f4f6f8', '#f4f6f8', '#f4f6f8'), 'Hairpins', buy(1300), 'The smallest car on the longest stage.', 'i4'],
    ['lanciere', 'Lanciere', R, H(12900, 6450, 15600, 10.9, 2.62), P('#f4f6f8', '#1b8fd1', '#d8202c', '#f0f3f6'), 'Tight stages', stars(12800, 16), 'Short wheelbase, long list of trophies.', 'v6'],
    ['tundra-six', 'Tundra Six', U, H(12200, 5800, 15000, 10.2, 2.4, { iceGrip: 0.9 }), P('#d7e6ee', '#d1542b', '#24507a', '#eef2f6'), 'Ice', buy(6400, 6), 'Studded, heated, unbothered.', 'v6'],
    ['dune-dasher', 'Dune Dasher', C, H(12000, 5800, 14600, 9.6, 2.44, { offroadTop: 0.86, jumpBoost: 1.2 }), P('#e8b53a', '#2b4a7a', '#f6f2e6', '#f1f4f7'), 'Sand', buy(2400), 'Loves a crest. Hates a landing.', 'flat4'],
    ['birchwood', 'Birchwood', C, H(11800, 5500, 15400, 10.9, 2.55), P('#3e6b8a', '#f2efe6', '#f2c23a', '#dfe4ea'), 'Forest roads', buy(1500), 'Sideways between the trees since forever.', 'i4'],
    ['groundhog', 'Groundhog', U, H(12100, 5900, 14800, 10, 2.42, { offroadTop: 0.9, tough: 0.3 }), P('#5c7a35', '#ef8a24', '#f4f1e4', '#d7dce3'), 'Mud', buy(5200, 4), 'Pops up exactly where you left the road.', 'flat4'],
  ],
  drift: [
    ['sakura-s', 'Sakura S', U, H(12800, 6000, 15200, 6.8, 2.8, { drift: 1.5 }), P('#f7a8c4', '#ffffff', '#c2185b', '#f4f6f8'), 'Drift scores', buy(5600, 5), 'Petals optional, smoke included.', 'i6'],
    ['hachi', 'Little Eight', C, H(12000, 5600, 15000, 7.2, 2.86, { drift: 1.45 }), P('#f3f5f7', '#15181e', '#15181e', '#2a2e36'), 'Downhill drifts', buy(1800), 'Two-tone, twin-cam, sideways home.', 'i4'],
    ['slipstream-rb', 'Slipstream', R, H(13500, 6500, 16000, 7.6, 2.74, { drift: 1.5 }), P('#5a3fb0', '#d7dbe2', '#d7dbe2', '#e3e8ee'), 'Fast drifts', stars(12200, 14), 'Straight-six, straight past.', 'i6'],
    ['ghost-kei', 'Ghost Kei', L, H(12600, 6900, 16500, 8, 3.0, { drift: 1.9 }), P('#e9f6ff', '#7ce7ff', '#7ce7ff', '#ffffff', '#7ce7ff'), 'Drift scores', secret('neon-tokyo'), 'Seen only in tunnels, only after midnight.', 'rotary'],
    ['smokestack-sedan', 'Smokestack', C, H(12500, 6000, 14600, 6.9, 2.68, { drift: 1.45, tough: 0.2 }), P('#7b8794', '#1b1e25', '#ff6a2b', '#e2e7ed'), 'Long drifts', buy(2300), 'Four doors, two of them full of tyres.', 'v8'],
    ['tidebreaker', 'Tidebreaker', U, H(13100, 6250, 15400, 7, 2.72, { drift: 1.55, wetGrip: 0.35 }), P('#12a5b8', '#f4f6f8', '#0b3f57', '#dfe5ec'), 'Wet drifts', buy(6300, 6), 'Rides the outside line like a wave.', 'i6'],
    ['rotary-rex', 'Rotary Rex', U, H(13000, 6350, 15300, 7, 2.84, { drift: 1.6 }), P('#f0c419', '#1a1d24', '#1a1d24', '#c8ced7'), 'Linked corners', buy(6700, 7), 'Brap. Brap brap brap.', 'rotary'],
    ['hotrod-kaido', 'Kaido Hot Rod', E, H(13600, 7200, 15600, 7.4, 2.8, { drift: 1.8 }), P('#3a0f5c', '#ff7a1a', '#ffd23f', '#ffd23f', '#ff7a1a'), 'Drift combos', feat('drift-king'), 'Exhausts taller than the driver.', 'i6'],
  ],
  offroad: [
    ['duneflea', 'Duneflea', C, H(11400, 5900, 13400, 8.8, 2.5, { jumpBoost: 1.35 }), P('#f07f23', '#22324a', '#f6f1e2', '#e7ebf0'), 'Big jumps', buy(1600), 'Mostly springs.', 'flat4'],
    ['ridgeback', 'Ridgeback', U, H(11600, 5300, 13800, 9, 2.24, { tough: 0.45 }), P('#7c8a5c', '#22262c', '#efe9d8', '#3a3f48'), 'Rocky trails', buy(5200, 4), 'Goes up things other cars drive around.', 'v8truck'],
    ['canyon-king', 'Canyon King', R, H(12300, 5900, 14200, 9, 2.26, { jumpBoost: 1.3, offroadTop: 0.95 }), P('#c8331f', '#f3b82d', '#f3b82d', '#2b2f38'), 'Desert racing', stars(12400, 10), 'Long-travel suspension, short temper.', 'v8truck'],
    ['sexton-six', 'Sexton Six', R, H(11200, 5100, 13000, 8.8, 2.05, { tough: 0.65, offroadTop: 0.94 }), P('#44505f', '#d9dee6', '#e0632a', '#2f343d'), 'Knocking rivals aside', stars(11800, 12), 'Six wheels, because four felt optimistic.', 'v8truck'],
    ['mudskipper', 'Mudskipper', U, H(10800, 5400, 13600, 9.4, 2.3, { offroadTop: 1, offroadGrip: 1.05, wetGrip: 0.7 }), P('#4f9c8a', '#e9c84a', '#f1f4ea', '#3a4049'), 'Water and mud', buy(5600, 5), 'Eight wheels and no idea what a road is.', 'twostroke'],
    ['scrabbler', 'Scrabbler', C, H(10900, 5600, 13200, 8.4, 2.34, { offroadTop: 0.92, iceGrip: 0.6 }), P('#a13b2a', '#1d2128', '#d9dee5', '#50565f'), 'Climbing', buy(1900), 'A roll cage that learned to walk.', 'v8truck'],
    ['yonder', 'Yonder', C, H(11200, 5000, 13800, 9.2, 2.2), P('#dcd2b4', '#5f7a4a', '#c5702f', '#e8ecf1'), 'Long trails', buy(1400), 'Packed for a week. Back by dinner.', 'diesel4'],
    ['scuttle', 'Scuttle', U, H(11500, 6000, 14000, 9.4, 2.58, { iceGrip: 0.75 }), P('#35c0d9', '#1c2230', '#f4f7fa', '#262b34'), 'Snow and sand', buy(6000, 6), 'Side-by-side, sideways.', 'twostroke'],
    ['regolith', 'Regolith', L, H(12200, 6300, 15000, 10.6, 2.5, { offroadTop: 1.02, offroadGrip: 1.08, jumpBoost: 1.4, iceGrip: 0.8 }), P('#e9edf1', '#f2a51c', '#f2a51c', '#aeb7c3', '#7ce7ff'), 'Low gravity', secret('lunar-speedway'), 'One careful owner, one giant leap.', 'electric'],
  ],
  city: [
    ['pippin', 'Pippin', C, H(10900, 5500, 16200, 12.4, 2.84), P('#7ec850', '#ffffff', '#ffffff', '#f4f6f8'), 'Tight corners', buy(500), 'Apple-sized, apple-shaped.', 'i3'],
    ['breadbox', 'Breadbox', C, H(10800, 5300, 15600, 11.4, 2.6, { tough: 0.3 }), P('#f2dcb1', '#8c4a2f', '#8c4a2f', '#e9edf2'), 'Traffic', buy(800), 'Square, warm, and full of sandwiches.', 'i4'],
    ['tricolo', 'Tricolo', C, H(10600, 5600, 14800, 11.6, 2.95), P('#52b7a0', '#f6f1e4', '#f6f1e4', '#f1f4f7'), 'Slaloms', buy(600), 'Three wheels. Four would be showing off.', 'twostroke'],
    ['slimline', 'Slimline', U, H(11500, 5900, 16600, 12.2, 2.9), P('#30435e', '#f7b733', '#f7b733', '#d9dfe7'), 'Narrow gaps', buy(4300, 3), 'Two seats, one behind the other, no small talk.', 'electric'],
    ['cabbie', 'Cabbie', C, H(11300, 5400, 16000, 11.2, 2.62, { tough: 0.25 }), P('#f6b70f', '#15181e', '#15181e', '#c9d0d9'), 'Traffic', buy(1100), 'Knows a shortcut. It is always the same shortcut.', 'v6'],
    ['voltino', 'Voltino', U, H(11700, 6700, 16800, 12.6, 2.82), P('#3ad0ff', '#1b2230', '#f4f8fb', '#1f2530', '#3ad0ff'), 'Standing starts', buy(4900, 4), 'Silent, tiny, already gone.', 'electric'],
    ['squirt', 'Squirt', C, H(11400, 5700, 15800, 12.2, 2.8), P('#ff5d8f', '#ffffff', '#ffffff', '#ffe3ec'), 'Zig-zags', buy(1200), 'Two doors, one turbo, no brakes light on.', 'i3'],
    ['milkround', 'Milkround', U, H(10700, 6200, 16400, 11, 2.56, { tough: 0.35 }), P('#f4f8fb', '#2f7fd6', '#2f7fd6', '#dfe5ec'), 'Checkpoint runs', buy(4000, 3), 'Fresh every morning, first every evening.', 'electric'],
  ],
  vintage: [
    ['quicksilver', 'Quicksilver', R, H(14000, 5900, 10800, 8.2, 2.28), P('#c9d0d8', '#a31b2a', '#a31b2a', '#aab3be'), 'Fast circuits', stars(12000, 10), 'Bare metal, because paint is weight.', 'v12old'],
    ['brass-comet', 'Brass Comet', C, H(12400, 5300, 10400, 8, 2.24), P('#8e2b22', '#d2a542', '#d2a542', '#d2a542'), 'Downhill', buy(2100), 'Goggles on, scarf out.', 'v12old'],
    ['trident-three', 'Trident Three', C, H(12000, 5900, 11200, 9.4, 2.62), P('#1f5b3a', '#c9a24a', '#f1ead8', '#cbd2db'), 'Hairpins', buy(1700), 'Two in front, one behind, wind everywhere.', 'bike'],
    ['emerald-ghost', 'Emerald Ghost', L, H(14800, 6600, 13800, 10.4, 2.54, { iceGrip: 0.7, drift: 1.4 }), P('#0f5a43', '#e8d9a8', '#e8d9a8', '#c4ccd6'), 'Mountain passes', secret('alpine-legends'), 'You hear it a corner after it has gone.', 'v8'],
    ['belly-tanker', 'Belly Tanker', U, H(14600, 5400, 10000, 7.6, 2.08), P('#d8dde3', '#d5302b', '#d5302b', '#8f98a5'), 'Salt-flat speed', buy(5900, 5), 'Once carried fuel. Now it just uses it.', 'v8'],
    ['midnight-longtail', 'Midnight Longtail', E, H(14800, 6300, 12600, 9.6, 2.36), P('#14285c', '#ff8a2b', '#ff8a2b', '#d4dae2'), 'Endurance', cup('endurance'), 'The long way round, flat out, in the dark.', 'v12'],
    ['thunderwedge', 'Thunderwedge', U, H(13800, 6200, 13000, 9.2, 2.34), P('#f2f4f6', '#e33b2c', '#1f53a8', '#e9b52c'), 'Straights', buy(6500, 7), 'A door stop with five hundred horsepower.', 'v8'],
    ['board-tracker', 'Board Tracker', C, H(12700, 5500, 9800, 7.8, 2.2), P('#e9e2cd', '#2d4f8f', '#2d4f8f', '#b58a4a'), 'Banked curves', buy(2000), 'Wooden wheels, wooden track, iron nerve.', 'v12old'],
  ],
  concept: [
    ['origami', 'Origami', U, H(13500, 6900, 16800, 11.8, 2.52), P('#f1f3f5', '#ff4f6d', '#ff4f6d', '#c9d1da', '#ff4f6d'), 'Corner exits', buy(7400, 8), 'Fold along the dotted line.', 'electric'],
    ['levitar', 'Levitar', L, H(14600, 7600, 16000, 10.8, 2.66, { offroadTop: 1, offroadGrip: 0.9, iceGrip: 1, wetGrip: 1, jumpBoost: 1.1 }), P('#e6ebf2', '#18e0ff', '#18e0ff', '#aeb8c6', '#18e0ff'), 'Any surface', secret('cyber-metropolis'), 'Wheels are a phase.', 'hover'],
    ['orbis', 'Orbis', E, H(14000, 7400, 17200, 12.6, 2.74), P('#ffffff', '#ff8f1f', '#ff8f1f', '#dfe5ec', '#ff8f1f'), 'Quick turns', feat('explorer'), 'No front, no back, no problem.', 'electric'],
    ['monolith', 'Monolith', E, H(14400, 7300, 17600, 11.6, 2.4, { tough: 0.4 }), P('#23272f', '#e8ecf2', '#7a8494', '#14171d', '#ffffff'), 'Contact races', buy(28000, 22), 'One slab. One button.', 'electric'],
    ['manta-ray', 'Manta Ray', R, H(14300, 6900, 17000, 12.2, 2.46, { wetGrip: 0.6 }), P('#19567a', '#9be7e0', '#9be7e0', '#c2ccd8', '#5af0e0'), 'Coast roads', stars(15500, 24), 'Glides. Occasionally on purpose.', 'electric'],
    ['gyro-gt', 'Gyro GT', E, H(14200, 7700, 16000, 10.6, 2.78, { jumpBoost: 1.25 }), P('#d8202c', '#f4f6f8', '#f4f6f8', '#2a2f38', '#ff5a5a'), 'Stunts', feat('stunt-king'), 'Two wheels and a very determined flywheel.', 'electric'],
    ['sextant', 'Sextant', R, H(14100, 7000, 17800, 12.4, 2.42, { tough: 0.3 }), P('#c8b58a', '#1b1f27', '#1b1f27', '#8f98a5', '#ffd58a'), 'Braking zones', stars(15800, 26), 'Six wheels steering by the stars.', 'electric'],
    ['prism-pod', 'Prism Pod', L, H(14300, 7800, 17400, 12.4, 2.8), P('#ff3fb4', '#2be4ff', '#ffe14d', '#ffffff', '#2be4ff'), 'Combos', secret('retro-arcade'), 'Insert coin to continue.', 'arcade'],
  ],
  experimental: [
    ['mach-needle', 'Mach Needle', E, H(16600, 5600, 11000, 7.8, 1.86, { nitroTop: 1.42 }), P('#e8ecf0', '#1f4fc0', '#e0322b', '#8f98a5'), 'Top speed', feat('speed-demon'), 'Steering is available on request.', 'jet'],
    ['sundial', 'Sundial', U, H(12600, 5800, 15000, 11.4, 2.4, { nitroDrain: 0.7 }), P('#f6f8fa', '#1c3f8f', '#f2b41c', '#cfd6de'), 'Long nitro', buy(6600, 7), 'Runs on optimism and a cloudless day.', 'electric'],
    ['propwash', 'Propwash', L, H(14900, 6500, 12000, 8.6, 2.44, { iceGrip: 1, jumpBoost: 1.3 }), P('#b8341f', '#f3e6c4', '#f3e6c4', '#d2a542'), 'Ice', secret('arctic-rush'), 'Half aeroplane, wrong half.', 'prop'],
    ['gemini-twin', 'Gemini Twin', E, H(14900, 6800, 14800, 10.6, 2.3, { tough: 0.3 }), P('#f2f4f6', '#13a37f', '#13a37f', '#c3ccd7'), 'Straddling obstacles', feat('collector'), 'Two cars that never stopped holding hands.', 'v8'],
    ['downdraft', 'Downdraft', L, H(14500, 6900, 19500, 15.5, 2.6), P('#e9edf1', '#ff7a1a', '#14171d', '#2b303a'), 'Cornering', secret('industrial-mayhem'), 'The fans hold the road, not the other way round.', 'turbine'],
    ['tether', 'Tether', U, H(13900, 6200, 12800, 9.2, 2.26), P('#2fa35a', '#f4e7b8', '#f4e7b8', '#d9dfe6'), 'Fast sweepers', buy(6900, 8), 'Spent its youth going in circles.', 'twostroke'],
    ['rocket-sled', 'Rocket Sled', L, H(15800, 7000, 11600, 7.6, 2.0, { nitroAccel: 2.6, nitroTop: 1.5 }), P('#d63a1e', '#f4efe2', '#f2b41c', '#9aa4b1'), 'Nitro', secret('desert-outlaws'), 'Point it, light it, hold on.', 'rocket'],
    ['hexapod', 'Hexapod', L, H(13200, 6600, 14600, 11.2, 2.5, { offroadTop: 1.05, offroadGrip: 1.1, tough: 0.7, jumpBoost: 1.2 }), P('#30343c', '#ff5a1f', '#ff5a1f', '#8f98a5', '#ff5a1f'), 'Lava fields', secret('volcanic-inferno'), 'Six legs’ worth of wheels and nothing to prove.', 'turbine'],
  ],
  oddball: [
    ['rub-a-dub', 'Rub-a-Dub', C, H(11200, 5500, 13800, 10.4, 2.62, { wetGrip: 0.8 }), P('#f7fbff', '#58b7e8', '#ffd23f', '#d9c27a'), 'Wet roads', buy(900), 'A bath, but faster.', 'twostroke'],
    ['peel-out', 'Peel Out', U, H(12100, 6100, 13600, 8.4, 2.72, { drift: 1.5 }), P('#ffd92e', '#7a5a1c', '#fff4bf', '#e8ecf1'), 'Slipping about', buy(4600, 3), 'Slippery by nature.', 'twostroke'],
    ['sole-mate', 'Sole Mate', U, H(11800, 6200, 15600, 11.4, 2.66, { jumpBoost: 1.25 }), P('#f4f6f8', '#e8302a', '#1f5fd6', '#f4f6f8'), 'Jumps', buy(4400, 3), 'Size four hundred and twelve.', 'i4'],
    ['trolley-dash', 'Trolley Dash', C, H(11000, 5800, 13000, 9.8, 2.88), P('#d7dde5', '#e0302a', '#ffffff', '#b9c2ce'), 'Slaloms', buy(700), 'One wheel always wants to go left.', 'electric'],
    ['couch-potato', 'Couch Potato', C, H(11300, 5400, 13400, 10, 2.5, { tough: 0.5 }), P('#8a3d5c', '#e8c27a', '#e8c27a', '#c9d0d9'), 'Contact races', buy(1300), 'Never get up. Never slow down.', 'v8'],
    ['quackmobile', 'Quackmobile', L, H(13000, 6700, 15800, 11.8, 2.76, { wetGrip: 1, offroadTop: 0.9, offroadGrip: 1, jumpBoost: 1.2 }), P('#ffd21f', '#ff8a1f', '#ffffff', '#ffe98a'), 'Water', secret('tropical-paradise'), 'Quack once for boost.', 'twostroke'],
    ['frankfurter', 'Frankfurter', U, H(12200, 5900, 14200, 9.8, 2.4), P('#c8502e', '#f0b45a', '#ffd92e', '#e8ecf1'), 'Fast sweepers', buy(4700, 4), 'Long, saucy and surprisingly aerodynamic.', 'v8'],
    ['teapot-tempest', 'Teapot Tempest', E, H(13300, 7000, 15600, 11.6, 2.7, { nitroDrain: 0.75 }), P('#e8eef6', '#2b5fc4', '#d8a83a', '#d8a83a'), 'Long nitro', feat('regular'), 'Boils over at eight thousand revs.', 'steam'],
  ],
};

export const FLEET = Object.entries(FLEET_ROWS).flatMap(([cls, rows]) =>
  rows.map(([id, name, rarity, tweak, paint, best, unlock, blurb, engine]) => ({
    id,
    name,
    family: cls,
    rarity,
    tweak,
    paint,
    best,
    blurb,
    price: unlock.price,
    unlock,
    engine: engine || FLEET_CLASSES[cls].engine,
    livery: 'clean',
    glb: `assets/models/vehicles/${id}.glb`,
    meta: FLEET_META[id],
  })),
);
