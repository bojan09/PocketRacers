// Garage: browse and unlock the fleet, compare stats, and dress vehicles up.
// DOM only; the renderer draws the 3D preview from `previewId` and `yaw`.
// All looks are free: only new vehicles and performance upgrades cost
// credits.

import { VEHICLES, VEHICLE_BY_ID, RARITIES, RARITY_COLOURS, UPGRADES, UPGRADE_MAX, upgradeCost, resolveLook, vehicleStats } from '../data/vehicles.js';
import { FAMILIES, FAMILY_ORDER, familyInfo } from '../data/vehicleFamilies.js';
import { FLEET_CLASS_ORDER } from '../data/fleet.js';
import { SEASON_BY_ID, SEASON_LOOKS, wonLooks } from '../data/seasons.js';
import { stampsOf, isGold } from '../data/stamps.js';
import { KIT, LOOK_GROUPS, LOOK_KEYS, STICKER_SPOTS, TINTS, kitPart, kitSlots, randomLook, stickerSpots } from '../data/looks.js';
import { stickerSvg, STICKERS } from '../data/stickers.js';
import { paintPatternSwatch } from '../render3d/wrap.js';
import { unlockState } from '../data/unlocks.js';
import { VEHICLE_THUMBS, PART_THUMBS } from '../data/thumbs.js';
import { el, icon } from './icons.js';
import { carStamps } from './carStamps.js';

const $ = (id) => document.getElementById(id);
const TABS = [
  ['cars', 'garage', 'Fleet'],
  ['paint', 'paint', 'Paint'],
  ['pattern', 'sticker', 'Wrap'],
  ['wheels', 'wheel', 'Wheels'],
  ['parts', 'parts', 'Parts'],
  ['lights', 'bulb', 'Glow'],
  ['tune', 'bolt', 'Tune'],
];
const UPGRADE_LABELS = {
  engine: ['Engine', 'Higher top speed', 'engine'],
  turbo: ['Turbo', 'Faster acceleration', 'bolt'],
  tyres: ['Tyres', 'More grip in corners', 'wheel'],
  nitro: ['Nitro', 'Stronger, longer boost', 'fire'],
};
const STATS = [
  ['speed', 'Speed'],
  ['accel', 'Acceleration'],
  ['handling', 'Handling'],
  ['braking', 'Braking'],
  ['offroad', 'Off-road'],
];
const SORTS = {
  garage: 'Garage order',
  rarity: 'Rarity',
  price: 'Price',
  speed: 'Top speed',
  accel: 'Acceleration',
  handling: 'Handling',
  offroad: 'Off-road',
  name: 'Name',
};
const KID_HIDES = ['lights', 'tune'];
const SHOWS = { all: 'All', owned: 'Owned', locked: 'Locked', fav: 'Favourites' };
const SPIN_SPEED = 0.35; // rad/s while idle
const START_YAW = Math.PI - 0.65; // front three-quarter view
const HISTORY = 25;

/** Could be opened right now. */
const isGift = (v, ctx) => {
  const u = unlockState(v, ctx);
  return u.ok && !u.prize;
};
const classOf = (v) => v.family;
const labelOf = (f) => (FAMILIES[f] || familyInfo(f)).label;

export class GarageScreen {
  /**
   * @param {object} o
   * @param {import('../core/garage.js').Garage} o.garage
   * @param {{points:number}} o.progress
   * @param {import('../core/player.js').Player} o.player
   * @param {()=>object} o.unlockCtx  {points, level, stars, player, owned}
   * @param {(id:string)=>void} o.onPreview  vehicle or its look changed: rebuild the preview
   * @param {(id:string)=>void} o.onDrive  owned vehicle chosen
   * @param {()=>void} o.onBack
   * @param {()=>void} o.click  UI sound
   * @param {(kind:string)=>void} [o.sound]  meaningful UI sounds (back, nope, buy)
   */
  constructor(o) {
    Object.assign(this, o);
    this.sound ||= () => this.click();
    this.root = $('screen-garage');
    this.previewId = this.garage.selected;
    this.filter = 'all';
    this.show = 'all';
    this.sort = 'garage';
    this.query = '';
    this.tab = 'cars';
    this.spot = 'stDoor';
    this.yaw = START_YAW;
    this.idle = 0;
    this.drag = null;
    this.kid = false; // pictures only, and only vehicles one can have
    this.history = [];
    this.buildStatic();
  }

  get vehicle() {
    return VEHICLE_BY_ID[this.previewId];
  }

  buildStatic() {
    const tabs = $('garage-tabs');
    for (const [id, ic, label] of TABS) {
      const b = el('button', { role: 'tab', 'data-tab': id, 'aria-selected': String(id === this.tab), html: `${icon(ic)}<span>${label}</span>` });
      b.addEventListener('click', () => {
        this.click();
        this.openTab(id);
      });
      tabs.append(b);
    }

    // Class filters: the new classes first, then the original families.
    const classes = [...FLEET_CLASS_ORDER, ...FAMILY_ORDER.filter((f) => VEHICLES.some((v) => v.family === f))];
    const chips = $('garage-filters');
    for (const f of ['all', ...classes]) {
      chips.append(
        el('button', {
          'data-filter': f,
          text: f === 'all' ? 'All' : labelOf(f),
          onclick: () => {
            this.click();
            this.filter = f;
            this.renderCars();
          },
        }),
      );
    }
    const show = $('garage-show');
    for (const [k, label] of Object.entries(SHOWS)) {
      show.append(
        el('button', {
          'data-show': k,
          'aria-label': label,
          html: k === 'fav' ? icon('heart') : label,
          onclick: () => {
            this.click();
            this.show = k;
            this.renderCars();
          },
        }),
      );
    }
    const sort = $('garage-sort');
    for (const [k, label] of Object.entries(SORTS)) sort.append(el('option', { value: k, text: label }));
    sort.addEventListener('change', () => {
      this.sort = sort.value;
      this.renderCars();
    });
    $('garage-search').addEventListener('input', (e) => {
      this.query = e.target.value.trim().toLowerCase();
      this.renderCars();
    });

    $('garage-stats').innerHTML = STATS.map(([k, label]) => `<div class="stat"><span>${label}</span><div class="stat-bar"><i data-stat="${k}"></i><u data-mark="${k}"></u></div><b data-delta="${k}"></b></div>`).join('');

    $('garage-prev').addEventListener('click', () => this.step(-1));
    $('garage-next').addEventListener('click', () => this.step(1));
    $('garage-back').addEventListener('click', () => {
      this.sound('back');
      this.onBack();
    });
    $('garage-fav').addEventListener('click', () => {
      this.click();
      this.player.toggleFavourite(this.previewId);
      this.renderHead();
      this.renderCars();
    });
    $('garage-random').addEventListener('click', () => this.randomise());
    $('garage-undo').addEventListener('click', () => this.undo());
    $('garage-reset').addEventListener('click', () => {
      this.click();
      this.remember();
      this.garage.resetCustom(this.previewId);
      this.lookChanged();
    });
    $('garage-action').addEventListener('click', () => this.action());

    // Drag anywhere on the stage to turn the vehicle.
    const stage = $('garage-stage');
    stage.addEventListener('pointerdown', (e) => {
      this.drag = { x: e.clientX, yaw: this.yaw, id: e.pointerId };
      stage.setPointerCapture(e.pointerId);
    });
    stage.addEventListener('pointermove', (e) => {
      if (!this.drag || e.pointerId !== this.drag.id) return;
      this.yaw = this.drag.yaw + ((e.clientX - this.drag.x) / Math.max(320, window.innerWidth)) * Math.PI * 2;
    });
    const end = () => {
      this.drag = null;
      this.idle = 0;
    };
    stage.addEventListener('pointerup', end);
    stage.addEventListener('pointercancel', end);
  }

  open() {
    this.previewId = this.garage.selected;
    this.history.length = 0; // undo belongs to one vehicle
    this.root.hidden = false;
    this.onPreview(this.previewId);
    if (this.kid && KID_HIDES.includes(this.tab)) this.tab = 'cars';
    this.openTab(this.tab);
    this.render();
    this.root.querySelector('.car-card[aria-current=true]')?.scrollIntoView({ block: 'center' });
  }

  close() {
    this.root.hidden = true;
  }

  openTab(id) {
    this.tab = id;
    for (const t of $('garage-tabs').children) t.setAttribute('aria-selected', String(t.dataset.tab === id));
    for (const b of this.root.querySelectorAll('.tab-body')) b.hidden = b.dataset.body !== id;
    if (id === 'tune') this.renderTune();
    else if (id !== 'cars') this.renderLooks();
  }

  /** Advance the idle turntable. */
  tick(dt) {
    if (this.drag) return;
    this.idle += dt;
    if (this.whirl > 0) {
      // A quick flourish after a random look.
      this.whirl = Math.max(0, this.whirl - dt * 1.6);
      this.yaw += Math.sin((1 - this.whirl) * Math.PI) * 9.5 * dt;
    } else if (this.idle > 1.5) this.yaw += SPIN_SPEED * dt;
  }

  /** Where the vehicle sits on screen, clear of the panel (NDC offsets). */
  view() {
    const portrait = window.innerHeight > window.innerWidth;
    if (portrait) return { shiftX: 0, shiftY: 0.42 };
    const panel = this.root.querySelector('.garage-panel').getBoundingClientRect();
    const free = (window.innerWidth - panel.width) / window.innerWidth;
    return { shiftX: -(1 - free), shiftY: 0.02 };
  }

  // ------------------------------------------------------------ the fleet

  /** Vehicles in the grid after the filters, search and sorting. */
  visible() {
    const { garage, player } = this;
    if (this.kid) {
      const ctx = this.unlockCtx();
      return [...VEHICLES.filter((v) => garage.owns(v.id)), ...VEHICLES.filter((v) => !garage.owns(v.id) && isGift(v, ctx))];
    }
    let list = VEHICLES.filter(
      (v) =>
        (this.filter === 'all' || classOf(v) === this.filter) &&
        (this.show === 'all' || (this.show === 'owned' ? garage.owns(v.id) : this.show === 'fav' ? player.isFavourite(v.id) : !garage.owns(v.id))) &&
        (!this.query || `${v.name} ${labelOf(v.family)} ${v.rarity} ${v.best || ''}`.toLowerCase().includes(this.query)),
    );
    const by = this.sort;
    if (by !== 'garage') {
      const key = by === 'name' ? null : by === 'rarity' ? (v) => RARITIES.indexOf(v.rarity) : by === 'price' ? (v) => v.price : (v) => vehicleStats(v.id)[by] + v.price * 1e-7;
      list = list.slice().sort((a, b) => (by === 'name' ? a.name.localeCompare(b.name) : by === 'price' ? key(a) - key(b) : key(b) - key(a)));
    } else {
      // Owned vehicles first, otherwise in roster order.
      list = [...list.filter((v) => garage.owns(v.id)), ...list.filter((v) => !garage.owns(v.id))];
    }
    return list;
  }

  step(dir) {
    this.click();
    const list = this.visible();
    if (!list.length) return;
    const i = list.findIndex((v) => v.id === this.previewId);
    const next = list[(i + dir + list.length) % list.length];
    this.preview(next.id);
    this.root.querySelector('.car-card[aria-current=true]')?.scrollIntoView({ block: 'nearest' });
  }

  preview(id) {
    if (id === this.previewId) return;
    this.previewId = id;
    this.yaw = START_YAW;
    this.idle = 0;
    this.history.length = 0; // undo belongs to one vehicle
    this.onPreview(id);
    this.onLook?.(this.vehicle);
    this.render();
  }

  action() {
    const id = this.previewId;
    if (this.garage.owns(id)) {
      this.click();
      this.garage.select(id);
      this.onDrive(id);
      return;
    }
    const u = unlockState(this.vehicle, this.unlockCtx());
    if (u.ok && !u.prize && this.garage.unlock(id, this.progress)) {
      this.sound('buy');
      this.onUnlock?.(id);
      if (this.kid) this.whirl = 1;
      this.render();
    } else this.nope($('garage-action'));
  }

  /** "Not yet": a sound and a little shake on the button. */
  nope(elm) {
    this.sound('nope');
    elm.classList.remove('shake');
    void elm.offsetWidth; // restart the animation
    elm.classList.add('shake');
  }

  render() {
    this.renderHead();
    this.renderCars();
    if (this.tab === 'tune') this.renderTune();
    else if (this.tab !== 'cars') this.renderLooks();
  }

  renderHead() {
    $('garage-undo').disabled = !this.history.length;
    const v = this.vehicle;
    const { garage } = this;
    $('garage-name').textContent = v.name;
    $('garage-family').innerHTML = '';
    $('garage-family').append(el('em', { text: v.rarity, style: { '--rarity': RARITY_COLOURS[v.rarity] } }), labelOf(v.family));
    $('garage-blurb').textContent = [v.blurb, v.best && `Best at: ${v.best.toLowerCase()}.`].filter(Boolean).join(' ');
    $('garage-stamps').hidden = !garage.owns(v.id);
    $('garage-stamps').replaceChildren(...carStamps(stampsOf(this.player.stamps, v.id), { counts: true }));
    $('garage-bank').innerHTML = `${icon('coin')}<b>${this.progress.points.toLocaleString('en')}</b>`;
    const fav = this.player.isFavourite(v.id);
    $('garage-fav').setAttribute('aria-pressed', String(fav));

    // Stat bars, with a mark where the vehicle in use stands.
    const stats = vehicleStats(v.id, garage.upgrades(v.id));
    const mine = vehicleStats(garage.selected, garage.upgrades(garage.selected));
    const same = v.id === garage.selected;
    for (const [k] of STATS) {
      this.root.querySelector(`[data-stat="${k}"]`).style.width = `${stats[k] * 10}%`;
      const mark = this.root.querySelector(`[data-mark="${k}"]`);
      mark.style.left = `${mine[k] * 10}%`;
      mark.hidden = same;
      const d = stats[k] - mine[k];
      const delta = this.root.querySelector(`[data-delta="${k}"]`);
      delta.textContent = same || !d ? '' : d > 0 ? `+${d}` : `−${-d}`;
      delta.className = d > 0 ? 'up' : 'down';
    }

    const btn = $('garage-action');
    const owned = garage.owns(v.id);
    btn.classList.toggle('unlock', !owned);
    btn.classList.remove('cant');
    if (owned) {
      btn.innerHTML = `${icon('check')}<span>${same ? 'Drive' : 'Use this car'}</span>`;
      btn.setAttribute('aria-label', 'Use this car');
      return;
    }
    if (this.kid) {
      btn.innerHTML = icon('gift');
      btn.setAttribute('aria-label', 'Open the gift');
      return;
    }
    btn.removeAttribute('aria-label');
    const u = unlockState(v, this.unlockCtx());
    btn.classList.toggle('cant', !u.ok);
    if (u.ok) btn.innerHTML = `${icon('lock')}<span>Unlock</span><b>★ ${v.price.toLocaleString('en')}</b>`;
    else btn.innerHTML = `${icon(u.icon)}<span>${u.text}</span>${u.prize && u.need > 1 ? `<b>${u.have}/${u.need}</b>` : !u.prize && u.icon !== 'lock' ? `<b>★ ${v.price.toLocaleString('en')}</b>` : ''}`;
  }

  renderCars() {
    for (const b of $('garage-filters').children) b.setAttribute('aria-pressed', String(b.dataset.filter === this.filter));
    for (const b of $('garage-show').children) b.setAttribute('aria-pressed', String(b.dataset.show === this.show));
    const grid = $('garage-cars');
    const ctx = this.unlockCtx();
    const list = this.visible();
    $('garage-count').textContent = `${VEHICLES.filter((v) => this.garage.owns(v.id)).length} of ${VEHICLES.length} owned`;
    grid.textContent = '';
    for (const v of list) {
      const owned = this.garage.owns(v.id);
      const using = v.id === this.garage.selected;
      const u = owned ? null : unlockState(v, ctx);
      const note = owned ? (using ? el('span', { class: 'tag', text: 'In use' }) : null) : el('span', { class: 'price', html: `${icon(u.ok || !['user', 'star'].includes(u.icon) && !u.prize ? 'coin' : u.icon)}${u.prize ? `${u.have}/${u.need}` : u.icon === 'user' || u.icon === 'star' ? (u.ok ? v.price.toLocaleString('en') : u.need) : v.price.toLocaleString('en')}` });
      grid.append(
        el(
          'button',
          {
            class: `car-card${owned ? '' : ' locked'}${this.garage.custom(v.id).finish === 'gold' ? ' gold' : ''}`,
            'data-id': v.id,
            'aria-current': String(v.id === this.previewId),
            style: { '--rarity': RARITY_COLOURS[v.rarity] },
            onclick: () => {
              this.click();
              this.preview(v.id);
            },
          },
          thumb(VEHICLE_THUMBS, v.id, 'car-pic'),
          el('b', { text: v.name }),
          this.player.isFavourite(v.id) && el('i', { class: 'fav', html: icon('heart') }),
          isGold(this.player.stamps, v.id) && el('i', { class: 'crown', html: icon('crown') }),
          this.kid ? !owned && el('i', { class: 'gift', html: icon('gift') }) : note,
        ),
      );
    }
    if (!list.length) grid.append(el('p', { class: 'empty', text: 'No vehicles match.' }));
  }

  // -------------------------------------------------------------- looks

  /** Keep the current look so it can be brought back. */
  remember() {
    this.history.push({ id: this.previewId, look: { ...this.garage.custom(this.previewId) } });
    if (this.history.length > HISTORY) this.history.shift();
  }

  undo() {
    const last = this.history.pop();
    if (!last) return this.nope($('garage-undo'));
    this.click();
    this.garage.setLook(last.id, last.look, true);
    this.lookChanged();
  }

  /** Random everything, or just the keys of one tab. */
  randomise(group = null) {
    const v = this.vehicle;
    const look = randomLook(v, Math.random, { won: wonLooks(this.player.season) });
    this.remember();
    if (group) this.garage.setLook(v.id, Object.fromEntries(LOOK_GROUPS[group].filter((k) => k in look).map((k) => [k, look[k]])));
    else {
      this.garage.setLook(v.id, look, true);
      this.whirl = 1;
      const b = $('garage-random');
      b.classList.remove('roll');
      void b.offsetWidth;
      b.classList.add('roll');
    }
    this.sound('random');
    this.lookChanged();
  }

  customise(key, value) {
    this.click();
    this.remember();
    this.garage.setCustom(this.previewId, key, value);
    // Gold covers every colour, so choosing one takes the gold off.
    if (['body', 'accent', 'stripe', 'rim'].includes(key) && this.garage.custom(this.previewId).finish === 'gold') this.garage.setCustom(this.previewId, 'finish', 'gloss');
    this.lookChanged();
  }

  lookChanged() {
    this.idle = 0;
    this.onPreview(this.previewId);
    this.renderHead();
    if (this.tab !== 'cars' && this.tab !== 'tune') this.renderLooks();
  }

  /** Current value of every choice, defaults filled in. */
  current() {
    const v = this.vehicle;
    const custom = this.garage.custom(v.id);
    const look = resolveLook(v, custom);
    const out = {};
    for (const [k, def] of Object.entries(LOOK_KEYS)) out[k] = custom[k] ?? (def.hex && look[k]) ?? def.first ?? look[k];
    for (const k of ['body', 'accent', 'stripe', 'rim', 'livery']) out[k] = look[k];
    out.num = look.num;
    return { look, now: out };
  }

  /** (Re)build the open customisation tab, keeping its scroll position. */
  renderLooks() {
    const box = this.root.querySelector(`.tab-body[data-body="${this.tab}"]`);
    const top = box.scrollTop;
    const { look, now } = this.current();
    const v = this.vehicle;
    const head = (title, extra) => el('h3', {}, title, extra);
    const shuffle = el('button', { class: 'shuffle', html: `${icon('shuffle')}Shuffle ${TABS.find((t) => t[0] === this.tab)[2].toLowerCase()}`, onclick: () => this.randomise(this.tab) });
    const kids = [];
    if (this.tab === 'paint') {
      kids.push(head('Body', shuffle), this.colours('body', now), head('Accent'), this.colours('accent', now), head('Second accent'), this.colours('stripe', now), head('Finish'), this.words('finish', now));
    } else if (this.tab === 'pattern') {
      kids.push(head('Pattern', shuffle), this.patterns(now, look));
      const spots = stickerSpots(v);
      if (!spots.includes(this.spot)) this.spot = spots[0];
      if (this.spot) {
        kids.push(head('Stickers'), el('div', { class: 'seg' }, spots.map((s) => el('button', { 'aria-pressed': String(s === this.spot), text: STICKER_SPOTS[s], onclick: () => ((this.spot = s), this.click(), this.renderLooks()) }))));
        kids.push(this.stickers(now, look));
        kids.push(head('Sticker size'), this.words('stSize', now));
        kids.push(head('Race number'), this.number(now), this.words('numStyle', now));
      }
    } else if (this.tab === 'wheels') {
      kids.push(head('Rims', shuffle), this.pictures('rimStyle', now, (o) => (o === 'stock' ? null : `rim_${o}`)), head('Rim colour'), this.colours('rim', now), head('Tyres'), this.tyres(now), head('Ride height'), this.words('ride', now));
    } else if (this.tab === 'parts') {
      kitSlots(v).forEach((slot, i) => kids.push(head(KIT[slot].label, i ? null : shuffle), this.pictures(slot, now, (o) => kitPart(slot, o))));
    } else if (this.tab === 'lights') {
      kids.push(head('Neon underglow', shuffle), this.colours('neon', now), this.words('neonMode', now), head('Headlights'), this.colours('lamp', now), head('Window tint'), this.colours('tint', now, true), head('Nitro flame'), this.colours('flame', now), head('Tyre smoke'), this.colours('smoke', now));
    }
    box.replaceChildren(...kids);
    box.scrollTop = top;
  }

  /** Row of colour dots; keys that take any colour end with a picker.
   *  `named`: the values are window-tint names. */
  colours(key, now, named = false) {
    const def = LOOK_KEYS[key];
    const v = this.vehicle;
    const row = el('div', { class: 'swatches', 'data-key': key });
    const values = def.list(v);
    for (const c of values) {
      const cls = c === 'none' ? 'none' : c === 'auto' ? 'auto' : c === 'rainbow' ? 'rainbow' : '';
      row.append(
        el('button', {
          class: cls,
          'data-value': c,
          'aria-label': def.names?.[c] || c,
          'aria-pressed': String(String(now[key]).toLowerCase() === c.toLowerCase()),
          style: { '--c': named ? TINTS[c] : c[0] === '#' ? c : 'transparent' },
          onclick: () => this.customise(key, c),
        }),
      );
    }
    if (def.hex) {
      const custom = !values.some((c) => c.toLowerCase() === String(now[key]).toLowerCase());
      const input = el('input', { type: 'color', value: now[key], 'aria-label': `Any colour for ${key}` });
      let started = false;
      input.addEventListener('input', () => {
        if (!started) this.remember();
        started = true;
        this.garage.setCustom(this.previewId, key, input.value);
        this.onPreview(this.previewId);
        input.parentElement.style.setProperty('--c', input.value);
      });
      input.addEventListener('change', () => this.lookChanged());
      row.append(el('label', { class: 'picker', 'aria-pressed': String(custom), style: { '--c': custom ? now[key] : 'transparent' } }, input));
    }
    return row;
  }

  /** Row of text buttons. */
  words(key, now) {
    const def = LOOK_KEYS[key];
    return el(
      'div',
      { class: 'choices', 'data-key': key },
      def.list(this.vehicle).map((o) => {
        const locked = key === 'finish' && o === 'gold' && !isGold(this.player.stamps, this.previewId);
        if (locked) return el('button', { class: 'to-win', 'data-value': o, 'aria-label': 'Gold: earn all three stamps with this vehicle', html: `${icon('lock')}${def.names[o]}`, onclick: (e) => this.nope(e.currentTarget) });
        return el('button', { 'data-value': o, 'aria-pressed': String(now[key] === o), text: def.names[o], onclick: () => this.customise(key, o) });
      }),
    );
  }

  /** Grid of rendered pictures (rims, bolt-ons, toppers). */
  pictures(key, now, model) {
    const def = LOOK_KEYS[key];
    return el(
      'div',
      { class: 'pics', 'data-key': key },
      def.list(this.vehicle).map((o) => {
        const m = model(o);
        return el('button', { 'data-value': o, 'aria-pressed': String(now[key] === o), 'aria-label': def.names[o], onclick: () => this.customise(key, o) }, m ? thumb(PART_THUMBS, m, 'pic') : el('span', { class: 'pic blank', html: icon(o === 'none' ? 'close' : 'car') }), el('small', { text: def.names[o] }));
      }),
    );
  }

  /** The season that wins a look this player doesn't have yet, or null. */
  toWin(kind, id) {
    const key = `${kind}:${id}`;
    return SEASON_LOOKS[key] && !wonLooks(this.player.season).has(key) ? SEASON_BY_ID[SEASON_LOOKS[key]].name : null;
  }

  patterns(now, look) {
    const def = LOOK_KEYS.livery;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    return el(
      'div',
      { class: 'pics wide', 'data-key': 'livery' },
      def.list().map((p) => {
        const c = el('canvas', { width: 84 * dpr, height: 50 * dpr });
        paintPatternSwatch(c.getContext('2d'), c.width, c.height, p, look);
        const from = now.livery !== p && this.toWin('livery', p);
        if (from) return el('button', { class: 'to-win', 'data-value': p, 'aria-label': `${def.names[p]}: win it in ${from}`, onclick: (e) => this.nope(e.currentTarget) }, c, el('small', { html: `${icon('lock')}${from}` }));
        return el('button', { 'data-value': p, 'aria-pressed': String(now.livery === p), 'aria-label': def.names[p], onclick: () => this.customise('livery', p) }, c, el('small', { text: def.names[p] }));
      }),
    );
  }

  stickers(now, look) {
    const key = this.spot;
    return el(
      'div',
      { class: 'pics stickers', 'data-key': key },
      LOOK_KEYS[key].list(this.vehicle).map((id) => {
        const from = now[key] !== id && this.toWin('sticker', id);
        if (from) return el('button', { class: 'to-win', 'data-value': id, 'aria-label': `${STICKERS[id].name}: win it in ${from}`, title: from, html: `${stickerSvg(id, look)}${icon('lock')}`, onclick: (e) => this.nope(e.currentTarget) });
        return el('button', {
          'data-value': id,
          'aria-label': id === 'none' ? 'No sticker' : id === 'number' ? 'Race number' : STICKERS[id].name,
          'aria-pressed': String((now[key] || 'none') === id),
          html: id === 'none' ? icon('close') : id === 'number' ? `<b class="num">${now.num}</b>` : stickerSvg(id, look),
          onclick: () => this.customise(key, id),
        });
      }),
    );
  }

  number(now) {
    const set = (n) => this.customise('num', (n + 100) % 100);
    return el('div', { class: 'stepper' }, el('button', { 'aria-label': 'Lower number', html: icon('minus'), onclick: () => set(now.num - 1) }), el('b', { id: 'garage-num', text: String(now.num) }), el('button', { 'aria-label': 'Higher number', html: icon('plus'), onclick: () => set(now.num + 1) }), el('button', { class: 'word', text: 'Lucky dip', onclick: () => set(Math.floor(Math.random() * 100)) }));
  }

  tyres(now) {
    const def = LOOK_KEYS.tyre;
    return el(
      'div',
      { class: 'swatches tyres', 'data-key': 'tyre' },
      def.list().map((t) => {
        const [wall, tread] = def.colours(t);
        return el('button', { 'data-value': t, 'aria-label': def.names[t], title: def.names[t], 'aria-pressed': String(now.tyre === t), style: { '--c': wall, '--t': tread }, onclick: () => this.customise('tyre', t) });
      }),
    );
  }

  // --------------------------------------------------------------- tuning

  /** Tune tab: performance upgrades with level pips and a buy button. */
  renderTune() {
    const v = this.vehicle;
    const owned = this.garage.owns(v.id);
    const up = this.garage.upgrades(v.id);
    const box = $('garage-tune');
    box.textContent = '';
    for (const k of UPGRADES) {
      const level = up[k] || 0;
      const [name, hint, ic] = UPGRADE_LABELS[k];
      const buy = el('button', { class: 'tune-buy', 'data-upgrade': k });
      if (level >= UPGRADE_MAX) {
        buy.textContent = 'MAX';
        buy.disabled = true;
      } else if (!owned) {
        buy.innerHTML = `${icon('lock')}Unlock first`;
        buy.disabled = true;
      } else {
        const cost = upgradeCost(v.id, level);
        buy.textContent = `★ ${cost.toLocaleString('en')}`;
        buy.classList.toggle('cant', this.progress.points < cost);
        buy.addEventListener('click', () => {
          if (this.garage.buyUpgrade(v.id, k, this.progress)) {
            this.sound('buy');
            this.onPreview(v.id);
            this.render();
          } else this.nope(buy);
        });
      }
      box.append(
        el(
          'div',
          { class: 'tune-row' },
          el('span', { class: 'tune-icon', html: icon(ic) }),
          el('div', {}, el('b', { text: name }), el('small', { text: hint }), el('div', { class: 'pips' }, Array.from({ length: UPGRADE_MAX }, (_, i) => el('i', { class: i < level ? 'on' : '' })))),
          buy,
        ),
      );
    }
  }
}

/** Picture from a sprite sheet (see tools/thumbs.mjs). */
export function thumb(sheet, id, cls) {
  const i = sheet.index[id];
  if (i === undefined) return el('span', { class: `${cls} blank`, html: icon('car') });
  const k = Math.floor(i / sheet.perSheet);
  const n = i % sheet.perSheet;
  const { cols } = sheet;
  const rows = sheet.rows[k];
  return el('span', {
    class: cls,
    style: {
      'background-image': `url(${sheet.url}${k}.webp)`,
      'background-size': `${cols * 100}% ${rows * 100}%`,
      'background-position': `${((n % cols) / (cols - 1)) * 100}% ${(Math.floor(n / cols) / Math.max(1, rows - 1)) * 100}%`,
    },
  });
}
