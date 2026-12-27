// Plays the songs in songs.js with Web Audio: a scheduler that stays a
// quarter of a second ahead, a small set of synth voices, one shared echo.
// Layers come in and out every few bars so a song keeps moving, and the last
// lap adds drive.

import { SONGS, stepOf, noteOf, hz } from './songs.js';

const AHEAD = 0.28; // seconds scheduled in advance
const TICK = 90; // ms between scheduler runs
/** Which layers play in each 4-bar section, on repeat. */
const FORM = [
  { drums: 1, bass: 1 },
  { drums: 1, bass: 1, arp: 1, pad: 1 },
  { drums: 1, bass: 1, lead: 1, pad: 1 },
  { drums: 1, bass: 1, lead: 1, arp: 1, pad: 1 },
  { bass: 1, arp: 1, pad: 1 },
  { drums: 1, bass: 1, lead: 1, arp: 1 },
];
const VOICES = {
  square: { type: 'square', vol: 0.05, attack: 0.005, release: 0.08 },
  sawtooth: { type: 'sawtooth', vol: 0.055, attack: 0.008, release: 0.1, detune: 9 },
  triangle: { type: 'triangle', vol: 0.11, attack: 0.006, release: 0.12 },
  steel: { type: 'triangle', vol: 0.12, attack: 0.003, release: 0.28, overtone: 2, ring: true },
  pluck: { type: 'sawtooth', vol: 0.05, attack: 0.002, release: 0.16, ring: true },
  bell: { type: 'sine', vol: 0.1, attack: 0.002, release: 0.5, overtone: 3.01, ring: true },
  flute: { type: 'sine', vol: 0.12, attack: 0.05, release: 0.18, vibrato: 5 },
  whistle: { type: 'sine', vol: 0.1, attack: 0.04, release: 0.14, vibrato: 6 },
};

export class Music {
  /** @param ac AudioContext  @param out the node to play into  @param noise 1 s of noise */
  constructor(ac, out, noise) {
    Object.assign(this, { ac, out, noise });
    this.id = null;
    this.timer = 0;
    this.speed = 1;
    this.echo = ac.createDelay(1);
    this.echoIn = ac.createGain();
    const back = ac.createGain();
    back.gain.value = 0.38;
    const tone = ac.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 2400;
    this.echoIn.connect(this.echo).connect(tone).connect(back).connect(this.echo);
    this.echoOut = ac.createGain();
    tone.connect(this.echoOut);
  }

  /** Change to song `id` (null = silence); the old one fades out. */
  play(id) {
    if (id === this.id) return;
    this.stop();
    const song = SONGS[id];
    if (!song) return;
    this.id = id;
    this.song = song;
    this.step = 0;
    this.speed = 1;
    this.bus = this.ac.createGain();
    this.bus.gain.setValueAtTime(0, this.ac.currentTime);
    this.bus.gain.linearRampToValueAtTime(1, this.ac.currentTime + 0.8);
    this.bus.connect(this.out);
    this.echoOut.disconnect();
    this.echoOut.connect(this.bus);
    this.echoIn.gain.value = song.echo;
    this.echo.delayTime.value = (60 / song.bpm) * 0.75;
    this.next = this.ac.currentTime + 0.08;
    this.timer = setInterval(() => this.run(), TICK);
    this.run();
  }

  stop() {
    clearInterval(this.timer);
    this.timer = 0;
    this.id = null;
    if (!this.bus) return;
    const { bus } = this;
    bus.gain.cancelScheduledValues(this.ac.currentTime);
    bus.gain.setTargetAtTime(0, this.ac.currentTime, 0.15);
    setTimeout(() => bus.disconnect(), 1200);
    this.bus = null;
  }

  /** The last lap: a little faster. */
  push() {
    this.speed = 1.06;
  }

  run() {
    if (this.ac.state !== 'running') return;
    const now = this.ac.currentTime;
    // After a pause (hidden tab) carry on from here instead of catching up.
    if (this.next < now) this.next = now + 0.05;
    while (this.next < now + AHEAD) {
      const s16 = 15 / (this.song.bpm * this.speed);
      const swing = this.step % 2 ? (this.song.swing || 0) * s16 : 0;
      this.schedule(this.step, this.next + swing, s16);
      this.next += s16;
      this.step++;
    }
  }

  schedule(step, t, s16) {
    const S = this.song;
    const bar = Math.floor(step / 16);
    const i = step % 16;
    const on = FORM[Math.floor(bar / 4) % FORM.length];
    const chord = S.chords[bar % S.chords.length];
    // A short fill leads into each new section.
    const fill = !S.calm && bar % 4 === 3 && i >= 12;
    const D = S.drums;
    if (on.drums) {
      if (D.kick[i] === 'x') this.kick(t);
      if (D.snare[i] !== '.' || (fill && i % 2 === 0)) this.hit(t, 1900, 0.7, 0.11, D.snare[i] === 'x' ? 0.17 : 0.07);
      if (D.hat[i] !== '.') this.hit(t, 8500, 1.2, D.hat[i] === 'x' ? 0.05 : 0.03, 0.055, 'highpass');
      if (D.perc && D.perc[i] !== '.') this.tom(t, D.perc[i] === 'x' ? 190 : 260, D.perc[i] === 'x' ? 0.13 : 0.07);
    }
    const line = (part, octave, vol, tone) => {
      const pats = S[part].pats;
      const pat = pats[bar % pats.length];
      const n = stepOf(pat, i);
      if (n === null || n === '-') return;
      let len = 1;
      while (i + len < 16 && pat[(i + len) % pat.length] === '-') len++;
      this.note(S[part].wave, hz(noteOf(S, chord + n) + octave), t, len * s16 * 0.92, vol, tone, part);
    };
    if (on.bass) line('bass', 0, 1.7, 720);
    if (on.arp && S.arp) line('arp', 24, 0.42, S.tone);
    if (on.lead && S.lead) line('lead', 24, 0.85, S.tone);
    if (on.pad && S.pad && i === 0) for (const k of [0, 2, 4]) this.note(S.pad.wave, hz(noteOf(S, chord + k) + 12), t, s16 * 15.5, 0.3, 900, 'pad');
  }

  note(wave, f, t, len, vol, tone, part) {
    const ac = this.ac;
    const V = VOICES[wave];
    const g = ac.createGain();
    const peak = V.vol * vol;
    const attack = part === 'pad' ? 0.25 : V.attack;
    const end = t + Math.max(attack + 0.02, V.ring ? V.release : len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    if (V.ring) g.gain.exponentialRampToValueAtTime(0.0008, end + V.release);
    else {
      g.gain.setValueAtTime(peak * 0.8, end);
      g.gain.exponentialRampToValueAtTime(0.0008, end + V.release);
    }
    const lp = ac.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = part === 'bass' ? 3 : 0.8;
    lp.frequency.setValueAtTime(part === 'bass' ? tone * 1.8 : tone, t);
    if (part === 'bass') lp.frequency.exponentialRampToValueAtTime(tone * 0.6, t + 0.16);
    lp.connect(g).connect(this.bus);
    if (part !== 'bass') g.connect(this.echoIn);
    const osc = (freq, level, detune = 0) => {
      const o = ac.createOscillator();
      o.type = V.type;
      o.frequency.value = freq;
      o.detune.value = detune;
      if (V.vibrato && len > 0.3) {
        const l = ac.createOscillator();
        l.frequency.value = V.vibrato;
        const lg = ac.createGain();
        lg.gain.value = freq * 0.006;
        l.connect(lg).connect(o.frequency);
        l.start(t + 0.15);
        l.stop(end + V.release);
      }
      if (level < 1) {
        const lg = ac.createGain();
        lg.gain.value = level;
        o.connect(lg).connect(lp);
      } else o.connect(lp);
      o.start(t);
      o.stop(end + V.release + 0.02);
    };
    osc(f, 1, V.detune ? -V.detune : 0);
    if (V.detune && part !== 'bass') osc(f, 0.8, V.detune);
    if (V.overtone) osc(f * V.overtone, 0.25);
  }

  kick(t) {
    const o = this.ac.createOscillator();
    o.frequency.setValueAtTime(135, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.11);
    const g = this.ac.createGain();
    g.gain.setValueAtTime(0.42, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    o.connect(g).connect(this.bus);
    o.start(t);
    o.stop(t + 0.22);
  }

  tom(t, f, vol) {
    const o = this.ac.createOscillator();
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.6, t + 0.09);
    const g = this.ac.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    o.connect(g).connect(this.bus);
    o.start(t);
    o.stop(t + 0.14);
  }

  /** Noise through a filter: snare or hi-hat. */
  hit(t, f, q, len, vol, type = 'bandpass') {
    const n = this.ac.createBufferSource();
    n.buffer = this.noise;
    const lp = this.ac.createBiquadFilter();
    lp.type = type;
    lp.frequency.value = f;
    lp.Q.value = q;
    const g = this.ac.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    n.connect(lp).connect(g).connect(this.bus);
    n.start(t, Math.random() * 0.6);
    n.stop(t + len + 0.02);
  }
}
