// Pieces shared by the menu screens.

import { icon, el } from './icons.js';
import { formatTime } from './hud.js';
import { thumb } from './garageScreen.js';
import { MODES, DIFFICULTIES, goalsFor, isChallenge, trialTimes } from '../data/modes.js';
import { TRACK_BY_ID } from '../data/tracks/index.js';
import { LAYOUT_META } from '../data/layoutMeta.js';
import { VEHICLE_THUMBS } from '../data/thumbs.js';
import { VEHICLE_BY_ID } from '../data/vehicles.js';
import { FAMILIES } from '../data/vehicleFamilies.js';
import { rewards } from '../data/events.js';
import { PATTERNS } from '../data/looks.js';
import { STICKERS, stickerSvg } from '../data/stickers.js';
import { paintPatternSwatch } from '../render3d/wrap.js';

export const $ = (id) => document.getElementById(id);
export const MEDALS = ['', 'bronze', 'silver', 'gold'];
export const credits = (n) => Math.round(n).toLocaleString('en');

/** Stars won, as a row of icons. */
export function stars(n, of = 3) {
  return el('span', { class: 'stars', 'aria-label': `${n} of ${of} stars`, html: Array.from({ length: of }, (_, i) => icon('star', i < n ? 'on' : '')).join('') });
}

/** Track id without the version ('id#stunt' and the like). */
export const plainId = (key) => key.split('#')[0];

/** Photo of a place: a world, a classic circuit or an open map. */
export const artUrl = (trackOrWorld) => `assets/art/${TRACK_BY_ID[trackOrWorld]?.world || trackOrWorld}.webp`;
export const setArt = (node, id) => (node.style.backgroundImage = `url("${artUrl(id)}")`);

export const carPic = (id, cls = 'car-pic') => thumb(VEHICLE_THUMBS, id, cls);

/** Outline of a layout, drawn from its generated path. */
export function outline(track) {
  const p = LAYOUT_META[track].path;
  return `<svg class="outline" viewBox="0 0 100 100" aria-hidden="true"><polygon points="${p}"/></svg>`;
}

/** "Race · 2 laps · Hard" and what it takes to win. */
export function describe(e) {
  const m = MODES[e.mode];
  const bits = [m.name];
  if (m.laps) bits.push(`${e.laps} lap${e.laps > 1 ? 's' : ''}`);
  else if (m.time) bits.push(`${m.time} s`);
  if (e.families) bits.push(e.families.map((f) => FAMILIES[f].label).join(', '));
  if (DIFFICULTIES[e.difficulty]) bits.push(DIFFICULTIES[e.difficulty]);
  return bits.join(' · ');
}

/** Picture of something won in a season: a sticker, or a pattern in its best colours. */
export function lookPic(kind, id) {
  if (kind === 'sticker') return el('span', { class: 'look-pic', html: stickerSvg(id, { accent: '#ffcc29', stripe: '#ffffff' }) });
  const c = el('canvas', { class: 'look-pic', width: 168, height: 100 });
  paintPatternSwatch(c.getContext('2d'), c.width, c.height, id, id === 'knit' ? { body: '#a4133c', accent: '#f4f6fa', stripe: '#ffbe0b' } : { body: '#5b21b6', accent: '#0b0d12', stripe: '#ffbe0b' });
  return c;
}
export const lookName = (kind, id) => (kind === 'sticker' ? `${STICKERS[id].name} sticker` : `${PATTERNS[id]} pattern`);

/** What gold takes, for modes won by score or time. */
export function goldText(e, car) {
  if (isChallenge(e.mode)) return `Gold: ${goalsFor(e.mode, e.difficulty, e.track)[0].toLocaleString('en')} ${MODES[e.mode].unit}`;
  if (e.mode === 'timetrial' && !e.medals) return `Gold: ${formatTime(trialTimes(e.track, e.laps, car)[0])}`;
  return '';
}

/**
 * One event as a row button.
 * @param o {open, stars, best, needText, onclick, car}
 */
export function eventRow(e, o) {
  const best = o.best ? `Best ${formatTime(o.best)}` : '';
  const sub = [describe(e), best].filter(Boolean).join(' · ');
  return el(
    'button',
    { class: `event-card${o.open ? '' : ' locked'}${e.mode === 'rival' ? ' rival' : ''}`, 'data-event': e.id, onclick: o.onclick },
    el('span', { class: 'mode', html: icon(MODES[e.mode].icon) }),
    el('span', { class: 'what' }, el('b', { text: e.mode === 'rival' ? `Rival: ${e.name}` : e.name }), el('small', { text: o.where ? `${o.where} · ${sub}` : sub })),
    o.open
      ? el('span', { class: 'won' }, stars(o.stars), el('small', { text: `up to ${credits(rewards(e)[0])}` }))
      : el('span', { class: 'need', html: `${icon('lock')}<b>${o.needText}</b>` }),
  );
}

/** A chooser with one pressed button; `items` is [[value, label, icon?]]. */
export function seg(items, value, onPick, cls = 'seg') {
  return el(
    'div',
    { class: cls, role: 'group' },
    items.map(([v, label, ic, off]) => el('button', { 'data-value': String(v), 'aria-pressed': String(v === value), disabled: off, html: `${ic ? icon(ic) : ''}<span>${label}</span>`, onclick: () => onPick(v) })),
  );
}

/** Paper confetti falling over a screen. */
export function confetti(box, n) {
  const colours = ['#ff4557', '#ffcc29', '#46d68c', '#45c4ff', '#f2f5fa'];
  box.replaceChildren(
    ...Array.from({ length: n }, (_, i) =>
      el('i', { style: { left: `${Math.random() * 100}%`, background: colours[i % colours.length], 'animation-delay': `${Math.random() * 1.6}s`, 'animation-duration': `${2.4 + Math.random() * 1.6}s`, '--spin': `${Math.random() > 0.5 ? '' : '-'}${360 + Math.floor(Math.random() * 540)}deg` } }),
    ),
  );
}

export const carName = (id) => VEHICLE_BY_ID[id].name;
export const bar = (k, cls = '') => el('i', { class: `bar ${cls}` }, el('i', { style: { width: `${Math.round(Math.max(0, Math.min(1, k)) * 100)}%` } }));
