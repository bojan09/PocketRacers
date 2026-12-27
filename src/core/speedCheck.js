// Before the first drive with graphics on Auto: draws the real scene a few
// times at each level, behind the loading screen, and picks the best one the
// device can keep up with. AutoQuality fine-tunes from there while driving.

import { TIERS } from './autoQuality.js';

/** Raise this when the picture gets a lot heavier or lighter: devices check again. */
export const CHECK_VERSION = 1;

// Drawing and waiting for the picture takes longer than drawing alone does in
// the race, where the processor and graphics chip work side by side.
const SMOOTH_MS = 13;
const HOPELESS_MS = 26; // twice the time a frame has: don't try this level again
const WARM_FRAMES = 4; // shaders compile, the graphics chip wakes up
const FRAMES = 9;
const WARM_MS = 350;
const MEASURE_MS = 500;

const median = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];

/** Typical time of one frame, in ms, without spending long on slow devices. */
export async function timeLevel(frame, { now = () => performance.now(), rest = () => new Promise((ok) => setTimeout(ok)) } = {}) {
  const t0 = now();
  const once = () => {
    const t = now();
    frame();
    return now() - t;
  };
  for (let i = 0; i < WARM_FRAMES; i++) {
    once();
    if (i >= 1 && now() - t0 > WARM_MS) break;
  }
  await rest();
  const t1 = now();
  const times = [];
  while (times.length < FRAMES) {
    times.push(once());
    if (times.length >= 3 && now() - t1 > MEASURE_MS) break;
    if (times.length % 3 === 0) await rest(); // the loading screen keeps moving
  }
  return median(times);
}

/**
 * @param use    (level) => switch the renderer to a level
 * @param frame  () => draw one frame and wait until it is finished
 * @returns {level, ceiling, times}  ceiling: the best level worth trying later
 */
export async function speedCheck(use, frame, clock) {
  const times = {};
  let level = TIERS[0];
  for (let i = TIERS.length - 1; i > 0; i--) {
    use(TIERS[i]);
    times[TIERS[i]] = await timeLevel(frame, clock);
    if (times[TIERS[i]] <= SMOOTH_MS) {
      level = TIERS[i];
      break;
    }
  }
  const ceiling = [...TIERS].reverse().find((t) => t === level || times[t] <= HOPELESS_MS);
  return { level, ceiling, times };
}

export const describeCheck = (r) =>
  `${TIERS.filter((t) => r.times[t] !== undefined)
    .reverse()
    .map((t) => `${t} ${r.times[t].toFixed(1)} ms`)
    .join(', ')}; chose ${r.level}`;
