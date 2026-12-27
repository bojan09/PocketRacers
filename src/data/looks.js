// Everything a vehicle can be dressed up with: paint, finishes, patterns,
// stickers, race numbers, wheels, tyres, glows and bolt-on parts. All of it
// is purely visual, and free but for the few things won in seasonal events. The random-look generator lives here too, so
// the garage button and the computer-driven rivals share it.

import { MOUNTS } from './mounts.js';
import { SEASON_LOOKS } from './seasons.js';
import { SEASON_STICKERS, STICKER_IDS } from './stickers.js';

// ------------------------------------------------------------- colours

export const PAINT_SWATCHES = [
  '#ff4d5e', '#e01e37', '#a4133c', '#ff6b35', '#ff8c42', '#ffbe0b', '#ffe14d', '#fff3b0',
  '#c8f542', '#8ac926', '#2d9d4b', '#14532d', '#06d6a0', '#2ec4b6', '#0f766e', '#7ce7ff',
  '#4cc9f0', '#2b6fd6', '#1d4ed8', '#14213d', '#7b5cff', '#5b21b6', '#c77dff', '#f0abfc',
  '#ff7ab8', '#ff006e', '#f4f6fa', '#d9c9a3', '#c08552', '#6f4518', '#c9a227', '#9aa5b1',
  '#5c677d', '#3a3f4b', '#1b1f3b', '#0b0d12',
];
export const RIM_SWATCHES = [
  '#dfe7f0', '#f8fafc', '#8d99ae', '#3a3f4b', '#0b0d12', '#ffd23f', '#c9a227', '#b87333', '#ff4d5e', '#ff8c42',
  '#8ac926', '#06d6a0', '#2ec4b6', '#4cc9f0', '#2b6fd6', '#7b5cff', '#ff7ab8', '#ff006e', '#c8f542', '#1b1f3b',
];
export const NEON_COLOURS = ['none', '#ff2e88', '#ff3b30', '#ff8c42', '#ffd23f', '#c8f542', '#8ac926', '#2effc0', '#4cc9f0', '#2e7bff', '#7b5cff', '#c84bff', '#ff9ad5', '#ffffff'];
export const NEON_MODES = { solid: 'Steady', pulse: 'Pulse', rainbow: 'Rainbow' };
/** Colours for tyre smoke and nitro flames ('auto' follows the car). */
export const FX_COLOURS = ['auto', 'rainbow', '#ffffff', '#ff4d5e', '#ff8c42', '#ffd23f', '#8ac926', '#2effc0', '#4cc9f0', '#2e7bff', '#7b5cff', '#ff7ab8', '#ff2e88', '#3a3f4b'];
export const LAMP_COLOURS = ['#fffaf0', '#ffe9a8', '#ffc93c', '#9fd8ff', '#5aa9ff', '#b388ff', '#ff8ac4', '#7dffb0', '#ff6b6b'];
export const TINTS = {
  clear: '#1f2b45', dark: '#0d1220', blue: '#1d4f8a', gold: '#7a5a14', purple: '#4b2a7a',
  red: '#7a1624', green: '#14602f', teal: '#0f6b72', pink: '#a0386e', bronze: '#5e3a1c', silver: '#76839a',
};
export const RIDE_HEIGHTS = { low: -0.04, stock: 0, lifted: 0.08, max: 0.16 };

// ------------------------------------------------------- paint surfaces

/** Paint finishes: [clear-coat gloss, metal, colour shift, inner glow]. */
export const FINISHES = {
  gloss: [0.9, 0.28, 0, 0],
  metallic: [0.95, 0.55, 0, 0],
  matte: [0.1, 0, 0, 0],
  satin: [0.4, 0.3, 0, 0],
  chrome: [1, 1, 0, 0],
  pearl: [1, 0.35, 0.55, 0],
  chameleon: [1, 0.5, 1, 0],
  candy: [1, 0.72, 0.12, 0.08],
  glow: [0.6, 0.1, 0, 0.55],
  gold: [1, 0.9, 0, 0.1], // earned per vehicle, see data/stamps.js
};
/** What gold paint puts over a vehicle's own colours. */
export const GOLD_PAINT = { body: '#f5b301', accent: '#ffe9a3', stripe: '#a86a00', rim: '#ffd23f' };

/** Tyres: [sidewall colour, tread colour]. */
export const TYRES = {
  black: ['#131418', '#131418'],
  whitewall: ['#e9ebee', '#131418'],
  creamwall: ['#e2cfa4', '#17161a'],
  gumwall: ['#a8703c', '#131418'],
  redwall: ['#e01e37', '#131418'],
  orangewall: ['#ff8c42', '#131418'],
  yellowwall: ['#ffd23f', '#131418'],
  greenwall: ['#8ac926', '#131418'],
  bluewall: ['#2e7bff', '#131418'],
  purplewall: ['#7b5cff', '#131418'],
  pinkwall: ['#ff7ab8', '#131418'],
  allwhite: ['#e9ebee', '#dfe3e8'],
  allred: ['#c91f33', '#a81a2b'],
  allblue: ['#2b6fd6', '#2459ad'],
  allpink: ['#ff7ab8', '#e0609c'],
  mint: ['#7df0c8', '#59cfa7'],
};
const TYRE_NAMES = {
  black: 'Classic', whitewall: 'Whitewall', creamwall: 'Cream wall', gumwall: 'Gum wall', redwall: 'Red wall', orangewall: 'Orange wall', yellowwall: 'Yellow wall', greenwall: 'Green wall',
  bluewall: 'Blue wall', purplewall: 'Purple wall', pinkwall: 'Pink wall', allwhite: 'Snow', allred: 'Cherry', allblue: 'Blueberry', allpink: 'Bubblegum', mint: 'Mint',
};

/** Patterns painted over the body (drawn in render3d/wrap.js). */
export const PATTERNS = {
  clean: 'Plain', racing: 'Racing stripes', tri: 'Triple stripe', offset: 'Offset stripe', side: 'Side flash', twotone: 'Two-tone', lower: 'Dipped', split: 'Split',
  fade: 'Fade', sunset: 'Sunset bands', rainbow: 'Rainbow', flames: 'Flames', lightning: 'Lightning', shards: 'Shards', zigzag: 'Zigzag', candycane: 'Candy cane',
  chequer: 'Chequers', harlequin: 'Harlequin', tartan: 'Tartan', bricks: 'Pixels', camo: 'Camo', digital: 'Digital camo', contour: 'Contours', waves: 'Waves',
  tiger: 'Tiger', zebra: 'Zebra', leopard: 'Leopard', giraffe: 'Giraffe', cow: 'Moo', scales: 'Dragon scales', web: 'Spider web', hex: 'Hexagons',
  circuit: 'Circuit', carbon: 'Carbon', galaxy: 'Galaxy', clouds: 'Clouds', stars: 'Stars', hearts: 'Hearts', dots: 'Polka dots', bubbles: 'Bubbles',
  flowers: 'Flowers', confetti: 'Confetti', splatter: 'Splatter', drips: 'Drips', stickerbomb: 'Sticker bomb',
  haunt: 'Bats', knit: 'Knitted jumper', // won in seasonal events
};

// -------------------------------------------------------------- stickers

/** Where stickers go. Each spot takes one sticker or the race number. */
export const STICKER_SPOTS = { stDoor: 'Doors', stRear: 'Back sides', stHood: 'Bonnet', stRoof: 'Roof' };
const SPOT_MOUNT = { stDoor: 'door', stRear: 'quarter', stHood: 'hoodArt', stRoof: 'roofArt' };
export const STICKER_CHOICES = ['none', 'number', ...STICKER_IDS, ...SEASON_STICKERS];
export const STICKER_SIZES = { small: 0.78, medium: 1.05, large: 1.35 };
export const NUMBER_STYLES = { roundel: 'Roundel', block: 'Block', outline: 'Outline', plate: 'Plate' };

/** Sticker spots this vehicle has room for. */
export const stickerSpots = (v) => Object.keys(STICKER_SPOTS).filter((k) => MOUNTS[v.id]?.[SPOT_MOUNT[k]]);
export const spotMount = (v, spot) => MOUNTS[v.id]?.[SPOT_MOUNT[spot]] || null;

// ---------------------------------------------------------------- wheels

export const WHEEL_STYLES = {
  stock: 'Factory', five: 'Five spoke', twin: 'Twin five', split: 'Split six', ten: 'Ten spoke', mesh: 'Mesh', turbine: 'Turbine', vortex: 'Vortex', blade: 'Blades', aero: 'Aero',
  slick: 'Slick disc', cover: 'Hub cover', dish: 'Deep dish', steelie: 'Steelie', wire: 'Wire', wood: 'Wooden', rally: 'Rally', beadlock: 'Beadlock', tractor: 'Tractor', roller: 'Roller',
  ring: 'Ring', star: 'Star', snow: 'Snowflake', hexa: 'Hexagon', cross: 'Cross', flower: 'Flower', hearts: 'Hearts', gear: 'Cog', paw: 'Paw', smile: 'Smiley', halo: 'Halo',
  bolt: 'Lightning', claw: 'Claw', gem: 'Gem', candy: 'Candy', pizza: 'Pizza', donut: 'Doughnut', web: 'Spider web', football: 'Football', prop: 'Propeller', sun: 'Sunburst',
};

// --------------------------------------------------------- bolt-on parts

const names = (s) => Object.fromEntries(s.split('|').map((p) => p.split('=')));

/**
 * Bolt-on slots. `mount` is the point the part needs (data/mounts.js);
 * `part` its name prefix in assets/models/accessories.glb.
 */
export const KIT = {
  spoiler: { label: 'Spoiler', mount: 'deck', part: 'wing_', options: names('stock=Factory|none=None|lip=Lip|ducktail=Ducktail|wing=Wing|gt=GT wing|swan=Swan neck|double=Double decker|fins=Twin fins|jet=Jet boosters|heart=Heart|star=Star|bat=Bat wings|angel=Angel wings') },
  hood: { label: 'Bonnet', mount: 'hood', part: 'hood_', options: names('none=None|scoop=Scoop|twin=Twin scoop|vents=Vents|blower=Blower|stacks=Trumpets|turbo=Big turbo|ornament=Mascot') },
  face: { label: 'Front', mount: 'nose', part: 'face_', options: names('none=None|bullbar=Bull bar|lashes=Eyelashes|moustache=Moustache|nose=Red nose|teeth=Teeth|wreath=Wreath') },
  splitter: { label: 'Splitter', mount: 'chin', part: 'face_', options: names('none=None|splitter=Splitter') },
  sides: { label: 'Sides', mount: 'sill', part: 'side_', options: names('none=None|skirts=Skirts|pipes=Side pipes|steps=Steps|wings=Little wings') },
  exhaust: { label: 'Exhaust', mount: 'pipes', part: 'pipe_', options: names('stock=Factory|big=Big bore|quad=Quad|blue=Burnt blue|star=Star|heart=Heart|cannon=Cannon|rocket=Rocket|stack=Chimney') },
  aerial: { label: 'Aerial', mount: 'aerial', part: 'ant_', options: names('none=None|whip=Whip|flag=Flag|chequer=Race flag|rainbow=Rainbow flag|smile=Smiley|star=Star|heart=Heart|tail=Fox tail|pinwheel=Pinwheel') },
  topper: {
    label: 'Roof',
    mount: 'roof',
    part: 'top_',
    options: names(
      'none=None|crown=Crown|duck=Duck|horn=Unicorn|fin=Shark fin|propeller=Propeller cap|party=Party hat|cowboy=Cowboy hat|tophat=Top hat|pirate=Pirate hat|chef=Chef hat|viking=Viking|catears=Cat ears|bunny=Bunny ears|antlers=Antlers|halo=Halo|pizza=Pizza|donut=Doughnut|burger=Burger|icecream=Ice cream|cupcake=Cupcake|banana=Banana|pineapple=Pineapple|melon=Watermelon|cactus=Cactus|frog=Frog|penguin=Penguin|dino=Dino|octopus=Octopus|robot=Robot|ufo=Flying saucer|rocket=Rocket|shuttle=Shuttle|dish=Dish|disco=Disco ball|siren=Siren|taxi=Taxi sign|lightbar=Light bar|balloons=Balloons|surf=Surfboard|canoe=Canoe|cases=Suitcases|tree=Fir tree|pumpkin=Pumpkin|gift=Present|snowman=Snowman|ball=Beach ball|bowl=Fish bowl|umbrella=Parasol|key=Wind-up key|castle=Castle|flame=Flame',
    ),
  },
};

/** Bolt-on slots this vehicle has a place for. */
export const kitSlots = (v) => Object.keys(KIT).filter((k) => MOUNTS[v.id]?.[KIT[k].mount]);

/** Model name of a bolt-on, or null for the factory/none choices. */
export function kitPart(slot, choice) {
  const s = KIT[slot];
  return s && Object.hasOwn(s.options, choice || '') && choice !== 'none' && choice !== 'stock' ? s.part + choice : null;
}

// ----------------------------------------------------- the whole catalogue

/**
 * Every customisation key with its valid values. `list(v)` gives the choices
 * for a vehicle, `names` their labels, `hex` marks keys that take any colour.
 */
export const LOOK_KEYS = {
  body: { hex: true, list: () => PAINT_SWATCHES },
  accent: { hex: true, list: () => PAINT_SWATCHES },
  stripe: { hex: true, list: () => PAINT_SWATCHES },
  finish: { list: () => Object.keys(FINISHES), names: { gloss: 'Gloss', metallic: 'Metallic', matte: 'Matte', satin: 'Satin', chrome: 'Chrome', pearl: 'Pearl', chameleon: 'Chameleon', candy: 'Candy', glow: 'Glow', gold: 'Gold' }, first: 'gloss' },
  livery: { list: () => Object.keys(PATTERNS), names: PATTERNS },
  ...Object.fromEntries(Object.entries(STICKER_SPOTS).map(([k, label]) => [k, { label, list: (v) => (spotMount(v, k) ? STICKER_CHOICES : []), first: 'none' }])),
  stSize: { list: () => Object.keys(STICKER_SIZES), names: { small: 'Small', medium: 'Medium', large: 'Large' }, first: 'medium' },
  numStyle: { list: () => Object.keys(NUMBER_STYLES), names: NUMBER_STYLES, first: 'roundel' },
  rimStyle: { list: () => Object.keys(WHEEL_STYLES), names: WHEEL_STYLES, first: 'stock' },
  rim: { hex: true, list: () => RIM_SWATCHES },
  tyre: { list: () => Object.keys(TYRES), names: TYRE_NAMES, colours: (t) => TYRES[t], first: 'black' },
  ride: { list: () => Object.keys(RIDE_HEIGHTS), names: { low: 'Low', stock: 'Factory', lifted: 'Lifted', max: 'Monster' }, first: 'stock' },
  tint: { list: () => Object.keys(TINTS), names: { clear: 'Clear', dark: 'Dark', blue: 'Blue', gold: 'Gold', purple: 'Purple', red: 'Red', green: 'Green', teal: 'Teal', pink: 'Pink', bronze: 'Bronze', silver: 'Silver' }, first: 'clear' },
  neon: { list: () => NEON_COLOURS, first: 'none' },
  neonMode: { list: () => Object.keys(NEON_MODES), names: NEON_MODES, first: 'solid' },
  lamp: { hex: true, list: () => LAMP_COLOURS, first: LAMP_COLOURS[0] },
  flame: { list: () => FX_COLOURS, first: 'auto' },
  smoke: { list: () => FX_COLOURS, first: 'auto' },
  ...Object.fromEntries(Object.entries(KIT).map(([k, s]) => [k, { label: s.label, list: (v) => (MOUNTS[v.id]?.[s.mount] ? Object.keys(s.options) : []), names: s.options, first: Object.keys(s.options)[0] }])),
};

const HEX = /^#[0-9a-f]{6}$/i;
/** Names used by saves from before the bolt-ons and new wheels. */
const OLD_RIMS = { spokes: 'five', disc: 'dish', steel: 'steelie' };

/** Keep only valid customisation choices of an untrusted object. */
export function cleanLook(v, raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  const c = { ...raw };
  if (Object.hasOwn(OLD_RIMS, c.rimStyle || '')) c.rimStyle = OLD_RIMS[c.rimStyle];
  if (c.bullbar === 'bullbar') c.face ??= 'bullbar';
  if (c.skirts === 'skirts') c.sides ??= 'skirts';
  if (c.scoop && c.scoop !== 'none') c.hood ??= c.scoop;
  if (c.lightbar === 'lightbar' && (c.topper ?? 'none') === 'none') c.topper = 'lightbar';
  for (const [k, def] of Object.entries(LOOK_KEYS)) {
    const x = c[k];
    if (typeof x !== 'string') continue;
    if (def.hex ? HEX.test(x) : def.list(v).includes(x)) out[k] = x;
  }
  if (Number.isInteger(c.num) && c.num >= 0 && c.num <= 99) out.num = c.num;
  return out;
}

// ----------------------------------------------------------- random looks

/** Colour sets that work together: three paints and a rim. */
export const PALETTES = [
  ['#e01e37', '#f4f6fa', '#14213d', '#dfe7f0'], ['#ff8c42', '#14213d', '#fff3b0', '#ffd23f'], ['#ffbe0b', '#1b1f3b', '#f4f6fa', '#0b0d12'],
  ['#06d6a0', '#14213d', '#ffe14d', '#f8fafc'], ['#4cc9f0', '#ff006e', '#f4f6fa', '#dfe7f0'], ['#7b5cff', '#c8f542', '#f4f6fa', '#c8f542'],
  ['#ff006e', '#7ce7ff', '#1b1f3b', '#7ce7ff'], ['#1d4ed8', '#ffbe0b', '#f4f6fa', '#ffd23f'], ['#0b0d12', '#ff4d5e', '#f4f6fa', '#ff4d5e'],
  ['#f4f6fa', '#e01e37', '#1d4ed8', '#8d99ae'], ['#14532d', '#c9a227', '#f4f6fa', '#c9a227'], ['#0f766e', '#ff8c42', '#fff3b0', '#dfe7f0'],
  ['#c8f542', '#1b1f3b', '#ff006e', '#0b0d12'], ['#c77dff', '#14213d', '#ffe14d', '#f8fafc'], ['#ff7ab8', '#f4f6fa', '#5b21b6', '#f8fafc'],
  ['#a4133c', '#d9c9a3', '#0b0d12', '#c9a227'], ['#2b6fd6', '#ff6b35', '#f4f6fa', '#ff8c42'], ['#3a3f4b', '#c8f542', '#f4f6fa', '#c8f542'],
  ['#d9c9a3', '#a4133c', '#14213d', '#b87333'], ['#5b21b6', '#ff7ab8', '#ffe14d', '#ff7ab8'], ['#2ec4b6', '#a4133c', '#f4f6fa', '#dfe7f0'],
  ['#ffe14d', '#ff006e', '#1d4ed8', '#ff006e'], ['#14213d', '#4cc9f0', '#ff8c42', '#4cc9f0'], ['#8ac926', '#6f4518', '#fff3b0', '#ffd23f'],
  ['#ff6b35', '#7ce7ff', '#1b1f3b', '#1b1f3b'], ['#9aa5b1', '#a4133c', '#0b0d12', '#0b0d12'], ['#6f4518', '#ffbe0b', '#f4f6fa', '#c9a227'],
  ['#f0abfc', '#1d4ed8', '#ffe14d', '#2b6fd6'], ['#1b1f3b', '#ffbe0b', '#ff4d5e', '#ffd23f'], ['#7ce7ff', '#5b21b6', '#ff7ab8', '#7b5cff'],
  ['#2d9d4b', '#fff3b0', '#a4133c', '#f8fafc'], ['#ff4d5e', '#ffe14d', '#1d4ed8', '#ffd23f'], ['#5c677d', '#ff8c42', '#f4f6fa', '#ff8c42'],
  ['#0b0d12', '#06d6a0', '#ff006e', '#06d6a0'], ['#fff3b0', '#0f766e', '#ff6b35', '#b87333'], ['#c08552', '#14213d', '#fff3b0', '#dfe7f0'],
  ['#0b0d12', '#c9a227', '#f4f6fa', '#c9a227'], ['#f4f6fa', '#ff7ab8', '#2ec4b6', '#ff7ab8'], ['#1d4ed8', '#c8f542', '#ff7ab8', '#c8f542'],
  ['#ff006e', '#ffe14d', '#0b0d12', '#ffd23f'],
];

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
/** How different two colours look, 0..1. */
export function contrast(a, b) {
  const [A, B] = [rgb(a), rgb(b)];
  const lum = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
  const d = Math.sqrt(0.3 * (A[0] - B[0]) ** 2 + 0.5 * (A[1] - B[1]) ** 2 + 0.2 * (A[2] - B[2]) ** 2);
  return Math.max(d, Math.abs(lum(A) - lum(B)));
}
const okTrio = ([a, b, c]) => contrast(a, b) >= 0.3 && contrast(a, c) >= 0.3 && contrast(b, c) >= 0.22;

function hsl(h, s, l) {
  const f = (n) => {
    const k = (n + (h % 1) * 12) % 12;
    const v = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(v * 255).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

/** Three paints and a rim colour that read well together. */
export function randomPalette(rng) {
  const pick = (a) => a[Math.floor(rng() * a.length)];
  if (rng() < 0.45) {
    for (let k = 0; k < 24; k++) {
      const h = rng();
      const steps = pick([[0.5, 0.08], [0.33, 0.67], [0.42, 0.58], [0.08, 0.5], [0.5, 0.5]]);
      const l = () => pick([0.2, 0.42, 0.52, 0.6, 0.74, 0.9]);
      const trio = [hsl(h, 0.65 + rng() * 0.35, l()), hsl(h + steps[0], 0.6 + rng() * 0.4, l()), hsl(h + steps[1], 0.5 + rng() * 0.5, l())];
      if (okTrio(trio)) return [...trio, rng() < 0.5 ? pick(RIM_SWATCHES) : trio[1 + Math.floor(rng() * 2)]];
    }
  }
  const [a, b, c, rim] = pick(PALETTES);
  const order = pick([[a, b, c], [a, c, b], [b, a, c], [c, a, b], [b, c, a], [c, b, a]]);
  return [...order, rng() < 0.7 ? rim : pick(RIM_SWATCHES)];
}

/** Groups of keys for the garage's per-tab shuffle buttons. */
export const LOOK_GROUPS = {
  paint: ['body', 'accent', 'stripe', 'finish'],
  pattern: ['livery', 'stDoor', 'stRear', 'stHood', 'stRoof', 'stSize', 'num', 'numStyle'],
  wheels: ['rimStyle', 'rim', 'tyre', 'ride'],
  parts: [...Object.keys(KIT)],
  lights: ['tint', 'neon', 'neonMode', 'lamp', 'flame', 'smoke'],
};

/**
 * A complete random look: matching colours, always a pattern and at least
 * one sticker, different wheels, and a handful of bolt-ons.
 * @param rng   () => 0..1
 * @param calm  fewer silly parts (used for the computer-driven rivals)
 * @param won   seasonal looks to draw from as well ('livery:knit', ...)
 */
export function randomLook(v, rng = Math.random, { calm = false, won = new Set() } = {}) {
  const pick = (a) => a[Math.floor(rng() * a.length)];
  const maybe = (p, a, no) => (rng() < p ? pick(a) : no);
  const [body, accent, stripe, rim] = randomPalette(rng);
  // Never the vehicle's own pattern or rims, or a shuffle might not show.
  const patterns = Object.keys(PATTERNS).filter((p) => p !== 'clean' && p !== v.livery && (!SEASON_LOOKS[`livery:${p}`] || won.has(`livery:${p}`)));
  const stickers = [...STICKER_IDS, ...SEASON_STICKERS.filter((s) => won.has(`sticker:${s}`))];
  const look = {
    body,
    accent,
    stripe,
    finish: rng() < 0.45 ? 'gloss' : pick(Object.keys(FINISHES).filter((f) => f !== 'gold')),
    livery: pick(patterns),
    stSize: pick(['medium', 'medium', 'large', 'small']),
    num: Math.floor(rng() * 100),
    numStyle: pick(Object.keys(NUMBER_STYLES)),
    rimStyle: pick(Object.keys(WHEEL_STYLES).filter((k) => k !== 'stock' && k !== v.rimStyle)),
    rim,
    tyre: maybe(0.5, Object.keys(TYRES), 'black'),
    ride: rng() < 0.6 ? 'stock' : pick(Object.keys(RIDE_HEIGHTS)),
    tint: pick(Object.keys(TINTS)),
    neon: maybe(calm ? 0.25 : 0.6, NEON_COLOURS.slice(1), 'none'),
    neonMode: rng() < 0.6 ? 'solid' : pick(Object.keys(NEON_MODES)),
    lamp: maybe(0.4, LAMP_COLOURS, LAMP_COLOURS[0]),
    flame: maybe(0.5, FX_COLOURS, 'auto'),
    smoke: maybe(0.5, FX_COLOURS, 'auto'),
  };
  // Stickers: one spot for certain, the others by chance, no repeats.
  const spots = stickerSpots(v);
  const sure = spots.includes('stDoor') && rng() < 0.75 ? 'stDoor' : pick(spots);
  const used = new Set();
  for (const spot of spots) {
    let id = 'none';
    if (spot === sure || rng() < (calm ? 0.25 : 0.5)) {
      do id = rng() < 0.18 ? 'number' : pick(stickers);
      while (used.has(id));
      used.add(id);
    }
    look[spot] = id;
  }
  const chance = calm ? { spoiler: 0.35, hood: 0.15, face: 0.08, splitter: 0.3, sides: 0.2, exhaust: 0.2, aerial: 0.1, topper: 0.16 } : { spoiler: 0.55, hood: 0.3, face: 0.3, splitter: 0.4, sides: 0.35, exhaust: 0.4, aerial: 0.35, topper: 0.6 };
  for (const slot of kitSlots(v)) {
    const opts = Object.keys(KIT[slot].options).filter((o) => o !== 'none' && o !== 'stock');
    look[slot] = maybe(chance[slot], opts, Object.keys(KIT[slot].options)[0]);
  }
  return look;
}
