// Where saves live. localStorage gives instant reads when the game starts;
// IndexedDB keeps a second, more durable copy of every save and the large
// recordings. Each write carries a revision number, so when one copy is
// lost or older (cleared, full, half-written) the newer one is used.
//
// The stores (garage, career...) use a Vault exactly like localStorage.

const PREFIX = 'pocketracers.';
const REV = `${PREFIX}rev`;
const DB_NAME = 'pocketracers';
const WAIT = 1500; // ms: never hold up the game for the database

const done = (req) =>
  new Promise((ok, no) => {
    req.onsuccess = () => ok(req.result);
    req.onerror = () => no(req.error);
  });
const within = (promise, ms) => Promise.race([promise, new Promise((ok) => setTimeout(() => ok(null), ms))]);

/** Open the database: {save, large} async key-value stores, or null. */
export async function openDb(idb = globalThis.indexedDB) {
  if (!idb) return null;
  try {
    const opening = new Promise((ok, no) => {
      const r = idb.open(DB_NAME, 1);
      r.onupgradeneeded = () => {
        r.result.createObjectStore('save');
        r.result.createObjectStore('large');
      };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => no(r.error);
      r.onblocked = () => no(new Error('blocked'));
    });
    const db = await within(opening, WAIT);
    if (!db) return null;
    // A newer version of the game in another tab may upgrade the database.
    db.onversionchange = () => db.close();
    const store = (name) => ({
      get: async (key) => done(db.transaction(name).objectStore(name).get(key)),
      put: async (key, value) => done(db.transaction(name, 'readwrite').objectStore(name).put(value, key)),
      /** Every entry, as a Map. */
      async all() {
        const s = db.transaction(name).objectStore(name);
        const [keys, values] = await Promise.all([done(s.getAllKeys()), done(s.getAll())]);
        return new Map(keys.map((k, i) => [k, values[i]]));
      },
      /** Several entries together: all are written or none. */
      putAll: (entries) =>
        new Promise((ok, no) => {
          const t = db.transaction(name, 'readwrite');
          for (const [k, v] of entries) t.objectStore(name).put(v, k);
          t.oncomplete = () => ok();
          t.onerror = t.onabort = () => no(t.error);
        }),
    });
    return { save: store('save'), large: store('large') };
  } catch {
    return null; // private mode or blocked: localStorage alone then
  }
}

export class Vault {
  /**
   * @param local  localStorage, or null when it is blocked
   * @param db     the `save` store of openDb(), or null
   */
  constructor(local, db = null) {
    this.local = local;
    this.db = db;
    this.mem = new Map(); // what could not be written to localStorage
    this.queue = new Map();
    this.timer = 0;
    this.frozen = false;
    this.rev = this.number(this.read(REV));
  }

  number(v) {
    const n = Number(v);
    return Number.isSafeInteger(n) && n > 0 ? n : 0;
  }

  read(key) {
    try {
      return this.local?.getItem(key) ?? null;
    } catch {
      return null;
    }
  }

  localKeys() {
    try {
      return Array.from({ length: this.local?.length || 0 }, (_, i) => this.local.key(i)).filter((k) => k?.startsWith(PREFIX) && k !== REV);
    } catch {
      return [];
    }
  }

  /** Before anything is loaded: bring back whichever copy is newer. */
  async restore() {
    if (!this.db) return 'local';
    let kept;
    try {
      kept = await within(this.db.all(), WAIT);
    } catch {
      kept = null;
    }
    if (!kept) return 'local';
    const rev = this.number(kept.get(REV));
    let from = 'local';
    if (rev > this.rev) {
      from = 'database';
      for (const [k, v] of kept) {
        if (k === REV || typeof k !== 'string' || !k.startsWith(PREFIX)) continue;
        if (typeof v === 'string') this.writeLocal(k, v);
        else this.eraseLocal(k);
      }
      this.rev = rev;
      this.writeLocal(REV, String(rev));
    } else {
      // The local copy is newer, but part of it may have been wiped while
      // the game ran. (A save that was removed on purpose is null here.)
      for (const [k, v] of kept) {
        if (k !== REV && typeof v === 'string' && String(k).startsWith(PREFIX) && this.getItem(k) === null) this.writeLocal(k, v);
      }
    }
    // From here on both copies hold the same.
    for (const k of this.localKeys()) if (kept.get(k) !== this.getItem(k)) this.later(k, this.getItem(k));
    return from;
  }

  getItem(key) {
    return this.mem.has(key) ? this.mem.get(key) : this.read(key);
  }

  setItem(key, value) {
    if (this.frozen) return;
    this.rev++;
    this.writeLocal(key, value);
    this.writeLocal(REV, String(this.rev));
    this.later(key, value);
  }

  removeItem(key) {
    if (this.frozen) return;
    this.rev++;
    this.eraseLocal(key);
    this.writeLocal(REV, String(this.rev));
    this.later(key, null);
  }

  writeLocal(key, value) {
    try {
      this.local.setItem(key, value);
      this.mem.delete(key);
    } catch {
      this.mem.set(key, value); // full or blocked
    }
  }

  eraseLocal(key) {
    this.mem.delete(key);
    try {
      this.local.removeItem(key);
    } catch {
      /* blocked: nothing was stored */
    }
  }

  later(key, value) {
    if (!this.db) return;
    this.queue.set(key, value);
    this.timer ||= setTimeout(() => this.flush(), 60);
  }

  /** Write everything waiting to the database, in one go. */
  async flush() {
    clearTimeout(this.timer);
    this.timer = 0;
    if (!this.db || !this.queue.size || this.frozen) return;
    const entries = [...this.queue, [REV, this.rev]];
    this.queue.clear();
    try {
      await this.db.putAll(entries);
    } catch {
      /* localStorage still has it; the next start copies it over */
    }
  }

  /**
   * Swap in a whole set of saves (from a backup). Afterwards nothing is saved
   * any more, so what is still in memory can't overwrite it: reload the page.
   * @param entries  [[key, text]]  @param owns  (key) => part of what is replaced
   */
  async replace(entries, owns) {
    if (this.frozen) return false;
    clearTimeout(this.timer);
    this.timer = 0;
    const next = new Map(entries);
    const all = new Map(this.queue);
    for (const k of new Set([...this.localKeys(), ...this.mem.keys()])) {
      if (!owns(k) || next.has(k)) continue;
      this.eraseLocal(k);
      all.set(k, null);
    }
    for (const [k, v] of next) {
      this.writeLocal(k, v);
      all.set(k, v);
    }
    this.rev++;
    // If localStorage could not take it all, the database must win next time.
    const partial = this.mem.size > 0;
    this.writeLocal(REV, String(partial ? this.rev - 1 : this.rev));
    this.freeze();
    try {
      await this.db?.putAll([...all, [REV, this.rev]]);
      return !partial || !!this.db;
    } catch {
      return !partial;
    }
  }

  /** Stop saving: another tab has taken over. */
  freeze() {
    this.frozen = true;
    this.queue.clear();
  }
}

/**
 * Only one tab plays at a time, so two never overwrite each other's saves.
 * The newest tab wins; `onLost` runs in the older one.
 */
export function claimTab(onLost, Channel = globalThis.BroadcastChannel) {
  if (!Channel) return;
  const me = Math.random().toString(36).slice(2);
  const ch = new Channel('pocketracers-tab');
  ch.onmessage = (e) => {
    if (e.data && e.data !== me) {
      ch.close();
      onLost();
    }
  };
  ch.postMessage(me);
}
