// Backups: every player's saves as one piece of text, to keep in a file or
// a note and to bring back on this or another device. Device settings, the
// performance log and ghost recordings are not part of it.
//
//   PR1.<deflated JSON, base64url>.<checksum>     (PR0: not deflated)

import { AVATARS, PLAYER_KEYS, sanitizeProfiles, scopedStorage } from './profiles.js';
import { Garage } from './garage.js';
import { Player } from './player.js';
import { Progress } from './progress.js';
import { Career } from './career.js';

const PROFILES = 'pocketracers.profiles';
const UNDO = 'pocketracers.undo';
const MAX_TEXT = 4e6;
const CODE = /PR([01])\.([\w-]+)\.([0-9a-z]{7})/;

const SAVE_KEYS = new Set([PROFILES, ...Object.keys(AVATARS).flatMap((id) => PLAYER_KEYS.map((k) => `${k}@${id}`))]);
/** Is this key a save that a backup replaces? */
export const isSave = (key) => SAVE_KEYS.has(key);

/** Short checksum: catches a code that was cut off or changed on the way. */
function checksum(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(36).padStart(7, '0');
}

function toBase64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
const fromBase64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

async function pack(json) {
  const raw = new TextEncoder().encode(json);
  let kind = 0;
  let bytes = raw;
  try {
    bytes = await through(raw, new CompressionStream('deflate-raw'));
    kind = 1;
  } catch {
    bytes = raw; // older browser: longer, but it works
  }
  const body = toBase64(bytes);
  return `PR${kind}.${body}.${checksum(body)}`;
}

async function unpack(text) {
  const m = CODE.exec(String(text).slice(0, MAX_TEXT).replace(/\s+/g, ''));
  if (!m) throw new Error('This is not a Pocket Racers backup.');
  const [, kind, body, sum] = m;
  if (checksum(body) !== sum) throw new Error('This backup is damaged or incomplete.');
  let bytes = fromBase64(body);
  if (kind === '1') {
    if (typeof DecompressionStream === 'undefined') throw new Error('This browser is too old to open this backup.');
    bytes = await through(bytes, new DecompressionStream('deflate-raw'));
  }
  return JSON.parse(new TextDecoder().decode(bytes));
}

/** All saves on this device as [[key, text]]. */
function collect(storage) {
  const out = [];
  for (const k of SAVE_KEYS) {
    const v = storage.getItem(k);
    if (typeof v === 'string') out.push([k, v]);
  }
  return out;
}

const mapStorage = (map) => ({ getItem: (k) => map.get(k) ?? null, setItem() {}, removeItem() {} });

/** Who is in a set of saves and how far they are. */
export function playersIn(entries) {
  const map = new Map(entries);
  const box = mapStorage(map);
  let list;
  try {
    list = sanitizeProfiles(JSON.parse(map.get(PROFILES) || 'null')).list;
  } catch {
    list = [];
  }
  return list.map((id) => {
    const s = scopedStorage(box, id);
    return { id, level: new Player(s).level, credits: new Progress(s).points, vehicles: new Garage(s).state.owned.length, stars: new Career(s).totalStars };
  });
}

/** Make a backup of everything in `storage`. */
export async function makeBackup(storage, now = Date.now()) {
  return pack(JSON.stringify({ app: 'pocketracers', v: 1, t: now, saves: Object.fromEntries(collect(storage)) }));
}

/**
 * Read a backup without changing anything.
 * @returns {time, entries, players}; throws an Error to show the player
 */
export async function readBackup(text) {
  let raw;
  try {
    raw = await unpack(text);
  } catch (e) {
    throw /backup/.test(e.message) ? e : new Error('This backup is damaged or incomplete.');
  }
  if (raw?.app !== 'pocketracers' || !raw.saves || typeof raw.saves !== 'object') throw new Error('This is not a Pocket Racers backup.');
  if (raw.v !== 1) throw new Error('This backup was made by a newer version of the game.');
  // Only known keys holding JSON; the stores check the contents themselves.
  const entries = Object.entries(raw.saves).filter(([k, v]) => {
    if (!isSave(k) || typeof v !== 'string') return false;
    try {
      return typeof JSON.parse(v) === 'object';
    } catch {
      return false;
    }
  });
  const players = playersIn(entries);
  if (!players.length) throw new Error('There are no players in this backup.');
  return { time: Number.isFinite(raw.t) ? raw.t : 0, entries, players };
}

/** Put a backup in place of what is here. Reload the page afterwards. */
export async function restoreBackup(vault, backup, { undo = true } = {}) {
  const before = collect(vault);
  const entries = [...backup.entries];
  // What was here stays available until the next restore.
  if (undo && playersIn(before).length) entries.push([UNDO, JSON.stringify(before)]);
  return vault.replace(entries, (k) => isSave(k) || k === UNDO);
}

/** The saves a restore replaced, as something restoreBackup() takes, or null. */
export function undoable(storage) {
  try {
    const entries = JSON.parse(storage.getItem(UNDO) || 'null')?.filter(([k, v]) => isSave(k) && typeof v === 'string');
    const players = entries ? playersIn(entries) : [];
    return players.length ? { time: 0, entries, players } : null;
  } catch {
    return null;
  }
}
