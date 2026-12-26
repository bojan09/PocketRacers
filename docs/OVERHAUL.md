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

| # | Area | Flaw | Status |
|---|------|------|--------|
| 1 | Memory | Every map ever visited stays built in memory (`builtTracks`) | open |
| 2 | GPU memory | All meshes are non-indexed, 48 bytes per vertex | open |
| 3 | Draw cost | No instancing: every tree is copied into chunk buffers | open |
| 4 | Draw cost | Only "behind camera" culling, no side-frustum culling, no LOD | open |
| 5 | Race start | `pickOpponents` builds the model of every vehicle in the game | open |
| 6 | GC | Per-frame array/object allocation in the render path | open |
| 7 | Saves | localStorage only; can be evicted, no second copy | open |
| 8 | Offline | One all-or-nothing cache; any change re-downloads everything | open |
| 9 | Audio | One volume slider, no music, no ambience | open |
| 10 | Badges | Visited-map list capped at 20 ids | open |
| 11 | Garage | No braking stat, no favourites, no sorting, no comparison | open |
| 12 | Garage | Showroom shadow uses the current map's sun, not the studio's | open |
| 13 | Modes | Only race, knockout and time trial; no records per track | open |
| 14 | Visuals | No suspension movement; body and wheels move as one block | open |
| 15 | UI | Emoji as icons (differs per device), heavy pill/card look | open |
| 16 | Tests | 3 e2e checks fail with current Playwright | open |

## Phases

### 1. Engine foundations
- [ ] Packed 24-byte vertices, indexed meshes
- [ ] GLB loader (no dependencies), material slots, LODs
- [ ] Instanced scenery with per-instance culling and LOD
- [ ] Real frustum culling, track cache eviction
- [ ] Better car paint / metal / glass shading, baked ambient occlusion
- [ ] Suspension, body roll and dive

### 2. Blender asset pipeline
- [ ] Vehicle toolkit (Blender Python)
- [ ] 100 vehicles modelled, `.blend` sources + optimised GLB
- [ ] Wheel set
- [ ] World prop packs (10)

### 3. Vehicles
- [ ] 100 new vehicles, 12 classes, 5 rarities, own handling and engine voice
- [ ] Unlock rules, collection, favourites, filters, comparison

### 4. Worlds
- [ ] 10 new worlds, 3 layouts each
- [ ] Alternate routes (hidden shortcuts), surfaces, hazards, weather
- [ ] Collectibles and world rewards

### 5. Modes, activities, progression
- [ ] Drift, traffic rush, checkpoint, survival, stunt, championship, rival
- [ ] Ghosts, records, daily and weekly challenges, streaks
- [ ] Levels, XP, collection milestones, trophies

### 6. Interface
- [ ] New visual system, icons, menus, garage, world select, HUD, results

### 7. Audio
- [ ] Separate music / engine / effects volumes, music per world, ambience

### 8. Offline and saves
- [ ] IndexedDB saves with migration
- [ ] Shell cache + content packs, version-aware, verified offline

### 9. QA
- [ ] Unit and e2e tests extended, every vehicle / world / mode exercised
