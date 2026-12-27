// Device settings: controls, sound and graphics. Shared by every player on
// the device; versioned and validated on load.

import { TRACK_BY_ID, DEFAULT_TRACK } from '../data/tracks/index.js';

const KEY = 'pocketracers.settings';
const VERSION = 1;

export const DEFAULT_SETTINGS = Object.freeze({
  controlScheme: 'buttons', // 'buttons' | 'wheel' | 'tilt'
  steerSensitivity: 1, // 0.5 – 1.5
  tiltOffset: 0, // degrees, set by calibration
  autoAccelerate: true,
  buttonSize: 'm', // 's' | 'm' | 'l'
  swapSides: false,
  vibration: true,
  volume: 0.7, // 0 – 1 for everything, 0 = muted
  musicVolume: 0.6,
  engineVolume: 0.8,
  effectsVolume: 0.9,
  voiceVolume: 1, // spoken words for Little Drivers
  musicOn: true, // quick switches on the pause screen
  soundOn: true,
  graphics: 'auto', // 'auto' | 'low' | 'medium' | 'high'
  autoTier: 'high', // where Auto settled last time
  autoCeiling: 'high', // the best level Auto still tries on this device
  autoFails: 0, // how often that level turned out too slow while driving
  speedCheck: 0, // version of the speed check this device has done
  reduceEffects: false,
  pictures: true, // Little Drivers get screens with pictures instead of text
  sleepAfter: '60', // minutes of play a day before a Little Driver's car sleeps, or 'never'
  showFps: false,
  triedSchemes: [],
  backupAt: 0, // when the last backup was made (ms), 0 = never
  track: DEFAULT_TRACK, // free-drive map
});

const VALID = {
  controlScheme: ['buttons', 'wheel', 'tilt'],
  buttonSize: ['s', 'm', 'l'],
  graphics: ['auto', 'low', 'medium', 'high'],
  autoTier: ['low', 'medium', 'high'],
  autoCeiling: ['low', 'medium', 'high'],
  sleepAfter: ['30', '60', '120', 'never'],
  track: Object.keys(TRACK_BY_ID),
};

function sanitize(raw) {
  const s = { ...DEFAULT_SETTINGS, triedSchemes: [] };
  if (!raw || typeof raw !== 'object') return s;
  for (const key of Object.keys(DEFAULT_SETTINGS)) {
    const def = DEFAULT_SETTINGS[key];
    const v = raw[key];
    if (v === undefined || typeof v !== typeof def) continue;
    if (VALID[key] && !VALID[key].includes(v)) continue;
    if (typeof v === 'number' && !Number.isFinite(v)) continue;
    s[key] = Array.isArray(def) ? (Array.isArray(v) ? v.filter((x) => VALID.controlScheme.includes(x)) : []) : v;
  }
  s.steerSensitivity = Math.min(1.5, Math.max(0.5, s.steerSensitivity));
  for (const k of ['volume', 'musicVolume', 'engineVolume', 'effectsVolume', 'voiceVolume']) s[k] = Math.min(1, Math.max(0, s[k]));
  s.tiltOffset = Math.min(60, Math.max(-60, s.tiltOffset));
  return s;
}

export function loadSettings(storage = globalThis.localStorage) {
  try {
    const raw = JSON.parse(storage.getItem(KEY) || 'null');
    return sanitize(raw && raw.v === VERSION ? raw.data : null);
  } catch {
    return sanitize(null);
  }
}

export function saveSettings(settings, storage = globalThis.localStorage) {
  try {
    storage.setItem(KEY, JSON.stringify({ v: VERSION, data: settings }));
    return true;
  } catch {
    return false; // storage full / disabled: keep playing with in-memory settings
  }
}
