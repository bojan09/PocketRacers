// HUD of the open worlds: the small map, the big one, the arrow back to the
// road, flag races and the distance from home.

import { $ } from './parts.js';
import { formatTime } from './hud.js';

const ROAD_ARROW_DELAY = 15; // seconds off the road before the arrow shows

export class OpenWorldHud {
  /** @param o {minimap, explore, achievements, known, colour} */
  constructor(o) {
    Object.assign(this, o);
    this.arrow = $('road-arrow');
    this.flag = $('hud-flag');
    this.far = $('hud-far');
    this.mapOpen = false;
  }

  /** Enter a world: { world, free } from the game. */
  show(world, free) {
    Object.assign(this, { world, free, offRoadSince: null, farShown: '', flagShown: '' });
    this.minimap.setWorld(world, this.explore);
    $('hud').classList.add('world');
    $('minimap').hidden = false;
  }

  hide() {
    this.closeMap();
    $('hud').classList.remove('world');
    for (const e of [$('minimap'), this.arrow, this.flag, this.far]) e.hidden = true;
  }

  /** Clear the clouds around the car; badges for how much is uncovered. */
  uncover() {
    if (this.world.endless) return;
    const p = this.free.player;
    const cells = this.explore.reveal(p.x, p.z);
    if (!cells.length) return;
    this.minimap.uncover(cells);
    this.achievements.max('islandMap', this.explore.percent);
  }

  update(dt) {
    this.minimap.drawSmall(this.free.player, this.known, this.colour(), dt);
    this.flagHud();
    this.farHud();
    this.roadArrow();
  }

  openMap() {
    this.mapOpen = true;
    this.explore.save();
    const p = this.free.player;
    const w = this.world;
    $('world-map-pct').textContent = w.endless ? `${(Math.hypot(p.x - w.spawn.x, p.z - w.spawn.z) / 1000).toFixed(1)} km` : `${this.explore.percent}%`;
    $('world-map').hidden = false;
    this.drawMap();
  }

  drawMap() {
    if (this.mapOpen) this.minimap.drawBig(this.free.player, this.known, this.colour());
  }

  closeMap() {
    this.mapOpen = false;
    $('world-map').hidden = true;
  }

  /** Endless world: how far from home (km), the best kept per player. */
  farHud() {
    const { world, far, explore } = this;
    if (far.hidden === world.endless) far.hidden = !world.endless;
    if (!world.endless) return;
    const p = this.free.player;
    const km = Math.hypot(p.x - world.spawn.x, p.z - world.spawn.z) / 1000;
    if (km > explore.far + 0.05) {
      explore.recordFar(km);
      this.achievements.max('bigLandKm', explore.far);
    }
    const text = `${km.toFixed(1)} km`;
    if (text !== this.farShown) far.lastElementChild.textContent = this.farShown = text;
  }

  /** Gates passed and time while a flag race is on. */
  flagHud() {
    const F = this.free.flag;
    const on = !!F.race;
    if (this.flag.hidden === on) this.flag.hidden = !on;
    this.minimap.target = on ? F.race.gates[F.next] : null;
    if (!on) return;
    const text = `${F.next - 1}/${F.race.gates.length - 1}|${formatTime(F.time || 0.001).slice(0, -1)}`;
    if (text === this.flagShown) return;
    this.flagShown = text;
    const [gates, time] = text.split('|');
    $('hud-flag-gates').textContent = gates;
    $('hud-flag-time').textContent = time;
  }

  /**
   * After 15 s away from the road (more than 16 m), an arrow points the way
   * back; it goes once the car is within 10 m again. In a flag race it always
   * points at the next gate.
   */
  roadArrow() {
    const { free, arrow } = this;
    const p = free.player;
    const F = free.flag;
    let r = this.world.roadPointer(p.x, p.z);
    // Driving time (free.time stops while paused or the map is open).
    if (!r || r.d < 10 || free.time < this.offRoadSince) this.offRoadSince = null;
    else if (this.offRoadSince === null && r.d > 16) this.offRoadSince = free.time;
    let show = this.offRoadSince !== null && free.time - this.offRoadSince >= ROAD_ARROW_DELAY;
    if (F.race) {
      r = F.race.gates[F.next];
      show = true;
    }
    const what = F.race ? 'Gate' : 'Road';
    if (arrow.lastElementChild.textContent !== what) arrow.lastElementChild.textContent = what;
    if (arrow.hidden === show) arrow.hidden = !show;
    if (!show) return;
    // Angle from straight ahead to the target, clockwise (right) positive.
    const dx = r.x - p.x;
    const dz = r.z - p.z;
    const ahead = dx * Math.sin(p.yaw) - dz * Math.cos(p.yaw);
    const right = dx * Math.cos(p.yaw) + dz * Math.sin(p.yaw);
    arrow.firstElementChild.style.rotate = `${Math.atan2(right, ahead).toFixed(3)}rad`;
  }
}
