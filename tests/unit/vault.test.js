// Saves: two copies, the newer one wins, nothing is lost when one is wiped
// or full, and an older tab stops writing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vault, claimTab } from '../../src/core/vault.js';

/** localStorage stand-in; `full` makes writes fail. */
class Local {
  constructor(entries = {}) {
    this.m = new Map(Object.entries(entries));
    this.full = false;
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
    if (this.full) throw new DOMException('full', 'QuotaExceededError');
    this.m.set(k, String(v));
  }
  removeItem(k) {
    this.m.delete(k);
  }
}
/** The `save` store of the database. */
class Db {
  constructor(entries = {}) {
    this.m = new Map(Object.entries(entries));
    this.fail = false;
  }
  async all() {
    return new Map(this.m);
  }
  async putAll(entries) {
    if (this.fail) throw new Error('aborted');
    for (const [k, v] of entries) this.m.set(k, v);
  }
}
const A = 'pocketracers.garage@fox';
const B = 'pocketracers.career@fox';
const REV = 'pocketracers.rev';

test('every save reaches both copies, with a rising revision', async () => {
  const [local, db] = [new Local(), new Db()];
  const v = new Vault(local, db);
  await v.restore();
  v.setItem(A, 'one');
  v.setItem(A, 'two');
  await v.flush();
  assert.equal(local.getItem(A), 'two');
  assert.equal(db.m.get(A), 'two');
  assert.equal(db.m.get(REV), 2);
  assert.equal(local.getItem(REV), '2');
});

test('a save from before the database existed is copied into it', async () => {
  const db = new Db();
  const v = new Vault(new Local({ [A]: 'old save', other: 'not ours' }), db);
  assert.equal(await v.restore(), 'local');
  await v.flush();
  assert.equal(db.m.get(A), 'old save');
  assert.ok(!db.m.has('other'));
});

test('cleared local storage comes back from the database', async () => {
  const local = new Local();
  const v = new Vault(local, new Db({ [A]: 'kept', [B]: 'kept too', [REV]: 40 }));
  assert.equal(await v.restore(), 'database');
  assert.equal(v.getItem(A), 'kept');
  assert.equal(local.getItem(B), 'kept too');
  v.setItem(A, 'next');
  assert.equal(local.getItem(REV), '41', 'revisions carry on');
});

test('the newer copy wins, whichever it is; missing parts are filled in', async () => {
  const v = new Vault(new Local({ [A]: 'new', [REV]: '9' }), new Db({ [A]: 'stale', [B]: 'only here', [REV]: 5 }));
  assert.equal(await v.restore(), 'local');
  assert.equal(v.getItem(A), 'new');
  assert.equal(v.getItem(B), 'only here');
  const w = new Vault(new Local({ [A]: 'stale', [REV]: '5' }), new Db({ [A]: 'new', [REV]: 9 }));
  await w.restore();
  assert.equal(w.getItem(A), 'new');
});

test('a removed save stays removed', async () => {
  const [local, db] = [new Local(), new Db()];
  const v = new Vault(local, db);
  v.setItem(A, 'x');
  v.removeItem(A);
  await v.flush();
  const again = new Vault(new Local(), db);
  await again.restore();
  assert.equal(again.getItem(A), null);
});

test('storage full or blocked: play goes on and the database has the save', async () => {
  const [local, db] = [new Local({ [A]: 'old', [REV]: '3' }), new Db()];
  local.full = true;
  const v = new Vault(local, db);
  v.setItem(A, 'new');
  assert.equal(v.getItem(A), 'new');
  await v.flush();
  const next = new Vault(new Local({ [A]: 'old', [REV]: '3' }), db);
  await next.restore();
  assert.equal(next.getItem(A), 'new');
  const none = new Vault(null, null);
  none.setItem(A, 'memory');
  assert.equal(none.getItem(A), 'memory');
});

test('a failed database write is harmless and is made up for at the next start', async () => {
  const [local, db] = [new Local(), new Db()];
  const v = new Vault(local, db);
  db.fail = true;
  v.setItem(A, 'one');
  await v.flush();
  assert.equal(local.getItem(A), 'one');
  db.fail = false;
  const w = new Vault(local, db);
  await w.restore();
  await w.flush();
  assert.equal(db.m.get(A), 'one');
});

test('the newest tab plays; the older one is told and no longer saves', async () => {
  const open = new Set();
  class Channel {
    constructor() {
      open.add(this);
    }
    postMessage(data) {
      for (const c of open) if (c !== this) c.onmessage?.({ data });
    }
    close() {
      open.delete(this);
    }
  }
  const lost = [];
  const local = new Local();
  const first = new Vault(local);
  claimTab(() => {
    lost.push('first');
    first.freeze();
  }, Channel);
  claimTab(() => lost.push('second'), Channel);
  assert.deepEqual(lost, ['first']);
  first.setItem(A, 'too late');
  assert.equal(local.getItem(A), null);
});
