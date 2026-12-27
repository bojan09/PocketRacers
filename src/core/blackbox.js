// The game's black box: how smoothly the last drives ran, and anything that
// went wrong. It stays on this device (Settings shows it, and only the
// player can share it) and is kept apart from the saves.

const KEY = 'pocketracers-log';
const OPEN = 'pocketracers-log-open';
const RUNS = 40;
const ERRORS = 30;
const HITCH = 50; // ms: a frame long enough to feel
const BUCKETS = 251; // one per millisecond, the last for everything longer
const BEAT = 5; // seconds of driving between "still running" marks
const SHORT = 5; // seconds: shorter drives say nothing
const SETTLE = 3; // frames after a start or a pause that don't count
const OTHER_TAB = 12000; // ms: a mark this fresh from another tab is still alive

/** Frame times of one drive as a histogram, so nothing grows while driving. */
export class FrameStats {
  constructor() {
    this.hist = new Uint32Array(BUCKETS);
    this.n = 0;
    this.ms = 0;
    this.work = 0;
    this.hitches = 0;
    this.longest = 0;
  }

  /** @param ms time since the last frame  @param work the game's own share of it */
  add(ms, work = 0) {
    this.hist[Math.min(BUCKETS - 1, Math.round(ms))]++;
    this.n++;
    this.ms += ms;
    this.work += work;
    if (ms > HITCH) this.hitches++;
    if (ms > this.longest) this.longest = ms;
  }

  get fps() {
    return this.ms ? (this.n * 1000) / this.ms : 0;
  }

  /** Frame rate over the slowest 1% of frames. */
  get low() {
    let left = Math.max(1, Math.round(this.n / 100));
    const of = left;
    let ms = 0;
    for (let i = BUCKETS - 1; i >= 0 && left; i--) {
      const k = Math.min(left, this.hist[i]);
      ms += k * i;
      left -= k;
    }
    return ms ? (of * 1000) / ms : 0;
  }

  summary() {
    return {
      s: Math.round(this.ms / 1000),
      fps: Math.round(this.fps),
      low: Math.round(this.low),
      hitches: this.hitches,
      longest: Math.round(this.longest),
      work: Math.round((this.work / Math.max(1, this.n)) * 10) / 10,
    };
  }
}

const text = (v, max = 60) => (typeof v === 'string' ? v.slice(0, max) : '');
const num = (v) => (Number.isFinite(v) ? v : 0);

function cleanRun(r) {
  if (!r || typeof r !== 'object' || !text(r.where)) return null;
  const out = { t: num(r.t), where: text(r.where), mode: text(r.mode), car: text(r.car), q: text(r.q), v: text(r.v) };
  for (const k of ['s', 'fps', 'low', 'hitches', 'longest', 'work']) out[k] = num(r[k]);
  if (r.crash === true) out.crash = true;
  if (r.loading === true) out.loading = true;
  return out;
}

function cleanError(e) {
  if (!e || typeof e !== 'object' || !text(e.msg)) return null;
  return { t: num(e.t), n: Math.max(1, num(e.n)), msg: text(e.msg, 300), at: text(e.at, 400), where: text(e.where), v: text(e.v) };
}

const list = (raw, clean, max) => (Array.isArray(raw) ? raw.map(clean).filter(Boolean).slice(0, max) : []);

export class BlackBox {
  /**
   * @param storage  localStorage, or null when it is blocked
   * @param o.tab    id of this tab, the same after a reload
   */
  constructor(storage, { now = Date.now, tab = '' } = {}) {
    Object.assign(this, { storage, now, tab });
    this.version = '';
    this.load();
    this.run = null; // the drive being recorded
    this.live = false;
  }

  read(key) {
    try {
      return JSON.parse(this.storage?.getItem(key) || 'null');
    } catch {
      return null;
    }
  }

  write(key, value) {
    try {
      if (value === null) this.storage?.removeItem(key);
      else this.storage?.setItem(key, JSON.stringify(value));
    } catch {
      /* full or blocked: the log is only kept until the game closes */
    }
  }

  load() {
    const raw = this.read(KEY) || {};
    this.runs = list(raw.runs, cleanRun, RUNS); // newest first
    this.errors = list(raw.errors, cleanError, ERRORS);
    this.speed = raw.speed && typeof raw.speed === 'object' ? { t: num(raw.speed.t), text: text(raw.speed.text, 120) } : null;
    // A drive that was never closed: the browser killed the game under it.
    const open = this.read(OPEN);
    const lost = cleanRun(open);
    if (!lost) return;
    if (open.tab !== this.tab && this.now() - num(open.beat) < OTHER_TAB) return;
    this.runs.unshift({ ...lost, crash: true });
    this.runs.length = Math.min(this.runs.length, RUNS);
    this.write(OPEN, null);
    this.save();
  }

  save() {
    this.write(KEY, { v: 1, runs: this.runs, errors: this.errors, speed: this.speed });
  }

  /** A new drive is being loaded. @param info {where, mode, car, q} */
  start(info) {
    this.stop();
    this.run = { t: this.now(), v: this.version, ...info };
    this.stats = new FrameStats();
    this.kept = false;
    this.live = true;
    this.mark(true);
  }

  /** The wheels are turning: after loading, or after a pause. */
  go(info) {
    if (!this.run) return;
    Object.assign(this.run, info);
    this.live = true;
    this.skip = SETTLE;
    this.beat = 0;
    this.mark();
  }

  mark(loading = false) {
    this.write(OPEN, { ...this.run, ...this.stats.summary(), loading, beat: this.now(), tab: this.tab });
  }

  frame(ms, work) {
    if (!this.live) return;
    if (this.skip > 0) {
      this.skip--;
      return;
    }
    this.stats.add(ms, work);
    this.beat += ms / 1000;
    if (this.beat >= BEAT) {
      this.beat = 0;
      this.mark();
    }
  }

  /** The graphics level changed on its own while driving. */
  quality(level) {
    if (this.run && !this.run.q.endsWith(level)) this.run.q = `${this.run.q} > ${level}`.slice(-60);
  }

  /** Paused, finished or put away: write down what there is so far. */
  hold() {
    if (!this.live) return;
    this.live = false;
    this.write(OPEN, null);
    const sum = this.stats.summary();
    if (sum.s < SHORT) return;
    Object.assign(this.run, sum);
    if (!this.kept) {
      this.kept = true;
      this.runs.unshift(this.run);
      this.runs.length = Math.min(this.runs.length, RUNS);
    }
    this.save();
  }

  stop() {
    this.hold();
    this.run = null;
  }

  /** Something broke. The same problem is counted, not repeated. */
  error(msg, at = '') {
    msg = String(msg || 'Unknown error').slice(0, 300);
    at = String(at || '')
      .replace(/https?:\/\/[^/\s)]+\//g, '')
      .slice(0, 400);
    const where = this.run?.where || '';
    const same = this.errors.find((e) => e.msg === msg && e.at === at);
    if (same) {
      this.errors.splice(this.errors.indexOf(same), 1);
      this.errors.unshift(Object.assign(same, { n: same.n + 1, t: this.now(), where }));
      // An error in every frame must not write to the device every frame.
      if (same.n > 5 && same.n % 100) return;
    } else {
      this.errors.unshift({ t: this.now(), n: 1, msg, at, where, v: this.version });
      this.errors.length = Math.min(this.errors.length, ERRORS);
    }
    this.save();
  }

  speedCheck(textResult) {
    this.speed = { t: this.now(), text: textResult };
    this.save();
  }

  clear() {
    this.runs = [];
    this.errors = [];
    this.speed = null;
    this.kept = false;
    this.save();
  }

  /** Averages over recent drives, or null when nothing has been recorded. */
  overview(n = 10) {
    const runs = this.runs.filter((r) => r.s >= SHORT).slice(0, n);
    const s = runs.reduce((a, r) => a + r.s, 0);
    if (!s) return null;
    const mean = (k) => runs.reduce((a, r) => a + r[k] * r.s, 0) / s;
    return { runs: runs.length, fps: Math.round(mean('fps')), low: Math.round(mean('low')), crashes: this.runs.filter((r) => r.crash).length, errors: this.errors.length };
  }

  /** Everything as plain text, to send to whoever looks after the game. */
  report(device = {}) {
    const at = (t) => (t ? new Date(t).toISOString().slice(0, 16).replace('T', ' ') : '?');
    const lines = ['Pocket Racers performance report', `Made ${at(this.now())} UTC`, ''];
    for (const [k, v] of Object.entries(device)) if (v) lines.push(`${k}: ${v}`);
    if (this.speed) lines.push(`Speed check: ${this.speed.text} (${at(this.speed.t)})`);
    lines.push('', `Drives (${this.runs.length}, newest first)`);
    for (const r of this.runs) {
      const how = r.crash ? `STOPPED UNEXPECTEDLY${r.loading ? ' WHILE LOADING' : ''} · ` : '';
      lines.push(`${at(r.t)} · ${r.where} · ${r.mode} · ${r.car} · ${r.q} · ${how}${r.s} s · ${r.fps} fps · slowest 1% ${r.low} fps · ${r.hitches} hitches · longest ${r.longest} ms · game ${r.work} ms/frame`);
    }
    if (!this.runs.length) lines.push('none');
    lines.push('', `Errors (${this.errors.length})`);
    for (const e of this.errors) lines.push(`${at(e.t)} · ×${e.n} · ${e.msg}${e.where ? ` · ${e.where}` : ''}`, ...(e.at ? [`  ${e.at.replace(/\n/g, '\n  ')}`] : []));
    if (!this.errors.length) lines.push('none');
    return lines.join('\n');
  }
}
