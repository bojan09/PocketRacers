// Shown while a world is built and its scenery is fetched: a picture of the
// place, its name and something worth knowing.

import { $, carPic, setArt } from './parts.js';

const MIN_MS = 450; // never just a flash
const MAX_MS = 9000; // scenery can still arrive while driving
const TIPS = [
  'Tap the brake in a bend to start a drift. Steering holds it.',
  'Nitro into a rival’s side takes them down and refills your tank.',
  'Landing on top of another car counts as a takedown.',
  'Shortcuts are quicker, but most are narrow or slippery.',
  'Every layout hides five tokens. A world’s full set wins a vehicle.',
  'Stars, close calls and drifts all refill nitro.',
  'Fill the gold bar under the nitro button for a Super Nitro.',
  'Steer in the air to spin. Twisted ramps roll the car.',
  'Heavy vehicles win shoving matches. Light ones win bends.',
  'Off-roaders barely slow down on sand, snow and gravel.',
];
const paint = () => new Promise((ok) => requestAnimationFrame(() => setTimeout(ok)));

export class LoadingScreen {
  constructor() {
    this.root = $('screen-loading');
    this.shown = 0;
    this.car = ''; // the vehicle in the picture for small children
    this.tip = Math.floor(Math.random() * TIPS.length);
  }

  /** Resolves once the screen is really visible, so heavy work can start. */
  async show({ id, title, kicker = '', tip }) {
    setArt($('loading-art'), id);
    $('loading-car').replaceChildren(carPic(this.car));
    $('loading-title').textContent = title;
    $('loading-kicker').textContent = kicker;
    $('loading-tip').textContent = tip || TIPS[this.tip++ % TIPS.length];
    this.root.hidden = false;
    this.shown = performance.now();
    await paint();
    await paint();
  }

  /** Hide when `ready` settles, but not before a moment to read. */
  async hide(ready = null) {
    await Promise.race([ready, new Promise((ok) => setTimeout(ok, MAX_MS))]);
    await new Promise((ok) => setTimeout(ok, Math.max(0, MIN_MS - (performance.now() - this.shown))));
    this.root.hidden = true;
  }
}
