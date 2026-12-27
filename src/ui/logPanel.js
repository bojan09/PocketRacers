// Settings > Performance log: the last drives with their frame rates, errors,
// and a report to share. Nothing leaves the device unless the player sends it.

import { $, plainId } from './parts.js';
import { el, icon } from './icons.js';
import { TRACK_BY_ID } from '../data/tracks/index.js';
import { MODES } from '../data/modes.js';

const SHOWN = 6;
const SMOOTH = 50; // fps from which a drive counts as smooth
const OK = 33;

const place = (id) => TRACK_BY_ID[plainId(id)]?.name || { island: 'Island', bigland: 'Big Land' }[id] || id;
const grade = (fps) => (fps >= SMOOTH ? 'good' : fps >= OK ? 'fair' : 'poor');
const when = (t) => new Date(t).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Share text through the system's share sheet, else copy it: 'shared', 'copied' or ''. */
export async function shareText(text, title) {
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ title, text });
      return 'shared';
    } catch (e) {
      if (e.name === 'AbortError') return ''; // closed by the player
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    // Older browsers, or a page without clipboard access.
    const box = el('textarea', { class: 'copy-box', readonly: true });
    box.value = text;
    document.body.append(box);
    box.select();
    const ok = document.execCommand?.('copy');
    box.remove();
    return ok ? 'copied' : '';
  }
}

export class LogPanel {
  constructor({ blackbox, settings, gl, sound, onCheckAgain }) {
    Object.assign(this, { blackbox, settings, gl, sound });
    $('log-share').addEventListener('click', async () => {
      sound('tap');
      const how = await shareText(blackbox.report(await this.device()), 'Pocket Racers performance report');
      if (how === 'copied') this.flash('log-share', 'Copied');
      else if (!how) this.flash('log-share', 'Not shared');
    });
    $('log-clear').addEventListener('click', () => {
      sound('back');
      blackbox.clear();
      this.refresh();
    });
    $('log-check').addEventListener('click', () => {
      sound('tap');
      onCheckAgain();
      this.refresh();
    });
  }

  flash(id, text) {
    const label = $(id).lastElementChild;
    const old = (label.dataset.text ||= label.textContent);
    label.textContent = text;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => (label.textContent = old), 1800);
  }

  refresh() {
    const { blackbox: B, settings: S } = this;
    const o = B.overview();
    $('log-text').textContent = o
      ? `Last ${o.runs === 1 ? 'drive' : `${o.runs} drives`}: ${o.fps} frames per second on average, ${o.low} in the slowest moments. ${o.crashes ? `Stopped unexpectedly ${o.crashes === 1 ? 'once' : `${o.crashes} times`}. ` : ''}Kept on this device; only sent if you share it.`
      : 'Frame rates of your drives and any errors show up here. They stay on this device; nothing is sent unless you share it.';
    const rows = B.runs.slice(0, SHOWN).map((r) =>
      el(
        'li',
        { class: r.crash ? 'poor' : grade(r.fps) },
        el('b', { text: r.crash ? '!' : String(r.fps) }),
        el('span', {}, el('b', { text: place(r.where) }), el('small', { text: r.crash ? `Stopped unexpectedly${r.loading ? ' while loading' : ''} · ${when(r.t)}` : `${MODES[r.mode]?.name || 'Free drive'} · slowest ${r.low} · ${r.q.replace(/^auto /, '')} · ${when(r.t)}` })),
      ),
    );
    for (const e of B.errors.slice(0, 3)) rows.push(el('li', { class: 'poor' }, el('b', { html: icon('close') }), el('span', {}, el('b', { text: e.msg }), el('small', { text: `Error${e.n > 1 ? `, ${e.n} times` : ''} · ${when(e.t)}` }))));
    $('log-list').replaceChildren(...rows);
    $('log-clear').hidden = !rows.length;
    const auto = S.graphics === 'auto';
    $('log-check').hidden = !auto;
    $('log-check').disabled = !S.speedCheck;
    $('log-check').lastElementChild.textContent = S.speedCheck ? 'Check this device again' : 'Checked before the next drive';
  }

  /** What this device is, for the report. */
  async device() {
    const { gl, settings: S } = this;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const est = await navigator.storage?.estimate?.().catch(() => null);
    const kept = await navigator.storage?.persisted?.().catch(() => null);
    const mb = (n) => `${Math.round(n / 1e6)} MB`;
    return {
      Version: this.blackbox.version || 'not installed',
      Browser: navigator.userAgent,
      Screen: `${innerWidth} x ${innerHeight} at ${devicePixelRatio}x`,
      Hardware: [navigator.hardwareConcurrency && `${navigator.hardwareConcurrency} cores`, navigator.deviceMemory && `${navigator.deviceMemory} GB or more`].filter(Boolean).join(', '),
      Graphics: `${gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)}, ${typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext ? 'WebGL 2' : 'WebGL 1'}`,
      Settings: `graphics ${S.graphics}${S.graphics === 'auto' ? ` (${S.autoTier}, at most ${S.autoCeiling})` : ''}, ${S.controlScheme}, reduced effects ${S.reduceEffects ? 'on' : 'off'}`,
      Storage: est ? `${mb(est.usage)} of ${mb(est.quota)}${kept === null ? '' : kept ? ', protected' : ', not protected'}` : '',
      Installed: matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone ? 'yes' : 'no',
    };
  }
}
