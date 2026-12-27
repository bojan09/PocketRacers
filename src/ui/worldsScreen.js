// Worlds: every world with its events, and quick races on any open layout in
// any mode. The older circuits form a world of their own.

import { icon, el } from './icons.js';
import { $, bar, carName, carPic, credits, describe, eventRow, goldText, MEDALS, outline, seg, setArt } from './parts.js';
import { formatTime } from './hud.js';
import { WORLDS, WORLD_BY_ID, tracksOf } from '../data/worlds/index.js';
import { TRACKS, TRACK_BY_ID } from '../data/tracks/index.js';
import { LAYOUT_META } from '../data/layoutMeta.js';
import { eventsOf } from '../data/worldEvents.js';
import { EVENTS, vehicleFor, rewards } from '../data/events.js';
import { MODES, MODE_IDS, DIFFICULTIES, isChallenge } from '../data/modes.js';
import { TOKENS_PER_WORLD, tokensFound, WORLD_PRIZES } from '../data/unlocks.js';
import { TOKENS_PER_TRACK } from '../world/layoutFeatures.js';
import { quickEvent, tokensOn } from '../core/campaign.js';

export const CLASSIC = 'classic';
const CLASSIC_WORLD = { id: CLASSIC, name: 'Classic Circuits', blurb: 'Nine tracks and a sixteen-race career. Open from the start.', level: 1 };
const LAPS = [1, 2, 3, 5];

export class WorldsScreen {
  /** @param o {campaign, career, player, records, garage, car, onStart, onRoam, onGarage, onBack, sound} */
  constructor(o) {
    Object.assign(this, o);
    this.root = $('screen-worlds');
    this.world = null;
    this.tab = 'events';
    this.pick = { track: null, mode: 'race', laps: 2, difficulty: 'normal' };
    $('worlds-back').addEventListener('click', () => {
      this.sound('back');
      this.onBack();
    });
    $('worlds-car').addEventListener('click', () => {
      this.sound('open');
      this.onGarage();
    });
  }

  open(world = this.world, tab = this.tab) {
    if (!world) {
      // Start on the newest world that is open.
      const open = WORLDS.filter((w) => this.campaign.worldOpen(w.id));
      world = open.length ? open[open.length - 1].id : CLASSIC;
    }
    this.select(world, tab);
    this.root.hidden = false;
    $('world-list').querySelector('[aria-current=true]')?.scrollIntoView({ block: 'center' });
  }

  close() {
    this.root.hidden = true;
  }

  select(world, tab = this.tab) {
    this.world = world;
    this.tab = tab;
    const tracks = this.tracks();
    if (!tracks.some((t) => t.id === this.pick.track)) this.pick.track = tracks[0].id;
    this.render();
  }

  tracks() {
    return this.world === CLASSIC ? TRACKS : tracksOf(this.world);
  }

  render() {
    const { player, campaign } = this;
    const list = $('world-list');
    const scroll = list.scrollTop;
    list.replaceChildren(
      ...[...WORLDS, CLASSIC_WORLD].map((w) => {
        const open = w.id === CLASSIC || campaign.worldOpen(w.id);
        const events = w.id === CLASSIC ? EVENTS : eventsOf(w.id);
        const won = events.reduce((n, e) => n + this.career.stars(e.id), 0);
        const pic = el('span', { class: 'pic' });
        setArt(pic, w.id);
        return el(
          'button',
          { class: `world-item${open ? '' : ' locked'}`, 'data-world': w.id, 'aria-current': String(w.id === this.world), onclick: () => { this.sound('tap'); this.select(w.id, open ? this.tab : 'events'); } },
          pic,
          el('span', { class: 'what' }, el('b', { text: w.name }), el('small', { html: open ? `${icon('star')} ${won}/${events.length * 3}` : `${icon('lock')} Level ${w.level}` })),
        );
      }),
    );
    list.scrollTop = scroll;
    const chip = $('worlds-car');
    chip.replaceChildren(carPic(this.garage.selected), el('span', { class: 'what' }, el('small', { text: 'You drive' }), el('b', { text: carName(this.garage.selected) })));
    setArt($('world-art'), this.world);

    const w = this.world === CLASSIC ? CLASSIC_WORLD : WORLD_BY_ID[this.world];
    const open = w.id === CLASSIC || campaign.worldOpen(w.id);
    const info = $('world-info');
    info.dataset.tab = open ? this.tab : '';
    const head = el('div', { class: 'world-head' }, el('h3', { text: w.name }), el('p', { text: w.blurb }));
    if (!open) {
      info.replaceChildren(head, this.locked(w));
      return;
    }
    const facts = el('div', { class: 'facts' });
    if (w.id !== CLASSIC) {
      const found = tokensFound(player, w.id);
      const beaten = player.feats[`rival:${w.id}`];
      facts.append(
        el('span', { html: `${icon('tokens')} ${found}/${TOKENS_PER_WORLD} tokens`, title: `Find them all to win a vehicle from ${WORLD_PRIZES[w.id]}` }),
        el('span', { class: beaten ? 'done' : '', html: `${icon(beaten ? 'check' : 'swords')} ${beaten ? 'Beat' : 'Rival'} ${w.rival.name}` }),
      );
    }
    const tabs = seg([['events', 'Events'], ['quick', 'Quick race']], this.tab, (v) => {
      this.sound('tap');
      this.tab = v;
      this.render();
    });
    info.replaceChildren(head, el('div', { class: 'world-bar' }, tabs, facts), this.tab === 'events' ? this.events() : this.quick());
  }

  locked(w) {
    const { player } = this;
    return el(
      'div',
      { class: 'world-locked' },
      el('p', { html: `${icon('lock')}<b>Opens at level ${w.level}</b>` }),
      bar(player.level / w.level, 'wide'),
      el('small', { text: `You are level ${player.level}. Every race, trick and challenge earns experience.` }),
      el('div', { class: 'facts' }, el('span', { html: `${icon('road')} 3 layouts` }), el('span', { html: `${icon('flag')} 6 events` }), el('span', { html: `${icon('swords')} Rival ${w.rival.name}` })),
    );
  }

  events() {
    const list = this.world === CLASSIC ? EVENTS : eventsOf(this.world);
    const classic = this.world === CLASSIC;
    const have = classic ? this.career.totalStars : this.career.worldStars(this.world);
    return el(
      'div',
      { class: 'event-grid scroll' },
      list.map((e) => {
        const open = this.campaign.eventOpen(e);
        return eventRow(e, {
          open,
          stars: this.career.stars(e.id),
          best: this.career.best(e.id),
          where: classic ? '' : `Layout ${e.layout}`,
          needText: `${e.need - have} more star${e.need - have > 1 ? 's' : ''}`,
          onclick: () => {
            this.sound(open ? 'open' : 'nope');
            if (open) this.onStart(e);
          },
        });
      }),
    );
  }

  /** Quick race: layout, mode, laps, difficulty, go. */
  quick() {
    const { pick, player, records, campaign } = this;
    const set = (k) => (v) => {
      this.sound('tap');
      pick[k] = v;
      this.render();
    };
    const modes = MODE_IDS.filter((m) => m !== 'rival' || this.world !== CLASSIC);
    if (!modes.includes(pick.mode) && pick.mode !== 'roam') pick.mode = 'race';
    const track = TRACK_BY_ID[pick.track];
    const isOpen = campaign.trackOpen(track.id);
    const layouts = el(
      'div',
      { class: 'layouts' },
      this.tracks().map((t) => {
        const open = campaign.trackOpen(t.id);
        return el(
          'button',
          { class: `layout${open ? '' : ' locked'}`, 'data-track': t.id, 'aria-pressed': String(t.id === pick.track), onclick: () => set('track')(t.id), html: outline(t.id) },
          el('span', { class: 'what' }, el('b', { text: t.name }), el('small', { html: open ? `${(LAYOUT_META[t.id].m / 1000).toFixed(1)} km${t.world ? ` · ${icon('tokens')} ${tokensOn(player, t.id)}/${TOKENS_PER_TRACK}` : ''}` : `${icon('lock')} Level ${t.level}` })),
        );
      }),
    );
    const roam = pick.mode === 'roam';
    const m = MODES[pick.mode];
    const e = roam ? null : quickEvent(pick);
    const rec = roam ? null : records.get(track.id, pick.mode);
    const best = rec?.best ? (isChallenge(pick.mode) ? `Best ${credits(rec.best)}${m.unit === 'pts' ? '' : ` ${m.unit}`}` : `Best lap ${formatTime(rec.lap || rec.best)}`) : '';
    const rule = roam ? 'No rivals, no clock. Look for shortcuts and hidden tokens.' : m.rule;
    const detail = roam ? '' : [goldText(e, this.car()), best, rec?.medal ? MEDALS[rec.medal] : ''].filter(Boolean).join(' · ');
    return el(
      'div',
      { class: 'quick scroll' },
      layouts,
      seg([...modes.map((id) => [id, MODES[id].name.replace(/ (Challenge|Rush|Battle)$/, ''), MODES[id].icon]), ['roam', 'Free roam', 'globe']], pick.mode, set('mode'), 'modes'),
      el(
        'div',
        { class: 'quick-foot' },
        el('div', { class: 'quick-rule' }, el('p', { text: rule }), detail && el('small', { text: detail })),
        !roam && m.laps && seg(LAPS.map((n) => [n, String(n)]), pick.laps, set('laps'), 'seg laps'),
        !roam && seg(Object.entries(DIFFICULTIES), pick.difficulty, set('difficulty')),
        el('button', {
          class: 'btn-main',
          id: 'quick-start',
          disabled: !isOpen,
          html: isOpen ? `<span>Start</span>${icon('play')}` : `${icon('lock')}<span>Level ${track.level}</span>`,
          onclick: () => {
            this.sound('open');
            if (roam) this.onRoam(track.id);
            else this.onStart(e);
          },
        }),
      ),
    );
  }
}

/** The older career: its events in order (reached from the settings). */
export class EventsScreen {
  constructor({ career, garage, onPick, onBack, sound }) {
    Object.assign(this, { career, garage, onPick, sound });
    this.root = $('screen-events');
    $('events-back').addEventListener('click', () => {
      sound('back');
      onBack();
    });
  }

  open() {
    this.render();
    this.root.hidden = false;
  }

  close() {
    this.root.hidden = true;
  }

  render() {
    const c = this.career;
    $('events-stars').innerHTML = `${icon('star')} ${EVENTS.reduce((n, e) => n + c.stars(e.id), 0)}/${EVENTS.length * 3}`;
    $('event-grid').replaceChildren(
      ...EVENTS.map((e) => {
        const open = c.unlocked(e);
        const v = vehicleFor(e, this.garage);
        const row = eventRow(e, {
          open,
          stars: c.stars(e.id),
          best: c.best(e.id),
          where: TRACK_BY_ID[e.track].name,
          needText: `${e.need} star${e.need > 1 ? 's' : ''}`,
          onclick: () => {
            this.sound(open ? 'open' : 'nope');
            if (open) this.onPick(e);
          },
        });
        row.title = `${e.blurb} ${v.loaner ? 'Loaner' : 'You drive'}: ${carName(v.id)}. ${describe(e)}, up to ${credits(rewards(e)[0])} credits.`;
        return row;
      }),
    );
  }
}
