// Loads and keeps GLB models. Files are fetched on demand, parsed once and
// kept in a small least-recently-used cache, so only the vehicles and world
// props in use occupy memory — never the whole collection.

import { parseGlb } from '../gl/glb.js';

export class ModelStore {
  constructor({ limit = 18, fetchFile = (url) => fetch(url) } = {}) {
    this.limit = limit;
    this.fetchFile = fetchFile;
    this.items = new Map(); // url -> {data, promise}; Map order = age
    this.pinned = new Set();
  }

  /** Parsed model if it is already in memory, else null. */
  peek(url) {
    const it = this.items.get(url);
    if (!it?.data) return null;
    this.items.delete(url);
    this.items.set(url, it);
    return it.data;
  }

  /** Load (or return) a model. Resolves to null when it can't be fetched. */
  load(url, { pin = false } = {}) {
    if (pin) this.pinned.add(url);
    const have = this.items.get(url);
    if (have) {
      this.items.delete(url);
      this.items.set(url, have);
      return have.promise;
    }
    const item = { data: null, promise: null };
    item.promise = (async () => {
      try {
        const res = await this.fetchFile(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        item.data = parseGlb(await res.arrayBuffer());
        this.trim();
        return item.data;
      } catch (err) {
        // Not cached yet and offline, or blocked: let a later call try again.
        this.items.delete(url);
        console.warn(`Model unavailable: ${url} (${err.message})`);
        return null;
      }
    })();
    this.items.set(url, item);
    return item.promise;
  }

  trim() {
    let extra = [...this.items].filter(([k, v]) => v.data && !this.pinned.has(k)).length - this.limit;
    for (const [k, v] of this.items) {
      if (extra <= 0) break;
      if (!v.data || this.pinned.has(k)) continue;
      this.items.delete(k);
      extra--;
    }
  }
}
