// World events, championships, daily and weekly challenges, records, pay and
// levels: always something to work toward, and nothing pays twice.
import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLDS, WORLD_TRACK_BY_ID } from '../../src/data/worlds/index.js';
import { TRACK_BY_ID } from '../../src/data/tracks/index.js';
import { WORLD_EVENTS, eventsOf } from '../../src/data/worldEvents.js';
import { CUPS, cupEvent, addPoints, table } from '../../src/data/championships.js';
import { GOALS, pickGoals, goalPay, eventOfTheDay, dayKey, weekKey } from '../../src/data/challenges.js';
import { EVENTS, rewards, starsFor, vehicleFor, rivalFor } from '../../src/data/events.js';
import { MODES } from '../../src/data/modes.js';
import { FEATS, newPrizes, isPrize } from '../../src/data/unlocks.js';
import { VEHICLES, VEHICLE_BY_ID } from '../../src/data/vehicles.js';
import { Career, ALL_EVENTS, TOTAL_STARS } from '../../src/core/career.js';
import { Daily } from '../../src/core/daily.js';
import { Records } from '../../src/core/records.js';
import { Ghosts } from '../../src/core/ghosts.js';
import { Player, xpForLevel, levelFor } from '../../src/core/player.js';
import { settle, scoreCredits, SCORE_CREDITS_MAX, streakBonus, levelUpCredits } from '../../src/core/rewards.js';
import { ICONS } from '../../src/ui/icons.js';
import { Campaign } from '../../src/core/campaign.js';
import { Garage } from '../../src/core/garage.js';
import { Progress } from '../../src/core/progress.js';
import { Achievements } from '../../src/core/achievements.js';
import { ACHIEVEMENTS } from '../../src/data/achievements.js';

const store = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
};

/** Every store on one (in-memory) storage, wired as in the game. */
function campaign(st = store()) {
  const s = { store: st, career: new Career(st), records: new Records(st), player: new Player(st), progress: new Progress(st), daily: new Daily(st, () => new Date(2026, 11, 23)), achievements: new Achievements(st), garage: new Garage(st) };
  s.daily.roll(1);
  return { s, C: new Campaign(s) };
}

test('trophies use icons the game has', () => {
  for (const a of ACHIEVEMENTS) assert.ok(ICONS.includes(a.icon), `${a.id}: ${a.icon}`);
});

test('sixty world events: six per world, each playable on one of its own layouts', () => {
  assert.equal(WORLD_EVENTS.length, 60);
  assert.equal(new Set(WORLD_EVENTS.map((e) => e.id)).size, 60);
  assert.equal(new Set(WORLD_EVENTS.map((e) => e.name)).size, 60, 'names');
  const modes = new Set();
  for (const w of WORLDS) {
    const list = eventsOf(w.id);
    assert.equal(list.length, 6);
    assert.equal(list[5].mode, 'rival');
    for (const e of list) {
      assert.equal(WORLD_TRACK_BY_ID[e.track].world, w.id);
      assert.ok(MODES[e.mode], e.mode);
      modes.add(e.mode);
    }
    // Every event opens with stars the earlier ones can give.
    list.forEach((e, i) => assert.ok(e.need <= i * 3, `${e.id} needs ${e.need}`));
  }
  assert.equal(modes.size, Object.keys(MODES).length, 'every mode is used in the worlds');
  assert.equal(TOTAL_STARS, (EVENTS.length + 60) * 3);
});

test('world events open with stars from their own world only', () => {
  const career = new Career(store());
  const [a, b, c] = eventsOf('neon-tokyo');
  assert.ok(career.unlocked(a) && career.unlocked(b) && !career.unlocked(c));
  career.record('rookie', 3, 60);
  assert.ok(!career.unlocked(c), 'classic stars do not count');
  career.record(a.id, 2, 60);
  assert.ok(career.unlocked(c));
  assert.equal(career.worldStars('neon-tokyo'), 2);
  assert.equal(career.totalStars, 5);
  const again = new Career(career.storage);
  assert.equal(again.stars(a.id), 2, 'saved');
});

test('championships: real tracks, one trophy, prizes for the last three', () => {
  assert.equal(CUPS.length, 7);
  for (const cup of CUPS) {
    assert.ok(cup.rounds.length >= 3, cup.id);
    cup.rounds.forEach(([track], i) => {
      assert.ok(TRACK_BY_ID[track], track);
      const e = cupEvent(cup, i);
      assert.equal(e.mode, 'race');
      const world = TRACK_BY_ID[track].world;
      const w = WORLDS.find((q) => q.id === world);
      // Cups may show a world a little early, never far ahead.
      if (w) assert.ok(w.level <= cup.level + 1, `${cup.id} visits ${world} at level ${cup.level}`);
    });
    if (cup.prize) assert.equal(VEHICLE_BY_ID[cup.prize].unlock.cup, cup.id);
  }
  for (const v of VEHICLES) if (v.unlock?.cup) assert.equal(CUPS.find((c) => c.id === v.unlock.cup)?.prize, v.id);
  let pts = addPoints({}, ['Ann', 'You', 'Bo']);
  pts = addPoints(pts, ['You', 'Ann', 'Bo']);
  assert.deepEqual(table(pts), [{ name: 'Ann', pts: 18 }, { name: 'You', pts: 18 }, { name: 'Bo', pts: 12 }]);
});

test('daily goals: three different ones, the same all day, each paid once', () => {
  let now = new Date(2026, 11, 27, 10);
  const s = store();
  const d = new Daily(s, () => now);
  const paid = [];
  d.onDone = (e) => paid.push(e);
  assert.ok(d.roll(3));
  assert.ok(!d.roll(3), 'same day');
  assert.equal(new Set(d.daily.map((g) => g.stat)).size, 3);
  const g = d.daily[0];
  d.add(g.stat, g.n * 100);
  assert.equal(paid.filter((p) => !p.weekly).length, 1);
  d.add(g.stat, g.n * 100);
  assert.equal(paid.filter((p) => !p.weekly).length, 1, 'no second payment');
  // Reload, and the clock turned back: still paid.
  d.save();
  const again = new Daily(s, () => now);
  again.onDone = (e) => paid.push(e);
  again.roll(3);
  assert.ok(again.daily[0].paid);
  now = new Date(2026, 11, 20);
  assert.ok(!again.roll(3), 'an earlier date changes nothing');
  again.add(g.stat, 1e6);
  assert.equal(paid.filter((p) => !p.weekly).length, 1);
  assert.ok(again.claimEvent('2026-12-27'));
  assert.ok(!again.claimEvent('2026-12-27'));
  assert.ok(!again.claimEvent('2026-12-20'));
  // Next day: new goals, the streak grows.
  now = new Date(2026, 11, 28, 1);
  assert.ok(again.roll(3));
  assert.ok(again.daily.every((q) => !q.paid && !q.have));
  again.add(again.daily[0].stat, 1e6);
  assert.equal(again.streak, 2);
  now = new Date(2027, 0, 5);
  again.roll(3);
  again.add(again.daily[1].stat, 1e6);
  assert.equal(again.streak, 1, 'a gap starts over');
});

test('goals and events of the day are sound for a whole year', () => {
  for (const g of GOALS) assert.ok(ICONS.includes(g.icon), g.icon);
  const modes = new Set();
  for (let i = 0; i < 366; i++) {
    const day = new Date(2027, 0, 1 + i);
    const key = dayKey(day);
    for (const level of [1, 8, 40]) assert.equal(new Set(pickGoals(key, level).map((g) => g.stat)).size, 3);
    const e = eventOfTheDay(day);
    assert.deepEqual(e, eventOfTheDay(new Date(2027, 0, 1 + i, 23, 59)), 'fixed for the day');
    assert.ok(TRACK_BY_ID[e.track] && VEHICLE_BY_ID[e.loaner] && MODES[e.mode], e.id);
    assert.ok(weekKey(day) <= key);
    modes.add(e.mode);
  }
  assert.ok(modes.size >= 5);
  assert.equal(weekKey(new Date(2026, 11, 27)), '2026-12-21', 'weeks start on Monday');
});

test('records keep the best of each track and mode', () => {
  const s = store();
  const r = new Records(s);
  assert.ok(r.add('neon-tokyo-1', 'drift', { score: 5000, medal: 1 }).first);
  assert.deepEqual(r.add('neon-tokyo-1', 'drift', { score: 4000, medal: 0 }), { best: false, lap: false, first: false, medal: 0 });
  assert.ok(r.add('neon-tokyo-1', 'drift', { score: 9000, medal: 3 }).best);
  assert.equal(r.golds('drift'), 1);
  r.add('neon-tokyo-1', 'timetrial', { time: 90, laps: 2, lap: 44, medal: 1 });
  assert.ok(r.add('neon-tokyo-1', 'timetrial', { time: 43, laps: 1, lap: 43, medal: 2 }).best, 'compared per lap');
  const back = new Records(s);
  assert.equal(back.get('neon-tokyo-1', 'drift').best, 9000);
  assert.equal(back.get('neon-tokyo-1', 'timetrial').plays, 2);
  s.setItem('pocketracers.records', '{"v":1,"runs":{"nowhere|race":{"best":1},"neon-tokyo-1|race":null,"x":3}}');
  assert.deepEqual(new Records(s).runs, {});
});

test('ghosts: only a faster run replaces the old one, separately per player', async () => {
  const kv = new Map();
  const db = { get: async (k) => kv.get(k), put: async (k, v) => void kv.set(k, v) };
  const ghost = (time) => ({ car: 'comet', time, data: Array.from({ length: 150 }, (_, i) => i) });
  const a = new Ghosts(db, 'fox');
  assert.equal(await a.get('neon-tokyo-1', 2), null);
  assert.ok(await a.offer('neon-tokyo-1', 2, ghost(60)));
  assert.ok(!(await a.offer('neon-tokyo-1', 2, ghost(61))));
  assert.ok(await new Ghosts(db, 'fox').offer('neon-tokyo-1', 2, ghost(59)));
  assert.equal((await new Ghosts(db, 'fox').get('neon-tokyo-1', 2)).time, 59);
  assert.equal(await new Ghosts(db, 'panda').get('neon-tokyo-1', 2), null);
  // Without a database it still works for the session.
  const m = new Ghosts(null);
  await m.offer('neon-tokyo-1', 1, ghost(30));
  assert.equal((await m.get('neon-tokyo-1', 1)).time, 30);
});

test('pay: better results pay more, repeats pay less, score has a cap', () => {
  const e = { ...eventsOf('desert-outlaws')[2] };
  const run = (place, newStars = 0, score = 0, streak = 0) => settle({ event: e, stars: Math.max(0, 4 - place), newStars, results: { place }, score, streak });
  assert.ok(run(1, 3).credits > run(2, 2).credits);
  assert.ok(run(1, 3).credits > run(1, 0).credits * 2, 'repeats pay less');
  assert.ok(run(6).credits > 0, 'never nothing');
  assert.ok(run(1, 3).xp > run(6).xp);
  assert.equal(scoreCredits(1e7), SCORE_CREDITS_MAX);
  assert.equal(streakBonus(1), 0);
  assert.ok(streakBonus(3) > 0 && streakBonus(99) === 0.25);
  assert.ok(rewards({ ...e, quick: true })[0] < rewards(e)[0]);
  const r = settle({ event: e, stars: 3, newStars: 3, results: { place: 1 }, score: 4000, streak: 4 });
  assert.equal(r.credits, r.lines.reduce((n, l) => n + l.credits, 0));
  assert.ok(levelUpCredits(10) > levelUpCredits(2) && goalPay(10, true).credits > goalPay(10, false).credits);
});

test('levels: a few races each at first, every world opens within a sensible career', () => {
  assert.equal(xpForLevel(1), 0);
  for (let l = 1; l < 60; l++) {
    assert.ok(xpForLevel(l + 1) > xpForLevel(l));
    assert.equal(levelFor(xpForLevel(l)), l);
  }
  const perRace = 250;
  assert.ok(xpForLevel(2) / perRace < 1.5, 'level 2 after a race');
  const last = Math.max(...WORLDS.map((w) => w.level));
  const races = xpForLevel(last) / perRace;
  assert.ok(races > 30 && races < 160, `${races.toFixed(0)} races to open every world`);
});

test('stars: by medal in challenges, all or nothing against a rival', () => {
  assert.equal(starsFor({ mode: 'drift' }, { challenge: true, medal: 2 }), 2);
  assert.equal(starsFor({ mode: 'rival' }, { place: 1 }), 3);
  assert.equal(starsFor({ mode: 'rival' }, { place: 2 }), 0);
  assert.equal(starsFor({ mode: 'race' }, { place: 2 }), 2);
  assert.equal(starsFor({ mode: 'elimination' }, { place: 3, eliminated: true }), 0);
  for (const w of WORLDS) assert.ok(rivalFor(eventsOf(w.id)[5], w.rival).car.handling.maxSpeed > 0, w.id);
  assert.deepEqual(vehicleFor({ loaner: 'bolt', forceLoaner: true }, { selected: 'zippy' }), { id: 'bolt', loaner: true });
});

test('prizes: feats, cups and hidden tokens each win their vehicle exactly once', () => {
  const player = new Player(store());
  const owned = new Set();
  const garage = { owns: (id) => owned.has(id) };
  const ctx = () => ({ points: 0, level: 1, stars: 0, player, owned: owned.size });
  assert.deepEqual(newPrizes(VEHICLES, garage, ctx()), []);
  player.cups.pro = 3;
  assert.deepEqual(newPrizes(VEHICLES, garage, ctx()).map((v) => v.id), ['voltaic']);
  owned.add('voltaic');
  assert.deepEqual(newPrizes(VEHICLES, garage, ctx()), []);
  for (let k = 1; k <= 3; k++) for (let b = 0; b < 5; b++) player.mark('tokens', `neon-tokyo-${k}`, b);
  assert.ok(!player.mark('tokens', 'neon-tokyo-1', 0), 'a token counts once');
  assert.deepEqual(newPrizes(VEHICLES, garage, ctx()).map((v) => v.id), ['ghost-kei']);
  Object.assign(player.stats, { rivals: 10, driftGolds: 6, stuntGolds: 6, hardWins: 10, shortcuts: 30, dailies: 20 });
  assert.equal(newPrizes(VEHICLES, garage, ctx()).length, 1 + Object.keys(FEATS).length - 1);
  assert.equal(VEHICLES.filter(isPrize).length, 3 + Object.keys(FEATS).length + WORLDS.length);
  assert.ok(ALL_EVENTS.length === 76);
});

test('a damaged player save loads as far as it is sound', () => {
  const s = store();
  s.setItem('pocketracers.player', JSON.stringify({ v: 1, xp: 5000, cups: { pro: 9, x: 'a' }, tokens: [1], cupRun: { id: 'pro', round: 2, points: { You: 12 } }, favourites: ['bolt', 3, 'bolt'] }));
  const p = new Player(s);
  assert.equal(p.xp, 5000);
  assert.equal(p.cups.pro, 3);
  assert.deepEqual(p.tokens, {});
  assert.deepEqual(p.cupRun, { id: 'pro', round: 2, points: { You: 12 } });
  assert.deepEqual(p.favourites, ['bolt']);
});

test('campaign: a finished run settles stars, pay, levels and prizes together', () => {
  const { C, s } = campaign();
  assert.equal(C.nextEvent().id, 'rookie');
  assert.equal(C.nextEvent((e) => e.id === 'rookie').id, 'trial');
  const e = EVENTS[0];
  const run = { event: e, car: { id: 'zippy', family: 'sports', handling: { maxSpeed: 13000 } }, score: 2000, results: { place: 1, total: 6, time: 60, bestLap: 19, standings: [] } };
  const a = C.finish(run);
  assert.equal(a.stars, 3);
  assert.ok(a.credits > 1500 && a.xp > 200, `${a.credits} cr ${a.xp} xp`);
  assert.equal(s.career.stars('rookie'), 3);
  assert.ok(s.player.level >= 2, 'the first win reaches level 2');
  assert.ok(C.pending.some((p) => p.kind === 'level' && p.level === 2));
  assert.ok(C.pending.find((p) => p.level === 2).tracks.length > 0, 'level 2 opens something');
  const points = s.progress.points;
  assert.ok(points >= a.credits);
  const b = C.finish(run);
  assert.ok(b.credits < a.credits / 2, 'the same race again pays far less');
  assert.equal(b.streak, 2);
  assert.equal(C.finish({ ...run, results: { ...run.results, place: 4 } }).streak, 0);
  assert.equal(s.player.stats.bestStreak, 2);
  // Reloaded from storage, everything is still there.
  const again = campaign(s.store).s;
  assert.equal(again.career.stars('rookie'), 3);
  assert.equal(again.player.xp, s.player.xp);
  assert.equal(again.progress.points, s.progress.points);
});

test('campaign: a championship runs to its trophy and prize', () => {
  const { C, s } = campaign();
  const cup = CUPS.find((c) => c.id === 'pro');
  const names = ['You', 'Ann', 'Bo'];
  const car = { id: 'zippy', family: 'sports', handling: { maxSpeed: 13000 } };
  let sum;
  cup.rounds.forEach((_, i) => {
    sum = C.finish({ event: cupEvent(cup, i), car, results: { place: 1, total: 3, time: 60, standings: names.map((name) => ({ name })) } });
    assert.equal(sum.cup.last, i === cup.rounds.length - 1);
    if (!sum.cup.last) assert.equal(s.player.cupRun.round, i + 1);
  });
  assert.equal(sum.cup.medal, 3);
  assert.deepEqual(sum.cup.standings[0], { name: 'You', pts: 10 * cup.rounds.length });
  assert.equal(s.player.cupRun, null);
  assert.equal(s.player.cups.pro, 3);
  assert.ok(s.garage.owns('voltaic'), 'gold wins the prize vehicle');
  assert.ok(sum.lines.some((l) => l.credits >= cup.pay * 0.9));
  assert.ok(C.pending.some((p) => p.kind === 'vehicle' && p.id === 'voltaic'));
});

test('campaign: the event of the day pays its prize once, tokens and shortcuts too', () => {
  const { C, s } = campaign();
  const e = { ...eventOfTheDay(new Date(2026, 11, 23)), mode: 'drift' };
  const run = { event: e, car: { id: 'zippy', family: 'sports', handling: { maxSpeed: 13000 } }, results: { challenge: true, medal: 3, score: 9000, time: 75 } };
  const a = C.finish(run);
  const b = C.finish(run);
  assert.ok(a.lines.some((l) => l.text === 'Event of the day'));
  assert.ok(!b.lines.some((l) => l.text === 'Event of the day'));
  assert.ok(b.credits < a.credits);
  const p0 = s.progress.points;
  assert.ok(C.token('neon-tokyo-1', 2) && !C.token('neon-tokyo-1', 2));
  assert.ok(C.shortcut('neon-tokyo-1', 1) && !C.shortcut('neon-tokyo-1', 1));
  assert.ok(s.progress.points - p0 >= 650);
  assert.equal(C.finishRoam({ score: 0, km: 0 }).credits, 0);
  assert.ok(C.finishRoam({ score: 8000, km: 4 }).credits === 1200);
});

test('campaign: rivals and world gates', () => {
  const { C, s } = campaign();
  assert.ok(C.worldOpen('tropical-paradise') && !C.worldOpen('lunar-speedway'));
  assert.ok(C.trackOpen('sunny-valley') && !C.trackOpen('tropical-paradise-2'));
  const rival = eventsOf('tropical-paradise')[5];
  C.finish({ event: rival, car: { id: 'zippy', family: 'sports', handling: { maxSpeed: 13000 } }, results: { place: 1, total: 2, time: 60, standings: [] } });
  assert.equal(s.player.feats['rival:tropical-paradise'], 1);
  assert.equal(s.player.stats.rivals, 1);
  s.player.addXp(1e6);
  assert.ok(C.worldOpen('lunar-speedway') && C.trackOpen('lunar-speedway-3'));
});
