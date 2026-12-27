// Settings > Playing offline: what is on the device, and a button that
// downloads every vehicle and world. Talks to the service worker (sw.js).

import { $ } from './parts.js';

const mb = (n) => `${(n / 1e6).toFixed(n < 1e7 ? 1 : 0)} MB`;

/** Send a message to the service worker; `onReply` gets every answer. */
function ask(message, onReply) {
  const sw = navigator.serviceWorker?.controller;
  if (!sw) return false;
  const ch = new MessageChannel();
  ch.port1.onmessage = (e) => onReply(e.data);
  sw.postMessage(message, [ch.port2]);
  return true;
}

export class OfflinePanel {
  constructor() {
    this.busy = false;
    $('offline-get').addEventListener('click', () => (this.busy ? this.stop() : this.start()));
  }

  refresh() {
    if (this.busy) return;
    if (!ask({ type: 'status' }, (s) => this.show(s))) {
      $('offline-text').textContent = 'Offline play is set up when the game runs from its web address. Reload once if you have just opened it.';
      $('offline-get').hidden = true;
      $('offline-bar').hidden = true;
    }
  }

  show(s) {
    const all = s.files >= s.total;
    $('offline-text').textContent = all
      ? `Everything is on this device (${mb(s.totalBytes)}). All worlds and vehicles work without a connection.`
      : `The game works without a connection. Worlds and vehicles you have used are saved; ${s.total - s.files} files (${mb(s.totalBytes - s.bytes)}) are not on this device yet.`;
    $('offline-bar').hidden = all;
    this.fill(s.bytes / s.totalBytes);
    $('offline-get').hidden = all;
    this.label('Download everything');
    this.total = s.total - s.files;
  }

  fill(k) {
    $('offline-bar').firstElementChild.style.width = `${Math.round(k * 100)}%`;
  }

  label(text) {
    $('offline-get').lastElementChild.textContent = text;
  }

  start() {
    // Ask the browser to keep the files when the device runs low on space.
    navigator.storage?.persist?.().catch(() => {});
    const total = this.total || 1;
    this.busy = true;
    $('offline-bar').hidden = false;
    this.label('Stop');
    this.busy = ask({ type: 'download' }, (m) => {
      if (m.type === 'progress') {
        $('offline-text').textContent = `Downloading: ${total - m.left} of ${total}`;
        this.fill((total - m.left) / total);
      } else if (m.type === 'done') {
        this.busy = false;
        this.show(m);
        if (m.failed && !m.stopped) $('offline-text').textContent = 'The connection dropped. What arrived is saved; try again to get the rest.';
      }
    });
  }

  stop() {
    ask({ type: 'stop' }, () => {});
    this.label('Stopping');
  }
}
