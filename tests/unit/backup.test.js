import test from 'node:test';
import assert from 'node:assert/strict';
import { makeBackup, readBackup, restoreBackup, undoable, playersIn } from '../../src/core/backup.js';
import { Vault } from '../../src/core/vault.js';
import { Profiles } from '../../src/core/profiles.js';
import { Garage } from '../../src/core/garage.js';

class Local {
  constructor(entries = {}) {
    this.m = new Map(Object.entries(entries));
    this.room = Infinity; // characters a value may have
  }
  get length() {
    return this.m.size;
  }
  key(i) {
    return [...this.m.keys()][i] ?? null;
  }
  getItem(k) {
    return this.m.get(k) ?? null;
  }
  setItem(k, v) {
    if (String(v).length > this.room) throw new DOMException('full', 'QuotaExceededError');
    this.m.set(k, String(v));
  }
  removeItem(k) {
    this.m.delete(k);
  }
}
class Db {
  m = new Map();
  async all() {
    return new Map(this.m);
  }
  async putAll(entries) {
    for (const [k, v] of entries) this.m.set(k, v);
  }
}
const J = JSON.stringify;
const saves = (points = 1234, list = ['fox', 'panda']) => ({
  'pocketracers.profiles': J({ v: 1, list, current: list[0], pro: ['fox'] }),
  'pocketracers.progress@fox': J({ v: 1, points }),
  'pocketracers.player@fox': J({ v: 1, xp: 5000 }),
  'pocketracers.garage@fox': J({ v: 1, owned: ['zippy-gt', 'duneflea'], selected: 'duneflea', custom: { duneflea: { body: '#ff0000' } } }),
});
const device = { 'pocketracers.settings': J({ v: 1, data: { graphics: 'low' } }), 'pocketracers-log': '{}' };

test('a backup carries every player to another device, and nothing else', async () => {
  const code = await makeBackup(new Local({ ...saves(), ...device, 'pocketracers.evil@fox': '1' }), 1e12);
  assert.match(code, /^PR1\.[\w-]+\.[0-9a-z]{7}$/);
  // Mail and chat apps add line breaks and text around it.
  const b = await readBackup(`My backup:\n${code.replace(/(.{60})/g, '$1\n')}\nBye`);
  assert.equal(b.time, 1e12);
  assert.deepEqual(b.players.map((p) => [p.id, p.credits, p.level > 5]), [['fox', 1234, true], ['panda', 0, false]]);
  assert.ok(b.entries.every(([k]) => !/settings|evil|log/.test(k)));

  const local = new Local({ ...saves(9, ['lion']), 'pocketracers.progress@lion': J({ v: 1, points: 77 }), ...device });
  const db = new Db();
  const vault = new Vault(local, db);
  await vault.restore();
  assert.ok(await restoreBackup(vault, b));
  // Late saves of the old players (pagehide) must not get through.
  vault.setItem('pocketracers.progress@fox', J({ v: 1, points: 1 }));
  await vault.flush();
  const next = new Vault(local, db);
  assert.equal(await next.restore(), 'local');
  assert.deepEqual(new Profiles(next).list, ['fox', 'panda']);
  assert.equal(new Profiles(next).littleDriver(), false);
  assert.equal(new Garage(new Profiles(next).storageFor()).selected, 'duneflea');
  assert.equal(next.getItem('pocketracers.progress@lion'), null, 'players that are not in the backup are gone');
  assert.match(next.getItem('pocketracers.settings'), /low/, 'settings stay');

  // And back again.
  const undo = undoable(next);
  assert.deepEqual(undo.players.map((p) => [p.id, p.credits]), [['lion', 77]]);
  await restoreBackup(next, undo, { undo: false });
  const third = new Vault(local, db);
  await third.restore();
  assert.deepEqual(new Profiles(third).list, ['lion']);
  assert.equal(JSON.parse(third.getItem('pocketracers.progress@lion')).points, 77);
  assert.equal(undoable(third), null, 'only once');
});

test('the restored copy also wins when localStorage has no room for it', async () => {
  const b = await readBackup(await makeBackup(new Local(saves())));
  const local = new Local({});
  local.room = 60;
  const db = new Db();
  const vault = new Vault(local, db);
  await vault.restore();
  assert.ok(await restoreBackup(vault, b));
  local.room = Infinity;
  const next = new Vault(local, db);
  await next.restore();
  assert.deepEqual(playersIn([...local.m]).map((p) => p.credits), [1234, 0]);
});

test('damaged, foreign and newer backups are refused with a reason', async () => {
  const code = await makeBackup(new Local(saves()));
  await assert.rejects(readBackup('hello'), /not a Pocket Racers backup/);
  await assert.rejects(readBackup(''), /not a Pocket Racers backup/);
  await assert.rejects(readBackup(code.slice(0, 40)), /not a Pocket Racers backup/);
  const i = code.length >> 1;
  await assert.rejects(readBackup(code.slice(0, i) + (code[i] === 'A' ? 'B' : 'A') + code.slice(i + 1)), /damaged/);
  await assert.rejects(readBackup(await makeBackup(new Local())), /no players/);
});

test('without compression the backup still works', async () => {
  const keep = globalThis.CompressionStream;
  globalThis.CompressionStream = undefined;
  try {
    const code = await makeBackup(new Local(saves()));
    assert.match(code, /^PR0\./);
    assert.equal((await readBackup(code)).players.length, 2);
  } finally {
    globalThis.CompressionStream = keep;
  }
});
