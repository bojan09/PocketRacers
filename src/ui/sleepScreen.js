// Bedtime: the car sleeps under the stars, in its nightcap. Tapping it only
// makes it stir. The sun is for grown-ups: it asks for the sum, then wakes
// the car up. (Labels are for screen readers.)

import { AVATARS } from '../core/profiles.js';
import { $ } from './parts.js';

export class SleepScreen {
  /**
   * @param o.onSleep    () => the car has just fallen asleep
   * @param o.onPoke     () => somebody tapped it
   * @param o.onWho      () => another player wants to play
   * @param o.onWake     () => the sun was tapped
   * @param o.onGrownup  () => settings
   */
  constructor({ onSleep, onPoke, onWho, onWake, onGrownup }) {
    this.root = $('screen-sleep');
    this.onSleep = onSleep;
    $('sleep-stage').addEventListener('pointerdown', (e) => {
      e.preventDefault();
      onPoke();
    });
    $('sleep-who').addEventListener('click', onWho);
    $('sleep-wake').addEventListener('click', onWake);
    $('sleep-grownup').addEventListener('click', onGrownup);
  }

  open(profile) {
    const a = AVATARS[profile];
    $('sleep-who').textContent = a?.icon || '';
    $('sleep-who').style.setProperty('--c', a?.color || '#98a5ba');
    this.root.hidden = false;
    this.onSleep();
  }

  close() {
    this.root.hidden = true;
  }
}
