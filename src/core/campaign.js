// What a finished run changes: stars, records, experience, credits, cups,
// feats and prizes. Everything is settled in one place and saved together,
// so nothing is ever paid twice or half. No DOM; the screens show the
// summary it returns.

import { VEHICLES } from '../data/vehicles.js';
import { EVENTS, EVENT_BY_ID, starsFor, tierOf } from '../data/events.js';
import { WORLD_EVENTS, WORLD_EVENT_BY_ID, eventsOf } from '../data/worldEvents.js';
import { CUP_BY_ID, addPoints, table } from '../data/championships.js';
import { MODES } from '../data/modes.js';
import { WORLD_BY_ID, opensAt } from '../data/worlds/index.js';
import { TRACK_BY_ID } from '../data/tracks/index.js';
import { TOKENS_PER_TRACK } from '../world/layoutFeatures.js';
import { SEASON_BY_ID, SEASON_MAX, rewardsBetween, seasonStars } from '../data/seasons.js';
import { newPrizes } from '../data/unlocks.js';
import { addTo, goldCount } from '../data/stamps.js';
import { settle, scoreCredits, levelUpCredits } from './rewards.js';

const CUP_SHARE = [0, 0.35, 0.6, 1]; // of the trophy money, by medal
const DAY_PRIZE = { credits: 2000, xp: 150 };
const TOKEN_PRIZE = { credits: 500, xp: 50 };
const ROUTE_PRIZE = { credits: 150, xp: 25 };
const ANIMAL_PRIZE = { credits: 500, xp: 40 };
const STAMP_PRIZE = { credits: 300, xp: 30 };
const GOLD_PRIZE = { credits: 1500, xp: 100 };
export const RIVAL_MODES = ['race', 'elimination', 'rival'];

export class Campaign {
  /** @param s {career, records, player, progress, daily, achievements, garage} */
  constructor(s) {
    Object.assign(this, s);
    /** Celebrations waiting to be shown: level-ups and vehicles won. */
    this.pending = [];
  }

  /** Everything vehicle unlocks can depend on. */
  ctx() {
    return { points: this.progress.points, level: this.player.level, stars: this.career.totalStars, player: this.player, owned: this.garage.state.owned.length };
  }

  // ------------------------------------------------------------ what is open

  trackOpen(id) {
    return this.player.level >= (TRACK_BY_ID[id].level ?? 0);
  }

  worldOpen(id) {
    return this.player.level >= WORLD_BY_ID[id].level;
  }

  eventOpen(e) {
    return (!e.world || this.worldOpen(e.world)) && this.career.unlocked(e);
  }

  /**
   * The race Play starts: the easiest open one without stars, otherwise the
   * open one with the fewest stars.
   * @param skip (event) => true for events not to suggest
   */
  nextEvent(skip = () => false) {
    const open = [...EVENTS, ...WORLD_EVENTS].filter((e) => this.eventOpen(e) && !skip(e)).sort((a, b) => tierOf(a) - tierOf(b));
    return open.find((e) => !this.career.stars(e.id)) || open.reduce((a, b) => (this.career.stars(b.id) < this.career.stars(a.id) ? b : a));
  }

  /** The next open event of a world without stars, or null. */
  nextInWorld(world, after = null, skip = () => false) {
    const list = eventsOf(world).filter((e) => e !== after && this.eventOpen(e) && !skip(e));
    return list.find((e) => !this.career.stars(e.id)) || null;
  }

  // ----------------------------------------------------------------- paying

  /** Credits and experience for anything outside a race result. */
  grant({ credits = 0, xp = 0 }) {
    this.progress.add(credits);
    const from = this.player.level;
    this.player.addXp(xp);
    for (let level = from + 1; level <= this.player.level; level++) {
      const bonus = levelUpCredits(level);
      this.progress.add(bonus);
      this.pending.push({ kind: 'level', level, credits: bonus, tracks: opensAt(level) });
      this.achievements.max('level', level);
    }
  }

  /** A hidden token: remembered for good, pays once. */
  token(track, k) {
    if (!this.player.mark('tokens', track, k)) return false;
    this.grant(TOKEN_PRIZE);
    this.achievements.max('tokens', this.player.marked('tokens'));
    this.player.save();
    return true;
  }

  /** A shortcut driven to its end. Pays the first time. */
  shortcut(track, k) {
    this.daily.add('shortcutRuns');
    this.achievements.add('shortcutRuns');
    if (!this.player.mark('routes', track, k)) return false;
    this.grant(ROUTE_PRIZE);
    this.player.save();
    return true;
  }

  animal() {
    this.grant(ANIMAL_PRIZE);
  }

  /**
   * Something that counts toward the stamps of the vehicle being driven.
   * @returns {{kind, have, need, done, gold}|null} null when nothing changed
   */
  drove(id, kind) {
    const { player } = this;
    const b = addTo(player.stamps, id, kind);
    if (!b) return null;
    player.dirty = true;
    if (!b.done) return b;
    this.grant(b.gold ? GOLD_PRIZE : STAMP_PRIZE);
    if (b.gold) {
      this.pending.push({ kind: 'gold', id });
      this.achievements.max('golds', goldCount(player.stamps));
    }
    this.progress.save();
    player.save();
    return b;
  }

  /** A daily or weekly goal was met. */
  goalDone({ credits, xp, weekly }) {
    this.grant({ credits, xp });
    if (weekly) return;
    this.player.count('dailies');
    this.achievements.add('dailies');
    this.achievements.max('dayStreak', this.daily.streak);
  }

  /**
   * Free drive: the points scored turn into credits.
   * @param now   {score, km} of this drive so far
   * @param paid  {score, km} already paid for
   */
  finishRoam(now, paid = { score: 0, km: 0 }) {
    const xpOf = (d) => Math.min(150, Math.round(d.km * 15 + d.score / 200));
    const credits = Math.max(0, scoreCredits(now.score) - scoreCredits(paid.score));
    const xp = Math.max(0, xpOf(now) - xpOf(paid));
    if (credits || xp) this.grant({ credits, xp });
    this.prizes();
    this.save();
    return { credits, xp };
  }

  /**
   * Settle a finished run.
   * @param run {event, results, car, score, atLeast: stars for just finishing}
   * @returns summary for the results screen
   */
  finish({ event: e, results: r, car, score = 0, atLeast = 0 }) {
    const { career, records, player, achievements: A, daily } = this;
    const before = { level: player.level, progress: player.levelProgress };
    const stars = Math.max(r.eliminated ? 0 : atLeast, starsFor(e, { ...r, car }));
    const rivals = RIVAL_MODES.includes(e.mode);
    const won = !r.eliminated && (rivals ? r.place === 1 : stars === 3);
    const ladder = EVENT_BY_ID[e.id] || WORLD_EVENT_BY_ID[e.id];
    const time = r.eliminated || r.challenge ? null : r.time;

    // Stars count once; everything else pays like a quick race.
    const rec = ladder ? career.record(e.id, stars, time) : e.season ? this.seasonRun(e, stars) : { newStars: 0 };
    let streak = 0;
    if (rivals && e.mode !== 'timetrial') {
      streak = won ? player.count('streak') : ((player.stats.streak = 0), 0);
      player.best('bestStreak', streak);
      A.max('streak', streak);
    }
    // The event of the day pays in full once a day.
    const today = e.day && stars > 0 && daily.claimEvent(e.day);
    const pay = settle({ event: ladder || today || e.season ? e : { ...e, quick: true }, stars, newStars: today ? stars : rec.newStars, results: r, score, streak: won ? streak : 0 });
    if (today) pay.lines.push({ text: 'Event of the day', ...DAY_PRIZE, credits: DAY_PRIZE.credits * (e.weekend ? 2 : 1) });

    for (const p of rec.prizes || []) {
      if (p.credits) pay.lines.push({ text: `${p.stars} stars in ${SEASON_BY_ID[e.variant].name}`, credits: p.credits, xp: 100 });
      else this.pending.push({ kind: 'look', key: p.livery ? 'livery' : 'sticker', id: p.livery || p.sticker, from: SEASON_BY_ID[e.variant].name });
    }

    // A track in seasonal dress drives differently, so it sets no records.
    const best = e.season ? { best: false, lap: false, first: false, medal: 0 } : records.add(e.track, e.mode, r.challenge ? { score: r.score, medal: stars, won } : { time: time ?? 0, lap: r.bestLap, laps: e.laps, medal: rivals ? 0 : stars, won });

    // Lifetime numbers behind trophies, feats and daily goals.
    if (!r.eliminated && !r.challenge) {
      A.add('races');
      daily.add('races');
      const kind = { monster: 'monsterRaces', truck: 'truckRaces', rig: 'rigRaces', tractor: 'tractorRaces', bus: 'busRaces', bike: 'bikeRaces' }[car.family];
      if (kind) A.add(kind);
    }
    if (rivals && won) {
      A.add('wins');
      daily.add('wins');
      if (e.difficulty === 'hard' || e.difficulty === 'expert') player.count('hardWins');
    }
    if (!rivals && stars) {
      daily.add('medals');
      A.add('medals');
      if (stars === 3) A.add('goldMedals');
    }
    if (e.mode === 'rival' && won && e.world) {
      player.feats[`rival:${e.world}`] = 1;
      player.dirty = true;
      A.max('rivals', Object.keys(player.feats).filter((k) => k.startsWith('rival:')).length);
    }
    A.max('raceStars', career.totalStars);

    const cup = e.cup ? this.cupRound(e, r, pay.lines) : null;
    const credits = pay.lines.reduce((n, l) => n + l.credits, 0);
    const xp = pay.lines.reduce((n, l) => n + l.xp, 0);
    this.grant({ credits, xp });
    this.prizes();
    this.save();
    return { event: e, results: r, stars, won, newStars: rec.newStars, best, lines: pay.lines, credits, xp, streak, cup, before, after: { level: player.level, progress: player.levelProgress } };
  }

  /** Seasonal stars: the best of each run counts; totals win the prizes. */
  seasonRun(e, stars) {
    const { player } = this;
    const key = `${e.season}:${e.slug}`;
    const before = seasonStars(player.season, e.season);
    const newStars = Math.max(0, stars - (player.season[key] || 0));
    if (!newStars) return { newStars: 0 };
    player.season[key] = stars;
    player.dirty = true;
    const now = Math.min(SEASON_MAX, before + newStars);
    this.achievements.max('seasonStars', now);
    return { newStars, prizes: rewardsBetween(SEASON_BY_ID[e.variant], before, now) };
  }

  /** Add a championship round; after the last one, hand out the trophy. */
  cupRound(e, r, lines) {
    const { player } = this;
    const cup = CUP_BY_ID[e.cup];
    const run = player.cupRun?.id === cup.id && player.cupRun.round === e.round ? player.cupRun : { id: cup.id, round: e.round, points: {} };
    const points = addPoints(run.points, r.standings.map((s) => s.name));
    const standings = table(points);
    const last = e.round === cup.rounds.length - 1;
    let medal = 0;
    if (last) {
      const place = standings.findIndex((s) => s.name === 'You') + 1;
      medal = Math.max(0, 4 - place);
      const old = player.cups[cup.id] || 0;
      if (medal) {
        // The full prize for a better trophy; a smaller one for a repeat.
        const k = CUP_SHARE[medal] * (medal > old ? 1 : 0.4);
        lines.push({ text: `${cup.name} ${['', 'bronze', 'silver', 'gold'][medal]}`, credits: Math.round((cup.pay * k) / 50) * 50, xp: 100 * medal });
      }
      if (medal > old) player.cups[cup.id] = medal;
      player.cupRun = null;
      this.achievements.max('cupGolds', Object.values(player.cups).filter((m) => m === 3).length);
    } else player.cupRun = { id: cup.id, round: e.round + 1, points };
    player.dirty = true;
    return { cup, round: e.round, last, medal, standings };
  }

  /** Vehicles just won join the garage and wait to be shown. */
  prizes() {
    const { player, records } = this;
    Object.assign(player.stats, {
      driftGolds: records.golds('drift'),
      stuntGolds: records.golds('stunt'),
      shortcuts: player.marked('routes'),
      rivals: Object.keys(player.feats).filter((k) => k.startsWith('rival:')).length,
    });
    player.dirty = true;
    for (const v of newPrizes(VEHICLES, this.garage, this.ctx())) {
      this.garage.award(v.id);
      this.pending.push({ kind: 'vehicle', id: v.id });
    }
  }

  save() {
    for (const s of [this.progress, this.player, this.daily, this.achievements]) s.save();
  }
}

/** A quick race: any open track, any mode, chosen by the player. */
export function quickEvent({ track, mode, laps, difficulty }) {
  const def = TRACK_BY_ID[track];
  return { id: `quick:${track}:${mode}`, quick: true, world: def.world || null, track, mode, name: def.name, laps: MODES[mode].laps ? laps : 1, difficulty, families: null, need: 0, tier: def.level ?? 1, loaner: null, blurb: null };
}

/** Tokens found on one track. */
export function tokensOn(player, track) {
  let n = 0;
  for (let m = player.tokens[track] || 0; m; m >>= 1) n += m & 1;
  return Math.min(n, TOKENS_PER_TRACK);
}
