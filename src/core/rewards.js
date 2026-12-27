// What a finished run pays: credits and experience, itemised for the results
// screen. Pure, so the balance is easy to test.

import { rewards } from '../data/events.js';

const DIFFICULTY_PAY = { kid: 0.7, easy: 0.7, normal: 1, hard: 1.35, expert: 1.7 };
const PLACE_XP = [130, 90, 60, 35, 20, 10];
/** Share of the points scored on the road that turns into credits. */
export const SCORE_CREDITS = 0.25;
export const SCORE_CREDITS_MAX = 2500;
export const scoreCredits = (score) => Math.min(SCORE_CREDITS_MAX, Math.round((score * SCORE_CREDITS) / 5) * 5);
export const levelUpCredits = (level) => 500 + 100 * level;
/** Winning again and again pays up to a quarter more. */
export const streakBonus = (streak) => Math.min(0.25, Math.max(0, streak - 1) * 0.05);

/**
 * @param run.event     what was driven (quick races have `quick: true`)
 * @param run.stars     0..3 for place or medal
 * @param run.newStars  stars beyond the best so far
 * @param run.results   from Race or Challenge
 * @param run.score     points scored on the road
 * @param run.streak    wins in a row, this one included
 * @returns {{lines: [{text, credits, xp}], credits, xp}}
 */
export function settle({ event, stars, newStars = 0, results, score = 0, streak = 0 }) {
  const lines = [];
  const add = (text, credits, xp = 0) => (credits || xp) && lines.push({ text, credits: Math.round(credits / 5) * 5, xp: Math.round(xp) });
  const hard = DIFFICULTY_PAY[event.difficulty] ?? 1;
  const [gold, silver, bronze] = rewards(event);
  const pay = [0, bronze, silver, gold][stars];
  const place = results.challenge ? null : results.eliminated ? 6 : results.place;
  const xpPlace = place ? (PLACE_XP[place - 1] ?? 5) : [10, 50, 90, 130][stars];
  const title = results.challenge ? ['Finished', 'Bronze', 'Silver', 'Gold'][stars] : results.eliminated ? 'Knocked out' : event.mode === 'timetrial' ? ['Finished', 'Bronze', 'Silver', 'Gold'][stars] : `Place ${place}`;
  // Career events pay in full for stars won for the first time.
  const credits = !stars ? 100 : event.quick ? pay * hard : newStars ? pay : pay * 0.3;
  add(title, credits, (80 + xpPlace) * hard);
  if (newStars) add(`${newStars} new star${newStars > 1 ? 's' : ''}`, 0, newStars * 50);
  if (score) add('Stunts and takedowns', scoreCredits(score), Math.min(100, score / 150));
  const extra = streakBonus(streak);
  if (extra) add(`${streak} wins in a row`, credits * extra, 0);
  return { lines, credits: lines.reduce((n, l) => n + l.credits, 0), xp: lines.reduce((n, l) => n + l.xp, 0) };
}
