// Models that ship with the game's shell, so a race works offline straight
// after the first visit: the wheels, bolt-on parts, the road traffic and the first fleet
// cars a new player can own. Everything else is downloaded when first used.
// Read by tools/precache.mjs; keep the traffic list in step with cars.js.
export const TRAFFIC_IDS = ['pippin', 'breadbox', 'cabbie', 'harrier-brake', 'milkround', 'squirt'];
export const SHELL_MODELS = ['assets/models/wheels.glb', 'assets/models/accessories.glb', ...TRAFFIC_IDS.map((id) => `assets/models/vehicles/${id}.glb`)];
