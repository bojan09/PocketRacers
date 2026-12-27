// The spoken voice, for children who can't read yet. Every clip sits in one
// file (see tools/voice.py): it is fetched once, and each clip is decoded the
// first time it is needed. Only one line is spoken at a time.

import { ANIMAL_WORDS, LINES, SAY, VEHICLE_WORDS } from '../data/voice.js';
import { CLIP_BYTES } from '../data/voicePack.js';

const PACK_URL = 'assets/voice/voice.bin';
const QUIET = 7; // seconds of silence before the voice chats again
const LATE = 1.5; // seconds after which a line no longer fits the moment

/** How much a line matters. */
export const CHAT = 0; // said only when it has been quiet for a while
export const SAID = 1; // waits for the line being spoken
export const NOW = 2; // cuts in

const STARTS = CLIP_BYTES.reduce((a, n) => (a.push(a[a.length - 1] + n), a), [0]);

/** Where the clip of a line is in the pack: [first byte, end]. */
export function clipOf(line) {
  const i = LINES.indexOf(line);
  return i < 0 ? null : [STARTS[i], STARTS[i + 1]];
}

/** The word for a vehicle: its own, or that of its kind. */
export const wordFor = (v) => VEHICLE_WORDS[v.id] || VEHICLE_WORDS[v.family] || null;
export const wordForAnimal = (id) => ANIMAL_WORDS[id.replace(/^island-/, '')] || null;

export class Voice {
  /** @param audio  the GameAudio it plays through */
  constructor(audio) {
    this.audio = audio;
    this.on = false;
    this.pack = null;
    this.clips = new Map(); // line -> decoded clip
    this.last = {}; // key -> the line said last, so it is not said twice in a row
    this.queued = null;
    this.now = null; // the clip being played
    this.until = 0; // when it ends (audio clock)
    this.said = null; // for tests: the line said last
  }

  /** Fetch the pack; safe to call repeatedly. */
  load() {
    this.pack ||= fetch(PACK_URL)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
      .catch(() => (this.pack = null));
    return this.pack;
  }

  async clip(line) {
    if (!this.clips.has(line)) {
      const at = clipOf(line);
      const pack = at && (await this.load());
      if (!pack) return null;
      this.clips.set(line, this.audio.ctx.decodeAudioData(pack.slice(...at)).catch(() => null));
    }
    return this.clips.get(line);
  }

  /** Say one of the lines of `key` (see SAY). */
  say(key, level = SAID) {
    const lines = SAY[key];
    const fresh = lines.length > 1 ? lines.filter((l) => l !== this.last[key]) : lines;
    const line = fresh[Math.floor(Math.random() * fresh.length)];
    this.last[key] = line;
    return this.speak(line, level);
  }

  /** Say one line. */
  speak(line, level = SAID) {
    const { ctx } = this.audio;
    if (!this.on || !line || !ctx) return false;
    const t = ctx.currentTime;
    if (level === CHAT && t < this.until + QUIET) return false;
    this.said = line;
    if (level === SAID && this.now && t < this.until) {
      this.queued = line;
      return true;
    }
    this.play(line);
    return true;
  }

  async play(line) {
    const { ctx } = this.audio;
    this.queued = null;
    this.stop();
    const asked = ctx.currentTime;
    const turn = (this.turn = (this.turn || 0) + 1);
    const buffer = await this.clip(line);
    if (!buffer || !this.on || turn !== this.turn || ctx.currentTime - asked > LATE) return;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(this.audio.voiceBus);
    src.start();
    this.now = src;
    this.until = ctx.currentTime + buffer.duration;
    this.audio.hush(true);
    src.onended = () => {
      if (this.now !== src) return;
      this.now = null;
      if (this.queued) this.play(this.queued);
      else this.audio.hush(false);
    };
  }

  stop() {
    const src = this.now;
    this.now = null;
    try {
      src?.stop();
    } catch {
      /* had not started */
    }
    this.audio.hush(false);
  }
}
