// Challenges: the daily and weekly goals, the event of the day, the
// championships, and the season's events while one is on.

import { icon, el } from './icons.js';
import { $, bar, carName, carPic, credits, describe, eventRow, lookName, lookPic, MEDALS, seg, setArt } from './parts.js';
import { CUPS, table } from '../data/championships.js';
import { dayKey, eventOfTheDay, GOAL_BY_STAT, goalPay, goalText, untilTomorrow } from '../data/challenges.js';
import { SEASON_MAX, seasonAt, seasonEvents, seasonStars } from '../data/seasons.js';
import { TRACK_BY_ID } from '../data/tracks/index.js';

const endsIn = (ms) => (ms > 8.64e7 ? `${Math.ceil(ms / 8.64e7)} days left` : 'Last day');

export class TodayScreen {
  /** @param o {daily, player, garage, onEvent, onCup, onBack, sound} */
  constructor(o) {
    Object.assign(this, o);
    this.root = $('screen-today');
    this.tab = 'daily';
    $('today-back').addEventListener('click', () => {
      this.sound('back');
      this.onBack();
    });
  }

  open(tab = this.tab) {
    this.tab = tab;
    this.render();
    this.root.hidden = false;
  }

  close() {
    this.root.hidden = true;
  }

  render() {
    const pick = (v) => {
      this.sound('tap');
      this.tab = v;
      this.render();
    };
    const on = seasonAt(this.daily.now());
    if (this.tab === 'season' && !on) this.tab = 'daily';
    $('today-tabs').replaceWith(el('div', { id: 'today-tabs', class: 'seg-slot' }, seg([...(on ? [['season', on.season.name]] : []), ['daily', 'Today'], ['cups', 'Championships']], this.tab, pick)));
    const h = untilTomorrow(this.daily.now()) / 3.6e6;
    $('today-hint').textContent = this.tab === 'daily' ? `New goals in ${h >= 1 ? `${Math.floor(h)} h` : `${Math.ceil(h * 60)} min`}` : this.tab === 'season' ? endsIn(on.ends - this.daily.now()) : '';
    $('today-body').replaceChildren(this.tab === 'daily' ? this.today() : this.tab === 'season' ? this.season(on) : this.cups());
  }

  goals(list, weekly) {
    const pay = goalPay(this.player.level, weekly);
    return el(
      'section',
      { class: 'tasks' },
      el('h3', {}, weekly ? 'This week' : 'Today', el('small', { text: `${credits(pay.credits)} credits and ${pay.xp} XP each` })),
      list.map((g) =>
        el(
          'div',
          { class: `task${g.paid ? ' done' : ''}` },
          el('span', { class: 'mode', html: icon(g.paid ? 'check' : GOAL_BY_STAT[g.stat].icon) }),
          el('span', { class: 'what' }, el('b', { text: goalText(g) }), bar(g.have / g.n)),
          el('small', { class: 'have', text: g.paid ? 'Done' : `${Math.floor(g.have)}/${g.n}` }),
        ),
      ),
    );
  }

  today() {
    const { daily } = this;
    const e = eventOfTheDay(daily.now());
    const done = daily.eventDone >= dayKey(daily.now());
    const art = el('div', { class: 'art' });
    setArt(art, e.track);
    const card = el(
      'section',
      { class: 'day-card' },
      art,
      el(
        'div',
        { class: 'day-info' },
        el('small', { class: 'kicker', text: `Event of the day${e.weekend ? ' · double prize' : ''}` }),
        el('h3', { text: e.name }),
        el('p', { text: `${TRACK_BY_ID[e.track].name} · ${describe(e)}` }),
        el('div', { class: 'day-car' }, carPic(e.loaner), el('span', { class: 'what' }, el('small', { text: 'Loaned to you' }), el('b', { text: carName(e.loaner) }))),
        el('button', { class: done ? 'btn-line' : 'btn-main', id: 'day-start', html: done ? `${icon('restart')}<span>Drive again</span>` : `<span>Start</span>${icon('play')}`, onclick: () => { this.sound('open'); this.onEvent(e); } }),
        el('small', { class: 'note', text: done ? 'Prize collected. A new event tomorrow.' : `Any medal or podium wins ${credits(e.weekend ? 4000 : 2000)} extra credits.` }),
      ),
    );
    return el('div', { class: 'today' }, el('div', { class: 'task-cols' }, this.goals(daily.daily, false), this.goals(daily.weekly, true)), card);
  }

  season(on) {
    const { season, key } = on;
    const { player } = this;
    const have = seasonStars(player.season, key);
    const next = season.rewards.find((r) => r.stars > have);
    return el(
      'div',
      { class: 'today season', style: { '--season': season.colour } },
      el(
        'div',
        { class: 'season-runs' },
        seasonEvents(on).map((e) =>
          eventRow(e, { open: true, stars: player.season[`${key}:${e.slug}`] || 0, where: TRACK_BY_ID[e.track].name, onclick: () => { this.sound('open'); this.onEvent(e); } }),
        ),
      ),
      el(
        'section',
        { class: 'season-prizes' },
        el('small', { class: 'kicker', html: `${icon(season.icon)}<span>${season.blurb}</span>` }),
        el('h3', {}, `${have} of ${SEASON_MAX} stars`, el('small', { text: next ? `${next.stars - have} more for the next prize` : 'Everything won' })),
        el(
          'ol',
          {},
          season.rewards.map((r) =>
            el(
              'li',
              { class: r.stars <= have ? 'got' : r === next ? 'next' : '' },
              el('span', { class: 'need', html: r.stars <= have ? icon('check') : `${r.stars}${icon('star')}` }),
              r.credits ? el('span', { class: 'look-pic coin', html: icon('coin') }) : lookPic(r.livery ? 'livery' : 'sticker', r.livery || r.sticker),
              el('b', { text: r.credits ? `${credits(r.credits)} credits` : lookName(r.livery ? 'livery' : 'sticker', r.livery || r.sticker) }),
            ),
          ),
        ),
        el('small', { class: 'note', text: 'Stickers and patterns stay yours. They are won here and nowhere else.' }),
      ),
    );
  }

  cups() {
    const { player } = this;
    return el(
      'div',
      { class: 'cups' },
      CUPS.map((c) => {
        const open = player.level >= c.level;
        const best = player.cups[c.id] || 0;
        const run = player.cupRun?.id === c.id ? player.cupRun : null;
        const me = run && table(run.points).findIndex((s) => s.name === 'You') + 1;
        return el(
          'button',
          {
            class: `cup${open ? '' : ' locked'}`,
            'data-cup': c.id,
            onclick: () => {
              this.sound(open ? 'open' : 'nope');
              if (open) this.onCup(c, run?.round || 0);
            },
          },
          el('span', { class: `trophy ${MEDALS[best]}`, html: icon('trophy') }),
          el(
            'span',
            { class: 'what' },
            el('b', { text: c.name }),
            el('small', { text: run ? `Round ${run.round + 1} of ${c.rounds.length} · you are ${['1st', '2nd', '3rd', '4th', '5th', '6th'][me - 1] || 'on the grid'}` : c.rounds.map(([t]) => TRACK_BY_ID[t].name).join(', ') }),
            el('small', { class: 'prize', text: `Gold: ${credits(c.pay)} credits${c.prize ? ` and the ${carName(c.prize)}` : ''}` }),
          ),
          c.prize && carPic(c.prize, 'car-pic small'),
          open ? el('span', { class: 'go', html: `${run ? 'Continue' : best === 3 ? 'Again' : 'Enter'} ${icon('next')}` }) : el('span', { class: 'need', html: `${icon('lock')}<b>Level ${c.level}</b>` }),
        );
      }),
    );
  }
}
