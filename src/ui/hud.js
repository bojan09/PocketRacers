// Gameplay HUD. Writes to the DOM only when a displayed value changes.

import { SPEED_TO_KMH } from '../sim/session.js';
import { icon } from './icons.js';
import { carStamps, fillStamp } from './carStamps.js';
import { RESCUERS } from '../data/rescue.js';

const MEDAL = ['gold', 'silver', 'bronze'];

export function formatTime(t) {
  if (!t) return '--:--.--';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(2)}`;
}

export class Hud {
  constructor() {
    this.root = document.getElementById('hud');
    this.el = {
      lap: document.getElementById('hud-lap'),
      time: document.getElementById('hud-time'),
      best: document.getElementById('hud-best'),
      speed: document.getElementById('hud-speed'),
      toast: document.getElementById('toast'),
      fps: document.getElementById('fps'),
      score: document.getElementById('hud-score'),
      combo: document.getElementById('hud-combo'),
      popups: document.getElementById('popups'),
      nitro: document.querySelector('.ctl-nitro'),
      pos: document.getElementById('hud-pos'),
      posPill: document.getElementById('hud-pos-pill'),
      countdown: document.getElementById('countdown'),
      car: document.getElementById('hud-car'),
      goal: document.getElementById('hud-goal'),
      goalLeft: document.getElementById('goal-left'),
      goalValue: document.getElementById('goal-value'),
      goalUnit: document.getElementById('goal-unit'),
      goalLives: document.getElementById('goal-lives'),
      goalFill: document.getElementById('goal-fill'),
      goalMarks: document.getElementById('goal-marks'),
      jobs: document.getElementById('hud-jobs'),
      jobAct: document.getElementById('job-act'),
    };
    this.el.nitroLabel = this.el.nitro.querySelector('span');
    this.kid = false; // pictures only: popups without one stay away
    this.last = {};
    this.toastTimer = 0;
    this.fpsFrames = 0;
    this.fpsTime = 0;
  }

  set(key, value) {
    if (this.last[key] !== value) {
      this.last[key] = value;
      this.el[key].textContent = value;
    }
  }

  /** Race mode on/off: position and laps, or the goals of a challenge. */
  setRace(race) {
    this.race = race;
    this.goal = race?.status ? race : null;
    this.rescue = race?.mode === 'rescue' ? race : null;
    this.alone = !!this.rescue || race?.mode === 'timetrial' || race?.mode === 'lesson';
    this.el.posPill.hidden = !race || !!this.goal || this.alone;
    this.el.goal.hidden = !this.goal;
    this.root.classList.toggle('goal', !!this.goal);
    this.el.countdown.hidden = true;
    this.last = {};
    this.setJobs();
    if (!this.goal) return;
    const st = race.status;
    this.el.goalUnit.textContent = st.unit;
    this.el.goalLeft.hidden = st.left === null;
    this.el.goalLives.hidden = st.lives === null;
    // Bronze to gold, left to right.
    this.el.goalMarks.innerHTML = [2, 1, 0].map((i) => `<span data-medal="${3 - i}" style="--medal: var(--${MEDAL[i]})">${icon('medal')}${race.goals[i].toLocaleString('en')}</span>`).join('');
  }

  /** A rescue: a badge for every job, and the nitro button does the work. */
  setJobs() {
    const { jobs, jobAct, nitro } = this.el;
    const run = this.rescue;
    jobs.hidden = !run;
    nitro.classList.toggle('job', !!run && run.job !== 'chase');
    nitro.classList.remove('do');
    if (!run) return;
    const r = RESCUERS.find((x) => x.job === run.job);
    jobs.style.setProperty('--c', r.colour);
    nitro.style.setProperty('--job', r.colour);
    jobs.innerHTML = Array.from({ length: run.view.n }, () => `<span>${icon(r.icon)}${icon('check', 'ok')}</span>`).join('');
    jobAct.innerHTML = icon(r.act);
  }

  /** How far the work is: the ring around the button fills up. */
  updateJobs() {
    const { job, view } = this.rescue;
    const done = view.i + (view.at === 'ok' || view.at === 'tow' ? 1 : 0);
    if (this.last.jobs !== done) {
      this.last.jobs = done;
      [...this.el.jobs.children].forEach((b, k) => {
        b.classList.toggle('done', k < done);
        b.classList.toggle('now', k === done);
      });
    }
    if (job === 'chase') return;
    const busy = view.at === 'work';
    const fill = busy ? Math.round((1 - view.left) * 50) / 50 : 0;
    if (this.last.busy !== busy) this.el.nitro.classList.toggle('do', (this.last.busy = busy));
    if (this.last.fuel !== fill) this.el.nitro.style.setProperty('--fuel', String((this.last.fuel = fill)));
  }

  /** The three stamps of the vehicle being driven, or null for none. */
  setStamps(stamps) {
    this.el.car.hidden = !stamps;
    this.el.car.replaceChildren(...(stamps ? carStamps(stamps) : []));
  }

  /** One of them filled a little further (what Campaign.drove returned). */
  stamp(b, ic) {
    fillStamp(this.el.car, b);
    if (b.gold) this.popup('', '', 'stamped', `${icon('crown')}<span class="word"> GOLD</span>`);
    else if (b.done) this.popup('', '', 'stamped', `${icon(ic)}${icon('check')}`);
  }

  /** Score, clock, shields and the way to the next medal. */
  updateGoal() {
    const race = this.goal;
    const st = race.status;
    this.set('goalValue', Math.floor(st.score).toLocaleString('en'));
    if (st.left !== null) {
      this.set('goalLeft', st.left.toFixed(1));
      const low = st.left < 5 && race.phase === 'racing';
      if (this.last.low !== low) this.el.goalLeft.classList.toggle('low', (this.last.low = low));
    }
    if (st.lives !== null && this.last.lives !== st.lives) {
      this.last.lives = st.lives;
      this.el.goalLives.innerHTML = [1, 2, 3].map((n) => icon('shield', n > st.lives ? 'lost' : '')).join('');
    }
    const fill = `${Math.round(race.toNext * 100)}%`;
    if (this.last.fill !== fill) this.el.goalFill.style.width = this.last.fill = fill;
    if (this.last.medal !== st.medal) {
      this.last.medal = st.medal;
      for (const m of this.el.goalMarks.children) m.classList.toggle('got', Number(m.dataset.medal) <= st.medal);
    }
  }

  update(session) {
    const p = session.player;
    const race = this.race;
    if (this.goal) this.updateGoal();
    else if (race && !this.alone) this.set('pos', `${race.position()}/${race.entrants.filter((b) => !b.result || !b.result.eliminated).length}`);
    this.set('score', session.fun.score.toLocaleString('en'));
    const combo = session.fun.combo;
    if (this.last.comboN !== combo) {
      this.last.comboN = combo;
      this.el.combo.hidden = combo < 2;
      this.el.combo.textContent = `×${combo}`;
      this.el.combo.classList.remove('bump');
      void this.el.combo.offsetWidth;
      this.el.combo.classList.add('bump');
    }
    if (this.rescue) this.updateJobs();
    const fuel = Math.round(p.nitroFuel * 50) / 50;
    if (this.last.fuel !== fuel && (!this.rescue || this.rescue.job === 'chase')) {
      this.last.fuel = fuel;
      this.el.nitro.style.setProperty('--fuel', String(fuel));
    }
    const charge = Math.round(p.superCharge * 40) / 40;
    const ready = p.superCharge >= 1 && !p.super;
    const state = `${charge}|${ready}|${!!p.super}|${fuel <= 0}`;
    if (this.last.superState !== state) {
      this.last.superState = state;
      const n = this.el.nitro;
      n.style.setProperty('--super', String(p.super ? p.superTime / 3.5 : charge));
      n.classList.toggle('super-ready', ready);
      n.classList.toggle('super-on', !!p.super);
      n.classList.toggle('empty', fuel <= 0 && !ready && !p.super);
      this.el.nitroLabel.textContent = ready || p.super ? 'SUPER' : 'NITRO';
    } else if (p.super) {
      this.el.nitro.style.setProperty('--super', String(p.superTime / 3.5));
    }
    if (!this.goal) this.set('lap', race ? `${Math.min(p.lap, race.laps)}/${race.laps}` : String(p.lap));
    this.set('time', race ? (race.clock > 0 ? formatTime(race.clock) : '0:00.00') : p.timing ? formatTime(p.lapTime) : '0:00.00');
    this.set('best', formatTime(p.bestLap));
    this.set('speed', String(Math.round(Math.abs(p.speed) * SPEED_TO_KMH)));
  }

  toast(text, ms = 1800) {
    const t = this.el.toast;
    t.textContent = text;
    t.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => t.classList.remove('show'), ms);
  }

  /** @param cls 'big' or 'takedown'  @param html markup instead of text */
  popup(text, extra = '', cls = '', html = '') {
    if (this.kid && !html) return;
    const box = this.el.popups;
    while (box.children.length >= 3) box.firstChild.remove();
    const el = document.createElement('div');
    el.className = `popup ${cls}`;
    if (html) el.innerHTML = html;
    else el.textContent = text;
    if (extra && !this.kid) {
      const small = document.createElement('small');
      small.textContent = extra;
      el.append(small);
    }
    el.addEventListener('animationend', () => el.remove());
    box.append(el);
  }

  /** Restart a CSS animation class. */
  replay(el, cls) {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }

  onEvent(e) {
    switch (e.type) {
      case 'countdown': {
        const c = this.el.countdown;
        c.hidden = false;
        c.textContent = e.n > 0 ? String(e.n) : 'GO!';
        c.classList.toggle('go', e.n === 0);
        this.replay(c, 'pop');
        clearTimeout(this.countTimer);
        if (e.n === 0) this.countTimer = setTimeout(() => (c.hidden = true), 900);
        return;
      }
      case 'finalLap':
        return this.toast('Final lap', 1600);
      case 'racerOut':
        return this.toast(`${e.name} is out`, 1600);
      case 'job':
        if (e.at === 'ok' || e.at === 'fixed') this.popup('', '', 'big', icon(e.at === 'ok' && e.job !== 'tow' ? 'check' : 'heart'));
        else if (e.at === 'press') this.replay(this.el.jobAct, 'bump');
        return;
      case 'finish':
        if (e.rescue) return this.popup('HERO', '', 'big', icon('star').repeat(3));
        if (e.lesson) return this.popup('YOU CAN DRIVE', '', 'big');
        return this.popup(e.challenge ? 'TIME' : 'FINISH', '', 'big');
      case 'eliminated':
        return this.popup('KNOCKED OUT', '', 'big');
      case 'superReady':
        return this.toast('Super Nitro ready: tap the gold button', 2200);
      case 'super':
        return this.popup('SUPER NITRO', '', 'big');
      case 'goal':
        return this.popup(`${MEDAL[3 - e.medal].toUpperCase()}`, '', 'big', `${icon('medal')}<span class="word"> ${MEDAL[3 - e.medal].toUpperCase()}</span>`);
      case 'checkpoint':
        return this.popup('CHECKPOINT', `+${e.add.toFixed(1)} s`);
      case 'shield':
        return e.up ? this.popup('SHIELD BACK') : this.popup(e.why === 'slow' ? 'TOO SLOW' : 'SHIELD LOST', '', 'big');
      case 'shortcut':
        return this.toast(e.name || 'Shortcut', 1500);
      case 'token':
        return this.toast(`Hidden token ${e.found} of ${e.total}`, 2200);
      case 'animal':
        if (!e.first) this.popup(e.icon, '', 'big', `${e.icon} ${icon('heart')}`);
        return;
      case 'score':
        return this.score(e);
      case 'flagStart':
        return this.toast(`${e.name}: drive through the gates`, 2400);
      case 'flagFinish':
        this.popup('', formatTime(e.time), 'big', icon('star').repeat(e.stars));
        return this.toast(e.best ? `${e.name}: new best` : `${e.name}: ${formatTime(e.time)}`, 2600);
      case 'flagLost':
        return this.toast('Race over. Drive through a flag to try again', 2600);
      case 'rescue':
        return this.popup('BACK ON TRACK');
      case 'boost':
        return this.popup('BOOST');
      case 'nitroRefill':
        return this.replay(this.el.nitro, 'refill');
      case 'lap':
        return this.toast(e.best && e.lap > 1 ? `New best ${formatTime(e.time)}` : `Lap ${e.lap}: ${formatTime(e.time)}`);
    }
  }

  score(e) {
    if (e.kind === 'flag' || e.kind === 'token') return; // announced on their own
    const by = e.combo > 1 ? `×${e.combo}` : '';
    if (e.kind === 'takedown') this.popup(`${e.label} +${e.points}`, by, 'takedown');
    else if (e.kind === 'animal') this.popup(`${e.label} +${e.points}`, '', 'big');
    else {
      const big = (e.kind === 'jump' && e.label === 'BIG AIR') || e.kind === 'trick';
      this.popup(`${e.label} +${e.points}`, by, big || e.combo >= 4 ? 'big' : '');
    }
  }

  tickFps(dt, frameMs, show) {
    if (!show) return;
    this.fpsFrames++;
    this.fpsTime += dt;
    if (this.fpsTime >= 0.5) {
      const fps = Math.round(this.fpsFrames / this.fpsTime);
      this.el.fps.textContent = `${fps} fps · ${frameMs.toFixed(1)} ms`;
      this.fpsFrames = 0;
      this.fpsTime = 0;
    }
  }
}
