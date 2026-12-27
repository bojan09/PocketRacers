// Trophies: badges with their progress, the sticker book of hidden animals
// and personal records. Also the notices that slide in over any screen.

import { icon, el } from './icons.js';
import { $, bar, credits, MEDALS, seg } from './parts.js';
import { formatTime } from './hud.js';
import { ACHIEVEMENTS } from '../data/achievements.js';
import { ANIMALS } from '../data/animals.js';
import { TRACKS, TRACK_ART, TRACK_BY_ID } from '../data/tracks/index.js';
import { MODES, isChallenge } from '../data/modes.js';
import { CUPS } from '../data/championships.js';
import { WORLDS } from '../data/worlds/index.js';
import { TOTAL_STARS } from '../core/career.js';

const fmt = (n) => (Number.isInteger(n) ? n.toLocaleString('en') : n.toFixed(1));

export class BadgesScreen {
  /** @param o {achievements, player, career, records, garage, onBack, click} */
  constructor(o) {
    Object.assign(this, o);
    this.root = $('screen-badges');
    this.pops = $('badge-pops');
    this.tab = 'badges';
    this.waiting = [];
    $('badges-back').addEventListener('click', () => {
      this.click();
      this.onBack();
    });
  }

  open(tab = 'badges') {
    this.render();
    this.show(tab);
    this.root.hidden = false;
  }

  close() {
    this.root.hidden = true;
  }

  show(tab) {
    this.tab = tab;
    $('badges-tabs').replaceWith(
      el('div', { id: 'badges-tabs', class: 'seg-slot' }, seg([['badges', 'Badges'], ['stickers', 'Stickers'], ['records', 'Records']], tab, (v) => {
        this.click();
        this.show(v);
      })),
    );
    for (const b of $('badges-body').children) b.hidden = b.dataset.body !== tab;
    $('badges-body').scrollTop = 0;
  }

  render() {
    const A = this.achievements;
    $('badges-count').innerHTML = `${icon('trophy')} ${A.count}/${ACHIEVEMENTS.length}`;
    this.renderStickers();
    this.renderRecords();
    // Earned first, then the closest to being earned.
    const list = ACHIEVEMENTS.map((a, i) => ({ a, i, got: A.earned(a.id), p: A.progress(a) })).sort((x, y) => x.got - y.got || y.p - x.p || x.i - y.i);
    $('badge-grid').replaceChildren(
      ...list.map(({ a, got, p }) =>
        el(
          'div',
          { class: got ? 'badge-card earned' : 'badge-card' },
          el('span', { class: 'mode', html: icon(got ? 'check' : a.icon) }),
          el('div', { class: 'what' }, el('b', { text: a.name }), el('small', { text: a.desc }), !got && a.goal > 1 && bar(p)),
          el('small', { class: 'have', text: got ? 'Earned' : a.goal > 1 ? `${fmt(Math.min(a.goal, Math.floor(A.stat(a.stat) * 10) / 10))}/${fmt(a.goal)}` : '' }, !got && el('em', { text: credits(a.reward) })),
        ),
      ),
    );
  }

  /**
   * Sticker book: one row per map with its hidden animals. Ones not found
   * yet show as dark shapes, a hint of what to look for.
   */
  renderStickers() {
    $('sticker-book').replaceChildren(
      ...[{ id: 'island', name: 'Island' }, ...TRACKS].map((t) => {
        const art = TRACK_ART[t.id];
        return el(
          'div',
          { class: 'sticker-row', style: { '--c1': art.sky[0], '--c2': art.ground } },
          el('b', { text: t.name }),
          ANIMALS.filter((x) => x.map === t.id).map((a) => {
            const got = this.achievements.found(a.id);
            return el('span', { class: got ? 'sticker got' : 'sticker', 'data-animal': a.id, 'aria-label': got ? a.id : 'not found yet' }, el('i', { text: a.icon }));
          }),
        );
      }),
    );
  }

  renderRecords() {
    const { player, career, records, garage } = this;
    const S = player.stats;
    const A = this.achievements;
    const facts = [
      ['Level', player.level],
      ['Stars', `${career.totalStars}/${TOTAL_STARS}`],
      ['Vehicles', garage.state.owned.length],
      ['Races won', A.stat('wins')],
      ['Best streak', S.bestStreak || 0],
      ['Takedowns', A.stat('takedowns')],
      ['Tokens', player.marked('tokens')],
      ['Rivals beaten', `${S.rivals || 0}/${WORLDS.length}`],
      ['Cups', `${Object.values(player.cups).filter((m) => m === 3).length}/${CUPS.length}`],
      ['Distance', `${Math.round(A.stat('km'))} km`],
    ];
    const rows = Object.entries(records.runs)
      .map(([k, r]) => ({ track: k.split('|')[0], mode: k.split('|')[1], r }))
      .sort((a, b) => TRACK_BY_ID[a.track].name.localeCompare(TRACK_BY_ID[b.track].name) || a.mode.localeCompare(b.mode));
    $('records-body').replaceChildren(
      el('div', { class: 'fact-grid' }, facts.map(([k, v]) => el('div', {}, el('b', { text: fmt2(v) }), el('small', { text: k })))),
      rows.length
        ? el(
            'div',
            { class: 'record-list' },
            rows.map(({ track, mode, r }) =>
              el(
                'div',
                {},
                el('span', { class: `mode ${MEDALS[r.medal]}`, html: icon(MODES[mode].icon) }),
                el('span', { class: 'what' }, el('b', { text: TRACK_BY_ID[track].name }), el('small', { text: MODES[mode].name })),
                el('b', { text: r.best ? (isChallenge(mode) ? `${credits(r.best)} ${MODES[mode].unit}` : formatTime(r.lap || r.best)) : '–' }),
              ),
            ),
          )
        : el('p', { class: 'note', text: 'Your best times and scores appear here after the first race.' }),
    );
  }

  /**
   * A notice over any screen, or a chip inside `inline` (the results) so
   * nothing covers the result.
   */
  notice({ icon: ic, kicker, text, credits: c }) {
    if (this.inline) {
      this.inline.append(el('span', { class: 'badge-chip', title: text, html: icon(ic) }, el('span', { text }), c && el('b', { text: `+${credits(c)}` })));
      return;
    }
    // One at a time, so neither the road nor a menu disappears behind them.
    if (this.pops.children.length) {
      this.waiting.push({ icon: ic, kicker, text, credits: c });
      return;
    }
    const node = el('div', { class: 'badge-pop' }, el('span', { class: 'mode', html: icon(ic) }), el('div', { class: 'what' }, el('small', { text: kicker }), el('b', { text })), c && el('em', { text: `+${credits(c)}` }));
    node.addEventListener('animationend', (e) => {
      if (e.animationName !== 'notice-out') return;
      node.remove();
      if (this.waiting.length) this.notice(this.waiting.shift());
    });
    this.pops.append(node);
  }

  pop(a) {
    this.notice({ icon: a.icon, kicker: 'Badge earned', text: a.name, credits: a.reward });
  }
}

const fmt2 = (v) => (typeof v === 'number' ? v.toLocaleString('en') : v);
