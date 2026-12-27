// The three stamps of a vehicle as round pictures that fill up. Meant to be
// understood without reading; the words are for screen readers and parents.

import { icon, el } from './icons.js';

/**
 * @param stamps  from stampsOf()
 * @param o.counts  also show "12/30" under each
 */
export function carStamps(stamps, { counts = false } = {}) {
  return stamps.map((b) =>
    el(
      'span',
      { class: b.done ? 'car-stamp done' : 'car-stamp', 'data-goal': b.kind, role: 'img', 'aria-label': `${b.text}: ${b.done ? 'done' : `${b.have} of ${b.need}`}`, title: b.text, style: { '--k': b.have / b.need } },
      el('i', { html: icon(b.icon) }),
      counts && el('small', b.done ? { html: icon('check') } : { text: `${b.have}/${b.need}` }),
    ),
  );
}

/** Fill one stamp of a row further. */
export function fillStamp(row, b) {
  const n = row.querySelector(`[data-goal=${b.kind}]`);
  if (!n) return;
  n.style.setProperty('--k', b.have / b.need);
  n.classList.toggle('done', b.done);
  n.classList.remove('bump');
  void n.offsetWidth; // restart the animation
  n.classList.add('bump');
}
