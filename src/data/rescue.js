// The rescue vehicles a child can pick, and the job each one does (see
// sim/rescue.js). `icon` marks the job, `act` is what the big button shows
// while there is work to do.

export const RESCUERS = [
  { id: 'firetruck', job: 'fire', colour: '#e5383b', icon: 'fire', act: 'drop' },
  { id: 'patrol', job: 'chase', colour: '#2457d6', icon: 'siren', act: 'bolt' },
  { id: 'mercy', job: 'care', colour: '#ff7ab8', icon: 'heart', act: 'heart' },
  { id: 'hooky', job: 'tow', colour: '#ff8c42', icon: 'hook', act: 'hook' },
  { id: 'scoop', job: 'dig', colour: '#f2a900', icon: 'scoop', act: 'scoop' },
];
export const RESCUER_BY_ID = Object.fromEntries(RESCUERS.map((r) => [r.id, r]));

/** Bright, easy maps that every copy of the game has on board. */
export const RESCUE_TRACKS = ['sunny-valley', 'candy-land', 'autumn-woods', 'tropical-coast'];

/** Who needs help: hurt animals (the sitting ones, so a plaster fits), broken cars, runaways. */
export const PATIENTS = ['bunny', 'cat', 'pig', 'dog', 'mouse', 'fox', 'squirrel', 'teddy', 'raccoon', 'polarbear'];
export const BROKEN_CARS = ['bean', 'pip', 'hopper', 'button', 'dusty', 'pebble', 'gecko'];
export const RUNAWAYS = ['zippy', 'button', 'turbotot', 'twister', 'comet', 'bean', 'scooter'];
/** What is on fire. */
export const FIRES = ['hay', 'shed', 'grill', 'hay', 'shed'];

export const RESCUE_PRIZE = { credits: 300, xp: 60 };
