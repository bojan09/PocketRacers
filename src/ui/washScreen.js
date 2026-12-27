// The car wash: a muddy vehicle on a turntable, rubbed clean with a finger.
// The mud itself is on the vehicle (render3d/mud.js); this handles the
// finger, the meter and what happens when it is clean.

import { $, confetti } from './parts.js';

const SPLAT = 0.7; // seconds until the mud has landed
const MUDDY = 0.86; // how dirty a vehicle is at least, so there is something to do
const ENOUGH = 0.2; // share of the mud that may be left: the rest washes off
const PATIENCE = 6; // seconds of rubbing, after which more and more may be left:
const KINDER = 0.05; // … each second. Some corners no finger can reach.
const RINSE = 1.1; // seconds
const TURN = 0.42; // rad/s
const NUDGE = 7; // seconds without rubbing before the voice helps

export class WashScreen {
  /**
   * @param o.renderer  has mudLevel, mudLeft, startWash(), rub(x, y), mud
   * @param o.level     () => how muddy the vehicle is, 0..1
   * @param o.audio     has rub(), splat(), rinse()
   * @param o.onStart   () => a vehicle has rolled in
   * @param o.onRub     () => nobody is rubbing: say how it works
   * @param o.onClean   () => it is clean
   * @param o.onLeave   (share of the mud still there) => back home
   * @param o.onNext    () => another vehicle, please
   */
  constructor(o) {
    Object.assign(this, o);
    this.root = $('screen-wash');
    this.yaw = Math.PI - 0.75;
    this.fingers = new Map();
    const stage = $('wash-stage');
    const put = (e) => this.fingers.set(e.pointerId, [e.clientX / innerWidth, e.clientY / innerHeight]);
    stage.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try {
        stage.setPointerCapture(e.pointerId);
      } catch {
        /* pointer already gone */
      }
      put(e);
      this.touched = true;
    });
    stage.addEventListener('pointermove', (e) => this.fingers.has(e.pointerId) && put(e));
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) stage.addEventListener(t, (e) => this.fingers.delete(e.pointerId));
    $('wash-home').addEventListener('click', () => this.onLeave(this.done ? 0 : this.left));
    $('wash-next').addEventListener('click', () => this.onNext());
  }

  open() {
    this.root.hidden = false;
    this.start();
  }

  /** The vehicle that is on the turntable now gets its mud. */
  start() {
    this.from = this.level();
    this.to = Math.max(MUDDY, this.from);
    this.time = 0;
    this.idle = 0;
    this.rubbed = 0;
    this.left = 1;
    this.done = false;
    this.landed = false;
    this.rinsing = 0;
    this.fingers.clear();
    this.renderer.mudLevel = this.from;
    this.renderer.startWash();
    $('wash-next').hidden = true;
    $('wash-confetti').textContent = '';
    this.root.classList.remove('clean');
    $('wash-sponge').hidden = true;
    this.meter(0);
    this.onStart();
  }

  meter(share) {
    const k = Math.round(share * 50) / 50;
    if (this.shown === k) return;
    this.shown = k;
    $('wash-meter').style.setProperty('--k', String(k));
  }

  /** Called every frame while the screen is open. */
  tick(dt) {
    const R = this.renderer;
    this.time += dt;
    this.yaw += dt * TURN * (this.done ? 1.6 : 1);
    // Splat!
    const t = Math.min(1, this.time / SPLAT);
    if (!this.done && !this.rinsing) R.mudLevel = this.from + (this.to - this.from) * t * t * (3 - 2 * t);
    if (!this.landed && t > 0.25) {
      this.landed = true;
      this.audio.splat();
    }
    if (this.rinsing) this.rinse(dt);
    else if (!this.done) this.rubbing(dt);
  }

  rubbing(dt) {
    const R = this.renderer;
    const sponge = $('wash-sponge');
    this.idle += dt;
    let hit = false;
    for (const [id, [x, y]] of this.fingers) {
      sponge.hidden = false;
      sponge.style.transform = `translate(${x * innerWidth}px, ${y * innerHeight}px) translate(-50%, -50%) rotate(${Math.sin(this.time * 14) * 9}deg)`;
      // Between two frames the finger moved: rub along its way.
      const last = (this.trail ||= new Map()).get(id) || [x, y];
      const n = Math.min(5, 1 + Math.floor(Math.hypot(x - last[0], y - last[1]) / 0.05));
      let at = null;
      for (let k = 1; k <= n; k++) at = R.rub(last[0] + ((x - last[0]) * k) / n, last[1] + ((y - last[1]) * k) / n) || at;
      this.trail.set(id, [x, y]);
      if (!at) continue;
      this.idle = 0;
      hit = true;
      R.foam(at, dt);
      this.audio.rub();
    }
    if (!this.fingers.size) {
      sponge.hidden = true;
      this.trail?.clear();
    }
    if (hit) this.rubbed += dt;
    if (this.idle > NUDGE) {
      this.idle = 0;
      this.onRub();
    }
    if (this.time < SPLAT || !R.washing) return;
    this.left = R.mudLeft = R.mud.left(this.to);
    const enough = ENOUGH + Math.max(0, this.rubbed - PATIENCE) * KINDER;
    this.meter(Math.min(1, (1 - this.left) / (1 - enough)));
    if (this.left > enough) return;
    this.rinsing = 0.001;
    sponge.hidden = true;
    this.audio.rinse();
  }

  /** Water runs over the whole vehicle, front to back. */
  rinse(dt) {
    const R = this.renderer;
    this.rinsing += dt;
    const k = Math.min(1, this.rinsing / RINSE);
    R.mud.rinse(k * 1.05);
    R.shower(k, dt);
    if (k < 1) return;
    this.rinsing = 0;
    this.done = true;
    this.left = 0;
    R.mudLevel = 0;
    this.meter(1);
    this.root.classList.add('clean');
    confetti($('wash-confetti'), 40);
    $('wash-next').hidden = false;
    this.onClean();
  }

  close() {
    this.root.hidden = true;
    this.fingers.clear();
    $('wash-confetti').textContent = '';
  }
}
