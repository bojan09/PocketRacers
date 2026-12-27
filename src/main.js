// Pocket Racers: brings simulation, renderer, input, audio, saves and screens
// together, and decides what happens next. Rules live in sim/, what a run is
// worth in core/campaign.js, the look of each screen in ui/.

import { GameLoop } from './core/loop.js';
import { loadSettings, saveSettings } from './core/settings.js';
import { Vault, openDb, claimTab } from './core/vault.js';
import { TRAFFIC_VEHICLES } from './data/cars.js';
import { makeVehicle, nitroColour, VEHICLE_BY_ID } from './data/vehicles.js';
import { Garage } from './core/garage.js';
import { GarageScreen } from './ui/garageScreen.js';
import { TRACK_BY_ID, DEFAULT_TRACK } from './data/tracks/index.js';
import { WORLDS, WORLD_BY_ID } from './data/worlds/index.js';
import { buildTrack3D } from './world/track3d.js';
import { DrivingSession, SPEED_TO_KMH } from './sim/session.js';
import { createRun, stuntVariant, lessonVariant } from './sim/challenge.js';
import { Lesson, LESSON_TRACK } from './sim/lesson.js';
import { Rescue, PER_RUN } from './sim/rescue.js';
import { RESCUER_BY_ID, RESCUE_TRACKS, RESCUE_PRIZE, PATIENTS, BROKEN_CARS, RUNAWAYS, FIRES } from './data/rescue.js';
import { GhostRecorder, GhostPlayer } from './sim/ghost.js';
import { OpenWorld } from './world/openWorld.js';
import { FreeSession } from './sim/freeDrive.js';
import { ExploreMap } from './world/explore.js';
import { Minimap } from './ui/minimap.js';
import { OpenWorldHud } from './ui/openWorldHud.js';
import { Renderer3D } from './render3d/renderer3d.js';
import { InputManager } from './input/inputManager.js';
import { tiltSupported } from './input/tilt.js';
import { GameAudio } from './audio/audio.js';
import { Hud } from './ui/hud.js';
import { mountTuningPanel } from './ui/tuning.js';
import { Progress } from './core/progress.js';
import { pickOpponents, rivalFor, vehicleFor, medalTimes } from './data/events.js';
import { cupEvent, CUP_BY_ID } from './data/championships.js';
import { eventOfTheDay, dayKey, goalText } from './data/challenges.js';
import { MODES, BONUS_EVENTS } from './data/modes.js';
import { Career } from './core/career.js';
import { Records } from './core/records.js';
import { Daily } from './core/daily.js';
import { Ghosts } from './core/ghosts.js';
import { Campaign, quickEvent } from './core/campaign.js';
import { ResultsScreen, RewardScreen } from './ui/raceScreens.js';
import { KidHome, KidResults, RescueScreen } from './ui/kidScreens.js';
import { WashScreen } from './ui/washScreen.js';
import { SleepScreen } from './ui/sleepScreen.js';
import { Bedtime, playDay } from './core/bedtime.js';
import { carPic } from './ui/parts.js';
import { CHAT, NOW, wordFor } from './audio/voice.js';
import { narrate } from './audio/narrator.js';
import { WorldsScreen, EventsScreen, CLASSIC } from './ui/worldsScreen.js';
import { TodayScreen } from './ui/todayScreen.js';
import { Achievements } from './core/achievements.js';
import { BadgesScreen } from './ui/badgesScreen.js';
import { AutoQuality, TIERS } from './core/autoQuality.js';
import { BlackBox } from './core/blackbox.js';
import { speedCheck, describeCheck, CHECK_VERSION } from './core/speedCheck.js';
import { LogPanel } from './ui/logPanel.js';
import { BackupPanel, RestoreScreen } from './ui/backupPanel.js';
import { restoreBackup } from './core/backup.js';
import { LessonCard, FirstCarScreen } from './ui/firstDrive.js';
import { GOALS, stampsOf, goalKind, isGold } from './data/stamps.js';
import { SEASON_BY_ID, SEASON_MAX, dressTrack, seasonAt, seasonEvents, seasonStars } from './data/seasons.js';
import { kitSlots } from './data/looks.js';
import { Player } from './core/player.js';
import { hydrateIcons } from './ui/icons.js';
import { EASIER } from './sim/ai.js';
import { Profiles, AVATARS } from './core/profiles.js';
import { ProfilesScreen, MapsScreen, Gate, GrownupScreen, updateHome } from './ui/homeScreens.js';
import { OfflinePanel } from './ui/offlinePanel.js';
import { LoadingScreen } from './ui/loadingScreen.js';

const $ = (id) => document.getElementById(id);
hydrateIcons();

// ------------------------------------------------------------------- saves

const storageOrNull = (() => {
  try {
    return window.localStorage;
  } catch {
    return null; // cookies blocked
  }
})();
// Frame rates and errors, from the first moment on.
const blackbox = new BlackBox(storageOrNull, { tab: tabId() });
window.addEventListener('error', (e) => blackbox.error(e.message, e.error?.stack || `${e.filename}:${e.lineno}`));
window.addEventListener('unhandledrejection', (e) => blackbox.error(e.reason?.message || e.reason, e.reason?.stack));
/** An id that survives a reload, so a crashed tab knows itself. */
function tabId() {
  try {
    return (sessionStorage['pocketracers-tab'] ||= Math.random().toString(36).slice(2));
  } catch {
    return '';
  }
}

const db = await openDb();
const vault = new Vault(storageOrNull, db?.save);
await vault.restore();
claimTab(() => {
  vault.freeze();
  pause();
  $('other-tab').hidden = false;
});

const settings = loadSettings(vault);
// Each player has their own saves; the stores below are re-pointed when the
// player changes.
const profiles = new Profiles(vault);
const mine = () => profiles.storageFor();
const garage = new Garage(mine());
const player = new Player(mine());
const progress = new Progress(mine());
const achievements = new Achievements(mine());
const explore = new ExploreMap(mine());
const career = new Career(mine());
const records = new Records(mine());
const daily = new Daily(mine());
const ghosts = new Ghosts(db?.large, profiles.current);
const campaign = new Campaign({ career, records, player, progress, daily, achievements, garage });

const bedtime = new Bedtime({ player, limit: () => (Number(settings.sleepAfter) || 0) * 60 });

// -------------------------------------------------------------- the machine

// The last few built maps are kept, so switching back is instant.
const builtTracks = new Map();
/** Versions of a map, by the part of its key after '#'. */
const VARIANTS = { stunt: stuntVariant, lesson: lessonVariant, rescue: lessonVariant, halloween: (def) => dressTrack(def, 'halloween'), winter: (def) => dressTrack(def, 'winter') };
function getTrack(key) {
  const [id, variant] = key.split('#');
  const T = builtTracks.get(key) || buildTrack3D(variant ? VARIANTS[variant](TRACK_BY_ID[id]) : TRACK_BY_ID[id]);
  builtTracks.delete(key);
  builtTracks.set(key, T);
  if (builtTracks.size > 3) builtTracks.delete(builtTracks.keys().next().value);
  return T;
}
let trackKey = settings.track; // a track id, or 'id#variant'
const track = getTrack(trackKey);
let car = makeVehicle(garage.selected, garage.custom(garage.selected), garage.upgrades(garage.selected));
const session = new DrivingSession(track, car);
// Open worlds (driving anywhere), built the first time they are visited.
const ISLAND = { id: 'island', name: 'Island', note: 'Open world' };
const BIG_LAND = { id: 'bigland', name: 'Big Land', note: 'Endless roads' };
const worlds = {}; // id -> { world, free }
let world = null;
let free = null;
let worldMode = false;
/** The session being driven right now (track or open world). */
const active = () => (worldMode ? free : session);
let renderer;
try {
  renderer = new Renderer3D($('game'), $('fx-overlay'), track, car, TRAFFIC_VEHICLES);
} catch (err) {
  $('no-webgl').hidden = false;
  $('screen-title').hidden = true;
  throw err;
}
const controlsEl = $('controls');
const input = new InputManager(controlsEl);
const audio = new GameAudio();
const hud = new Hud();
const canVibrate = typeof navigator.vibrate === 'function';
const sound = (k) => audio.ui(k);
const click = () => audio.click();
const carColour = () => `rgb(${nitroColour(car.paint).map((v) => Math.round(v * 255)).join(',')})`;
const openHud = new OpenWorldHud({
  minimap: new Minimap({ small: $('minimap'), big: $('world-map-canvas') }),
  explore,
  achievements,
  known: (id) => session.fun.known.has(id),
  colour: carColour,
});

// 'title', 'profiles', 'maps', 'garage', 'worlds', 'today', 'events', 'badges',
// 'grownup', 'loading', 'driving', 'paused' or 'results'
let mode = 'title';
let race = null; // the Race or Challenge being driven (null in free drive)
let raceEvent = null;
let raceAttempt = 0;
let resultsTimer = 0;
let origin = 'title'; // the screen a run was started from
let ghostRun = null; // { rec, play } in time trials
let roam = null; // { km, paid } while driving freely

// ---------------------------------------------------------------- settings

// Graphics: a fixed level, or Auto, which adapts to the device while driving
// and remembers where it settled.
let appliedQuality = null;
let autoQuality = null;
function applyQuality(level) {
  if (appliedQuality === level) return;
  appliedQuality = level;
  renderer.setQuality(level);
}
/** The graphics level for the log: "auto high" or "medium". */
const graphicsNow = () => `${autoQuality ? 'auto ' : ''}${appliedQuality}`;
function syncAutoLabel() {
  const l = autoQuality?.level;
  $('graphics-auto').textContent = l ? `Auto (${l[0].toUpperCase()}${l.slice(1)})` : 'Auto';
}
function applySettings() {
  input.configure(settings);
  session.steerSensitivity = settings.steerSensitivity;
  if (settings.graphics === 'auto') {
    autoQuality ||= new AutoQuality(settings.autoTier, settings.autoCeiling);
    applyQuality(autoQuality.level);
  } else {
    autoQuality = null;
    applyQuality(settings.graphics);
  }
  syncAutoLabel();
  renderer.reduceEffects = settings.reduceEffects;
  const fx = settings.soundOn ? 1 : 0;
  audio.setMix({ all: settings.volume, music: settings.musicOn ? settings.musicVolume : 0, engine: settings.engineVolume * fx, effects: settings.effectsVolume * fx, voice: settings.voiceVolume * fx });
  applyPlayer();
  $('pause-music').setAttribute('aria-pressed', String(settings.musicOn));
  $('pause-sound').setAttribute('aria-pressed', String(settings.soundOn));
  controlsEl.dataset.scheme = settings.controlScheme;
  controlsEl.dataset.auto = String(settings.autoAccelerate);
  controlsEl.dataset.swap = String(settings.swapSides);
  document.documentElement.style.setProperty('--size', { s: 0.82, m: 1, l: 1.18 }[settings.buttonSize]);
  $('fps').hidden = !settings.showFps;
  $('screen-grownup').querySelector('.panel').dataset.scheme = settings.controlScheme;
  if (!settings.triedSchemes.includes(settings.controlScheme)) settings.triedSchemes.push(settings.controlScheme);
  syncSettingsForm();
  saveSettings(settings, vault);
  requestAnimationFrame(() => input.touch.measure());
}

let kid = false;
/** What depends on who is playing: driving help, picture screens, the voice. */
function applyPlayer() {
  const little = profiles.littleDriver();
  session.assist = little;
  if (free) free.assist = little;
  kid = little && settings.pictures && profiles.list.length > 0;
  showMud(car.id);
  document.body.classList.toggle('kid', kid);
  hud.kid = garageScreen.kid = rewardScreen.kid = kid;
  audio.voice.on = little && settings.soundOn && settings.voiceVolume > 0;
}

function syncSettingsForm() {
  for (const el of document.querySelectorAll('[data-setting]')) {
    const key = el.dataset.setting;
    const v = settings[key];
    if (el.classList.contains('segmented')) {
      for (const b of el.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.value === v));
    } else if (el.type === 'checkbox') el.checked = v;
    else if (el.type === 'range') el.value = String(v);
  }
}

/**
 * First drive with graphics on Auto: time the real scene at each level and
 * start with one this device can keep up with.
 */
async function checkSpeed(id) {
  if (!autoQuality || settings.speedCheck >= CHECK_VERSION || document.hidden) return;
  await loadingScreen.show({ id, title: 'Checking your device', kicker: 'Only once', tip: 'Finding the best picture that still runs smoothly.' });
  await renderer.worldReady;
  const { gl } = renderer;
  const px = new Uint8Array(4);
  const result = await speedCheck(applyQuality, () => {
    if (worldMode) renderer.renderWorld(free, 1, 1 / 60);
    else renderer.render(session, 1, 1 / 60);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); // waits for the graphics chip
  });
  renderer.camDir = null;
  // Timings from a hidden page or a lost context mean nothing: ask again next time.
  if (!document.hidden && !renderer.lost) {
    Object.assign(settings, { autoTier: result.level, autoCeiling: result.ceiling, autoFails: 0, speedCheck: CHECK_VERSION });
    blackbox.speedCheck(describeCheck(result));
  }
  autoQuality = null;
  applySettings();
  await loadingScreen.hide();
}

/** Auto changed the level while driving. A level that fails twice is given up. */
function autoChanged(level) {
  const down = TIERS.indexOf(level) < TIERS.indexOf(settings.autoTier);
  if (down && ++settings.autoFails >= 2) {
    settings.autoCeiling = level;
    settings.autoFails = 0;
  }
  applyQuality(level);
  settings.autoTier = level;
  saveSettings(settings, vault);
  syncAutoLabel();
  blackbox.quality(level);
}

/** Turn on tilt steering. Must run inside a user gesture for iOS. */
async function enableTilt() {
  if (!tiltSupported()) return 'unsupported';
  const permission = await input.tilt.requestPermission();
  if (permission !== 'granted') return permission;
  const hasData = await input.tilt.start();
  return hasData ? 'granted' : 'unsupported';
}

async function chooseScheme(scheme) {
  if (scheme === 'tilt') {
    const result = await enableTilt();
    if (result !== 'granted') {
      hud.toast(result === 'denied' ? 'Motion access was not allowed. Using buttons instead.' : 'Tilt is not available on this device. Using buttons instead.', 2600);
      settings.controlScheme = 'buttons';
      applySettings();
      return false;
    }
    settings.tiltOffset = input.tilt.calibrate();
  } else {
    input.tilt.stop();
  }
  settings.controlScheme = scheme;
  applySettings();
  return true;
}

// ------------------------------------------------------------------ screens

/** Save everything that has changed. */
function saveAll() {
  campaign.save();
  explore.save();
}

/** Hide every menu and the driving interface. */
function clearScreens() {
  blackbox.hold();
  for (const s of Object.values(menus)) s.close();
  resultsScreen.close();
  kidResults.close();
  rewardScreen.close();
  $('screen-pause').hidden = true;
  $('hud').hidden = true;
  controlsEl.hidden = true;
  input.releaseAll();
  input.touch.enabled = false;
}

/** Open a menu screen. Anything being driven must have been left first. */
function go(name, ...args) {
  if (!BEDSIDE.includes(name) && tired()) return go('sleep', profiles.current);
  clearScreens();
  mode = name;
  audio.scene('menu');
  menus[name].open(...args);
}

// --- bedtime (see core/bedtime.js)

/** Screens that can be opened while the car sleeps. */
const BEDSIDE = ['sleep', 'profiles', 'grownup', 'restore', 'firstcar'];
const hasBedtime = () => profiles.list.length > 0 && profiles.littleDriver();
/** Must the car sleep now? (Asked before every drive and screen.) */
function tired() {
  if (!hasBedtime()) return false;
  if (bedtime.roll()) audio.voice.say('morning');
  return bedtime.due;
}
/** Nothing starts any more: true once the car has gone to sleep instead. */
function toBed() {
  if (!tired()) return false;
  toTitle();
  return true;
}
function wakeCar() {
  bedtime.wake();
  saveAll();
  go('title');
  audio.ui('win');
  audio.voice.say('morning', NOW);
}
const IDLE = 20000; // ms without a tap in a menu: nobody is playing
let touchedAt = -IDLE;
for (const t of ['pointerdown', 'keydown']) window.addEventListener(t, () => (touchedAt = performance.now()), true);
let restSaved = 0; // seconds since the play time was last saved
let nodding = 0; // seconds until the car is home, once it is time
/** Count the play time; the sky, the voice and the car follow. */
function passTime(dt) {
  $('dozing').classList.toggle('on', nodding > 0);
  if (!hasBedtime()) {
    renderer.dusk = nodding = 0;
    return;
  }
  const { rest } = player;
  if (mode === 'sleep') {
    nodding = 0;
    renderer.dusk = 1;
    if ((restSaved += dt) > 5) {
      restSaved = 0;
      if (bedtime.roll()) wakeCar();
    }
    return;
  }
  if (nodding) {
    nodding = Math.max(0, nodding - dt);
    if (!nodding) toTitle();
    return;
  }
  const busy = mode === 'paused' || mode === 'loading' || BEDSIDE.includes(mode) || !$('screen-reward').hidden || !$('screen-gate').hidden;
  const here = rest.dusk > 0 || performance.now() - touchedAt < IDLE;
  const doing = busy ? null : mode === 'driving' ? (race ? 'race' : 'roam') : here ? 'menu' : null;
  if (doing) {
    const now = bedtime.step(dt, doing);
    if (now === 'dusk') audio.voice.say('dusk');
    else if (now === 'home') {
      audio.voice.say('home', NOW);
      nodding = 3.2;
    }
    if ((restSaved += dt) > 20) {
      restSaved = 0;
      player.dirty = true;
      player.save();
    }
  }
  renderer.dusk = bedtime.level;
}

/** Is this drive one that fills the stamps of a vehicle? (Own ones, not yet gold.) */
const earning = () => !(race instanceof Lesson) && garage.owns(car.id) && !isGold(player.stamps, car.id);

function showDriving() {
  clearScreens();
  $('hud').hidden = false;
  controlsEl.hidden = false;
  input.touch.enabled = true;
  mode = 'driving';
  hud.setStamps(earning() ? stampsOf(player.stamps, car.id) : null);
  autoQuality?.reset();
  blackbox.go({ car: car.id, q: blackbox.run?.s ? blackbox.run.q : graphicsNow() });
  audio.resume();
  requestAnimationFrame(() => input.touch.measure());
}

function pause() {
  if (mode !== 'driving') return;
  mode = 'paused';
  blackbox.hold();
  settleRoam();
  saveAll();
  input.releaseAll();
  input.touch.enabled = false;
  audio.quiet();
  syncSettingsForm();
  $('screen-pause').hidden = false;
}

function resume() {
  audio.unlock();
  $('screen-pause').hidden = true;
  showDriving();
}

/**
 * Switch to another map, behind the loading screen if it isn't up already.
 * @param key a track id, or 'id#variant' (see VARIANTS)
 */
async function loadTrack(key, info = null) {
  if (key === trackKey) return;
  const id = key.split('#')[0];
  const def = TRACK_BY_ID[id];
  await loadingScreen.show({ id, title: def.name, kicker: def.world ? WORLD_BY_ID[def.world].name : 'Classic circuit', ...info });
  const T = getTrack(key);
  trackKey = key;
  session.setTrack(T);
  renderer.setTrack(T);
  renderer.setRacers([]);
  await loadingScreen.hide(renderer.worldReady);
}

/** Pay for the free drive so far (safe to call at any time). */
function settleRoam() {
  if (!roam) return null;
  const now = { score: active().fun.score, km: roam.km };
  const got = campaign.finishRoam(now, roam.paid);
  roam.paid = now;
  roam.credits = (roam.credits || 0) + got.credits;
  return got;
}

/** Leave whatever is being driven: back to an empty road in one's own car. */
function leaveRun() {
  clearTimeout(resultsTimer);
  blackbox.stop();
  if (race || roam) bedtime.back();
  if (roam) {
    settleRoam();
    if (roam.credits > 0) badgesScreen.notice({ icon: 'globe', kicker: 'Free drive', text: `${roam.km.toFixed(1)} km`, credits: roam.credits });
    roam = null;
  }
  if (race) {
    if (race instanceof Rescue) applyPlayer();
    if (race instanceof Lesson) {
      lessonCard.hide();
      applyPlayer();
      syncFinds();
    }
    race = null;
    raceEvent = null;
    ghostRun = null;
    renderer.setGhost(null);
    hud.setRace(null);
    session.gravityScale = 1;
    session.trafficCount = session.track.def.trafficCount ?? 0;
    renderer.setRacers([]);
  }
  leaveWorld();
  if (car.id !== garage.selected) useVehicle(garage.selected);
  session.reset();
}

function toTitle() {
  leaveRun();
  saveAll();
  if (updateReady) {
    vault.flush().finally(() => location.reload());
    return;
  }
  go('title');
  showRewards();
  enforceLandscape();
}

/** From results or pause: back to the screen the run was started from. */
function leaveToOrigin() {
  const to = origin;
  const e = raceEvent;
  if (to === 'title') return toTitle();
  leaveRun();
  saveAll();
  if (to === 'worlds') go('worlds', e?.world || (e ? CLASSIC : undefined));
  else if (to === 'today') go('today', e?.cup ? 'cups' : e?.season ? 'season' : 'daily');
  else if (to === 'grownup') openSettings();
  else go(to);
  showRewards();
}

/** Level-ups and vehicles won, then whatever comes next. */
function showRewards(then) {
  const items = campaign.pending.splice(0);
  if (items.length) rewardScreen.run(items, then);
  else then?.();
}

/** Make `id` the player's vehicle (session, renderer, engine sound). */
function useVehicle(id, reset = true) {
  car = makeVehicle(id, garage.custom(id), garage.upgrades(id));
  session.setCar(car, reset);
  free?.setCar(car);
  renderer.setVehicle(car);
  showMud(id);
  audio.setEngine(car.engine, car.id);
  loadingScreen.car = id;
  controlsEl.style.setProperty('--nitro', carColour());
}

// Little Drivers' cars get dirty, by the kilometre and faster beside the
// road, until somebody washes them.
const MUD_PER_KM = 7;
const MUD_OFFROAD = 1.6; // a second
const MUD_BY = { smash: 1, prop: 1, jump: 2, trick: 2 };
const DIRTY = 55; // the home screen asks for a wash
/** Put the mud of vehicle `id` on the one in the picture. */
function showMud(id) {
  renderer.mudLevel = kid ? (player.mud[id] || 0) / 100 : 0;
  if (renderer.mudLevel > 0) renderer.startWash();
}
let soil = 0;
/** Driving on: `n` percent dirtier. */
function dirty(n) {
  if (!kid || !garage.owns(car.id)) return;
  soil += n;
  if (soil < 0.5) return;
  player.setMud(car.id, (player.mud[car.id] || 0) + soil);
  soil = 0;
  renderer.mudLevel = player.mud[car.id] / 100;
}

const loadingScreen = new LoadingScreen();
/** What the voice says about a prize. */
const PRIZE_LINES = { world: 'world', look: 'look', gold: 'gold', vehicle: 'newcar' };
const rewardScreen = new RewardScreen({
  sound,
  onGold: (id) => {
    garage.setLook(id, { finish: 'gold' });
    if (car.id === id) useVehicle(id, false);
  },
  onShow: (kind) => PRIZE_LINES[kind] && audio.voice.say(PRIZE_LINES[kind]),
});

let garageFrom = 'title';
const garageScreen = new GarageScreen({
  garage,
  progress,
  player,
  unlockCtx: () => campaign.ctx(),
  click,
  sound,
  onPreview: (id) => {
    renderer.setVehicle(makeVehicle(id, garage.custom(id), garage.upgrades(id)));
    showMud(id);
  },
  onLook: (v) => audio.voice.speak(wordFor(v), NOW),
  onUnlock: () => {
    hud.toast('Unlocked');
    campaign.prizes();
  },
  onDrive: (id) => {
    useVehicle(id);
    closeGarage();
  },
  onBack: () => {
    useVehicle(garage.selected);
    closeGarage();
  },
});
function openGarage() {
  garageFrom = mode === 'worlds' ? 'worlds' : 'title';
  go('garage');
  audio.voice.say('cars');
}
function closeGarage() {
  if (garageFrom === 'worlds') {
    go('worlds');
    showRewards();
  } else toTitle();
}

// -------------------------------------------------------------------- runs

/** One race in four gets a small twist, once the basics are known. */
function pickBonus(e) {
  if (e.bonus) return e.bonus;
  if (e.cup || e.day || !['race', 'elimination'].includes(e.mode) || career.totalStars < 6 || Math.random() > 0.25) return null;
  const ids = Object.keys(BONUS_EVENTS);
  return ids[Math.floor(Math.random() * ids.length)];
}

let starting = false;
/** Drive an event: career, world, quick race, cup round or event of the day. */
async function startEvent(e) {
  if (starting || toBed()) return;
  starting = true;
  try {
    audio.unlock();
    // Tilt permission has to be asked for while still inside the tap.
    const tilt = settings.controlScheme === 'tilt' ? chooseScheme('tilt') : null;
    if (!['driving', 'paused', 'results', 'loading'].includes(mode)) origin = mode;
    leaveRun();
    clearScreens();
    mode = 'loading';
    blackbox.start({ where: e.track, mode: e.mode, car: car.id, q: graphicsNow() });
    const variant = e.variant || (e.mode === 'stunt' && TRACK_BY_ID[e.track].world ? 'stunt' : '');
    await loadTrack(variant ? `${e.track}#${variant}` : e.track, { title: e.name, tip: MODES[e.mode].rule, ...(e.season && { kicker: SEASON_BY_ID[e.variant].name }) });
    await tilt;
    const v = vehicleFor(e, garage);
    useVehicle(v.id, false);
    raceEvent = e;
    raceAttempt++;
    const M = MODES[e.mode];
    const bonus = pickBonus(e);
    race = createRun(session, {
      mode: e.mode,
      laps: e.laps,
      difficulty: profiles.littleDriver() ? EASIER[e.difficulty] : e.difficulty,
      opponents: e.mode === 'rival' ? [rivalFor(e, WORLD_BY_ID[e.world].rival)] : M.field ? pickOpponents(e, car, M.field, e.cup ? 7 : raceAttempt) : [],
      gridSlot: e.mode === 'rival' ? 1 : 3,
      bonus,
      mods: e.mods,
    });
    renderer.setRacers(session.racers);
    ghostRun = null;
    if (e.mode === 'timetrial') {
      const old = await ghosts.get(e.track, e.laps);
      ghostRun = { rec: new GhostRecorder(), play: old ? new GhostPlayer(old, session.track) : null };
      renderer.setGhost(old ? makeVehicle(VEHICLE_BY_ID[old.car] ? old.car : car.id) : null);
    }
    hud.setRace(race);
    achievements.visitMap(e.track);
    await checkSpeed(e.track);
    audio.scene('race', TRACK_BY_ID[e.track], e.season ? SEASON_BY_ID[e.variant].music : null);
    showDriving();
    if (bonus) hud.toast(`${BONUS_EVENTS[bonus].name}: ${BONUS_EVENTS[bonus].text}`, 3000);
    else if (v.loaner) hud.toast(`Loaned to you: ${car.name}`, 2400);
    else if (M.goals) hud.toast(M.rule, 3000);
    else if (ghostRun?.play) hud.toast('Race your own ghost', 2200);
  } finally {
    starting = false;
  }
}

function startCup(cup, round) {
  startEvent(cupEvent(cup, round));
}

/** Teach the controls by driving; the first time it wins a vehicle. */
async function startLesson() {
  if (starting || toBed()) return;
  starting = true;
  try {
    audio.unlock();
    const tilt = settings.controlScheme === 'tilt' ? chooseScheme('tilt') : null;
    if (!['driving', 'paused', 'results', 'loading'].includes(mode)) origin = mode;
    leaveRun();
    clearScreens();
    mode = 'loading';
    blackbox.start({ where: LESSON_TRACK, mode: 'first drive', car: car.id, q: graphicsNow() });
    await loadTrack(`${LESSON_TRACK}#lesson`, { title: 'First drive', kicker: 'About a minute', tip: 'Steer, burn nitro, drift, and take a car down.' });
    await tilt;
    session.assist = true;
    race = new Lesson(session, { rival: makeVehicle('dusty') });
    renderer.setRacers(session.racers);
    hud.setRace(race);
    await checkSpeed(LESSON_TRACK);
    audio.scene('race', TRACK_BY_ID[LESSON_TRACK]);
    lessonCard.show(race, matchMedia('(pointer: coarse)').matches ? settings.controlScheme : 'keys');
    showDriving();
  } finally {
    starting = false;
  }
}

let rescueTrack = -1;
/** Three small jobs with a rescue vehicle, on one of the easy maps. */
async function startRescue(id) {
  if (starting || toBed()) return;
  starting = true;
  try {
    audio.unlock();
    const tilt = settings.controlScheme === 'tilt' ? chooseScheme('tilt') : null;
    if (!['driving', 'paused', 'results', 'loading'].includes(mode)) origin = mode;
    leaveRun();
    clearScreens();
    mode = 'loading';
    const { job } = RESCUER_BY_ID[id];
    // Stay on a map for two rescues, then on to the next: less waiting.
    if (rescueTrack < 0) rescueTrack = Math.floor(Math.random() * RESCUE_TRACKS.length) * 2;
    const where = RESCUE_TRACKS[(rescueTrack++ >> 1) % RESCUE_TRACKS.length];
    useVehicle(id, false);
    blackbox.start({ where, mode: `rescue: ${job}`, car: id, q: graphicsNow() });
    await loadTrack(`${where}#rescue`, { title: 'Rescue' });
    await tilt;
    session.assist = true;
    const pick = (list) => list.slice().sort(() => Math.random() - 0.5).slice(0, PER_RUN);
    const cars = job === 'tow' ? pick(BROKEN_CARS) : job === 'chase' ? pick(RUNAWAYS) : [];
    race = new Rescue(session, { job, cars: cars.map((c) => makeVehicle(c)), whom: job === 'fire' ? pick(FIRES) : pick(PATIENTS) });
    renderer.setRacers(session.racers);
    hud.setRace(race);
    achievements.visitMap(where);
    await checkSpeed(where);
    audio.scene('race', TRACK_BY_ID[where]);
    showDriving();
    audio.siren(car.siren);
  } finally {
    starting = false;
  }
}

/** Every rescue ends well: three stars, and back to who needs help next. */
function finishRescue() {
  bedtime.back();
  campaign.grant(RESCUE_PRIZE);
  saveAll();
  clearScreens();
  mode = 'results';
  audio.scene('results');
  audio.ui('win');
  kidResults.show({ profile: profiles.current, stars: 3, car: { id: car.id, stamps: garage.owns(car.id) && stampsOf(player.stamps, car.id), gold: garage.owns(car.id) && garage.custom(car.id).finish === 'gold' } });
  audio.voice.say('hero');
}

/** The first drive is over: pick a vehicle, or just carry on. */
function finishLesson() {
  if (player.feats.lesson || !firstCarScreen.offers().length) {
    leaveToOrigin();
    return;
  }
  leaveRun();
  go('firstcar');
}

function skipLesson() {
  sound('back');
  leaveRun();
  if (profiles.current) toTitle();
  else go('profiles', 'new');
}

/** Hand over the vehicle won in the first drive. */
function giveFirstCar(id) {
  garage.award(id);
  garage.select(id);
  player.feats.lesson = 1;
  player.dirty = true;
  campaign.grant({ credits: 500 });
  useVehicle(id);
  syncGarageStats();
  saveAll();
}

function showResults() {
  if (!race?.results) return;
  if (race instanceof Lesson) {
    finishLesson();
    return;
  }
  if (race instanceof Rescue) {
    finishRescue();
    return;
  }
  bedtime.back();
  keepSaves();
  // Badges earned now show as chips in the results panel.
  badgesScreen.inline = $('results-badges');
  badgesScreen.inline.textContent = '';
  const r = race.results;
  const e = raceEvent;
  const score = session.fun.score;
  if (ghostRun && !r.eliminated) ghosts.offer(e.track, e.laps, { car: car.id, time: r.time, data: ghostRun.rec.data });
  // With picture screens every finish earns a star, so there is always a next race.
  const s = campaign.finish({ event: e, results: r, car, score, atLeast: kid ? 1 : 0 });
  clearScreens();
  badgesScreen.inline = $('results-badges');
  mode = 'results';
  audio.scene('results');
  audio.ui(s.won ? 'win' : 'done');
  // What the Next button leads to.
  next = null;
  if (s.cup) next = s.cup.last ? null : { label: `Round ${s.cup.round + 2}`, event: cupEvent(s.cup.cup, s.cup.round + 1) };
  else if (e.season) {
    const up = seasonAt(daily.now())?.key === e.season && nextInSeason(e.slug);
    if (up) next = { label: 'Next', event: up };
  } else if (!e.quick && !e.day) {
    const up = (e.world && campaign.nextInWorld(e.world, e, tooHard)) || nextEvent();
    if (up !== e) next = { label: 'Next', event: up };
  }
  const owned = garage.owns(car.id);
  if (kid) {
    kidResults.show({ profile: profiles.current, stars: s.stars, car: { id: car.id, stamps: owned && stampsOf(player.stamps, car.id), gold: owned && garage.custom(car.id).finish === 'gold' } });
    audio.voice.say(s.won ? 'win' : 'done');
    return;
  }
  resultsScreen.show(s, {
    avatar: AVATARS[profiles.current]?.icon,
    medals: r.challenge ? r.goals : e.mode === 'timetrial' ? medalTimes(e, car) : null,
    next: next?.label,
    car: owned ? { id: car.id, stamps: stampsOf(player.stamps, car.id), gold: garage.custom(car.id).finish === 'gold' } : null,
  });
}
let next = null;

let asked = false;
/** Something worth keeping now: ask the browser not to clear it. (Firefox would interrupt with a question.) */
function keepSaves() {
  if (asked || /firefox/i.test(navigator.userAgent)) return;
  asked = true;
  navigator.storage?.persist?.().then((kept) => (backupPanel.kept = kept)).catch(() => {});
}

/** Fun without reading a rule or watching a clock. */
const KID_MODES = ['race', 'rival', 'smash', 'stunt'];
/** Little Drivers aren't sent to knockout races, nor to rules they can't read. */
const tooHard = (e) => (kid ? !KID_MODES.includes(e.mode) : profiles.littleDriver() && e.mode === 'elimination');
/** What Play starts. */
const nextEvent = () => campaign.nextEvent(tooHard);

const resultsScreen = new ResultsScreen({
  click,
  onRetry: () => {
    const e = raceEvent;
    showRewards(() => startEvent(e));
  },
  onNext: () => {
    const e = next.event;
    showRewards(() => startEvent(e));
  },
  onLeave: () => leaveToOrigin(),
});
resultsScreen.onClose = () => (badgesScreen.inline = null);
const kidResults = new KidResults({
  sound,
  onNext: () => {
    if (race instanceof Rescue) {
      leaveToOrigin();
      if ($('screen-reward').hidden) audio.voice.say('help');
      return;
    }
    const e = next?.event || raceEvent;
    showRewards(() => startEvent(e));
  },
  onLeave: () => (race instanceof Rescue ? toTitle() : leaveToOrigin()),
});

/** Drive a track with no rules. */
async function startRoam(id) {
  if (starting || toBed()) return;
  starting = true;
  try {
    audio.unlock();
    // Ask for tilt permission first, while still inside the tap.
    const tilt = chooseScheme(settings.controlScheme);
    origin = mode === 'maps' ? 'title' : mode;
    leaveRun();
    clearScreens();
    mode = 'loading';
    blackbox.start({ where: id, mode: 'free drive', car: car.id, q: graphicsNow() });
    if (id === ISLAND.id || id === BIG_LAND.id) await enterWorld(id);
    else {
      settings.track = id;
      saveSettings(settings, vault);
      await loadTrack(id);
      session.reset();
      achievements.visitMap(id);
      audio.scene('race', TRACK_BY_ID[id]);
    }
    await tilt;
    roam = { km: 0, paid: { score: 0, km: 0 }, credits: 0 };
    await checkSpeed(id);
    showDriving();
  } finally {
    starting = false;
  }
}

/** Drive anywhere: the island, or Big Land (endless). */
async function enterWorld(id = ISLAND.id) {
  if (worldMode) leaveWorld();
  await loadingScreen.show({ id, title: id === ISLAND.id ? ISLAND.name : BIG_LAND.name, kicker: 'Open world', tip: 'Go anywhere. Drive through a flag to start a race, tap the small map to see where you are.' });
  if (!worlds[id]) {
    const w = new OpenWorld({ endless: id === BIG_LAND.id });
    worlds[id] = { world: w, free: new FreeSession(w, car) };
    if (!w.endless) explore.setWorld(w);
  }
  ({ world, free } = worlds[id]);
  free.setCar(car);
  free.reset();
  free.assist = profiles.littleDriver();
  free.steerSensitivity = session.steerSensitivity;
  free.fun.known = session.fun.known;
  renderer.setWorld(world, TRACK_BY_ID[DEFAULT_TRACK].palette);
  worldMode = true;
  openHud.show(world, free);
  audio.scene('race', { id });
  await loadingScreen.hide();
}

function leaveWorld() {
  if (!worldMode) return;
  worldMode = false;
  openHud.hide();
  explore.save();
  renderer.freeWorldChunks();
  renderer.camDir = null;
  trackKey = ''; // the open world replaced the track in the renderer
}

// -------------------------------------------------------------------- menus

const badgesScreen = new BadgesScreen({
  achievements,
  player,
  career,
  records,
  garage,
  click,
  onBack: () => {
    sound('back');
    toTitle();
  },
});
achievements.onEarn = (a) => {
  campaign.grant({ credits: a.reward });
  badgesScreen.pop(a);
  audio.ui('badge');
  if (mode === 'garage') garageScreen.render?.();
};
daily.onDone = (g) => {
  campaign.goalDone(g);
  badgesScreen.notice({ icon: 'calendar', kicker: g.weekly ? 'Weekly challenge done' : 'Daily challenge done', text: goalText(g.goal), credits: g.credits });
  audio.ui('badge');
};

const worldsScreen = new WorldsScreen({ campaign, career, player, records, garage, sound, car: () => car, onStart: startEvent, onRoam: startRoam, onGarage: openGarage, onBack: () => toTitle() });
const todayScreen = new TodayScreen({ daily, player, garage, sound, onEvent: startEvent, onCup: startCup, onBack: () => toTitle() });
const eventsScreen = new EventsScreen({ career, garage, sound, onPick: startEvent, onBack: () => toTitle() });
const mapsScreen = new MapsScreen({ sound, current: () => (settings.track in TRACK_BY_ID ? settings.track : ISLAND.id), extras: [ISLAND, BIG_LAND], onBack: () => toTitle(), onPick: startRoam });

const gate = new Gate({ sound });
const profilesScreen = new ProfilesScreen({
  profiles,
  sound,
  onPick: usePlayer,
  onAdd: (id, little) => {
    if (id) {
      saveAll();
      profiles.add(id);
      profiles.setLittleDriver(id, little);
      usePlayer(id, firstCar);
    } else gate.ask((ok) => ok && profilesScreen.open('new'));
  },
});
// A vehicle won before there was a player to give it to.
let firstCar = null;
const firstCarScreen = new FirstCarScreen({
  garage,
  sound,
  onPick: (id) => {
    if (profiles.current) {
      giveFirstCar(id);
      toTitle();
    } else {
      firstCar = id;
      go('profiles', 'new');
    }
  },
});
const lessonCard = new LessonCard({ onSkip: skipLesson });

const backupPanel = new BackupPanel({
  vault,
  settings,
  sound,
  beforeSave: saveAll,
  onSaved: () => {
    settings.backupAt = Date.now();
    saveSettings(settings, vault);
  },
  onRestore: () => go('restore', 'grownup'),
  onUndo: async (backup) => {
    if (backup && (await restoreBackup(vault, backup, { undo: false }))) location.reload();
  },
});
const restoreScreen = new RestoreScreen({
  vault,
  sound,
  onClose: () => {
    if (restoreFrom === 'grownup') openSettings();
    else toTitle();
  },
  onDone: () => location.reload(),
});
let restoreFrom = 'title';

const offlinePanel = new OfflinePanel();
const logPanel = new LogPanel({
  blackbox,
  settings,
  gl: renderer.gl,
  sound,
  onCheckAgain: () => {
    settings.speedCheck = 0;
    saveSettings(settings, vault);
  },
});
const grownupScreen = new GrownupScreen({
  profiles,
  sound,
  onLittleDriver: (id, on) => {
    profiles.setLittleDriver(id, on);
    applyPlayer();
  },
  onRemove: (id) => {
    const wasCurrent = id === profiles.current;
    profiles.remove(id);
    if (wasCurrent) rebindPlayer();
  },
  onAdd: () => go('profiles', 'new'),
  onRaces: () => go('events'),
  onLesson: startLesson,
  onDone: () => toTitle(),
});
function openSettings() {
  go('grownup');
  syncSettingsForm();
  restNote();
  offlinePanel.refresh();
  logPanel.refresh();
  backupPanel.refresh();
}

/** What a button on the home screens does. */
const opener = (fn, lock = false) => () => {
  audio.unlock();
  sound('open');
  if (lock) lockLandscape();
  fn();
};
const askGrownup = () => {
  audio.unlock();
  click();
  gate.ask((ok) => {
    if (ok) openSettings();
  });
};
/** The next event of the season going on, or null. */
function nextInSeason(after = '') {
  const on = seasonAt(daily.now());
  const list = on ? seasonEvents(on).filter((x) => !tooHard(x)) : [];
  const won = (x) => player.season[`${on.key}:${x.slug}`] || 0;
  return list.find((x) => x.slug !== after && !won(x)) || (after ? null : list.sort((a, b) => won(a) - won(b))[0]) || null;
}
const kidHome = new KidHome({
  onNudge: () => audio.voice.say('play', CHAT),
  go: {
    play: opener(() => {
      audio.voice.say('play');
      startEvent(nextEvent());
    }, true),
    who: opener(() => go('profiles', 'pick')),
    grownup: askGrownup,
    season: opener(() => startEvent(nextInSeason()), true),
    explore: opener(() => {
      go('maps');
      audio.voice.say('explore');
    }, true),
    rescue: opener(openRescue, true),
    wash: opener(() => {
      toWash(garage.selected);
      go('wash');
    }, true),
    cars: opener(openGarage),
  },
});
let washing = ''; // the vehicle in the car wash
const washScreen = new WashScreen({
  renderer,
  audio,
  level: () => (player.mud[washing] || 0) / 100,
  onStart: () => {
    audio.voice.say('wash', NOW);
    audio.voice.say('rub');
  },
  onRub: () => audio.voice.say('rub', CHAT),
  onClean: () => {
    player.setMud(washing, 0);
    campaign.grant({ credits: 50 });
    saveAll();
    audio.ui('win');
    audio.voice.say('clean', NOW);
    $('wash-next').replaceChildren(carPic(nextToWash()));
  },
  onNext: () => {
    sound('open');
    toWash(nextToWash());
    washScreen.start();
  },
  onLeave: (left) => {
    sound('back');
    if (left < 1 && player.mud[washing]) player.setMud(washing, player.mud[washing] * left);
    useVehicle(garage.selected);
    toTitle();
  },
});
/** Roll a vehicle onto the turntable of the car wash. */
function toWash(id) {
  washing = id;
  renderer.setVehicle(makeVehicle(id, garage.custom(id), garage.upgrades(id)));
}
/** The dirtiest of the others, or simply the next one in the garage. */
function nextToWash() {
  const { owned } = garage.state;
  const others = owned.filter((id) => id !== washing);
  const worst = others.sort((a, b) => (player.mud[b] || 0) - (player.mud[a] || 0))[0];
  return player.mud[worst] ? worst : owned[(owned.indexOf(washing) + 1) % owned.length];
}
function openRescue() {
  go('rescue');
  if (mode !== 'rescue') return;
  audio.voice.say('help');
}
const rescueScreen = new RescueScreen({
  sound,
  onPick: (id) => {
    sound('open');
    startRescue(id);
  },
  onBack: () => toTitle(),
});

const sleepScreen = new SleepScreen({
  onSleep: () => {
    bedtime.sleep();
    saveAll();
    renderer.asleep = true;
    audio.scene('sleep');
    audio.voice.say('night');
  },
  onPoke: () => {
    audio.unlock();
    if (renderer.nap) renderer.nap.poke = 1;
    audio.ui('tap');
    audio.voice.say('shh', CHAT);
  },
  onWho: () => {
    audio.unlock();
    sound('open');
    go('profiles', 'pick');
  },
  onWake: () => {
    audio.unlock();
    click();
    gate.ask((ok) => ok && wakeCar());
  },
  onGrownup: () => askGrownup(),
});

/** For grown-ups: how long the Little Drivers have played today. */
function restNote() {
  const today = playDay(Date.now());
  const list = profiles.list.filter((id) => profiles.littleDriver(id)).map((id) => {
    const { rest } = id === profiles.current ? player : new Player(profiles.storageFor(id));
    const min = rest.day === today ? Math.floor(rest.played / 60) : 0;
    return `${AVATARS[id].icon} ${min} min${rest.day === today && rest.asleep ? ' (asleep)' : ''}`;
  });
  $('rest-text').textContent = list.length ? `Played today: ${list.join(', ')}` : '';
}

const titleScreen = {
  open() {
    if (kid) {
      const on = nextInSeason() && seasonAt(daily.now());
      kidHome.open({ profile: profiles.current, season: on?.season, dirty: player.mud[garage.selected] >= DIRTY });
      return;
    }
    $('screen-title').hidden = false;
    // Nobody has played here yet: one button, straight onto the road.
    const isNew = !profiles.list.length;
    $('screen-title').classList.toggle('welcome', isNew);
    if (isNew) {
      $('home-next').textContent = 'Learn to drive in a minute';
      return;
    }
    $('btn-lesson').hidden = !!player.feats.lesson || player.level > 3 || !firstCarScreen.offers().length;
    $('btn-grownup').classList.toggle('due', backupPanel.due(player.level));
    if (daily.roll(player.level)) daily.save();
    const e = nextEvent();
    const on = seasonAt(daily.now());
    updateHome({
      season: on && { ...on.season, have: seasonStars(player.season, on.key), max: SEASON_MAX },
      profile: profiles.current,
      player,
      progress,
      achievements,
      daily,
      car: car.name,
      next: e.name,
      nextWhere: e.world ? WORLD_BY_ID[e.world].name : '',
      worldsOpen: WORLDS.filter((w) => campaign.worldOpen(w.id)).length,
      dayOpen: daily.eventDone < dayKey(),
    });
  },
  close() {
    $('screen-title').hidden = true;
    kidHome.close();
  },
};
const menus = {
  title: titleScreen,
  profiles: profilesScreen,
  maps: mapsScreen,
  rescue: rescueScreen,
  sleep: {
    open: (profile) => sleepScreen.open(profile),
    close: () => {
      renderer.asleep = false;
      sleepScreen.close();
    },
  },
  wash: washScreen,
  garage: garageScreen,
  worlds: worldsScreen,
  today: todayScreen,
  events: eventsScreen,
  badges: badgesScreen,
  grownup: grownupScreen,
  firstcar: firstCarScreen,
  restore: {
    open(from) {
      restoreFrom = from;
      restoreScreen.open(() => profiles.list.length);
    },
    close: () => restoreScreen.close(),
  },
};

/** Garage-derived badge stats (cars owned, upgrades, style). */
function syncGarageStats() {
  const g = garage.state;
  achievements.max('owned', g.owned.filter((id) => !RESCUER_BY_ID[id]).length); // those come with the game
  achievements.max('level', player.level);
  let bought = 0;
  let top = 0;
  for (const u of Object.values(g.upgrades)) for (const lv of Object.values(u)) (bought += lv), (top = Math.max(top, lv));
  achievements.max('upgrades', bought);
  achievements.max('maxUpgrade', top);
  const styled = Object.entries(g.custom).some(([id, c]) => (c.neon && c.neon !== 'none') || (c.livery && c.livery !== 'clean') || kitSlots(VEHICLE_BY_ID[id]).some((s) => c[s] && c[s] !== 'stock' && c[s] !== 'none'));
  if (styled) achievements.max('styled', 1);
}
garage.onChange = syncGarageStats;

/** What this player has already found, for the session. */
function syncFinds() {
  session.fun.known = new Set(achievements.state.animals);
  session.fun.found = new Set(Object.entries(player.tokens).flatMap(([id, bits]) => Array.from({ length: 8 }, (_, k) => bits & (1 << k) && `${id}:${k}`).filter(Boolean)));
}

/** Point every per-player save at the current profile and reload it. */
function rebindPlayer() {
  for (const store of [garage, player, career, progress, achievements, explore, records, daily]) {
    store.storage = mine();
    store.load();
  }
  ghosts.profile = profiles.current;
  campaign.pending.length = 0;
  daily.roll(player.level);
  useVehicle(garage.selected);
  syncGarageStats();
  syncFinds();
  applyPlayer();
  if (worlds.island) {
    explore.count = explore.countLand();
    if (world === worlds.island.world) openHud.minimap.refog();
  }
}

/** @param gift  a vehicle won just before this player was added */
function usePlayer(id, gift = null) {
  audio.unlock(); // often the first tap of the day
  saveAll();
  profiles.select(id);
  rebindPlayer();
  firstCar = null;
  if (gift) giveFirstCar(gift);
  toTitle();
  if (mode !== 'sleep') audio.voice.say('hello');
}

// -------------------------------------------------------- gameplay events

/** Count something toward trophies and the daily and weekly goals. */
function tally(stat, n = 1) {
  achievements.add(stat, n);
  daily.add(stat, n);
}

function trackEvent(e) {
  switch (e.type) {
    case 'super':
      return tally('supers');
    case 'animal':
      if (e.first && achievements.findAnimal(e.id)) campaign.animal();
      return;
    case 'token':
      if (campaign.token(...splitToken(e.id))) audio.ui('badge');
      return;
    case 'shortcut':
      campaign.shortcut(session.track.def.id, e.route);
      return;
    case 'takedown':
      tally(e.racer ? 'takedowns' : 'smashups');
      achievements.add('knocks');
      if (e.how === 'land') achievements.add('landings');
      if (e.bounty) achievements.add('bounties');
      if (e.racer && !settings.reduceEffects) loop.slowMotion(0.55);
      return;
    case 'flagFinish':
      e.best = explore.recordRace(e.id, e.stars);
      achievements.max('islandFlags', explore.racesDone);
      return;
    case 'score':
      break;
    default:
      return;
  }
  const A = achievements;
  if (MUD_BY[e.kind]) dirty(MUD_BY[e.kind]);
  switch (e.kind) {
    case 'trick':
      tally('tricks');
      if (e.spins) A.add('spins');
      if (e.barrel) A.add('barrels');
      if (e.spins && e.barrel) A.add('corkscrews');
    // falls through: a trick is a jump too
    case 'jump':
      tally('jumps');
      A.max('bestAir', e.airTime);
      break;
    case 'drift':
      tally('driftTime', e.seconds);
      break;
    case 'nearMiss':
      tally('nearMisses');
      break;
    case 'smash':
      A.add('smashes');
      break;
    case 'prop':
      tally('propsSmashed');
      break;
    case 'star':
      tally('starsPicked');
      break;
  }
}
/** Toward the three stamps of the vehicle being driven. */
function stampEvent(e) {
  const kind = goalKind(e);
  if (!kind || !garage.owns(car.id)) return;
  const b = campaign.drove(car.id, kind);
  if (!b) return;
  hud.stamp(b, GOALS[kind].icon);
  if (b.done) audio.voice.say('stamp');
  if (b.done) audio.ui(b.gold ? 'reward' : 'badge');
}
/** Nothing counts toward trophies in the first drive. */
function learnt(e) {
  if (e.type === 'lesson' && e.ok) audio.ui('badge');
  if (e.type === 'takedown' && !settings.reduceEffects) loop.slowMotion(0.55);
}
const splitToken = (id) => {
  const i = id.lastIndexOf(':');
  return [id.slice(0, i), Number(id.slice(i + 1))];
};

function vibrate(e) {
  if (!settings.vibration || !canVibrate) return;
  if (e.type === 'hit' || e.type === 'bump' || e.type === 'land') navigator.vibrate(Math.round(20 + Math.min(1, e.strength) * 40));
  else if (e.type === 'takedown') navigator.vibrate(e.racer ? [60, 40, 90] : 45);
  else if (e.type === 'score' && (e.kind === 'smash' || e.kind === 'prop')) navigator.vibrate(e.kind === 'prop' ? 30 : 15);
}

// ------------------------------------------------------------------ buttons

/**
 * On Android the orientation can only be locked in fullscreen, which needs a
 * user gesture: done on the first tap that starts a drive. iOS ignores this
 * and relies on the rotate prompt; the installed app is landscape already.
 */
function lockLandscape() {
  if (!window.matchMedia('(pointer: coarse)').matches || !screen.orientation?.lock) return;
  if (window.matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches) return;
  const el = document.documentElement;
  const enter = document.fullscreenElement || !el.requestFullscreen ? Promise.resolve() : el.requestFullscreen({ navigationUI: 'hide' });
  enter.then(() => screen.orientation.lock('landscape')).catch(() => {});
}

const on = (id, fn) => $(id).addEventListener('click', fn);
// Play goes straight into the next race: no list to read.
on('btn-races', opener(() => (profiles.list.length ? startEvent(nextEvent()) : startLesson()), true));
on('btn-lesson', opener(startLesson, true));
on('btn-season', opener(() => go('today', 'season')));
on('btn-skip-lesson', opener(() => go('profiles', 'new')));
on('btn-have-backup', opener(() => go('restore', 'title')));
on('btn-worlds', opener(() => go('worlds'), true));
on('btn-garage', opener(openGarage));
on('btn-drive', opener(() => go('maps'), true));
on('btn-today', opener(() => go('today', 'daily'), true));
on('btn-badges', opener(() => go('badges')));
on('btn-profile', opener(() => go('profiles', 'pick')));
on('btn-grownup', askGrownup);

on('btn-pause', pause);
on('btn-resume', resume);
on('btn-menu', () => leaveToOrigin());
on('btn-restart', () => {
  if (race) {
    if (race instanceof Lesson) startLesson();
    else if (race instanceof Rescue) startRescue(car.id);
    else startEvent(raceEvent);
    return;
  }
  settleRoam();
  roam = { km: 0, paid: { score: 0, km: 0 }, credits: roam?.credits || 0 };
  active().reset();
  renderer.camDir = null;
  resume();
});
for (const [id, key] of [['pause-music', 'musicOn'], ['pause-sound', 'soundOn']]) {
  on(id, () => {
    settings[key] = !settings[key];
    applySettings();
    click();
  });
}
on('other-tab-play', () => location.reload());

function openMap() {
  if (!worldMode || mode !== 'driving' || openHud.mapOpen) return;
  input.releaseAll();
  input.touch.enabled = false;
  audio.quiet();
  openHud.openMap();
}
function closeMap() {
  if (!openHud.mapOpen) return;
  openHud.closeMap();
  if (mode === 'driving') {
    input.touch.enabled = true;
    audio.resume();
  }
}
$('minimap').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  click();
  openMap();
});
on('btn-map-close', () => {
  click();
  closeMap();
});
on('btn-go-home', () => {
  sound('open');
  free.goHome();
  renderer.camDir = null;
  closeMap();
});

function honk() {
  if (mode !== 'driving' || !active().honk()) return;
  audio.honk(car);
  if (car.siren) renderer.sirenFor(3);
  hud.replay($('btn-honk'), 'honking');
}
$('btn-honk').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  honk();
});
input.onHonkKey = honk;
input.onPauseKey = () => (mode === 'driving' ? pause() : mode === 'paused' ? resume() : null);
renderer.onFirework = () => audio.pop();

on('btn-calibrate', () => {
  settings.tiltOffset = input.tilt.calibrate();
  applySettings();
  hud.toast('Tilt calibrated');
});
if (!canVibrate) $('row-vibration').hidden = true;

for (const el of document.querySelectorAll('[data-setting]')) {
  const key = el.dataset.setting;
  if (el.classList.contains('segmented')) {
    el.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      click();
      if (key === 'controlScheme') await chooseScheme(b.dataset.value);
      else {
        settings[key] = b.dataset.value;
        applySettings();
      }
    });
  } else {
    el.addEventListener(el.type === 'range' ? 'input' : 'change', () => {
      settings[key] = el.type === 'checkbox' ? el.checked : Number(el.value);
      // Moving a slider switches that kind of sound back on.
      if (key === 'musicVolume') settings.musicOn = true;
      if (key === 'engineVolume' || key === 'effectsVolume') settings.soundOn = true;
      applySettings();
    });
  }
}

// --------------------------------------------------------- lifecycle events

// Phones and tablets play in landscape only: portrait shows a full-screen
// prompt (CSS) and pauses the race.
const portraitBlocked = window.matchMedia('(orientation: portrait) and (pointer: coarse)');
function enforceLandscape() {
  if (portraitBlocked.matches && mode === 'driving') pause();
}
function onResize() {
  renderer.resize();
  enforceLandscape();
  openHud.drawMap();
  requestAnimationFrame(() => input.touch.measure());
}
window.addEventListener('resize', onResize);
portraitBlocked.addEventListener?.('change', enforceLandscape);
window.addEventListener('orientationchange', () => setTimeout(onResize, 150));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pause();
    blackbox.hold(); // the browser may drop a hidden page: that is no crash
    saveAll();
    vault.flush();
    audio.suspend();
  } else audio.wake(mode === 'driving');
});
window.addEventListener('blur', pause);
window.addEventListener('pagehide', () => {
  blackbox.hold();
  settleRoam();
  saveAll();
  vault.flush();
});
// Block pinch-zoom gestures on iOS Safari, which ignores user-scalable=no.
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());

// --------------------------------------------------------------- game loop

let km = 0; // distance not yet added to the counters
let skip = false;
const loop = new GameLoop({
  update(dt) {
    if (mode !== 'driving' || openHud.mapOpen) return;
    session.roam = !race;
    if (worldMode) {
      free.step(dt, input.read());
      openHud.uncover();
    } else if (race) {
      race.step(dt, input.read());
      if (ghostRun && race.phase === 'racing') {
        ghostRun.rec.sample(race.clock, session.player);
        ghostRun.play?.seek(race.clock);
      }
    } else session.step(dt, input.read());
    km += (Math.abs(active().player.speed) * SPEED_TO_KMH * dt) / 3600;
    if (active().player.offroad) dirty(MUD_OFFROAD * dt);
    if (km >= 0.1) {
      dirty(km * MUD_PER_KM);
      if (!(race instanceof Lesson)) tally('km', km);
      if (roam) roam.km += km;
      km = 0;
    }
  },
  render(alpha, dt, realDt) {
    hud.tickFps(realDt, loop.frameMs, settings.showFps);
    passTime(Math.min(realDt, 0.25));
    if (mode === 'sleep') {
      skip = !skip;
      if (!skip) renderer.renderGarage(realDt * 2, SLEEP_YAW, { shiftY: 0.02 });
      return;
    }
    if (mode === 'garage') {
      garageScreen.tick(realDt);
      renderer.renderGarage(realDt, garageScreen.yaw, garageScreen.view());
      return;
    }
    if (mode === 'wash') {
      washScreen.tick(realDt);
      renderer.renderGarage(realDt, washScreen.yaw, { shiftY: -0.03 });
      return;
    }
    if (mode === 'title' || mode === 'profiles') {
      // The showroom behind the home screen turns slowly at half the frame rate.
      skip = !skip;
      if (skip || holdStill) return;
      titleYaw += realDt * 2 * 0.25;
      renderer.renderGarage(realDt * 2, titleYaw, kid && mode === 'title' ? { shiftX: -0.24, shiftY: 0.2 } : { shiftX: 0.36, shiftY: 0.02 });
      return;
    }
    // Full-screen menus cover the picture: nothing to draw.
    if (menus[mode] || mode === 'loading') return;
    const S = active();
    const a = mode === 'driving' ? alpha : 1;
    if (worldMode) renderer.renderWorld(free, a, dt);
    else {
      renderer.setRun(race, ghostRun?.play?.p);
      renderer.render(session, a, dt);
    }
    const learning = race instanceof Lesson;
    if (learning) {
      lessonCard.update();
      if (race.slow && mode === 'driving') loop.slowMotion(0.3);
    }
    for (const e of S.events) {
      if (learning) learnt(e);
      else {
        trackEvent(e);
        stampEvent(e);
      }
      if (worldMode) renderer.worldEvent(e, free);
      else renderer.onEvent(e, session);
      audio.onEvent(e);
      narrate(audio.voice, e);
      hud.onEvent(e);
      vibrate(e);
    }
    S.events.length = 0;
    if (race?.results && !race.shown) {
      // Let the finish sink in, then the results.
      race.shown = true;
      clearTimeout(resultsTimer);
      resultsTimer = setTimeout(showResults, 1800);
    }
    if (mode !== 'driving') return;
    audio.update(S.player, car.handling.maxSpeed, input.state.throttle, dt, S);
    hud.update(S);
    if (worldMode) openHud.update(dt);
    blackbox.frame(realDt * 1000, loop.workMs);
    const level = autoQuality?.frame(realDt * 1000);
    if (level) autoChanged(level);
  },
});
let titleYaw = Math.PI - 0.75;
const SLEEP_YAW = Math.PI + 0.55; // the car faces us, half turned

// Offline play: the service worker caches the whole game. Skipped on the
// local dev server (add ?sw to test it there). When an update has been
// installed, it is picked up on the title screen or the player picker, or on
// the next visit to the title screen.
let updateReady = false;
let holdStill = false; // the showroom pauses, so the browser gets to look
const params = new URLSearchParams(location.search);
if ('serviceWorker' in navigator && (location.protocol === 'https:' || params.has('sw'))) {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) return; // first install, nothing changed
    updateReady = true;
    if (mode === 'title' || mode === 'profiles') toTitle();
  });
  // Browsers look for a new version by themselves only in a quiet moment, and
  // a slow device that is always busy drawing never has one. So the game asks:
  // soon after it starts, and when it is opened again an hour or more later.
  // Even then such a browser puts it off for as long as we draw, so if there
  // is no answer the showroom stands still for a moment.
  let looked = 0;
  const lookForUpdate = async () => {
    looked = Date.now();
    const installed = await navigator.serviceWorker.getRegistration();
    const hold = setTimeout(() => (holdStill = true), 1500);
    const go = setTimeout(() => (holdStill = false), 6000);
    try {
      await installed?.update();
    } finally {
      clearTimeout(hold);
      clearTimeout(go);
      holdStill = false;
    }
  };
  const look = () => lookForUpdate().catch(() => {}); // offline: next time
  navigator.serviceWorker
    .register('sw.js')
    .then(() => hadController && setTimeout(look, 3000))
    .catch(() => {});
  document.addEventListener('visibilitychange', () => !document.hidden && Date.now() - looked > 3600e3 && look());
}

$('game').addEventListener('webglcontextlost', () => blackbox.error('Graphics context lost', `${trackKey || 'open world'}, ${appliedQuality}`));
// Which version of the game this is: the name of its offline copy.
globalThis.caches
  ?.keys()
  .then((names) => (blackbox.version = names.find((n) => n.startsWith('pocketracers-shell-'))?.slice(19) || ''))
  .catch(() => {});

applySettings();
useVehicle(garage.selected);
syncGarageStats();
syncFinds();
daily.roll(player.level);
campaign.prizes(); // anything won by an older save
// Shared device: ask who is playing. Nobody yet: the home screen welcomes them.
if (profiles.list.length > 1) go('profiles', 'pick');
else go('title');
enforceLandscape();
loop.start();

if (params.has('tune')) mountTuningPanel(car.handling);

// Test/debug hook (read-only use by automated tests).
window.__pocketRacers = {
  blackbox, startLesson, startRescue, bedtime, passTime, backupPanel, showResults, player, session, audio, makeVehicle, enterWorld, explore, openMap, closeMap, input, renderer, settings, loop, garage, garageScreen, progress, career, achievements, records, daily, ghosts, campaign, vault, profiles, gate, startEvent, startRoam, startCup, nextEvent, loadTrack, quickEvent, go, toTitle, eventOfTheDay, CUP_BY_ID,
  get minimap() { return openHud.minimap; },
  get free() { return free; },
  get worldMode() { return worldMode; },
  get trackId() { return trackKey.split('#')[0]; },
  get race() { return race; },
  get raceEvent() { return raceEvent; },
  get car() { return car; },
  get mode() { return mode; },
};
