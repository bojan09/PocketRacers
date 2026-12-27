// After a run: the results with everything it paid, then level-ups and new
// vehicles one at a time.

import { icon, el } from './icons.js';
import { carStamps } from './carStamps.js';
import { $, carName, carPic, credits, lookName, lookPic, MEDALS, setArt, stars } from './parts.js';
import { formatTime } from './hud.js';
import { MODES } from '../data/modes.js';
import { TRACK_BY_ID } from '../data/tracks/index.js';
import { WORLD_BY_ID } from '../data/worlds/index.js';
import { VEHICLE_BY_ID, RARITY_COLOURS } from '../data/vehicles.js';
import { xpForLevel, MAX_LEVEL } from '../core/player.js';

const ORDINAL = (n) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;

export class ResultsScreen {
  constructor({ onRetry, onNext, onLeave, click }) {
    this.root = $('screen-results');
    for (const [id, fn] of [['results-retry', onRetry], ['results-next', onNext], ['results-events', onLeave]]) {
      $(id).addEventListener('click', () => {
        click();
        fn();
      });
    }
  }

  /**
   * @param s  what Campaign.finish returned
   * @param o  {avatar, medals: gold/silver/bronze times or scores, next: label or null, car: {id, stamps, gold} or null}
   */
  show(s, { avatar, medals, next, car = null }) {
    const { event: e, results: r } = s;
    const byMedal = r.challenge || e.mode === 'timetrial';
    $('results-event').textContent = [e.name, e.name === TRACK_BY_ID[e.track].name ? '' : TRACK_BY_ID[e.track].name, MODES[e.mode].name].filter(Boolean).join(' · ');
    $('results-title').textContent = byMedal ? ['No medal yet', 'Bronze', 'Silver', 'Gold'][s.stars] : r.eliminated ? 'Knocked out' : s.won ? 'Winner' : `${ORDINAL(r.place)} place`;
    $('results-title').dataset.medal = byMedal ? MEDALS[s.stars] : r.eliminated ? '' : ['', 'gold', 'silver', 'bronze'][r.place] || '';
    $('results-stars').replaceChildren(stars(s.stars));
    const unit = MODES[e.mode].unit;
    const show = (v) => (r.challenge ? `${credits(v)} ${unit}` : formatTime(v));
    const sub = [r.challenge ? show(r.score) : `Time ${formatTime(r.time)}`];
    if (!r.challenge && r.bestLap && e.laps > 1) sub.push(`Best lap ${formatTime(r.bestLap)}`);
    if (s.best.best || s.best.lap) sub.push('Personal best');
    $('results-sub').textContent = sub.join(' · ');

    const list = $('results-standings');
    if (byMedal) {
      list.replaceChildren(...[3, 2, 1].map((m) => el('li', { class: s.stars >= m ? `medal ${MEDALS[m]} me` : `medal ${MEDALS[m]}` }, el('span', { html: icon('medal') }), el('span', { text: MEDALS[m] }), el('small', { text: medals ? show(medals[3 - m]) : '' }))));
    } else if (s.cup) {
      // Championship: the running table instead of this race's order.
      list.replaceChildren(...s.cup.standings.map((q, i) => el('li', { class: q.name === 'You' ? 'me' : '' }, el('span', { text: String(i + 1) }), el('span', { text: q.name }), el('small', { text: `${q.pts} pts` }))));
    } else {
      list.replaceChildren(
        ...r.standings.map((q) => el('li', { class: q.player ? 'me' : '' }, el('span', { text: q.eliminated ? 'OUT' : String(q.place) }), el('span', {}, q.name, el('small', { text: ` ${q.car}` })), el('small', { text: q.eliminated ? '' : formatTime(q.time) }))),
      );
    }
    list.classList.toggle('medals', byMedal);
    this.podium(r, byMedal, avatar);
    this.confetti(s.won ? 60 : !byMedal && !r.eliminated && r.place <= 3 ? 30 : 0);

    // What it paid, line by line, then the total.
    $('results-points').replaceChildren(
      ...s.lines.map((l) => el('li', {}, el('span', { text: l.text }), el('b', { text: l.credits ? `+${credits(l.credits)}` : '' }), el('small', { text: l.xp ? `${l.xp} XP` : '' }))),
      el('li', { class: 'total' }, el('span', { text: 'Total' }), el('b', { text: `+${credits(s.credits)}` }), el('small', { text: `${s.xp} XP` })),
    );
    this.xp(s);
    $('results-car').hidden = !car;
    $('results-car').classList.toggle('gold', !!car?.gold);
    if (car) $('results-car').replaceChildren(carPic(car.id), el('div', { class: 'car-stamps' }, carStamps(car.stamps)));
    $('results-next').hidden = !next;
    if (next) $('results-next').firstElementChild.textContent = next;
    $('results-retry').className = next ? 'btn-line' : 'btn-main';
    $('results-retry').hidden = !!s.cup;
    this.root.hidden = false;
  }

  /** The experience bar fills from where it was; past a level it starts again. */
  xp(s) {
    const up = s.after.level > s.before.level;
    $('results-level').textContent = `Level ${s.after.level}`;
    $('results-xp-text').textContent = up ? 'Level up' : s.after.level >= MAX_LEVEL ? 'Top level' : `${credits((1 - s.after.progress) * (xpForLevel(s.after.level + 1) - xpForLevel(s.after.level)))} XP to go`;
    const b = $('results-xp');
    b.style.transition = 'none';
    b.style.width = `${(up ? 0 : s.before.progress) * 100}%`;
    void b.offsetWidth;
    b.style.transition = '';
    b.style.width = `${s.after.progress * 100}%`;
  }

  /** Top three on a podium; the player is their animal. */
  podium(r, byMedal, avatar) {
    const box = $('results-podium');
    box.textContent = '';
    box.hidden = byMedal || r.total < 3;
    if (box.hidden) return;
    const top = r.standings.filter((s) => !s.eliminated).slice(0, 3);
    for (const place of [2, 1, 3]) {
      const s = top[place - 1];
      if (!s) continue;
      const who = el('span', s.player ? { class: 'who', text: avatar || '' } : { class: 'who', html: icon('car'), style: { '--c': s.colour || '#fff' } });
      box.append(el('div', { class: `step step-${place}${s.player ? ' me' : ''}` }, who, el('b', { text: String(place) })));
    }
  }

  /** Paper confetti falling over the results. */
  confetti(n) {
    const colours = ['#ff4557', '#ffcc29', '#46d68c', '#45c4ff', '#f2f5fa'];
    $('results-confetti').replaceChildren(
      ...Array.from({ length: n }, (_, i) =>
        el('i', { style: { left: `${Math.random() * 100}%`, background: colours[i % colours.length], 'animation-delay': `${Math.random() * 1.6}s`, 'animation-duration': `${2.4 + Math.random() * 1.6}s`, '--spin': `${Math.random() > 0.5 ? '' : '-'}${360 + Math.floor(Math.random() * 540)}deg` } }),
      ),
    );
  }

  close() {
    this.root.hidden = true;
    $('results-confetti').textContent = '';
    this.onClose?.();
  }
}

/** Level-ups and vehicles won, shown one after another. */
export class RewardScreen {
  /** @param o.onGold  (id) => paint this vehicle gold */
  constructor({ sound, onGold }) {
    Object.assign(this, { sound, onGold });
    this.root = $('screen-reward');
    this.queue = [];
    $('reward-ok').addEventListener('click', () => {
      sound('tap');
      this.next();
    });
  }

  /** Show `items` (Campaign.pending), then call `done`. */
  run(items, done) {
    // Several levels at once read better as one.
    const levels = items.filter((i) => i.kind === 'level');
    this.queue = items.filter((i) => i.kind !== 'level');
    if (levels.length) this.queue.unshift({ kind: 'level', level: levels[levels.length - 1].level, credits: levels.reduce((n, l) => n + l.credits, 0), tracks: levels.flatMap((l) => l.tracks) });
    this.done = done;
    this.next();
  }

  next() {
    const item = this.queue.shift();
    if (!item) {
      this.root.hidden = true;
      const done = this.done;
      this.done = null;
      done?.();
      return;
    }
    this.sound('reward');
    const pic = $('reward-pic');
    const list = $('reward-list');
    pic.removeAttribute('style');
    $('reward-ok').hidden = item.kind === 'gold';
    if (item.kind === 'level') {
      const worlds = [...new Set(item.tracks.filter((t) => t.layout === 0).map((t) => t.world))].map((w) => WORLD_BY_ID[w]);
      const layouts = item.tracks.filter((t) => t.layout > 0);
      $('reward-kicker').textContent = worlds.length ? 'New world open' : 'Level up';
      $('reward-title').textContent = worlds.length ? worlds.map((w) => w.name).join(' and ') : `Level ${item.level}`;
      pic.className = worlds.length ? 'reward-pic art' : 'reward-pic level';
      pic.replaceChildren(worlds.length ? '' : el('b', { text: String(item.level) }));
      if (worlds.length) setArt(pic, worlds[0].id);
      list.replaceChildren(
        ...[worlds.length && `Level ${item.level} reached`, `${credits(item.credits)} credits`, ...layouts.map((t) => `New layout: ${t.name} (${WORLD_BY_ID[t.world].name})`)].filter(Boolean).map((t) => el('li', { text: t })),
      );
    } else if (item.kind === 'look') {
      $('reward-kicker').textContent = item.from;
      $('reward-title').textContent = lookName(item.key, item.id);
      pic.className = 'reward-pic look';
      pic.replaceChildren(lookPic(item.key, item.id));
      list.replaceChildren(el('li', { text: 'Yours for good, on every vehicle' }), el('li', { text: 'Find it in the garage under Pattern' }));
    } else if (item.kind === 'gold') {
      // Two pictures to choose from: gold, or the colours it has.
      $('reward-kicker').textContent = 'All three stamps';
      $('reward-title').textContent = carName(item.id);
      pic.className = 'reward-pic gold-pick';
      const pick = (gold) =>
        el('button', { class: gold ? 'gold' : '', 'data-gold': String(gold), 'aria-label': gold ? 'Paint it gold' : 'Keep my colours', onclick: () => { this.sound(gold ? 'buy' : 'tap'); if (gold) this.onGold(item.id); this.next(); } }, gold && el('i', { html: icon('crown') }), carPic(item.id));
      pic.replaceChildren(pick(true), pick(false));
      list.replaceChildren(el('li', { text: 'Tap gold to paint it. You can change it in the garage at any time.' }));
    } else {
      const v = VEHICLE_BY_ID[item.id];
      $('reward-kicker').textContent = 'Vehicle won';
      $('reward-title').textContent = carName(v.id);
      pic.className = 'reward-pic vehicle';
      pic.style.setProperty('--rarity', RARITY_COLOURS[v.rarity]);
      pic.replaceChildren(carPic(v.id));
      list.replaceChildren(el('li', { text: v.blurb || `A ${v.rarity} vehicle` }), el('li', { text: 'It is waiting in your garage' }));
    }
    this.root.hidden = false;
  }

  close() {
    this.queue.length = 0;
    this.done = null;
    this.root.hidden = true;
  }
}
