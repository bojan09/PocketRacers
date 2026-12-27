// Seasonal events: the calendar, the dressed-up tracks, and what stars win.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SEASONS, SEASON_LOOKS, SEASON_MAX, dressTrack, rewardsBetween, seasonAt, seasonEvents, seasonStars, wonLooks } from '../../src/data/seasons.js';
import { TRACK_BY_ID } from '../../src/data/tracks/index.js';
import { VEHICLE_BY_ID, VEHICLES } from '../../src/data/vehicles.js';
import { MODES } from '../../src/data/modes.js';
import { SONGS } from '../../src/audio/songs.js';
import { STICKERS, STICKER_IDS } from '../../src/data/stickers.js';
import { PATTERNS, cleanLook, randomLook } from '../../src/data/looks.js';
import { PROP_SIZE } from '../../src/data/props.js';
import { PROP_MODELS } from '../../src/render3d/props.js';
import { ICONS } from '../../src/ui/icons.js';
import { buildTrack3D } from '../../src/world/track3d.js';
import { mulberry32 } from '../../src/core/util.js';
import { Player } from '../../src/core/player.js';
import { Career } from '../../src/core/career.js';
import { Records } from '../../src/core/records.js';
import { Progress } from '../../src/core/progress.js';
import { Daily } from '../../src/core/daily.js';
import { Achievements } from '../../src/core/achievements.js';
import { Campaign } from '../../src/core/campaign.js';

const at = (y, m, d, h = 12) => seasonAt(new Date(y, m - 1, d, h))?.key ?? null;
function memory() {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

test('seasons open and close by the calendar, and winter runs over New Year', () => {
  assert.equal(at(2026, 10, 16, 23), null);
  assert.equal(at(2026, 10, 17, 0), 'halloween-2026');
  assert.equal(at(2026, 11, 2, 23), 'halloween-2026');
  assert.equal(at(2026, 11, 3, 0), null);
  assert.equal(at(2026, 12, 11), null);
  assert.equal(at(2026, 12, 12), 'winter-2026');
  assert.equal(at(2027, 1, 1), 'winter-2026', 'still the same winter');
  assert.equal(at(2027, 1, 6, 23), 'winter-2026');
  assert.equal(at(2027, 1, 7, 0), null);
  assert.equal(at(2027, 6, 1), null);
  assert.equal(+seasonAt(new Date(2026, 11, 27)).ends, +new Date(2027, 0, 7));
  assert.equal(+seasonAt(new Date(2027, 0, 3)).ends, +new Date(2027, 0, 7));
  assert.equal(+seasonAt(new Date(2026, 9, 31)).ends, +new Date(2026, 10, 3));
});

test('every event can be driven, and every prize exists', () => {
  for (const s of SEASONS) {
    assert.ok(ICONS.includes(s.icon) && SONGS[s.music], s.id);
    const events = seasonEvents({ season: s, key: `${s.id}-2026` });
    assert.equal(events.length * 3, SEASON_MAX);
    assert.equal(new Set(events.map((e) => e.id)).size, events.length);
    assert.equal(new Set(events.map((e) => e.track)).size, events.length, 'five different tracks');
    for (const e of events) assert.ok(TRACK_BY_ID[e.track] && MODES[e.mode] && VEHICLE_BY_ID[e.loaner], e.id);
    for (const r of s.rewards) assert.ok(r.credits > 0 || STICKERS[r.sticker]?.season || PATTERNS[r.livery], JSON.stringify(r));
    assert.equal(s.rewards.at(-1).stars, SEASON_MAX);
  }
  for (const [k, sticker] of Object.entries(STICKERS)) assert.equal(!!sticker.season, `sticker:${k}` in SEASON_LOOKS, k);
});

test('a dressed track keeps its road and gets seasonal things to knock over', () => {
  for (const s of SEASONS) {
    for (const e of s.events) {
      const def = TRACK_BY_ID[e.track];
      const before = JSON.stringify(def);
      const T = buildTrack3D(dressTrack(def, s.id));
      assert.equal(JSON.stringify(def), before, 'the ordinary track is untouched');
      const plain = buildTrack3D(def);
      assert.equal(T.length, plain.length);
      assert.deepEqual(T.segments[200].pos, plain.segments[200].pos);
      const kinds = T.propDefs.filter((p) => !p.gate);
      assert.ok(kinds.length > 20, `${e.track}: ${kinds.length} props`);
      for (const p of kinds) assert.ok(!p.model && PROP_MODELS[p.kind] && PROP_SIZE[p.kind], p.kind);
      for (const c of Object.values(T.palette)) if (typeof c === 'string') assert.match(c, /^#[0-9a-f]{6}$/i);
    }
  }
});

test('stars count once per run and year, and their totals win each prize once', () => {
  const storage = memory();
  const now = () => new Date(2026, 11, 27);
  const player = new Player(storage);
  const progress = new Progress(storage);
  const garage = { state: { owned: ['zippy'] }, owns: (id) => id === 'zippy', award() {} };
  const c = new Campaign({ career: new Career(storage), records: new Records(storage), player, progress, daily: new Daily(storage, now), achievements: new Achievements(storage), garage });
  const on = seasonAt(now());
  const events = seasonEvents(on);
  const race = (e, place) => c.finish({ event: e, car: VEHICLE_BY_ID.zippy, results: { place, total: 6, time: 80, bestLap: 40, standings: [] } });
  const [lagoon, peaks] = events;

  let s = race(lagoon, 1);
  assert.equal(s.newStars, 3);
  assert.ok(s.lines.some((l) => l.credits === 2500 && /3 stars in Winter Lights/.test(l.text)));
  s = race(lagoon, 1);
  assert.equal(s.newStars, 0);
  assert.ok(!s.lines.some((l) => /Winter Lights/.test(l.text)), 'the prize is paid once');
  assert.deepEqual(c.records.runs, {}, 'no record on a snowed-in track');

  assert.equal(race(peaks, 2).newStars, 2);
  assert.equal(wonLooks(player.season).size, 0);
  c.pending.length = 0;
  assert.equal(race(peaks, 1).newStars, 1);
  assert.deepEqual(c.pending.filter((p) => p.kind === 'look'), [{ kind: 'look', key: 'sticker', id: 'snowman', from: 'Winter Lights' }]);
  assert.deepEqual([...wonLooks(player.season)], ['sticker:snowman']);

  // Saved, and next winter starts from nothing without taking anything back.
  const again = new Player(storage);
  assert.equal(seasonStars(again.season, 'winter-2026'), 6);
  assert.equal(seasonStars(again.season, 'winter-2027'), 0);
  again.season['winter-2027:lagoon'] = 3;
  assert.deepEqual([...wonLooks(again.season)], ['sticker:snowman'], 'two years do not add up');
  assert.deepEqual(rewardsBetween(on.season, 8, 9), [{ stars: 9, livery: 'knit' }]);
});

test('a tampered record wins nothing it should not', () => {
  const storage = memory();
  storage.setItem('pocketracers.player', JSON.stringify({ v: 1, season: { 'winter-2026:lagoon': 99, 'spring-2026:x': 3, 'winter-2026:peaks': 'many', constructor: 3 } }));
  const p = new Player(storage);
  assert.equal(seasonStars(p.season, 'winter-2026'), 3);
  assert.equal(wonLooks(p.season).size, 0);
});

test('seasonal looks stay out of shuffles until they are won', () => {
  const v = VEHICLES.find((x) => x.id === 'zippy');
  const seen = (won) => {
    const rng = mulberry32(5);
    const out = new Set();
    for (let i = 0; i < 1500; i++) {
      const l = randomLook(v, rng, { won });
      out.add(`livery:${l.livery}`);
      for (const k of ['stDoor', 'stHood', 'stRoof', 'stRear']) if (l[k]) out.add(`sticker:${l[k]}`);
    }
    return Object.keys(SEASON_LOOKS).filter((k) => out.has(k)).sort();
  };
  assert.deepEqual(seen(new Set()), []);
  assert.deepEqual(seen(new Set(['livery:knit', 'sticker:snowman'])), ['livery:knit', 'sticker:snowman']);
  assert.deepEqual(cleanLook(v, { livery: 'knit', stDoor: 'snowman' }), { livery: 'knit', stDoor: 'snowman' });
  assert.ok(!STICKER_IDS.includes('snowman'));
});
