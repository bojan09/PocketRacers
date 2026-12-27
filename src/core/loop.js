// Fixed-timestep game loop: physics always advances in 1/120 s steps so
// handling feels the same at 30, 60 or 120 Hz; rendering receives the
// leftover fraction (alpha) for interpolation.

export const FIXED_DT = 1 / 120;
const MAX_FRAME = 0.25; // avoid the spiral of death after a long stall

/** Advance `accumulator + frameDt` worth of fixed steps. Exposed for tests. */
export function advance(state, frameDt, stepFn) {
  state.accumulator += Math.min(frameDt, MAX_FRAME);
  let steps = 0;
  while (state.accumulator >= FIXED_DT) {
    stepFn(FIXED_DT);
    state.accumulator -= FIXED_DT;
    steps++;
  }
  return steps;
}

const SLOWEST = 0.3;

export class GameLoop {
  /** `render(alpha, dt, realDt)`: dt follows slow motion, realDt doesn't. */
  constructor({ update, render }) {
    this.update = update;
    this.render = render;
    this.state = { accumulator: 0 };
    this.running = false;
    this.last = 0;
    this.raf = 0;
    this.slow = 0; // seconds of slow motion left
    this.frameMs = 16.7; // smoothed, for the FPS meter / quality heuristics
    this.workMs = 0; // how long the game itself took over the last frame
    this._tick = this._tick.bind(this);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.state.accumulator = 0;
    this.raf = requestAnimationFrame(this._tick);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  /** Slow motion for `seconds` of real time, easing back at the end. */
  slowMotion(seconds) {
    this.slow = Math.max(this.slow, seconds);
  }

  _tick(now) {
    if (!this.running) return;
    const began = performance.now();
    const dt = Math.max(0, now - this.last) / 1000; // the first frame can carry an older time
    this.last = now;
    this.frameMs += (dt * 1000 - this.frameMs) * 0.05;
    let scale = 1;
    if (this.slow > 0) {
      scale = SLOWEST + (1 - SLOWEST) * Math.max(0, 1 - this.slow / 0.25);
      this.slow = Math.max(0, this.slow - dt);
    }
    advance(this.state, dt * scale, this.update);
    this.render(this.state.accumulator / FIXED_DT, dt * scale, dt);
    this.workMs = performance.now() - began;
    this.raf = requestAnimationFrame(this._tick);
  }
}
