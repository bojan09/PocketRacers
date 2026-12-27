# Pocket Racers

A free arcade racer for phones, tablets and desktop browsers that plays
completely offline. Plain HTML, CSS and JavaScript modules with hand-written
WebGL: no framework, no build step, no runtime dependencies, no external
services, no ads, no purchases.

## What is in it

- **First drive**: a new player presses one button and is on the road. Steer,
  nitro, drift and takedown are taught by doing them; the drive wins a vehicle.
- **175 vehicles**: 75 originals and 100 modelled in Blender, in 12 classes
  and five rarities, each with its own body, handling and engine voice.
- **10 worlds with three layouts each** (plus the nine original maps and two
  open worlds), with shortcuts, hazards, weather, collectables and their own
  music and ambience.
- **10 modes**: Race, Knockout, Time Trial (with ghosts), Rival Battle,
  Takedown Rush, Drift Challenge, Traffic Rush, Checkpoint Rush, Survival and
  Stunt Challenge, and also seven championships and Free Roam.
- **Progression**: driver levels open worlds, credits buy vehicles, and 20
  vehicles can only be won. Daily and weekly goals, an event of the day,
  records, win streaks and 71 badges.
- **Stamps**: every vehicle has three picture goals that fill up by just
  driving it (stars, the finish, and one that suits it). With all three it may
  be painted gold. Made for children who can't read yet; there is no way to
  fail. Goals: `src/data/stamps.js`.
- **Seasonal events**: Fright Nights (17 October to 2 November) and Winter
  Lights (12 December to 6 January). The device's calendar opens them, so they
  need no server. Rules and dates: `src/data/seasons.js`.
- **Garage**: 41 rims, 16 tyres, 9 paint finishes (and gold), 45 patterns, 73 stickers
  (plus two patterns and four stickers won in seasonal events), bolt-on parts, a random-look button, favourites, filters and comparison.
- **Little Driver**: driving help for small children, chosen per player. It
  also brings:
  - **Picture screens**: big pictures instead of words, and a voice that says
    what matters (computer generated, see [docs/VOICE.md](docs/VOICE.md)).
  - **Rescue**: fire engine, ambulance, police car, tow truck and digger, each
    with a siren or beacon and three small jobs that always end well.
  - **Mud and car wash**: vehicles get dirty while driving; a finger rubs them
    clean on a turntable.
  - **Bedtime**: after an hour of play in a day the sky darkens, and after one
    last drive the car sleeps until 5 in the morning. A grown-up can wake it,
    or choose 30 minutes, 2 hours or no limit in the settings.
- **Backup**: every player's progress as a file or a code, restored on any
  device. Saves live in the browser only, and Safari can clear them after about
  a week without a visit unless the game is on the home screen.
- **Performance log** (Settings): frame rate and errors of the last drives, and
  drives that ended in a crash. It stays on the device; "Share report" makes a
  text to send. Auto graphics times the device before the first drive.

Full lists: [docs/CONTENT.md](docs/CONTENT.md). What the overhaul changed and
how it was checked: [docs/OVERHAUL.md](docs/OVERHAUL.md). Older phases:
[docs/HISTORY.md](docs/HISTORY.md).

## Run locally

```sh
npm run serve          # http://localhost:5173  (zero-dependency static server)
```

Any static server works. Tilt steering needs HTTPS on real devices. The
service worker only registers over HTTPS; append `?sw` to try it on
localhost. Append `?tune` for a live handling panel.

Keyboard: arrows or WASD, Space = nitro, H = honk, Esc or P = pause.

**After changing any shipped file run `npm run sw`.** It restamps `sw.js`;
a unit test and CI fail when it is stale.

## Tests

```sh
npm test               # unit tests (Node's built-in runner)
npm run test:e2e       # controls, menus, garage, offline start in headless Chromium
npm run test:little     # picture screens, rescue, car wash and bedtime
npm run test:content   # every world, layout, mode and vehicle, saves, full offline play
```

The browser tests need Playwright (installed globally or with
`npm install --no-save playwright`). All take a list of sections, so parts
can run side by side: `E2E=worlds-a,saves npm run test:content`. GitHub
Actions runs everything on each push.

## Other scripts

| Script | What it does |
|--------|--------------|
| `npm run fleet` | Reads the built vehicle models and writes `src/data/fleetMeta.js` and `mounts.js` |
| `npm run layouts` | Drives every layout with bots and writes par times (`layoutMeta.js`) |
| `npm run thumbs` / `art` / `icon` | Renders vehicle pictures, world pictures and app icons with the game's own renderer |
| `npm run sw` | Restamps the service worker's file lists |

### Blender models

Sources are Python scripts and `.blend` files in `assets/blender/` (not
shipped). They were built with Blender 5.3.1 as a Python module (`bpy`);
other versions are untested.

```sh
cd assets/blender/scripts
python build.py vehicles scythe --glb --blend
python build.py worlds neon-tokyo --glb --blend
cd ../../.. && npm run fleet && npm run sw
```

## Structure

```
index.html             app shell, HUD, touch controls, menus
styles/                base (tokens), screens, garage, play
src/main.js            start-up and screen flow
src/core/              fixed-step loop, saves (vault), player, campaign, rewards, records, daily goals
src/data/              vehicles, looks, stickers, modes, events, cups, unlocks, worlds/, tracks/
src/world/             track building, routes, hazards, open worlds
src/sim/               driving, AI, races, challenges, takedowns, ghosts (pure logic, runs in Node)
src/gl/                WebGL helpers, shaders, GLB reader, GPU vertex packing
src/render3d/          renderer, terrain, props, cars, wraps, particles
src/audio/             engine synthesis (AudioWorklet), music, ambience, effects
src/ui/                screens, HUD, icons
src/input/             touch, wheel, tilt and keyboard to one input state
assets/                models (GLB), pictures, fonts; blender/ holds the sources
tests/                 unit and browser tests
tools/                 dev server and generators (not shipped)
```

## How it works

- **Simulation** runs at a fixed 120 Hz in track coordinates (distance along
  the road, offset across it), so handling is the same at any frame rate.
  Opponents drive the same physics with the same inputs as the player.
- **Rendering**: indexed 24-byte vertices, instanced scenery with levels of
  detail, frustum culling, one shadow map, and graphics that step down by
  themselves on devices that cannot keep up.
- **Loading**: the shell (menus, all code, common parts) loads first; vehicle
  models and world packs load when they are needed.
- **Offline**: the shell is cached on the first visit, and world and vehicle
  packs as they are used or all at once from Settings. Content files are
  cached by hash, so an update downloads only what changed.
- **Saves** live in localStorage and are mirrored to IndexedDB with a
  revision number; the newer copy wins at start. Only the newest tab saves.

For inspection, `window.__pocketRacers.renderer.debugCamera = { eye: [x, y, z],
target: [x, y, z] }` freezes the camera.
