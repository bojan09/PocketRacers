// Settings > Backup, and the screen that brings a backup back.

import { $, credits } from './parts.js';
import { el } from './icons.js';
import { AVATARS } from '../core/profiles.js';
import { makeBackup, readBackup, restoreBackup, undoable } from '../core/backup.js';
import { shareText } from './logPanel.js';

const DAY = 864e5;
const REMIND = 14 * DAY;
const REMIND_LEVEL = 5; // with less than that there is little to lose
const MAX_FILE = 4e6;

const date = (t) => new Date(t).toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' });
const count = (n, one, many = `${one}s`) => `${credits(n)} ${n === 1 ? one : many}`;
/** Browser-tab saves can be cleared by the browser; an installed game's are safer. */
const installed = () => matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true;

/** Hand a text file to the player: the share sheet on phones, else a download. */
async function saveFile(name, text) {
  const file = new File([text], name, { type: 'text/plain' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Pocket Racers backup' });
      return true;
    } catch (e) {
      if (e.name === 'AbortError') return false; // closed by the player
    }
  }
  const url = URL.createObjectURL(file);
  const a = el('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return true;
}

/** Players in a backup, as list rows. */
const playerRows = (players) =>
  players.map((p) => {
    const a = el('span', { class: 'avatar', text: AVATARS[p.id].icon, style: { '--c': AVATARS[p.id].color } });
    return el('li', {}, a, el('span', {}, el('b', { text: `Level ${p.level}` }), el('small', { text: [count(p.credits, 'credit'), count(p.vehicles, 'vehicle'), count(p.stars, 'star')].join(' · ') })));
  });

export class BackupPanel {
  /**
   * @param o.beforeSave  () => write down everything still in memory
   * @param o.onSaved     () => a backup was made
   */
  constructor({ vault, settings, sound, beforeSave, onSaved, onRestore, onUndo }) {
    Object.assign(this, { vault, settings, beforeSave });
    this.kept = false; // the browser promised to keep the saves
    navigator.storage?.persisted?.().then((k) => (this.kept = k)).catch(() => {});
    $('backup-save').addEventListener('click', async () => {
      sound('tap');
      const day = new Date().toISOString().slice(0, 10);
      const text = `Pocket Racers backup, ${date(Date.now())}.\nTo use it: Settings, Backup, Restore.\n\n${this.code}\n`;
      if (this.code && (await saveFile(`pocket-racers-${day}.txt`, text))) onSaved();
      this.refresh();
    });
    $('backup-copy').addEventListener('click', async () => {
      sound('tap');
      const how = this.code && (await shareText(this.code, 'Pocket Racers backup'));
      if (how) onSaved();
      await this.refresh();
      if (how) $('backup-text').textContent = how === 'copied' ? 'Copied. Paste it into a note or a message to yourself.' : 'Backup shared.';
    });
    $('backup-restore').addEventListener('click', () => {
      sound('open');
      onRestore();
    });
    $('backup-undo').addEventListener('click', (e) => {
      const b = e.currentTarget;
      if (b.dataset.armed !== '1') {
        b.dataset.armed = '1';
        b.lastElementChild.textContent = 'Tap again to undo';
        sound('nope');
        return;
      }
      onUndo(undoable(vault));
    });
  }

  /** The text is made ready beforehand: sharing must start inside the tap. */
  async refresh() {
    this.beforeSave();
    const at = this.settings.backupAt;
    const safe = installed() || this.kept;
    $('backup-text').textContent = `${at ? `Last backup: ${date(at)}. ` : 'No backup yet. '}${
      safe ? 'Everything is saved on this device only.' : 'Everything is saved in this browser only, and some browsers clear that after about a week without a visit. Adding the game to the home screen prevents it.'
    } A backup holds every player’s progress. Lap ghosts are not part of it.`;
    const undo = $('backup-undo');
    undo.hidden = !undoable(this.vault);
    undo.dataset.armed = '';
    undo.lastElementChild.textContent = 'Undo last restore';
    this.code = '';
    this.code = await makeBackup(this.vault);
  }

  /** Is it time to point at the backup? */
  due(level, now = Date.now()) {
    return level >= REMIND_LEVEL && !installed() && !this.kept && now - this.settings.backupAt > REMIND;
  }
}

/** Open a file or paste the text, look at what is in it, then restore. */
export class RestoreScreen {
  constructor({ vault, sound, onClose, onDone }) {
    Object.assign(this, { vault, sound, onClose });
    this.root = $('screen-restore');
    $('restore-close').addEventListener('click', () => {
      sound('back');
      this.onClose();
    });
    $('restore-file').addEventListener('click', () => $('restore-input').click());
    $('restore-input').addEventListener('change', async (e) => {
      const f = e.target.files[0];
      e.target.value = '';
      if (f) this.look(f.size > MAX_FILE ? '' : await f.text());
    });
    $('restore-text').addEventListener('input', (e) => {
      clearTimeout(this.timer);
      this.timer = setTimeout(() => e.target.value.trim() && this.look(e.target.value), 250);
    });
    $('restore-go').addEventListener('click', async (e) => {
      const b = e.currentTarget;
      if (this.found.replaces && b.dataset.armed !== '1') {
        b.dataset.armed = '1';
        b.lastElementChild.textContent = 'Tap again to replace';
        sound('nope');
        return;
      }
      b.disabled = true;
      if (await restoreBackup(vault, this.found.backup)) onDone();
      else this.fail('There was no room to save this backup on the device.');
    });
  }

  fail(text) {
    this.sound('nope');
    $('restore-error').textContent = text;
    $('restore-found').hidden = true;
  }

  async look(text) {
    let backup;
    try {
      backup = await readBackup(text);
    } catch (e) {
      this.fail(e.message);
      return;
    }
    this.sound('open');
    const replaces = !!this.here();
    this.found = { backup, replaces };
    $('restore-error').textContent = '';
    $('restore-pick').hidden = true;
    $('restore-found').hidden = false;
    $('restore-date').textContent = backup.time ? `Backup from ${date(backup.time)}` : 'Backup';
    $('restore-players').replaceChildren(...playerRows(backup.players));
    $('restore-warn').textContent = replaces ? 'This replaces all players on this device. You can undo it in the settings.' : '';
    const b = $('restore-go');
    b.dataset.armed = '';
    b.disabled = false;
    b.lastElementChild.textContent = replaces ? 'Replace and restore' : 'Restore';
  }

  open(here) {
    this.here = here;
    this.found = null;
    $('restore-text').value = '';
    $('restore-error').textContent = '';
    $('restore-pick').hidden = false;
    $('restore-found').hidden = true;
    this.root.hidden = false;
  }

  close() {
    this.root.hidden = true;
  }
}
