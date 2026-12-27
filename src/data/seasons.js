// Seasonal events: five runs on tracks everybody knows, dressed up for the
// season, with stars that win things found nowhere else. The device's own
// calendar opens and closes them, so they need no server and work offline.

const ALL = (o) => ({ laps: 2, difficulty: 'normal', tier: 4, ...o });

/**
 * from/to    [month, day], both included; `to` may lie in the next year
 * rewards    what a number of stars (of 15) wins
 */
export const SEASONS = [
  {
    id: 'halloween',
    name: 'Fright Nights',
    icon: 'moon',
    colour: '#ff8a2a',
    from: [10, 17],
    to: [11, 2],
    music: 'haunt',
    blurb: 'Lanterns, falling leaves and a very big moon.',
    events: [
      ALL({ slug: 'lantern', track: 'autumn-woods', mode: 'race', name: 'Lantern Run', difficulty: 'easy', loaner: 'zippy' }),
      ALL({ slug: 'jungle', track: 'tropical-paradise-2', mode: 'race', name: 'Haunted Jungle', loaner: 'pip' }),
      ALL({ slug: 'riot', track: 'desert-outlaws-1', mode: 'smash', name: 'Ghost Town Riot', loaner: 'chomper', forceLoaner: true }),
      ALL({ slug: 'spectre', track: 'alpine-legends-1', mode: 'drift', name: 'Spectre Slide', loaner: 'ghost-kei', forceLoaner: true }),
      ALL({ slug: 'midnight', track: 'neon-tokyo-1', mode: 'elimination', name: 'Last One Awake', laps: 4, loaner: 'comet' }),
    ],
    rewards: [
      { stars: 3, credits: 2500 },
      { stars: 6, sticker: 'lantern' },
      { stars: 9, livery: 'haunt' },
      { stars: 12, sticker: 'cauldron' },
      { stars: 15, credits: 15000 },
    ],
  },
  {
    id: 'winter',
    name: 'Winter Lights',
    icon: 'snow',
    colour: '#8fe3ff',
    from: [12, 12],
    to: [1, 6],
    music: 'sleigh',
    blurb: 'Snow where it never snows. Presents on the verge.',
    events: [
      ALL({ slug: 'lagoon', track: 'tropical-paradise-1', mode: 'race', name: 'Frozen Lagoon', difficulty: 'easy', loaner: 'zippy' }),
      ALL({ slug: 'peaks', track: 'snowy-peaks', mode: 'race', name: 'Present Rush', loaner: 'pip' }),
      ALL({ slug: 'tokyo', track: 'neon-tokyo-1', mode: 'drift', name: 'Tokyo in White', loaner: 'ghost-kei', forceLoaner: true }),
      ALL({ slug: 'snowball', track: 'alpine-legends-1', mode: 'smash', name: 'Snowball Fight', loaner: 'grizzly', forceLoaner: true }),
      ALL({ slug: 'canyon', track: 'desert-outlaws-2', mode: 'elimination', name: 'White Canyon', laps: 4, loaner: 'tundra-six' }),
    ],
    rewards: [
      { stars: 3, credits: 2500 },
      { stars: 6, sticker: 'snowman' },
      { stars: 9, livery: 'knit' },
      { stars: 12, sticker: 'gingerbread' },
      { stars: 15, credits: 15000 },
    ],
  },
];
export const SEASON_BY_ID = Object.fromEntries(SEASONS.map((s) => [s.id, s]));
export const SEASON_MAX = 15;

/** Which season wins a pattern or sticker, by 'livery:id' or 'sticker:id'. */
export const SEASON_LOOKS = Object.fromEntries(
  SEASONS.flatMap((s) => s.rewards.flatMap((r) => ['livery', 'sticker'].filter((k) => r[k]).map((k) => [`${k}:${r[k]}`, s.id]))),
);

// ------------------------------------------------------------- the calendar

/**
 * The season that is on, or null.
 * @returns {{season, key, ends}} `key` names this year's run ('winter-2026'
 *          lasts into January 2027), `ends` is the first moment after it
 */
export function seasonAt(date = new Date()) {
  const md = (date.getMonth() + 1) * 100 + date.getDate();
  const year = date.getFullYear();
  for (const s of SEASONS) {
    const from = s.from[0] * 100 + s.from[1];
    const to = s.to[0] * 100 + s.to[1];
    const wraps = to < from;
    if (wraps ? md < from && md > to : md < from || md > to) continue;
    const start = wraps && md <= to ? year - 1 : year;
    return { season: s, key: `${s.id}-${start}`, ends: new Date(start + (wraps ? 1 : 0), s.to[0] - 1, s.to[1] + 1) };
  }
  return null;
}

/** This season's runs, ready to start. */
export const seasonEvents = ({ season, key }) =>
  season.events.map((e) => ({ ...e, id: `season:${key}:${e.slug}`, season: key, variant: season.id, families: null, need: 0, mods: null, blurb: null }));

// ---------------------------------------------------------- stars and prizes
// A player's record is {'winter-2026:lagoon': 3, ...}.

export const seasonStars = (record, key) => Object.entries(record).reduce((n, [k, v]) => (k.startsWith(`${key}:`) ? n + v : n), 0);

/** Prizes between two star counts. */
export const rewardsBetween = (season, before, after) => season.rewards.filter((r) => r.stars > before && r.stars <= after);

/** The seasonal patterns and stickers a player has ever won. */
export function wonLooks(record) {
  const won = new Set();
  for (const key of new Set(Object.keys(record).map((k) => k.split(':')[0]))) {
    const id = key.replace(/-\d+$/, '');
    const season = Object.hasOwn(SEASON_BY_ID, id) ? SEASON_BY_ID[id] : null;
    if (!season) continue;
    for (const r of rewardsBetween(season, 0, seasonStars(record, key))) for (const k of ['livery', 'sticker']) if (r[k]) won.add(`${k}:${r[k]}`);
  }
  return won;
}

// ------------------------------------------------------------- the dressing

const HALLOWEEN = {
  sky: {
    skyTop: '#0e0b22', skyHorizon: '#5b2b46', fog: '#2c1c3a', fogNear: 90, fogFar: 520,
    sunColor: '#a99ae0', skyAmbient: '#6a5fa6', groundAmbient: '#46304a', sunDir: [0.42, 0.36, 0.83],
  },
  ground: {},
};
const WINTER = {
  sky: {
    skyTop: '#3a62a8', skyHorizon: '#f3cfd2', fog: '#d6dcec', fogNear: 110, fogFar: 540,
    sunColor: '#ffe4cc', skyAmbient: '#bccbec', groundAmbient: '#b4bbd0', sunDir: [-0.5, 0.42, 0.6],
  },
  // Cities that are dark anyway get the blue hour instead.
  dusk: { skyTop: '#16275e', skyHorizon: '#7f86c6', fog: '#5a659e', skyAmbient: '#93a2e2', groundAmbient: '#7480b4', sunColor: '#b4c2f4' },
  ground: { grass: '#eff4fb', grassAlt: '#e2eaf5', dryGrass: '#dbe4f0', hills: '#e6eef8', mountains: '#aebfd6', snow: '#ffffff', water: '#a9d6ea', shoulder: '#dde5ef' },
};
const COLD = { sand: 'snow', mud: 'snow', water: 'ice' };

/**
 * A track in seasonal dress. Same road, same rivals; other sky, weather,
 * roadside things and grip.
 */
export function dressTrack(def, id) {
  const env = { ...def.env, storm: null };
  const style = { ...def.style };
  if (id === 'halloween') {
    Object.assign(env, { weather: 'leaves', sky: 'moon', stars: 1, cloudTint: '#4a3a66' });
    const palette = { ...def.palette, ...HALLOWEEN.sky };
    style.bulbs = ['#ff8a2a', '#b06bff', '#ff8a2a', '#7dff6b'];
    return { ...def, palette, env: { ...env, night: true }, style, look: { ...def.look, mist: [0.006, 0.06] }, smash: ['pumpkin', 'lantern'], propKinds: ['pumpkin', 'lantern'], roadSmash: 0 };
  }
  const palette = { ...def.palette, ...(def.env?.night ? WINTER.dusk : WINTER.sky), ...WINTER.ground };
  Object.assign(env, { weather: 'snow', grip: Math.min(def.env?.grip ?? 1, 0.88), tufts: false, snowLine: -100, frost: 1, ice: true, wet: false, cloudTint: def.env?.cloudTint });
  if (env.cloudTint === undefined) delete env.cloudTint;
  style.bulbs = ['#ff5a5a', '#ffd23f', '#5ad46b', '#5ab4ff'];
  return { ...def, palette, env, style, smash: ['gift'], propKinds: ['gift'], roadSmash: 0, patches: def.patches?.map((p) => ({ ...p, kind: COLD[p.kind] || p.kind })) };
}
