// Takedowns: hit another car hard enough and it tumbles out of the way.
// Rivals are back on the road (behind) a moment later; the player's own car
// is never wrecked. Pure logic, shared by races, free drive and challenges.

import { clamp } from '../core/util.js';

export const WRECK_TIME = 2.4; // seconds a car tumbles
export const GHOST_TIME = 2.2; // seconds it can't be touched after coming back
const G = 24;

export const TAKEDOWN_LABEL = { super: 'SHOCKWAVE', land: 'TOUCHDOWN', ram: 'TAKEDOWN', slam: 'SIDE SLAM', rail: 'WALL SLAM' };

/**
 * How the player's contact with another car wrecks it, or null for a normal
 * bump. Nitro makes any contact from behind count; without it, it takes a
 * big difference in speed or a hard sideways shove. Heavy cars take more.
 * @param me    player state     @param mine  player's handling
 * @param other the other car: {speed, latVel}  @param tough its toughness 0..1
 * @param ahead other car is ahead  @param side which side it is on (-1 / 1)
 */
export function takedownKind(me, mine, other, tough, ahead, side, nearRail = false) {
  if (me.superTime > 0) return 'super';
  if (me.speed < mine.maxSpeed * 0.35) return null;
  if (me.airborne && me.vy < 0) return 'land';
  const heft = clamp(1 + 0.7 * (tough - (mine.tough ?? 0)), 0.45, 1.6);
  const closing = (me.speed - other.speed) / mine.maxSpeed;
  if (ahead && closing > (me.nitro ? 0.015 : 0.27) * heft) return 'ram';
  const shove = (me.latVel - (other.latVel || 0)) * side;
  if (shove > (me.nitro ? 0.75 : 1.2) * heft) return nearRail ? 'rail' : 'slam';
  return null;
}

/** Start a car tumbling. `s` is any object with speed; the rest is added. */
export function startWreck(s, dir, how, rand) {
  s.wreck = WRECK_TIME;
  s.wreckHow = how;
  s.wreckDir = dir;
  s.vy = how === 'land' ? 3.5 : 6 + rand() * 2.5;
  s.air = Math.max(s.air || 0, 0.05);
  s.spin = s.spin || 0;
  s.roll = s.roll || 0;
  s.spinVel = dir * (3 + rand() * 4);
  s.rollVel = dir * (how === 'land' ? 2 : 6 + rand() * 4);
  s.latVel = dir * (how === 'slam' || how === 'rail' ? 1.5 : 0.8 + rand() * 0.5);
  s.bounces = 0;
}

/**
 * One step of tumbling: bounce, roll, slide to a stop.
 * @returns true when it is over
 */
export function stepWreck(s, dt) {
  s.wreck -= dt;
  // It flies on freely and only loses speed once it scrapes along.
  s.speed *= Math.exp(-(s.air > 0 ? 0.3 : 2.5) * dt);
  s.latVel *= Math.exp(-1.6 * dt);
  s.vy -= G * dt;
  s.air += s.vy * dt;
  if (s.air <= 0) {
    s.air = 0;
    if (s.vy < -2.2) {
      s.vy *= -0.4;
      s.bounces++;
    } else s.vy = 0;
    const k = Math.exp(-2.4 * dt);
    s.rollVel *= k;
    s.spinVel *= k;
  }
  s.roll += s.rollVel * dt;
  s.spin += s.spinVel * dt;
  if (s.wreck > 0) return false;
  s.wreck = 0;
  s.air = s.vy = s.spin = s.roll = s.spinVel = s.rollVel = s.latVel = 0;
  s.ghost = GHOST_TIME;
  return true;
}
