// The first drive on screen: what to do now, which control does it, and the
// choice of a first vehicle at the end. The rules are in sim/lesson.js.

import { $, carPic, carName } from './parts.js';
import { icon, el } from './icons.js';
import { STEPS } from '../sim/lesson.js';

const TITLES = { steer: 'Steer', nitro: 'Nitro', drift: 'Drift', takedown: 'Takedown' };
const PRAISE = { steer: 'Easy', nitro: 'That is nitro', drift: 'Nice slide', takedown: 'Taken down' };
const MISSED = 'More on that later';

/** What to do, in the words of the player's own controls. */
function prompt(v, how) {
  const way = v.dir < 0 ? 'left' : 'right';
  switch (v.step) {
    case 'steer':
      return { buttons: 'Hold the arrows: left, then right', wheel: 'Turn the wheel: left, then right', tilt: 'Tilt your phone: left, then right', keys: 'Arrow keys: left, then right' }[how];
    case 'nitro':
      return how === 'keys' ? 'Hold the space bar' : 'Hold the nitro button';
    case 'drift':
      if (!v.now) return 'Wait for the next bend';
      return how === 'keys' ? `Hold the ${way} arrow and tap the down arrow` : `Steer ${way} and tap the brake`;
    default:
      return `${how === 'keys' ? 'Space bar' : 'Nitro'}: ram the car under the arrow`;
  }
}

export class LessonCard {
  constructor({ onSkip }) {
    this.root = $('lesson');
    this.controls = $('controls');
    this.last = '';
    $('lesson-skip').addEventListener('click', onSkip);
  }

  /** @param how 'buttons' | 'wheel' | 'tilt' | 'keys' */
  show(lesson, how) {
    Object.assign(this, { lesson, how });
    this.last = '';
    this.root.hidden = false;
    $('hud').classList.add('learning');
    this.update();
  }

  hide() {
    this.lesson = null;
    this.root.hidden = true;
    $('hud').classList.remove('learning');
    this.teach([]);
  }

  /** Make the controls for this step stand out. */
  teach(names) {
    for (const c of this.controls.querySelectorAll('[data-control]')) c.classList.toggle('teach', names.includes(c.dataset.control));
  }

  update() {
    const v = this.lesson?.view;
    if (!v) return;
    const praise = v.praise > 0;
    const key = `${v.step}|${v.now}|${v.dir}|${praise}|${v.left}|${v.right}`;
    if (key === this.last) return;
    this.last = key;
    this.root.dataset.state = praise ? (v.ok ? 'ok' : 'missed') : v.now ? 'now' : 'wait';
    $('lesson-title').textContent = TITLES[v.step];
    $('lesson-text').textContent = praise ? (v.ok ? PRAISE[v.step] : MISSED) : prompt(v, this.how);
    $('lesson-dots').replaceChildren(...STEPS.map((s, i) => el('i', { class: i < v.i || (i === v.i && praise) ? 'done' : i === v.i ? 'on' : '' })));
    const way = v.dir < 0 ? 'left' : 'right';
    this.teach(
      praise || !v.now ? [] : { steer: ['wheel', ...(v.left ? [] : ['left']), ...(v.left && !v.right ? ['right'] : [])], nitro: ['nitro'], drift: ['brake', 'wheel', way], takedown: ['nitro'] }[v.step],
    );
  }
}

/** Vehicles offered after the first drive, and what each is like. */
const OFFERS = [
  ['hachi', 'Slides through every bend'],
  ['duneflea', 'At home on sand and dirt'],
  ['boulevardier', 'Heavy. Wins every shove'],
  ['minnow', 'Small, light and nimble'],
  ['moonlark', 'A smooth old cruiser'],
];

export class FirstCarScreen {
  constructor({ garage, sound, onPick }) {
    Object.assign(this, { garage, sound, onPick });
    this.root = $('screen-firstcar');
  }

  /** Vehicles this player can still be given. */
  offers() {
    return OFFERS.filter(([id]) => !this.garage.owns(id)).slice(0, 3);
  }

  open() {
    $('firstcar-row').replaceChildren(
      ...this.offers().map(([id, text]) =>
        el(
          'button',
          {
            class: 'offer',
            'data-offer': id,
            onclick: () => {
              this.sound('reward');
              this.onPick(id);
            },
          },
          carPic(id),
          el('b', { text: carName(id) }),
          el('small', { text }),
          el('span', { class: 'take', html: `${icon('gift')}<span>Take it</span>` }),
        ),
      ),
    );
    this.root.hidden = false;
  }

  close() {
    this.root.hidden = true;
  }
}
