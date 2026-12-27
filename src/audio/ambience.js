// The sound of a place, under the engine: wind, surf, rain on a city, a
// lava field. Each is one or two filtered noise beds that swell slowly plus
// an occasional sound of its own.

/**
 * beds     [filter type, Hz, Q, level, swell seconds, swell depth]
 * hum      [Hz, level] steady tones
 * spot     sound played every few seconds
 */
export const AMBIENCES = {
  beach: { beds: [['lowpass', 700, 0.4, 0.05, 7, 0.75], ['highpass', 3500, 0.3, 0.008, 7, 0.9]], spot: 'gull' },
  wind: { beds: [['bandpass', 420, 1.1, 0.06, 5, 0.6]], spot: 'creak' },
  city: { beds: [['lowpass', 260, 0.5, 0.05, 9, 0.3], ['highpass', 5200, 0.4, 0.006, 3, 0.4]], hum: [[100, 0.006]], spot: 'horn' },
  mountain: { beds: [['bandpass', 560, 0.7, 0.03, 8, 0.6]], spot: 'bell' },
  blizzard: { beds: [['bandpass', 650, 1.6, 0.08, 4, 0.7], ['highpass', 2600, 0.5, 0.015, 3, 0.5]] },
  factory: { beds: [['lowpass', 180, 0.7, 0.09, 2, 0.5]], hum: [[50, 0.018], [150, 0.008]], spot: 'clank' },
  arcade: { beds: [], hum: [[60, 0.006]], spot: 'bleep' },
  lava: { beds: [['lowpass', 110, 1, 0.16, 5, 0.6], ['bandpass', 900, 0.6, 0.012, 1.3, 0.8]], spot: 'rumble' },
  hum: { beds: [['bandpass', 320, 0.8, 0.03, 6, 0.4]], hum: [[55, 0.02], [82.4, 0.01]], spot: 'zap' },
  space: { beds: [['lowpass', 90, 0.8, 0.09, 11, 0.6]], hum: [[62, 0.01], [93.2, 0.006]], spot: 'ping' },
  country: { beds: [['bandpass', 480, 0.6, 0.022, 8, 0.6]], spot: 'bird' },
  rain: { beds: [['highpass', 1800, 0.3, 0.03, 6, 0.3], ['lowpass', 300, 0.5, 0.03, 8, 0.4]] },
};

/** [wave, from Hz, to Hz, seconds, level, repeats, gap] */
const SPOTS = {
  gull: ['triangle', 1500, 980, 0.22, 0.012, 3, 0.3],
  creak: ['sawtooth', 210, 260, 0.35, 0.005, 1, 0],
  horn: ['triangle', 330, 326, 0.45, 0.008, 2, 0.6],
  bell: ['sine', 720, 716, 0.7, 0.012, 2, 0.5],
  clank: ['square', 240, 150, 0.12, 0.012, 2, 0.28],
  bleep: ['square', 660, 990, 0.08, 0.007, 4, 0.11],
  rumble: ['sine', 62, 34, 1.4, 0.13, 1, 0],
  zap: ['sawtooth', 1800, 120, 0.14, 0.006, 2, 0.09],
  ping: ['sine', 1320, 1318, 0.9, 0.01, 1, 0],
  bird: ['sine', 2400, 3100, 0.09, 0.01, 4, 0.13],
};

export class Ambience {
  constructor(ac, out, noise) {
    Object.assign(this, { ac, out, noise });
    this.id = null;
    this.nodes = [];
    this.timer = 0;
  }

  play(id) {
    if (id === this.id) return;
    this.stop();
    const A = AMBIENCES[id];
    if (!A) return;
    this.id = id;
    const { ac } = this;
    const t = ac.currentTime;
    this.bus = ac.createGain();
    this.bus.gain.setValueAtTime(0, t);
    this.bus.gain.linearRampToValueAtTime(1, t + 1.5);
    this.bus.connect(this.out);
    for (const [type, f, q, level, period, depth] of A.beds) {
      const n = ac.createBufferSource();
      n.buffer = this.noise;
      n.loop = true;
      n.playbackRate.value = 0.8;
      const flt = ac.createBiquadFilter();
      flt.type = type;
      flt.frequency.value = f;
      flt.Q.value = q;
      const g = ac.createGain();
      g.gain.value = level;
      const lfo = ac.createOscillator();
      lfo.frequency.value = 1 / period;
      const lg = ac.createGain();
      lg.gain.value = level * depth;
      lfo.connect(lg).connect(g.gain);
      n.connect(flt).connect(g).connect(this.bus);
      n.start();
      lfo.start();
      this.nodes.push(n, lfo);
    }
    for (const [f, level] of A.hum || []) {
      const o = ac.createOscillator();
      o.type = 'triangle';
      o.frequency.value = f;
      const g = ac.createGain();
      g.gain.value = level;
      o.connect(g).connect(this.bus);
      o.start();
      this.nodes.push(o);
    }
    if (A.spot) this.queue(SPOTS[A.spot]);
  }

  queue(spot) {
    this.timer = setTimeout(() => {
      if (this.ac.state === 'running') this.spot(spot);
      this.queue(spot);
    }, 4000 + Math.random() * 9000);
  }

  spot([wave, f0, f1, len, level, times, gap]) {
    const { ac } = this;
    const k = 0.9 + Math.random() * 0.2;
    for (let i = 0; i < times; i++) {
      const t = ac.currentTime + i * gap;
      const o = ac.createOscillator();
      o.type = wave;
      o.frequency.setValueAtTime(f0 * k, t);
      o.frequency.exponentialRampToValueAtTime(f1 * k, t + len);
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(level, t + len * 0.15);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g).connect(this.bus);
      o.start(t);
      o.stop(t + len + 0.02);
    }
  }

  stop() {
    clearTimeout(this.timer);
    this.id = null;
    const { bus, nodes } = this;
    if (!bus) return;
    bus.gain.setTargetAtTime(0, this.ac.currentTime, 0.2);
    setTimeout(() => {
      for (const n of nodes) n.stop();
      bus.disconnect();
    }, 1200);
    this.bus = null;
    this.nodes = [];
  }
}
