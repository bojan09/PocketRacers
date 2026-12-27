// The home and results screens for children who can't read yet: pictures and
// big buttons, no text at all. (Labels are for screen readers.)

import { AVATARS } from '../core/profiles.js';
import { RESCUERS } from '../data/rescue.js';
import { VEHICLE_BY_ID } from '../data/vehicles.js';
import { carStamps } from './carStamps.js';
import { icon, el } from './icons.js';
import { $, artUrl, carPic, confetti, setArt } from './parts.js';

const NUDGE = 12000; // ms without a tap before Play waves

export class KidHome {
  /**
   * @param o.go  what each button does: {play, who, grownup, explore, cars, ...}
   * @param o.onNudge  nobody has tapped for a while
   */
  constructor({ go, onNudge }) {
    Object.assign(this, { go, onNudge });
    this.root = $('screen-kid');
    for (const k of ['play', 'who', 'grownup']) $(`kid-${k}`).addEventListener('click', () => go[k]());
  }

  /** @param o {profile, season: {icon, colour} or null, dirty: the vehicle could do with a wash} */
  open({ profile, season, dirty }) {
    const a = AVATARS[profile];
    $('kid-who').textContent = a.icon;
    $('kid-who').style.setProperty('--c', a.color);
    const button = (key, label, colour, ...picture) => this.go[key] && el('button', { class: `kid-btn ${key}`, 'data-kid': key, 'aria-label': label, style: { '--c': colour }, onclick: () => this.go[key]() }, ...picture);
    const art = el('span', { class: 'kid-art' });
    art.style.backgroundImage = `url("${artUrl('island')}")`;
    $('kid-nav').replaceChildren(
      ...[
        season && button('season', 'Season', season.colour, el('span', { class: 'kid-ico', html: icon(season.icon) })),
        button('rescue', 'Rescue', '#e5383b', carPic('firetruck')),
        button('explore', 'Explore', '#2a9d4a', art),
        button('cars', 'Garage', '#7b2cbf', carPic('cabbie', 'car-pic back'), carPic('schoolbus', 'car-pic front')),
        button('wash', 'Car wash', '#1c9cea', el('span', { class: 'kid-ico', html: icon('bubbles') })),
      ].filter(Boolean),
    );
    this.root.querySelector('.kid-btn.wash')?.classList.toggle('dirty', dirty);
    this.root.hidden = false;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.onNudge(), NUDGE);
  }

  close() {
    this.root.hidden = true;
    clearTimeout(this.timer);
  }
}

/** Who drives out today: the five rescue vehicles. */
export class RescueScreen {
  constructor({ onPick, onBack, sound }) {
    this.root = $('screen-rescue');
    setArt(this.root, 'sunny-valley');
    $('rescue-back').addEventListener('click', () => {
      sound('back');
      onBack();
    });
    $('rescue-nav').append(
      ...RESCUERS.map((r) =>
        el(
          'button',
          { class: 'kid-btn', 'data-rescue': r.id, 'aria-label': VEHICLE_BY_ID[r.id].name, style: { '--c': r.colour }, onclick: () => onPick(r.id) },
          carPic(r.id),
          el('span', { class: 'kid-tag', html: icon(r.icon) }),
        ),
      ),
    );
  }

  open() {
    this.root.hidden = false;
  }

  close() {
    this.root.hidden = true;
  }
}

export class KidResults {
  constructor({ onNext, onLeave, sound }) {
    this.root = $('screen-kidresults');
    this.sound = sound;
    $('kid-next').addEventListener('click', () => {
      sound('open');
      onNext();
    });
    $('kid-home').addEventListener('click', () => {
      sound('back');
      onLeave();
    });
  }

  /** @param o {profile, stars, car: {id, stamps, gold}} */
  show({ profile, stars, car }) {
    const a = AVATARS[profile];
    $('kid-hero').replaceChildren(
      el('span', { class: 'avatar', text: a?.icon || '', style: { '--c': a?.color || '#98a5ba' } }),
      el('span', { class: car.gold ? 'gold' : '' }, carPic(car.id)),
    );
    $('kid-stars').setAttribute('aria-label', `${stars} of 3 stars`);
    $('kid-stars').replaceChildren(...[1, 2, 3].map((k) => el('i', { class: k <= stars ? 'on' : '', style: { '--i': k }, html: icon('star') })));
    clearTimeout(this.timer);
    let k = 0;
    const ding = () => {
      this.sound('star');
      if (++k < stars) this.timer = setTimeout(ding, 380);
    };
    this.timer = setTimeout(ding, 500);
    $('kid-stamps').replaceChildren(...(car.stamps ? carStamps(car.stamps) : []));
    confetti($('kid-confetti'), 30 + stars * 20);
    this.root.hidden = false;
  }

  close() {
    this.root.hidden = true;
    clearTimeout(this.timer);
    $('kid-confetti').textContent = '';
  }
}
