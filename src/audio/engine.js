// Engine sound: a gearbox/RPM model shared by two voices —
//  • EngineSampler: recorded engine loops (idle/low/mid/high) pitched to RPM
//    and crossfaded (the authentic sound, used when the files are present),
//  • the synthesised engine in audio.js (always-available fallback).
// The gearbox is pure logic so it is unit-tested.

export class Gearbox {
  constructor({ idle = 900, redline = 7200, shiftUp = 6500, shiftDown = 3300, tops = [0.2, 0.36, 0.52, 0.68, 0.84, 1.0] } = {}) {
    this.idle = idle;
    this.redline = redline;
    this.shiftUp = shiftUp;
    this.shiftDown = shiftDown;
    this.tops = tops; // speed fraction (of max) reached at redline in each gear
    this.gear = 0;
    this.rpm = idle;
    this.shiftTimer = 0;
    this.time = 0;
  }

  rpmFor(speedFrac, gear) {
    return this.idle + (Math.abs(speedFrac) / this.tops[gear]) * (this.redline - this.idle) * 0.92;
  }

  /**
   * @param {number} speedFrac  |speed| / maxSpeed (can exceed 1 with nitro)
   * @param {number} throttle   0..1
   * @param {boolean} freeRev   wheels not driving (airborne)
   * @returns {{rpm:number, gear:number, shifted:number}} shifted: +1 up, -1 down, 0 none
   */
  update(dt, speedFrac, throttle, freeRev = false) {
    let shifted = 0;
    this.time += dt;
    if (this.shiftTimer > 0) this.shiftTimer -= dt;
    const last = this.tops.length - 1;
    if (this.shiftTimer <= 0) {
      if (this.gear < last && this.rpmFor(speedFrac, this.gear) > this.shiftUp) {
        this.gear++;
        shifted = 1;
        this.shiftTimer = 0.35;
      } else if (this.gear > 0 && this.rpmFor(speedFrac, this.gear) < this.shiftDown && this.rpmFor(speedFrac, this.gear - 1) < this.shiftUp - 400) {
        this.gear--;
        shifted = -1;
        this.shiftTimer = 0.35;
      }
    }
    let target = freeRev ? this.idle + throttle * (this.redline - this.idle) * 0.85 : Math.max(this.idle + throttle * 350, this.rpmFor(speedFrac, this.gear));
    // Rev limiter bounce at the top of the last gear (nitro).
    if (target > this.redline) target = this.redline - (Math.sin(this.time * 40) > 0 ? 250 : 0);
    // Engines rev up faster than they fall; a shift drops the revs quickly.
    const rate = target > this.rpm ? 9 : shifted ? 30 : 6;
    this.rpm += (target - this.rpm) * Math.min(1, dt * rate);
    return { rpm: this.rpm, gear: this.gear, shifted };
  }
}

// Engine sound profiles, one per vehicle family's engine type. `cyl` sets
// the firing frequency, `lope` the sub-harmonic (V8 burble), `filter` the
// tone [base Hz, Hz per rpm, extra Hz at full throttle], `drive` the grit.
export const ENGINE_PROFILES = {
  i4: { cyl: 4, idle: 950, redline: 7600, shiftUp: 6900, shiftDown: 3600, lope: 0.5, filter: [320, 0.36, 1000], drive: 2.4, gain: 0.9 },
  flat6: { cyl: 6, idle: 900, redline: 8200, shiftUp: 7600, shiftDown: 4200, lope: 0.5, filter: [300, 0.33, 1100], drive: 2.6, gain: 1, crackle: true },
  v8: { cyl: 8, idle: 750, redline: 6800, shiftUp: 6200, shiftDown: 3200, tops: [0.24, 0.42, 0.6, 0.8, 1], lope: 0.25, filter: [200, 0.22, 700], drive: 3.2, gain: 1.15, crackle: true },
  v10: { cyl: 10, idle: 1300, redline: 9500, shiftUp: 9000, shiftDown: 5500, tops: [0.18, 0.3, 0.42, 0.55, 0.68, 0.83, 1], lope: 0.5, filter: [400, 0.4, 1400], drive: 2.4, gain: 0.95, crackle: true },
  v6: { cyl: 6, idle: 800, redline: 6200, shiftUp: 5600, shiftDown: 2800, tops: [0.24, 0.42, 0.6, 0.8, 1], lope: 0.5, filter: [240, 0.26, 800], drive: 2.6, gain: 1 },
  v8truck: { cyl: 8, idle: 700, redline: 6000, shiftUp: 5400, shiftDown: 2600, tops: [0.24, 0.42, 0.6, 0.8, 1], lope: 0.25, filter: [190, 0.22, 650], drive: 3, gain: 1.1 },
  monster: { cyl: 8, idle: 650, redline: 6200, shiftUp: 5600, shiftDown: 2800, tops: [0.3, 0.55, 0.8, 1], lope: 0.25, filter: [160, 0.2, 600], drive: 3.8, gain: 1.25, crackle: true },
  bike: { cyl: 2, idle: 1200, redline: 11000, shiftUp: 10200, shiftDown: 6000, tops: [0.2, 0.36, 0.52, 0.68, 0.84, 1], lope: 0.7, filter: [420, 0.45, 1600], drive: 2.2, gain: 0.85 },
  bus: { cyl: 6, idle: 650, redline: 2600, shiftUp: 2300, shiftDown: 1300, tops: [0.14, 0.26, 0.42, 0.62, 0.8, 1], lope: 0.5, filter: [170, 0.35, 500], drive: 3, gain: 1.2, whistle: true, airBrake: true, reverseBeep: true },
  tractor: { cyl: 3, idle: 700, redline: 2400, shiftUp: 2150, shiftDown: 1300, tops: [0.25, 0.5, 0.75, 1], lope: 0.5, filter: [140, 0.35, 450], drive: 3.5, gain: 1.25, reverseBeep: true },
  diesel: { cyl: 6, idle: 600, redline: 2500, shiftUp: 2250, shiftDown: 1300, tops: [0.08, 0.14, 0.21, 0.29, 0.38, 0.48, 0.59, 0.72, 0.86, 1], lope: 0.5, filter: [150, 0.35, 500], drive: 3.5, gain: 1.25, whistle: true, airBrake: true, reverseBeep: true },
  // Fleet engines.
  i3: { cyl: 3, idle: 1000, redline: 7000, shiftUp: 6400, shiftDown: 3400, lope: 0.5, filter: [300, 0.34, 900], drive: 2.3, gain: 0.9 },
  i5: { cyl: 5, idle: 950, redline: 7800, shiftUp: 7100, shiftDown: 3800, lope: 0.4, filter: [300, 0.32, 1100], drive: 2.8, gain: 1, crackle: true },
  i6: { cyl: 6, idle: 850, redline: 7400, shiftUp: 6800, shiftDown: 3600, lope: 0.5, filter: [280, 0.32, 1000], drive: 2.4, gain: 1, crackle: true },
  flat4: { cyl: 4, idle: 850, redline: 7000, shiftUp: 6400, shiftDown: 3400, lope: 0.25, filter: [240, 0.28, 900], drive: 2.7, gain: 1, crackle: true },
  v12: { cyl: 12, idle: 1050, redline: 9000, shiftUp: 8500, shiftDown: 5000, tops: [0.18, 0.31, 0.44, 0.58, 0.71, 0.85, 1], lope: 0.5, filter: [420, 0.4, 1400], drive: 2.2, gain: 0.95, crackle: true },
  v12old: { cyl: 12, idle: 800, redline: 7000, shiftUp: 6500, shiftDown: 3400, tops: [0.24, 0.44, 0.64, 0.84, 1], lope: 0.5, filter: [300, 0.3, 1000], drive: 2.4, gain: 1, crackle: true },
  v16: { cyl: 16, idle: 700, redline: 6800, shiftUp: 6300, shiftDown: 3600, tops: [0.17, 0.3, 0.43, 0.57, 0.71, 0.85, 1], lope: 0.25, filter: [260, 0.3, 1000], drive: 2.8, gain: 1.1, whistle: true },
  rotary: { cyl: 6, idle: 1100, redline: 9200, shiftUp: 8700, shiftDown: 5000, lope: 0.33, filter: [380, 0.4, 1300], drive: 3, gain: 0.95, crackle: true },
  twostroke: { cyl: 4, idle: 1300, redline: 8500, shiftUp: 7900, shiftDown: 4800, tops: [0.3, 0.55, 0.8, 1], lope: 0.5, filter: [380, 0.4, 900], drive: 2.6, gain: 0.8 },
  diesel4: { cyl: 4, idle: 700, redline: 3800, shiftUp: 3400, shiftDown: 1800, tops: [0.2, 0.38, 0.58, 0.79, 1], lope: 0.5, filter: [170, 0.35, 500], drive: 3.2, gain: 1.15, whistle: true, reverseBeep: true },
  // One gear: the pitch simply climbs with speed.
  electric: { cyl: 6, idle: 300, redline: 9000, shiftUp: 9900, shiftDown: 0, tops: [1], lope: 0.5, filter: [900, 0.3, 700], drive: 1.2, gain: 0.5 },
  hover: { cyl: 5, idle: 1500, redline: 5200, shiftUp: 9900, shiftDown: 0, tops: [1], lope: 0.5, filter: [500, 0.3, 700], drive: 1.4, gain: 0.6 },
  turbine: { cyl: 8, idle: 2600, redline: 9500, shiftUp: 9900, shiftDown: 0, tops: [1], lope: 0.5, filter: [700, 0.4, 900], drive: 1.4, gain: 0.7 },
  jet: { cyl: 8, idle: 2200, redline: 9000, shiftUp: 9900, shiftDown: 0, tops: [1], lope: 0.5, filter: [500, 0.4, 1600], drive: 2.4, gain: 0.9 },
  rocket: { cyl: 8, idle: 1200, redline: 6000, shiftUp: 9900, shiftDown: 0, tops: [1], lope: 0.5, filter: [300, 0.3, 1800], drive: 3.4, gain: 1.1 },
  prop: { cyl: 7, idle: 600, redline: 3000, shiftUp: 9900, shiftDown: 0, tops: [1], lope: 0.3, filter: [240, 0.4, 700], drive: 3, gain: 1.1 },
  steam: { cyl: 4, idle: 240, redline: 1500, shiftUp: 9900, shiftDown: 0, tops: [1], lope: 0.5, filter: [400, 0.6, 700], drive: 1.8, gain: 1, airBrake: true },
  arcade: { cyl: 4, idle: 1400, redline: 8000, shiftUp: 7300, shiftDown: 4200, tops: [0.3, 0.55, 0.8, 1], lope: 1.5, filter: [900, 0.4, 900], drive: 1.6, gain: 0.7 },
};

/**
 * Recorded-engine player. manifest.json lists loops recorded at known RPMs,
 * per engine profile:
 *   { "profiles": { "v8": { "layers": [ { "file": "v8/idle.wav", "rpm": 750 }, ... ], "gain": 1 } } }
 * Loops play continuously; each frame the two layers nearest the current
 * RPM are crossfaded (equal power) and every layer is pitched by
 * rpm / recordedRpm so the engine sweeps smoothly through the rev range.
 */
export class EngineSampler {
  constructor(ac, destination, baseUrl) {
    this.ac = ac;
    this.destination = destination;
    this.baseUrl = baseUrl;
    this.layers = [];
    this.ready = false;
    this.out = ac.createGain();
    this.out.gain.value = 0;
    this.out.connect(destination);
  }

  async load(profile) {
    try {
      const res = await fetch(`${this.baseUrl}manifest.json`, { cache: 'no-cache' });
      if (!res.ok) return false;
      const manifest = (await res.json()).profiles?.[profile];
      if (!manifest || this.disposed) return false;
      const defs = (manifest.layers || []).filter((l) => l.file && l.rpm > 0).sort((a, b) => a.rpm - b.rpm);
      if (!defs.length) return false;
      const buffers = await Promise.all(
        defs.map(async (l) => {
          const data = await (await fetch(this.baseUrl + l.file)).arrayBuffer();
          return this.ac.decodeAudioData(data);
        }),
      );
      if (this.disposed) return false;
      this.gainScale = manifest.gain ?? 1;
      this.layers = defs.map((l, i) => {
        const src = this.ac.createBufferSource();
        src.buffer = buffers[i];
        src.loop = true;
        if (l.loopStart !== undefined) src.loopStart = l.loopStart;
        if (l.loopEnd !== undefined) src.loopEnd = l.loopEnd;
        const g = this.ac.createGain();
        g.gain.value = 0;
        src.connect(g).connect(this.out);
        src.start(0, Math.random() * buffers[i].duration * 0.5);
        return { rpm: l.rpm, src, gain: g };
      });
      this.ready = true;
      return true;
    } catch {
      return false; // missing / undecodable files: the synth stays in use
    }
  }

  update(rpm, throttle, volume) {
    if (!this.ready) return;
    const t = this.ac.currentTime;
    const L = this.layers;
    // Find the pair of layers around the current RPM.
    let hi = L.findIndex((l) => l.rpm >= rpm);
    if (hi === -1) hi = L.length - 1;
    const lo = Math.max(0, hi - 1);
    const span = L[hi].rpm - L[lo].rpm;
    const mix = span > 0 ? Math.min(1, Math.max(0, (rpm - L[lo].rpm) / span)) : 1;
    L.forEach((l, i) => {
      let w = 0;
      if (i === lo && i === hi) w = 1;
      else if (i === lo) w = Math.cos((mix * Math.PI) / 2);
      else if (i === hi) w = Math.sin((mix * Math.PI) / 2);
      l.gain.gain.setTargetAtTime(w, t, 0.04);
      l.src.playbackRate.setTargetAtTime(Math.min(2.2, Math.max(0.5, rpm / l.rpm)), t, 0.03);
    });
    this.out.gain.setTargetAtTime(volume * this.gainScale * (0.65 + 0.35 * throttle), t, 0.05);
  }

  dispose() {
    this.disposed = true;
    for (const l of this.layers) l.src.stop();
    this.out.disconnect();
    this.ready = false;
  }

  silence() {
    if (this.ready) this.out.gain.setTargetAtTime(0, this.ac.currentTime, 0.05);
  }
}
