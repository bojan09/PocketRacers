// One icon set for the whole interface: 24 x 24 line drawings, used as
// `icon('back')` in scripts and `<i data-icon="back"></i>` in the page.

const PATHS = {
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  play: '!M8 5v14l11-7z',
  pause: 'M9 6v12M15 6v12',
  restart: 'M4 12a8 8 0 1 0 2.6-5.9M4 4v4.5h4.5',
  home: 'M4 11l8-7 8 7M6.5 9.5V19h11V9.5',
  car: 'M4 16.5V13l2-5.5h12l2 5.5v3.5zM4.5 13h15M7 16.5V19M17 16.5V19M7.5 14.8h.01M16.5 14.8h.01',
  garage: 'M3 20V9l9-5 9 5v11M7 20v-8h10v8M7 16h10',
  globe: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM3.5 12h17M12 3.5c5 5 5 12 0 17M12 3.5c-5 5-5 12 0 17',
  map: 'M9 5L4 7v12l5-2 6 2 5-2V5l-5 2zM9 5v12M15 7v12',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0zM8 5.5H4.5C4.5 9 6 10.5 8 10.5M16 5.5h3.5c0 3.5-1.5 5-3.5 5M12 13v4M8.5 20h7l-1-3h-5z',
  medal: 'M9 3l3 6 3-6M12 9a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11zM12 12.2v4.6',
  gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4zM9 14.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4z',
  coin: 'M12 3.8a8.2 8.2 0 1 0 0 16.4 8.2 8.2 0 0 0 0-16.4zM14.8 9.3a3.8 3.8 0 1 0 0 5.4',
  user: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4.5 20c.8-4 3.6-6 7.5-6s6.7 2 7.5 6',
  dice: 'M5.5 4h13A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5v-13A1.5 1.5 0 0 1 5.5 4zM8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01',
  shuffle: 'M3 7h4c5 0 5 10 10 10h4M3 17h4c1.6 0 2.7-1 3.5-2.4M13.5 9.4C14.3 8 15.4 7 17 7h4M18.5 4.5L21 7l-2.5 2.5M18.5 14.5L21 17l-2.5 2.5',
  undo: 'M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10H9',
  reset: 'M12 4v8M7.5 6.2a7.5 7.5 0 1 0 9 0',
  heart: 'M12 20C6 15.5 3.5 12.5 3.5 9A4.4 4.4 0 0 1 12 7.2 4.4 4.4 0 0 1 20.5 9c0 3.5-2.5 6.5-8.5 11z',
  crown: '!M4 19.5h16v-2.2H4zM4.6 15.8L3 6.8l5 3.6L12 4l4 6.4 5-3.6-1.6 9z',
  star: '!M12 3.5l2.6 5.5 6 .8-4.4 4.2 1.1 6L12 17.1 6.7 20l1.1-6L3.4 9.8l6-.8z',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3M12 14.5v2',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.3 15.3L20 20',
  sort: 'M7 5v14M4 16l3 3 3-3M13 7h7M13 12h5M13 17h3',
  filter: 'M4 6h16M7 12h10M10 18h4',
  paint: 'M5 4h12v5H5zM17 6.5h3V12h-8v3M10.5 15h3v5h-3z',
  stripes: 'M4 15L15 4M4 20L20 4M9 20L20 9',
  sticker: 'M4 4h16v10l-6 6H4zM20 14h-6v6M8.5 9h.01M14 9h.01M8 12.5c1.5 1.8 4.5 1.8 6 0',
  wheel: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM12 3.5v6M14.4 12.8l5.7 1.8M13.5 14l3.5 4.9M10.5 14L7 18.9M9.6 12.8l-5.7 1.8',
  parts: 'M3 8h18M4.5 8l-1 4h17l-1-4M8 12v6M16 12v6M6 18h12',
  bulb: 'M9 17h6M10 20h4M12 3.5a6 6 0 0 0-3.5 10.9c.4.4.5 1.2.5 2.6h6c0-1.4.1-2.2.5-2.6A6 6 0 0 0 12 3.5z',
  bolt: '!M13.5 2.5L5 13.5h5.5L9.5 21.5 19 10h-6z',
  flag: 'M6 21V4M6 5c4-2.5 8 2.5 13 0v9c-5 2.5-9-2.5-13 0',
  clock: 'M12 4.5a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8.5v4.3l2.8 1.7M9.5 2.5h5',
  target: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 7.8a4.2 4.2 0 1 0 0 8.4 4.2 4.2 0 0 0 0-8.4zM12 12h.01',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3.5V7M16 3.5V7M8 14h3M8 17h6',
  ghost: 'M6 20V11a6 6 0 0 1 12 0v9l-2.5-2-2 2-1.5-1.5L10.5 20l-2-2zM9.8 11h.01M14.2 11h.01',
  drift: 'M4 19c4 0 4-4 8-4s4-4 8-4M4 14c3 0 3-3 6-3M12 6l3-2 3 4-3 2z',
  jump: 'M3 19h6l4-7M13 5h6v6M19 5l-7 7',
  shield: 'M12 3.5l7.5 2.5v6c0 4.5-3 7.3-7.5 9-4.5-1.7-7.5-4.5-7.5-9V6z',
  traffic: 'M8.5 3h7v18h-7zM12 7h.01M12 12h.01M12 17h.01M8.5 7H5.5l3 3M15.5 7h3l-3 3',
  gate: 'M4 20V6h16v14M4 10h16M8 6v4M12 6v4M16 6v4',
  sword: 'M5 19l4-4M4 14l6 6M8 13L19 4l1 1-9 11M14 14l5 5M17 20l3-3',
  music: 'M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
  sound: 'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11',
  engine: 'M6 9h9l3 3v6H8l-2-2H4v-5h2zM9 9V6M7 6h5M18 13h2.5v4H18',
  horn: 'M4 10v4h3l9 4V6L7 10zM19 9.5c1.3 1.5 1.3 3.5 0 5M8 14v4.5h2.5V15',
  download: 'M12 4v11M7.5 11l4.5 4.5 4.5-4.5M5 20h14',
  share: 'M12 15V4M8 7.5L12 3.5l4 4M6 11.5H5V20h14v-8.5h-1',
  wifioff: 'M3 3l18 18M8.5 15.5a5 5 0 0 1 7 0M5 12a10 10 0 0 1 4.5-2.5M19 12a10 10 0 0 0-5-2.7M12 19h.01',
  info: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 11v5M12 8h.01',
  tokens: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 8v8M9.5 10h5',
  compare: 'M12 4v16M5 8h4M4 12h5M6 16h3M15 8h4M15 12h5M15 16h2',
  eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  gift: 'M4 10h16v3H4zM5.5 13v7h13v-7M12 10v10M12 10C9 10 7 8.5 7.5 6.5S11 5 12 10c1-5 4-5.5 4.5-3.5S15 10 12 10z',
  bubbles: 'M9 9.5a5.2 5.2 0 1 0 0 10.4 5.2 5.2 0 0 0 0-10.4zM17 4a3.2 3.2 0 1 0 0 6.4A3.2 3.2 0 0 0 17 4zM18.7 14.2a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8zM7 13.2c.4-.9 1.1-1.4 2-1.5M9 3.2a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2z',
  drop: '!M12 2.8c3.8 4.6 6.6 8 6.6 11.4a6.6 6.6 0 0 1-13.2 0c0-3.4 2.8-6.8 6.6-11.4z',
  hook: 'M12 2.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4zM12 7.2v3.1c2.8.5 4.7 2.6 4.7 5.1a4.75 4.75 0 0 1-9.5 0V14',
  scoop: 'M8.8 3h6.4M12 3v9.5M7 12.5h10v3a5.5 5.5 0 0 1-5 5.5 5.5 5.5 0 0 1-5-5.5z',
  siren: 'M6.5 18v-5a5.5 5.5 0 0 1 11 0v5M4.5 18h15v2.5h-15zM12 2.5v2M4.5 5.5L6 7M19.5 5.5L18 7M12 13v2',
  fire: 'M12 21c-4 0-6.5-2.5-6.5-6 0-3 2-4.5 3-7.5 1.5 1 2 2 2 3C12 9 12.5 6 11.5 3c4 2 7 6 7 11.5 0 4-2.5 6.5-6.5 6.5z',
  ramp: 'M3 19h18V7z',
  sun: 'M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4',
  moon: 'M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z',
  snow: 'M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5',
  skull: 'M12 3.5a7.5 7.5 0 0 0-7.5 7.5c0 2.6 1.2 4.4 3 5.5v3.5h9V16.5c1.8-1.1 3-2.9 3-5.5A7.5 7.5 0 0 0 12 3.5zM9 11.5h.01M15 11.5h.01M10.5 20v-2.5M13.5 20v-2.5',
  swords: 'M4 4l10 10M4 4v3l8.5 8.5M20 4L10 14M20 4v3l-8.5 8.5M7 14l4 4M5 19l3-3M17 14l-4 4M19 19l-3-3',
  burst: 'M12 2.5l1.9 5.3 5.1-2.3-2.3 5.1 4.8 1.9-4.8 1.9 2.3 5.1-5.1-2.3L12 22l-1.9-4.8L5 19.5l2.3-5.1L2.5 12.5l4.8-1.9L5 5.5l5.1 2.3z',
  spin: 'M20 12a8 8 0 1 1-2.5-5.8M20 3.5v4.5h-4.5M12 9v3l2 2',
  road: 'M8 4L4 20M16 4l4 16M12 5v2.5M12 11v2.5M12 17v2.5',
  crate: 'M4 6h16v13H4zM4 10.5h16M9 6v4.5M15 6v4.5M9 15h6',
  route: 'M6 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 18h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
};

/** SVG markup of an icon. */
export function icon(name, cls = '') {
  const d = PATHS[name];
  if (!d) return '';
  const solid = d[0] === '!';
  return `<svg class="ico${solid ? ' solid' : ''}${cls ? ` ${cls}` : ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="${solid ? d.slice(1) : d}"/></svg>`;
}
export const ICONS = Object.keys(PATHS);

/** Fill the page's `<i data-icon>` placeholders. */
export function hydrateIcons(root = document) {
  for (const el of root.querySelectorAll('i[data-icon]')) el.outerHTML = icon(el.dataset.icon, el.className);
}

/** Create an element: el('button', {class, text, html, on..., data...}, children). */
export function el(tag, props = {}, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'text') e.textContent = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k === 'class') e.className = v;
    else if (k === 'style') for (const [p, x] of Object.entries(v)) e.style.setProperty(p, x);
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return e;
}
