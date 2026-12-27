# Pocket Racers overhaul: progress checklist

Living checklist for the overhaul. Updated as each step is finished **and
verified in the running game**. Not shipped (see `.vercelignore`).

Legend: `[x]` done and verified · `[~]` partly done · `[ ]` to do

## Baseline (before any change)

- Unit tests: 153 / 153 pass.
- E2E smoke: 3 checks fail on an untouched tree with the locally installed
  Playwright (thumb slide, viewport resize after fullscreen, tilt permission).
- 65 vehicles in 13 families, 9 race maps, 2 open worlds, 16 events, 3 modes.

## Flaws found in the audit

| # | Area | Flaw | Fix |
|---|------|------|-----|
| 1 | Memory | Every map ever visited stayed built in memory | Last three kept |
| 2 | GPU memory | Meshes non-indexed, 48 bytes per vertex | Indexed, 24 bytes per vertex |
| 3 | Draw cost | Every tree copied into chunk buffers | Instanced scenery in the new worlds; the old maps still use chunks |
| 4 | Draw cost | Only "behind the camera" culling, no detail levels | Frustum culling, detail levels for props, cars and rims |
| 5 | Race start | Picking rivals built every vehicle in the game | Only the chosen ones are built |
| 6 | GC | Arrays and objects allocated per frame while rendering | Reduced, not zero |
| 7 | Saves | localStorage only | IndexedDB mirror with revisions |
| 8 | Offline | One all-or-nothing cache, re-downloaded on any change | Shell cache plus content cached by hash |
| 9 | Audio | One volume, no music, no ambience | Four volumes, music and ambience per world |
| 10 | Badges | Visited-map list capped at 20 | Cap raised to 60 (39 maps exist) |
| 11 | Garage | No braking stat, favourites, sorting or comparison | All added |
| 12 | Garage | Showroom shadow used the current map's sun | Studio has its own light |
| 13 | Modes | Three modes, no records per track | Ten modes, records and ghosts per layout |
| 14 | Visuals | Body and wheels moved as one block | Springs: lean, squat, dive, bounce |
| 15 | UI | Emoji as icons, heavy pill and card look | Own icon set and new visual system |
| 16 | Tests | Three e2e checks failed with current Playwright | Fixed |

Found and fixed while building and testing:

- The results screen could be missed when the finish event was consumed elsewhere.
- Clearing localStorage while the game ran left an incomplete newer save; the
  missing parts now come back from the database.
- The first animation frame could step the loop backwards.
- Drifting cars put their nose through guard rails.
- Rivals hardly used nitro, so Hard and Expert were easy in fast cars.
- Stunt points paid far more than winning; the share is now 15%, at most 1,500.

## Phases

### 1. Engine foundations
- [x] Packed 24-byte vertices, indexed meshes
- [x] GLB loader (no dependencies), material slots, detail levels
- [x] Instanced scenery with per-instance culling and detail levels
- [x] Frustum culling, track cache eviction
- [x] Car paint, metal and glass shading, baked ambient occlusion
- [x] Suspension, body roll and dive

### 2. Blender asset pipeline
- [x] Vehicle toolkit (Blender Python)
- [x] 100 vehicles modelled, `.blend` sources and optimised GLB
- [x] Wheel set and bolt-on parts
- [x] World prop packs (10)

### 3. Vehicles
- [x] 100 new vehicles, 12 classes, 5 rarities, own handling and engine voice
- [x] Unlock rules, collection, favourites, filters, comparison
- [x] Customisation (added on request): 41 rims, 16 tyres, 9 finishes, 45
      patterns, 73 stickers, bolt-on parts, random look

### 4. Worlds
- [x] 10 new worlds, 3 layouts each
- [x] Hidden shortcuts, surfaces, hazards, weather
- [x] Collectables and world rewards
- [x] Driver levels open the worlds (added on request)

### 5. Modes, activities, progression
- [x] Drift, traffic, checkpoint, survival, stunt, championships, rivals
- [x] Takedowns and Takedown Rush (added on request)
- [x] Ghosts, records, daily and weekly goals, event of the day, streaks
- [x] Levels, XP, collection milestones, trophies

### 6. Interface
- [x] New visual system, icons, menus, garage, world select, HUD, results

### 7. Audio
- [x] Separate music, engine and effects volumes, music per world, ambience

### 8. Offline and saves
- [x] IndexedDB saves with migration
- [x] Shell cache and content packs, verified with the network off

### 9. QA
- [x] Unit and browser tests cover every vehicle, world, layout and mode
- [ ] Real phones: not tested (needs a person with devices)

### 10. After the overhaul
- [x] First drive: learn four moves on the road, win a first vehicle
- [x] Performance and crash log on the device, shared only by hand
- [x] Device speed check before the first drive (Auto graphics)
- [x] Backup and restore as a file or a code, with undo
- [x] Seasonal events by calendar date: Fright Nights, Winter Lights
- [x] Three stamps per vehicle, then gold paint; sized for small children
- [x] For children who can't read: picture screens and a voice
- [x] Rescue vehicles with sirens and small jobs (4 new, the fire engine is free)
- [x] Mud and a car wash
- [x] Bedtime after an hour of play a day; grown-ups set the time

## Verification

Headless Chromium with software rendering, in this repository's tests:

- Unit tests: 298 of 298 pass.
- Every world: six events listed, all three layouts raced with five rivals.
- All ten modes, a full championship and Free Roam played to their results.
- All 175 vehicles loaded, selected, drawn and driven.
- Offline: all packs downloaded, server stopped and network off, then the
  game started, opened every world and all 100 models, won a challenge,
  closed and reopened with the save intact.
- Saves: refresh, wiped localStorage, two tabs, no prize paid twice.

### Performance against the version before the overhaul

844x390, Medium, 4x CPU slowdown, software rendering, five rivals. Times are
the medians of 60 frames on the main thread and exclude the GPU, so they
compare versions; they do not predict the frame rate of a phone.

| | Sunny Valley before | after | Night City before | after | Neon Tokyo | Cyberpunk |
|---|---|---|---|---|---|---|
| GPU buffers uploaded (MB) | 41.7 | 20.1 | 51.2 | 25.6 | 12.3 | 11.1 |
| Triangles per frame (k) | 264 | 204 | 221 | 182 | 163 | 115 |
| Draw calls | 159 | 156 | 129 | 133 | 237 | 151 |
| Render submit (ms) | 4.5 | 5.1 | 5.1 | 5.3 | 9.4 | 6.3 |
| Simulation per frame (ms) | 0.6 | 0.55 | 0.7 | 0.5 | 0.95 | 0.88 |

First visit, before the offline cache fills: 2.8 MB uncompressed (1.2 MB of
code, 1.4 MB for the pack of all rims; the voice adds 0.8 MB) against 0.7 MB before. World and
vehicle packs load only when used.

## Known limits

- Frame rate, heat and touch feel on real phones are unmeasured. The
  performance log in Settings collects the numbers: drive, then Share report.
- Seasonal events follow the device's clock; changing it opens them early.
- The first download is larger than before (see above).
- Sound was checked for signal and errors, not judged by ear.
