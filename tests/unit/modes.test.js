// Every game mode: challenges run to an end, reward good driving and keep
// their rules; ghosts replay what was driven.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MODES, MODE_IDS, isChallenge, goalsFor, medalFor, trialTimes, BONUS_EVENTS } from '../../src/data/modes.js';
import { LAYOUT_META } from '../../src/data/layoutMeta.js';
import { WORLD_TRACK_BY_ID, WORLD_TRACKS } from '../../src/data/worlds/index.js';
import { TRACKS } from '../../src/data/tracks/index.js';
import { buildTrack3D } from '../../src/world/track3d.js';
import { DrivingSession } from '../../src/sim/session.js';
import { createRun, stuntVariant } from '../../src/sim/challenge.js';
import { GhostRecorder, GhostPlayer, checkGhost } from '../../src/sim/ghost.js';
import { AIDriver } from '../../src/sim/ai.js';
import { makeVehicle } from '../../src/data/vehicles.js';
import { pickOpponents, EVENTS } from '../../src/data/events.js';
import { ICONS } from '../../src/ui/icons.js';

const DT = 1 / 120;
const built = new Map();
const track = (id) => built.get(id) || built.set(id, buildTrack3D(WORLD_TRACK_BY_ID[id])).get(id);

function start(mode, id = 'tropical-paradise-1', opts = {}) {
  const def = WORLD_TRACK_BY_ID[id];
  const T = mode === 'stunt' ? buildTrack3D(stuntVariant(def)) : track(id);
  const S = new DrivingSession(T, makeVehicle('comet'));
  const opponents = MODES[mode].field ? pickOpponents(EVENTS[0], S.car, MODES[mode].field, 1) : [];
  const run = createRun(S, { mode, opponents, difficulty: 'normal', laps: 1, ...opts });
  const events = [];
  const bot = new AIDriver(S, S.body, { difficulty: 'hard', seed: 3 });
  const drive = (seconds, input = () => bot.input(DT)) => {
    for (let t = 0; t < seconds && run.phase !== 'finished'; t += DT) {
      run.step(DT, input(S));
      events.push(...S.events.splice(0));
    }
  };
  return { S, run, events, drive };
}

test('ten modes, each with a name, a rule and an icon that exists', () => {
  assert.equal(MODE_IDS.length, 10);
  for (const id of MODE_IDS) {
    const m = MODES[id];
    assert.ok(m.name && m.rule.length > 10, id);
    assert.ok(ICONS.includes(m.icon), `${id} icon ${m.icon}`);
  }
  for (const b of Object.values(BONUS_EVENTS)) assert.ok(ICONS.includes(b.icon), b.icon);
});

test('goals fall from gold to bronze and rise with the difficulty on every track', () => {
  for (const t of [...TRACKS, ...WORLD_TRACKS]) {
    assert.ok(LAYOUT_META[t.id]?.path, `${t.id} outline`);
    for (const mode of MODE_IDS.filter(isChallenge)) {
      const [g, s, b] = goalsFor(mode, 'normal', t.id);
      assert.ok(g > s && s > b && b > 0, `${t.id} ${mode}`);
      assert.ok(goalsFor(mode, 'expert', t.id)[0] > g && goalsFor(mode, 'easy', t.id)[0] < g);
    }
    const times = trialTimes(t.id, 2, makeVehicle('comet'));
    assert.ok(times[0] < times[1] && times[1] < times[2], t.id);
  }
  assert.deepEqual([5, 10, 20, 40].map((v) => medalFor(v, [32, 20, 10])), [0, 1, 2, 3]);
});

test('traffic rush: weaving scores, the clock ends it, results carry the medal', () => {
  const { S, run, events, drive } = start('traffic');
  assert.ok(S.traffic.length >= 30, 'a busy road');
  drive(100);
  assert.equal(run.phase, 'finished');
  assert.ok(Math.abs(run.results.time - MODES.traffic.time) < 0.1, `${run.results.time} s`);
  assert.ok(run.results.score > 5, `${run.results.score}`);
  assert.equal(run.results.medal, medalFor(run.results.score, run.goals));
  assert.ok(events.some((e) => e.type === 'finish' && e.challenge));
});

test('checkpoint rush: gates add time, standing still loses', () => {
  const a = start('checkpoint');
  a.drive(200);
  assert.equal(a.run.phase, 'finished', 'gets harder until time runs out');
  assert.ok(a.run.results.score >= a.run.goals[2], `${a.run.results.score} gates`);
  assert.equal(a.events.filter((e) => e.type === 'checkpoint').length, a.run.results.score);
  const b = start('checkpoint');
  b.drive(40, () => ({ steer: 0, analog: false, throttle: 0, brake: 1, nitro: false }));
  assert.equal(b.run.results.score, 0);
  assert.equal(b.run.results.medal, 0);
});

test('survival: hits and crawling cost shields, three and it is over', () => {
  const { run, events, drive } = start('survival');
  drive(60, () => ({ steer: 0, analog: false, throttle: 0, brake: 1, nitro: false }));
  assert.equal(run.phase, 'finished');
  const lost = events.filter((e) => e.type === 'shield' && !e.up);
  assert.equal(lost.length, 3);
  assert.ok(lost.every((e) => e.why === 'slow'));
  const b = start('survival');
  b.S.player.lap = 1;
  b.drive(8);
  const before = b.run.status.lives;
  b.S.harm += 1;
  b.drive(0.1);
  assert.equal(b.run.status.lives, before - 1);
  b.S.harm += 1;
  b.drive(0.1);
  assert.equal(b.run.status.lives, before - 1, 'a moment of grace');
});

test('drift challenge: a brake tap in a bend starts a slide that scores', () => {
  const { S, run, drive } = start('drift', 'alpine-legends-1');
  const top = S.car.handling.maxSpeed;
  const bot = new AIDriver(S, S.body, { difficulty: 'hard', seed: 3 });
  drive(100, () => {
    const p = S.player;
    const o = { ...bot.input(DT) };
    const c = S.track.segAt(p.z + p.speed * 0.25, p.route).curve;
    if (p.drift) Object.assign(o, { brake: 0, throttle: 1, steer: p.drift * (p.x * p.drift > 0.35 ? 0 : 1) });
    else if (Math.abs(c) > 1.5) Object.assign(o, p.speed > top * 0.56 ? { steer: Math.sign(c), brake: 1 } : { steer: Math.sign(c), brake: 0, throttle: 1 });
    return o;
  });
  assert.ok(run.results.score > 0 && S.fun.stats.driftTime > 5, `${run.results.score} pts, ${S.fun.stats.driftTime.toFixed(1)} s`);
  assert.ok(run.results.medal >= 1, `medal ${run.results.medal}`);
});

test('stunt challenge: worlds get extra ramps, tricks score', () => {
  const def = WORLD_TRACK_BY_ID['tropical-paradise-2'];
  const more = stuntVariant(def);
  assert.ok(more.ramps.length > def.ramps.length);
  assert.equal(more.hazards.length, 0);
  const { S, run, drive } = start('stunt', 'tropical-paradise-2');
  const bot = new AIDriver(S, S.body, { difficulty: 'hard', seed: 3 });
  bot.jumpy = true;
  drive(120, () => ({ ...bot.input(DT), ...(S.player.airborne ? { steer: 1 } : {}) }));
  assert.ok(run.results.score > 1000, `${run.results.score}`);
});

test('takedown rush: rivals count three, traffic one', () => {
  const { S, run, drive } = start('smash');
  assert.equal(S.racers.length, 5);
  drive(4);
  S.takedown(S.racers[0], 'ram', 1, true);
  S.takedown(S.traffic[0], 'ram', 1, false);
  drive(0.02);
  assert.ok(run.status.score >= 4, `${run.status.score}`);
});

test('rival battle: one opponent, first place wins', () => {
  const { S, run, drive } = start('rival');
  assert.equal(S.racers.length, 1);
  drive(120);
  assert.equal(run.results.total, 2);
  assert.ok([1, 2].includes(run.results.place));
});

test('bonus events and twists change the rules of a race', () => {
  const { S, run, drive } = start('race', 'tropical-paradise-1', { bonus: 'bounty', mods: { nitro: true, gravity: 0.45 } });
  assert.equal(S.racers.filter((r) => r.bounty).length, 1);
  assert.equal(S.gravityScale, 0.45);
  drive(6, () => ({ steer: 0, analog: false, throttle: 1, brake: 0, nitro: true }));
  assert.equal(S.player.nitroFuel, 1, 'endless nitro');
  const before = S.fun.score;
  S.takedown(run.bountyOn, 'ram', 1, true);
  assert.ok(S.fun.score - before >= 1500, 'the bounty pays');
  const next = createRun(S, { mode: 'race', opponents: [], laps: 1 });
  assert.equal(S.gravityScale, 1, 'back to normal gravity afterwards');
  assert.deepEqual(next.mods, {});
});

test('a ghost replays the run it recorded, and bad recordings are refused', () => {
  const { S, run, drive } = start('timetrial');
  const rec = new GhostRecorder();
  const seen = [];
  const bot = new AIDriver(S, S.body, { difficulty: 'hard', seed: 3 });
  drive(120, () => {
    if (run.phase === 'racing') {
      rec.sample(run.clock, S.player);
      if (seen.length < 200 && run.clock > seen.length * 0.25) seen.push([run.clock, S.player.z, S.player.x, S.player.route]);
    }
    return bot.input(DT);
  });
  const ghost = { car: 'comet', time: run.results.time, data: rec.data };
  assert.ok(checkGhost(JSON.parse(JSON.stringify(ghost))));
  const G = new GhostPlayer(ghost, S.track);
  let worst = 0;
  let late = 0;
  for (const [clock, z, x, route] of seen) {
    G.seek(clock);
    if (G.p.route !== route) continue;
    worst = Math.max(worst, Math.abs(G.p.x - x));
    const dz = Math.abs(G.p.z - z);
    const off = Math.min(dz, S.track.length - dz);
    // Within a metre or so; a crash between two samples may show for a moment.
    if (off > 260) late++;
    assert.ok(off < 1500, `at ${clock.toFixed(1)} s: ${dz}`);
  }
  assert.ok(late <= 3, `${late} of ${seen.length} moments off`);
  assert.ok(worst < 0.12, `sideways error ${worst}`);
  G.seek(1e4);
  assert.ok(G.done);
  for (const bad of [null, {}, { car: 'comet', time: 3, data: [1, 2, 3] }, { ...ghost, time: 0 }, { ...ghost, data: ghost.data.map((v, i) => (i === 7 ? 'x' : v)) }]) assert.equal(checkGhost(bad), null);
});
