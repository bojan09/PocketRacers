// Game audio (Web Audio API). Everything is synthesised, except engines
// with recorded loops (assets/audio/engine/). Four levels feed the output:
//   music | engine | effects (with the ambience under them)  ->  master
// The context is created and resumed only after a user gesture, as mobile
// browsers require.

import { Gearbox, EngineSampler, ENGINE_PROFILES } from './engine.js';
import { voiceVariant } from './engineSynth.js';
import { Music } from './music.js';
import { Ambience } from './ambience.js';
import { Voice } from './voice.js';
import { WORLD_BY_ID } from '../data/worlds/index.js';

/** Horns by vehicle family: two notes, or a tune. */
const HORNS = {
  truck: { notes: [[196, 247]] },
  heavy: { notes: [[262, 330]] },
  bike: { notes: [[587, 740]], len: 0.16 },
  vintage: { notes: [[349, 349], [277, 277]], len: 0.2 },
  hyper: { notes: [[440, 659]], len: 0.3 },
  odd: { notes: [[523, 523], [659, 659], [784, 784], [659, 659]], len: 0.11 },
  car: { notes: [[392, 494]] },
};
const HORN_OF = { truck: 'truck', rig: 'truck', bus: 'truck', tractor: 'heavy', monster: 'heavy', pickup: 'heavy', offroad: 'heavy', bike: 'bike', city: 'bike', vintage: 'vintage', classic: 'vintage', race: 'hyper', hypercar: 'hyper', concept: 'hyper', experimental: 'hyper', oddball: 'odd' };
/**
 * Sirens: [seconds, from Hz, to Hz] glides, softened so that they can be heard
 * a hundred times a day. 'amber' vehicles beep instead.
 */
const SIRENS = {
  police: [[0.55, 520, 980], [0.55, 980, 520], [0.55, 520, 980], [0.55, 980, 520], [0.18, 620, 1050], [0.18, 620, 1050], [0.18, 620, 1050], [0.3, 1050, 620]],
  ambulance: [[0.42, 587, 587], [0.42, 440, 440], [0.42, 587, 587], [0.42, 440, 440], [0.42, 587, 587], [0.5, 440, 440]],
  fire: [[0.5, 392, 392], [0.5, 523, 523], [0.5, 392, 392], [0.5, 523, 523], [0.35, 392, 392], [0.6, 523, 523]],
};
const MENU_MUSIC = 0.8;
const PAUSED_MUSIC = 0.4;
/** The classic circuits borrow the songs and places that suit them. */
const CLASSIC_SONGS = { 'desert-canyon': 'western', 'snowy-peaks': 'alpine', 'night-city': 'neon', 'tropical-coast': 'island', 'candy-land': 'retro', 'dino-valley': 'volcano', 'moon-base': 'space', island: 'island' };
const CLASSIC_PLACES = { 'desert-canyon': 'wind', 'snowy-peaks': 'mountain', 'night-city': 'city', 'tropical-coast': 'beach', 'moon-base': 'space', island: 'beach' };

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.mix = { all: 0.7, music: 0.6, engine: 0.8, effects: 0.9, voice: 1 };
    this.duck = MENU_MUSIC;
    this.song = 'menu';
    this.place = null;
    this.ready = false;
    this.engineId = 'flat6';
    this.voice = new Voice(this);
  }

  /** Switch the engine sound (vehicle change). */
  setEngine(id, vehicleId = '') {
    this.engineId = ENGINE_PROFILES[id] ? id : 'flat6';
    this.vehicleId = vehicleId;
    this.profile = ENGINE_PROFILES[this.engineId];
    if (!this.ctx) return;
    this.postEngine();
    const P = this.profile;
    this.gearbox = new Gearbox(P);
    this.drive.curve = driveCurve(P.drive);
    this.sampler?.dispose();
    this.useSamples = false;
    this.sampler = new EngineSampler(this.ctx, this.engineBus, 'assets/audio/engine/');
    const sampler = this.sampler;
    sampler.load(this.engineId).then((ok) => {
      if (sampler === this.sampler) this.useSamples = ok;
    });
  }

  /** Call from a user gesture (tap). Safe to call repeatedly. */
  unlock() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!this.ctx) {
      try {
        this.ctx = new AC();
      } catch {
        return;
      }
      this.build();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    this.ready = true;
  }

  /** Tell the engine worklet which engine (and this vehicle's character). */
  postEngine() {
    this.engineNode?.port.postMessage({ profile: this.engineId, variant: voiceVariant(this.vehicleId) });
  }

  build() {
    const ac = this.ctx;
    // A limiter keeps a busy moment from clipping.
    const limit = ac.createDynamicsCompressor();
    limit.threshold.value = -8;
    limit.ratio.value = 8;
    limit.attack.value = 0.004;
    limit.connect(ac.destination);
    this.out = ac.createGain();
    this.out.connect(limit);
    for (const k of ['musicBus', 'engineBus', 'master', 'voiceBus']) {
      this[k] = ac.createGain();
      this[k].connect(this.out);
    }
    this.applyMix(0);

    // Modelled engine (engineSynth.js) in an AudioWorklet; until it has
    // loaded, or where worklets are missing, the simple synth below plays.
    this.engineNode = null;
    if (ac.audioWorklet && typeof AudioWorkletNode !== 'undefined') {
      ac.audioWorklet
        .addModule(new URL('./engineWorklet.js', import.meta.url))
        .then(() => {
          const node = new AudioWorkletNode(ac, 'pocket-engine', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [1] });
          node.connect(this.engineBus);
          this.engineNode = node;
          this.engineParams = ['rpm', 'throttle', 'gain', 'rpmFrac'].reduce((o, k) => ((o[k] = node.parameters.get(k)), o), {});
          this.postEngine();
        })
        .catch(() => {});
    }

    // Reversing beeper for big vehicles.
    this.beeper = ac.createOscillator();
    this.beeper.type = 'square';
    this.beeper.frequency.value = 1050;
    this.beepGain = ac.createGain();
    this.beepGain.gain.value = 0;
    const beepTone = ac.createBiquadFilter();
    beepTone.type = 'lowpass';
    beepTone.frequency.value = 2500;
    this.beeper.connect(beepTone).connect(this.beepGain).connect(this.master);
    this.beeper.start();

    // Synthesised engine (fallback): firing-rate sawtooth, half-rate square
    // and sub sine, soft-clipped for grit, through an RPM-tracking low-pass.
    this.engineGain = ac.createGain();
    this.engineGain.gain.value = 0;
    this.engineFilter = ac.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 700;
    this.engineFilter.Q.value = 2.2;
    const drive = ac.createWaveShaper();
    this.drive = drive;
    const mixIn = ac.createGain();
    mixIn.gain.value = 0.6;
    this.osc1 = ac.createOscillator();
    this.osc1.type = 'sawtooth';
    this.osc2 = ac.createOscillator();
    this.osc2.type = 'square';
    this.osc3 = ac.createOscillator();
    this.osc3.type = 'sine';
    const g2 = ac.createGain();
    g2.gain.value = 0.4;
    const g3 = ac.createGain();
    g3.gain.value = 0.8;
    this.osc1.connect(mixIn);
    this.osc2.connect(g2).connect(mixIn);
    this.osc3.connect(g3).connect(mixIn);
    mixIn.connect(drive).connect(this.engineFilter).connect(this.engineGain).connect(this.engineBus);
    for (const o of [this.osc1, this.osc2, this.osc3]) o.start();

    // Turbo whistle (diesel trucks).
    this.whistle = ac.createOscillator();
    this.whistle.type = 'sine';
    this.whistleGain = ac.createGain();
    this.whistleGain.gain.value = 0;
    this.whistle.connect(this.whistleGain).connect(this.engineBus);
    this.whistle.start();
    this.lastThrottle = 0;

    // Shared noise source for nitro hiss, tyre scrub and impacts.
    const len = ac.sampleRate;
    this.noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    this.nitroGain = this.loopNoise('bandpass', 1800, 0.8);
    this.skidGain = this.loopNoise('bandpass', 900, 3);
    this.scrapeGain = this.loopNoise('highpass', 3000, 1);
    // Tyres squeal above the scrub when a drift is held.
    this.squeal = ac.createOscillator();
    this.squeal.type = 'sawtooth';
    this.squealGain = ac.createGain();
    this.squealGain.gain.value = 0;
    const sq = ac.createBiquadFilter();
    sq.type = 'bandpass';
    sq.frequency.value = 1300;
    sq.Q.value = 6;
    this.squeal.connect(sq).connect(this.squealGain).connect(this.master);
    this.squeal.start();
    this.windGain = this.loopNoise('bandpass', 700, 0.5);

    this.music = new Music(ac, this.musicBus, this.noiseBuf);
    this.ambience = new Ambience(ac, this.master, this.noiseBuf);
    this.setEngine(this.engineId);
    this.playScene();
  }

  loopNoise(type, freq, q) {
    const ac = this.ctx;
    const src = ac.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = ac.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ac.createGain();
    g.gain.value = 0;
    src.connect(f).connect(g).connect(this.master);
    src.start();
    return g;
  }

  /** Everything else steps back while the voice speaks. */
  hush(on) {
    if (this.hushed === on) return;
    this.hushed = on;
    if (this.ctx) this.applyMix(on ? 0.05 : 0.25);
  }

  /** Volumes from 0 to 1: { all, music, engine, effects, voice }. */
  setMix(mix) {
    this.mix = mix;
    if (this.ctx) this.applyMix(0.05);
  }

  applyMix(ease) {
    const { all, music, engine, effects, voice } = this.mix;
    const back = this.hushed ? 0.4 : 1;
    const set = (node, v) => (ease ? node.gain.setTargetAtTime(v, this.ctx.currentTime, ease) : (node.gain.value = v));
    set(this.out, all);
    // Levels chosen so the engine sits over the music at the defaults.
    set(this.musicBus, music * this.duck * 0.9 * back);
    set(this.engineBus, engine * 1.25 * back);
    set(this.master, effects * 1.1 * (0.5 + 0.5 * back));
    set(this.voiceBus, voice * 2.4);
  }

  /**
   * What is going on: 'menu', 'race' (with a track definition, or the id of
   * an open world) or 'results'. Picks the music and the ambience.
   */
  scene(name, place = null, song = null) {
    if (name === 'race') {
      const w = place.world && WORLD_BY_ID[place.world];
      this.song = song || (w ? w.music : CLASSIC_SONGS[place.id] || 'drive');
      this.place = w ? w.ambience : CLASSIC_PLACES[place.id] || 'country';
    } else if (name === 'menu' || name === 'sleep') {
      this.song = name === 'sleep' ? 'lullaby' : 'menu';
      this.place = null;
      if (this.ctx) this.quiet();
    }
    this.duck = name === 'race' ? 1 : name === 'results' ? 0.55 : MENU_MUSIC;
    this.playScene();
  }

  playScene() {
    if (!this.ctx) return;
    this.applyMix(0.3);
    this.music.play(this.mix.music > 0 || this.mix.all > 0 ? this.song : null);
    this.ambience.play(this.place);
  }

  /** Back to driving after a pause. */
  resume() {
    this.duck = 1;
    if (this.ctx) this.applyMix(0.2);
  }

  /** The app came back to the front. */
  wake() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  suspend() {
    if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
  }

  /** Turbo blow-off hiss plus a few exhaust crackles. */
  liftOff() {
    const now = this.ctx.currentTime;
    if (this.lastLift && now - this.lastLift < 0.8) return;
    this.lastLift = now;
    this.whoosh(2400, 900, 0.35, 0.09);
    if (!this.profile.crackle) return;
    for (let i = 0; i < 4; i++) {
      const t = now + 0.08 + i * 0.07 + Math.random() * 0.05;
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 900;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.16, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      n.connect(f).connect(g).connect(this.master);
      n.start(t, Math.random() * 0.5);
      n.stop(t + 0.06);
    }
  }

  /** Pause: continuous sounds stop and the music drops back. */
  quiet() {
    this.duck = PAUSED_MUSIC;
    if (!this.ctx) return;
    this.applyMix(0.15);
    this.sampler?.silence();
    const t = this.ctx.currentTime;
    for (const g of [this.engineGain, this.nitroGain, this.skidGain, this.scrapeGain, this.whistleGain, this.beepGain, this.squealGain, this.windGain]) g.gain.setTargetAtTime(0, t, 0.05);
    this.engineParams?.gain.setTargetAtTime(0, t, 0.05);
  }

  /** Per-frame update from the player state. */
  update(player, maxSpeed, throttle, dt = 1 / 60) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const sp = Math.abs(player.speed) / maxSpeed;
    const thr = player.nitro ? 1 : throttle;
    const gb = this.gearbox.update(Math.min(dt, 0.1), sp, thr, player.airborne);
    const rpm = gb.rpm;
    const rpmFrac = (rpm - this.gearbox.idle) / (this.gearbox.redline - this.gearbox.idle);
    // Upshift: a brief torque cut you can hear.
    const dip = gb.shifted === 1 && thr > 0.5 ? 0.45 : 1;
    const P = this.profile;
    // Lifting off at high revs: turbo blow-off and a few exhaust pops.
    if (this.lastThrottle > 0.6 && thr < 0.2 && rpmFrac > 0.55) this.liftOff();
    this.lastThrottle = thr;
    // Trucks hiss their air brakes when coming to a stop.
    if (P.airBrake && this.wasBraking && !player.braking && sp < 0.15) this.whoosh(5000, 3000, 0.5, 0.12);
    this.wasBraking = player.braking;
    this.whistleGain.gain.setTargetAtTime(P.whistle ? 0.012 + 0.03 * rpmFrac * thr : 0, t, 0.1);
    if (P.whistle) this.whistle.frequency.setTargetAtTime(1800 + rpmFrac * 2600, t, 0.15);

    // Reversing: big vehicles beep (half a second on, half off).
    const reversing = P.reverseBeep && player.speed < -60;
    this.beepGain.gain.setTargetAtTime(reversing && t % 1 < 0.5 ? 0.05 : 0, t, 0.01);

    const E = this.engineParams;
    if (this.useSamples) {
      this.sampler.update(rpm, thr, 0.55 * dip);
      this.engineGain.gain.setTargetAtTime(0, t, 0.05);
      E?.gain.setTargetAtTime(0, t, 0.05);
    } else if (E) {
      E.rpm.setTargetAtTime(rpm, t, 0.02);
      E.throttle.setTargetAtTime(thr, t, 0.04);
      E.rpmFrac.setTargetAtTime(Math.max(0, Math.min(1, rpmFrac)), t, 0.02);
      const gain = 0.6 * (0.85 + 0.15 * thr);
      if (dip < 1) {
        E.gain.setValueAtTime(gain * dip, t);
        E.gain.setTargetAtTime(gain, t + 0.08, 0.05);
      } else E.gain.setTargetAtTime(gain, t, 0.04);
      this.engineGain.gain.setTargetAtTime(0, t, 0.05);
    } else {
      const f = (rpm / 60) * (P.cyl / 2); // firings per second
      this.osc1.frequency.setTargetAtTime(f, t, 0.025);
      this.osc2.frequency.setTargetAtTime(f * P.lope + 0.7, t, 0.025);
      this.osc3.frequency.setTargetAtTime(f * 0.5, t, 0.025);
      this.engineFilter.frequency.setTargetAtTime(P.filter[0] + rpm * P.filter[1] + thr * P.filter[2], t, 0.04);
      const gain = (0.07 + thr * 0.07 + rpmFrac * 0.04) * dip * P.gain;
      if (dip < 1) {
        this.engineGain.gain.setValueAtTime(gain, t);
        this.engineGain.gain.setTargetAtTime(gain / dip, t + 0.08, 0.05);
      } else {
        this.engineGain.gain.setTargetAtTime(gain, t, 0.04);
      }
    }
    this.nitroGain.gain.setTargetAtTime(player.nitro ? 0.22 : 0, t, 0.06);
    const drift = Math.abs(player.driftAngle || 0);
    this.skidGain.gain.setTargetAtTime(player.sliding ? 0.18 : 0, t, 0.05);
    this.squealGain.gain.setTargetAtTime(player.sliding && !player.offroad ? 0.03 + drift * 0.12 : 0, t, 0.05);
    this.squeal.frequency.setTargetAtTime(560 + sp * 260 + drift * 200, t, 0.08);
    // Air rushing past, felt mostly near top speed.
    this.windGain.gain.setTargetAtTime(Math.max(0, sp - 0.45) * 0.16 + (player.airborne ? 0.05 : 0), t, 0.15);
    this.scrapeGain.gain.setTargetAtTime(player.scraping ? 0.12 : 0, t, 0.04);
  }

  onEvent(e) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    switch (e.type) {
      case 'hit':
      case 'bump':
        return this.thump(Math.max(0.25, Math.min(1, e.strength)));
      case 'countdown':
        return e.n > 0 ? this.beep(440, 0.16, 0.12) : this.beep(880, 0.5, 0.14);
      case 'lap':
        return this.chime(e.best);
      case 'finalLap':
        this.music.push();
        return this.chime(true);
      case 'land':
        return this.thump(0.25 + e.strength * 0.6);
      case 'takeoff':
        return this.whoosh(300, 1400, 0.35, 0.18);
      case 'boost':
        return this.boost();
      case 'super':
        return this.superBoost();
      case 'superReady':
      case 'flagStart':
        return this.chime(true);
      case 'animal':
        return this.ui(e.first ? 'buy' : 'open');
      case 'gate':
        return this.blip(1046, 1);
      case 'checkpoint':
        this.blip(784, 1);
        return this.blip(1046, 3);
      case 'tick':
        return this.beep(990, 0.06, 0.09);
      case 'goal':
        return this.ui('buy');
      case 'shield':
        return e.up ? this.ui('open') : this.ui('nope');
      case 'racerOut':
        return this.ui('nope');
      case 'splash':
        return this.whoosh(900, 2600, 0.5, 0.3);
      case 'hazard':
      case 'patch':
        return this.whoosh(700, 350, 0.3, 0.16);
      case 'shortcut':
        return this.ui('open');
      case 'flagFinish':
        return this.fanfare(4 - e.stars);
      case 'flagLost':
        return this.ui('nope');
      case 'eliminated':
        return this.ui('lose');
      case 'finish':
        return e.challenge ? this.ui('done') : e.place <= 3 ? this.fanfare(e.place) : this.ui('done');
      case 'job':
        return this.job(e);
      case 'takedown':
        return this.crash(e.racer);
      case 'score':
        return this.scoreSound(e);
    }
  }

  scoreSound(e) {
    if (e.kind === 'takedown' || e.kind === 'smashup') return; // crash() has it
    if (e.kind === 'star') this.blip(1320, e.combo);
    else if (e.kind === 'nearMiss') this.whoosh(500, 2600, 0.4, 0.3);
    else if (e.kind === 'smash') this.clack();
    else if (e.kind === 'prop') {
      this.thump(0.5);
      this.clack();
    } else if (e.kind === 'trick') this.comboDing(Math.max(3, e.combo + 2));
    if (e.kind === 'jump' || e.kind === 'drift' || (e.combo >= 3 && e.kind !== 'trick')) this.comboDing(e.combo);
  }

  /** A car wrecked: impact, tearing metal and glass; deeper for a rival. */
  crash(big) {
    const ac = this.ctx;
    const t = ac.currentTime;
    this.thump(big ? 1.5 : 1);
    this.whoosh(big ? 1300 : 1800, 240, big ? 0.7 : 0.4, big ? 0.5 : 0.35);
    // Glass: a scatter of short high rings.
    for (let i = 0; i < (big ? 10 : 5); i++) {
      const at = t + 0.03 + Math.random() * 0.4;
      const o = ac.createOscillator();
      o.type = 'triangle';
      o.frequency.value = 2200 + Math.random() * 3800;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.05, at);
      g.gain.exponentialRampToValueAtTime(0.0005, at + 0.09 + Math.random() * 0.1);
      o.connect(g).connect(this.master);
      o.start(at);
      o.stop(at + 0.22);
    }
    if (!big) return;
    // Slow motion: the low end sags with it.
    const o = ac.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(88, t);
    o.frequency.exponentialRampToValueAtTime(31, t + 0.9);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.42, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 1.02);
  }

  /** A plain tone: countdown and last-seconds ticks. */
  beep(freq, len, vol) {
    const ac = this.ctx;
    const t = ac.currentTime;
    const o = ac.createOscillator();
    o.type = 'square';
    o.frequency.value = freq;
    const f = ac.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = freq * 3;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.setValueAtTime(vol, t + len * 0.6);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(f).connect(g).connect(this.master);
    o.start(t);
    o.stop(t + len + 0.02);
  }

  /** Victory fanfare: ta-ta-ta-taaa (shorter for 2nd and 3rd). */
  fanfare(place = 1) {
    const ac = this.ctx;
    const notes =
      place === 1
        ? [
            [523, 0, 0.12],
            [523, 0.14, 0.12],
            [523, 0.28, 0.12],
            [659, 0.42, 0.22],
            [784, 0.66, 0.6],
          ]
        : [
            [523, 0, 0.14],
            [659, 0.16, 0.14],
            [784, 0.32, 0.45],
          ];
    for (const [freq, at, len] of notes) {
      for (const [type, mult, vol] of [
        ['square', 1, 0.05],
        ['triangle', 2, 0.07],
      ]) {
        const t = ac.currentTime + at;
        const o = ac.createOscillator();
        o.type = type;
        o.frequency.value = freq * mult;
        const g = ac.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
        g.gain.setValueAtTime(vol, t + len * 0.7);
        g.gain.exponentialRampToValueAtTime(0.001, t + len);
        o.connect(g).connect(this.master);
        o.start(t);
        o.stop(t + len + 0.02);
      }
    }
  }

  /** A firework bursting: crackly pop. */
  pop() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ac = this.ctx;
    const t = ac.currentTime;
    const n = ac.createBufferSource();
    n.buffer = this.noiseBuf;
    const f = ac.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 900 + Math.random() * 900;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.35, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    n.connect(f).connect(g).connect(this.master);
    n.start(t);
    n.stop(t + 0.52);
  }

  /** A siren, once through; does nothing while one is still going. */
  siren(kind) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ac = this.ctx;
    if (ac.currentTime < (this.sirenEnd || 0)) return;
    if (!SIRENS[kind]) {
      // Beep, beep, beep: something big is moving.
      for (let i = 0; i < 4; i++) setTimeout(() => this.beep(880, 0.22, 0.07), i * 420);
      this.sirenEnd = ac.currentTime + 1.8;
      return;
    }
    const out = ac.createGain();
    const soft = ac.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = 1900;
    soft.connect(out).connect(this.master);
    const reeds = [1, 1.006].map((k) => {
      const o = ac.createOscillator();
      o.type = 'sawtooth';
      o.connect(soft);
      return [o, k];
    });
    const start = ac.currentTime + 0.02;
    let t = start;
    for (const [len, from, to] of SIRENS[kind]) {
      for (const [o, k] of reeds) {
        o.frequency.setValueAtTime(from * k, t);
        if (to !== from) o.frequency.linearRampToValueAtTime(to * k, t + len);
      }
      t += len;
    }
    out.gain.setValueAtTime(0.0001, start);
    out.gain.exponentialRampToValueAtTime(0.055, start + 0.06);
    out.gain.setValueAtTime(0.055, t - 0.25);
    out.gain.exponentialRampToValueAtTime(0.0005, t);
    for (const [o] of reeds) {
      o.start(start);
      o.stop(t + 0.02);
    }
    this.sirenEnd = t;
  }

  /** Mud lands on a car. */
  splat() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    this.thump(0.8);
    this.whoosh(700, 240, 0.35, 0.5);
    setTimeout(() => this.whoosh(500, 200, 0.25, 0.35), 130);
  }

  /** A wet sponge: called as often as one likes, sounds a few times a second. */
  rub() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    if (t < (this.rubbedAt || 0)) return;
    this.rubbedAt = t + 0.13;
    this.rubs = (this.rubs || 0) + 1;
    this.whoosh(this.rubs % 2 ? 1500 : 2100, this.rubs % 2 ? 2300 : 1300, 0.16, 0.16);
    // Now and then the paint squeaks.
    if (this.rubs % 9 === 0) this.blip(1250, 1 + (this.rubs % 5));
  }

  /** Water over the whole car. */
  rinse() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    this.whoosh(3200, 1700, 1.2, 0.4);
    setTimeout(() => this.whoosh(2600, 1500, 0.7, 0.3), 350);
  }

  /** Something done at a rescue: water, a hug, the winch, the bucket. */
  job(e) {
    const step = Math.round((1 - (e.left ?? 1)) * 8);
    if (e.at === 'ok' || e.at === 'fixed') return this.ui('buy');
    if (e.at !== 'press') return undefined;
    if (e.job === 'fire') return this.whoosh(2600, 1500, 0.5, 0.3);
    if (e.job === 'care') return this.blip(660, step + 1);
    if (e.job === 'tow') return this.beep(300 + step * 40, 0.09, 0.09);
    this.whoosh(500, 180, 0.35, 0.35);
    return this.thump(0.7);
  }

  /** Car horn: two detuned reeds per note, different for each family. */
  honk(car) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    if (car.siren) {
      this.siren(car.siren);
      return;
    }
    const ac = this.ctx;
    const horn = HORNS[HORN_OF[car.family] || 'car'];
    const len = horn.len || 0.42;
    horn.notes.forEach((pitch, i) => {
      const t = ac.currentTime + i * len;
      const f = ac.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 2400;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.11, t + 0.02);
      g.gain.setValueAtTime(0.11, t + len * 0.75);
      g.gain.exponentialRampToValueAtTime(0.001, t + len);
      f.connect(g).connect(this.master);
      pitch.forEach((freq, k) => {
        const o = ac.createOscillator();
        o.type = 'square';
        o.frequency.value = freq * (k ? 1.004 : 1);
        o.connect(f);
        o.start(t);
        o.stop(t + len + 0.03);
      });
    });
  }

  /** Bright two-note pickup, a little higher with each combo step. */
  blip(freq, combo = 1) {
    const ac = this.ctx;
    const k = Math.pow(2, Math.min(combo - 1, 6) / 12);
    [freq * k, freq * k * 1.335].forEach((f, i) => {
      const t = ac.currentTime + i * 0.06;
      const o = ac.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.18, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      o.connect(g).connect(this.master);
      o.start(t);
      o.stop(t + 0.25);
    });
  }

  /** Filtered-noise sweep (near misses, take-offs). */
  whoosh(f0, f1, dur, vol) {
    const ac = this.ctx;
    const t = ac.currentTime;
    const n = ac.createBufferSource();
    n.buffer = this.noiseBuf;
    const f = ac.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 2.5;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.6);
    f.frequency.exponentialRampToValueAtTime(f0 * 0.8, t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.4);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    n.connect(f).connect(g).connect(this.master);
    n.start(t);
    n.stop(t + dur + 0.02);
  }

  boost() {
    const ac = this.ctx;
    const t = ac.currentTime;
    const o = ac.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(180, t);
    o.frequency.exponentialRampToValueAtTime(900, t + 0.35);
    const f = ac.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 2200;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.12, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    o.connect(f).connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 0.5);
    this.whoosh(600, 3000, 0.45, 0.2);
  }

  /** Super Nitro: deep boom, a rising sweep and a bright major chord. */
  superBoost() {
    const ac = this.ctx;
    const t = ac.currentTime;
    this.thump(1);
    const o = ac.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(90, t);
    o.frequency.exponentialRampToValueAtTime(1400, t + 0.7);
    const f = ac.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 2600;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.1);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.85);
    o.connect(f).connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 0.9);
    this.whoosh(500, 4000, 0.8, 0.25);
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const tt = t + 0.15 + i * 0.06;
      const n = ac.createOscillator();
      n.type = 'triangle';
      n.frequency.value = freq;
      const ng = ac.createGain();
      ng.gain.setValueAtTime(0.0001, tt);
      ng.gain.exponentialRampToValueAtTime(0.12, tt + 0.02);
      ng.gain.exponentialRampToValueAtTime(0.001, tt + 0.6);
      n.connect(ng).connect(this.master);
      n.start(tt);
      n.stop(tt + 0.65);
    });
  }

  /** Plastic cone knock: short bright click + low thud. */
  clack() {
    const ac = this.ctx;
    const t = ac.currentTime;
    const o = ac.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(420, t);
    o.frequency.exponentialRampToValueAtTime(160, t + 0.08);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 0.13);
    this.thump(0.3);
  }

  /** Rising arpeggio that climbs with the combo level. */
  comboDing(combo) {
    const ac = this.ctx;
    const base = 523.25 * Math.pow(2, Math.min(combo - 1, 4) * (2 / 12));
    [1, 1.26, 1.5].forEach((m, i) => {
      const t = ac.currentTime + 0.05 + i * 0.07;
      const o = ac.createOscillator();
      o.type = 'triangle';
      o.frequency.value = base * m;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.14, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      o.connect(g).connect(this.master);
      o.start(t);
      o.stop(t + 0.32);
    });
  }

  thump(strength) {
    const ac = this.ctx;
    const t = ac.currentTime;
    const o = ac.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.2);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.5 * strength, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 0.26);
    const n = ac.createBufferSource();
    n.buffer = this.noiseBuf;
    const ng = ac.createGain();
    ng.gain.setValueAtTime(0.25 * strength, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    n.connect(ng).connect(this.master);
    n.start(t);
    n.stop(t + 0.16);
  }

  chime(best) {
    const ac = this.ctx;
    const notes = best ? [660, 880, 1320] : [660, 880];
    notes.forEach((freq, i) => {
      const t = ac.currentTime + i * 0.1;
      const o = ac.createOscillator();
      o.type = 'triangle';
      o.frequency.value = freq;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.2, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      o.connect(g).connect(this.master);
      o.start(t);
      o.stop(t + 0.4);
    });
  }

  /**
   * Menu sounds that carry meaning without reading: 'back', 'nope' (locked
   * or too expensive), 'buy' (unlock or upgrade), 'open', 'badge', 'reward'
   * (level or vehicle won) and how a run ended: 'win', 'done', 'lose'.
   */
  ui(kind) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const SOUNDS = {
      back: { type: 'triangle', notes: [700, 470], step: 0.07, len: 0.1, vol: 0.12 },
      nope: { type: 'square', notes: [220, 165], step: 0.14, len: 0.13, vol: 0.06 },
      buy: { type: 'triangle', notes: [523, 659, 784, 1047, 1319], step: 0.065, len: 0.25, vol: 0.14 },
      random: { type: 'square', notes: [392, 587, 440, 740, 988], step: 0.05, len: 0.07, vol: 0.045 },
      open: { type: 'triangle', notes: [520, 780], step: 0.06, len: 0.1, vol: 0.12 },
      badge: { type: 'triangle', notes: [784, 988, 1175, 1568], step: 0.075, len: 0.28, vol: 0.13 },
      reward: { type: 'square', notes: [392, 523, 659, 784, 659, 784, 1047], step: 0.09, len: 0.24, vol: 0.055 },
      win: { type: 'square', notes: [523, 659, 784, 1047], step: 0.12, len: 0.32, vol: 0.055 },
      done: { type: 'triangle', notes: [523, 659, 523], step: 0.12, len: 0.24, vol: 0.12 },
      lose: { type: 'triangle', notes: [440, 370, 311, 233], step: 0.15, len: 0.28, vol: 0.13 },
    };
    const sd = SOUNDS[kind];
    if (!sd) return this.click();
    const ac = this.ctx;
    sd.notes.forEach((freq, i) => {
      const t = ac.currentTime + i * sd.step;
      const o = ac.createOscillator();
      o.type = sd.type;
      o.frequency.value = freq;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(sd.vol, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + sd.len);
      o.connect(g).connect(this.master);
      o.start(t);
      o.stop(t + sd.len + 0.02);
    });
  }

  click() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const ac = this.ctx;
    const t = ac.currentTime;
    const o = ac.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(900, t);
    o.frequency.exponentialRampToValueAtTime(500, t + 0.06);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 0.09);
  }
}

function driveCurve(amount) {
  const curve = new Float32Array(1024);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * amount);
  }
  return curve;
}
